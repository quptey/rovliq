/**
 * Strict reader for the small YAML subset used by .trustdiff.yml:
 * block mappings, block sequences (including "- key: value" items),
 * flow sequences of scalars ([a, b]), quoted and plain scalars, booleans,
 * integers, null and # comments.
 *
 * Anything outside that subset (anchors, aliases, tags, block scalars,
 * flow mappings, multiple documents, tabs) is rejected with a line number
 * instead of being guessed at. Policy files should be boring and unambiguous.
 */
export class YamlError extends Error {
    line;
    constructor(message, line) {
        super(`line ${line}: ${message}`);
        this.line = line;
    }
}
const MAX_DEPTH = 32;
export function parseYaml(src) {
    const lines = preprocess(src);
    if (!lines.length)
        return undefined;
    const p = new Parser(lines);
    const v = p.block(lines[0].indent, 0);
    if (p.i < lines.length)
        throw new YamlError("unexpected content (check indentation)", lines[p.i].no);
    return v;
}
function preprocess(src) {
    const out = [];
    const raw = src.replace(/^\uFEFF/, "").split(/\r?\n/);
    let started = false;
    raw.forEach((l, idx) => {
        const no = idx + 1;
        const stripped = stripComment(l).replace(/\s+$/, "");
        if (!stripped.trim())
            return;
        if (/^\t/.test(stripped) || /^ *\t/.test(stripped))
            throw new YamlError("tabs are not allowed for indentation", no);
        if (stripped === "---") {
            if (started)
                throw new YamlError("multiple YAML documents are not supported", no);
            return;
        }
        if (stripped === "...")
            return;
        started = true;
        const indent = stripped.length - stripped.trimStart().length;
        out.push({ no, indent, text: stripped.trimStart() });
    });
    return out;
}
function stripComment(line) {
    let q = null;
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (q) {
            if (q === '"' && c === "\\")
                i++;
            else if (c === q) {
                if (q === "'" && line[i + 1] === "'")
                    i++;
                else
                    q = null;
            }
        }
        else if ((c === '"' || c === "'") && (i === 0 || /[\s:\[,\-]/.test(line[i - 1])))
            q = c;
        else if (c === "#" && (i === 0 || /\s/.test(line[i - 1])))
            return line.slice(0, i);
    }
    return line;
}
class Parser {
    lines;
    i = 0;
    constructor(lines) {
        this.lines = lines;
    }
    block(indent, depth) {
        if (depth > MAX_DEPTH)
            throw new YamlError("nesting is too deep", this.lines[this.i].no);
        const l = this.lines[this.i];
        if (isSeqItem(l.text))
            return this.sequence(indent, depth);
        return this.mapping(indent, depth);
    }
    mapping(indent, depth) {
        const obj = {};
        while (this.i < this.lines.length) {
            const l = this.lines[this.i];
            if (l.indent < indent)
                break;
            if (l.indent > indent)
                throw new YamlError("unexpected indentation", l.no);
            if (isSeqItem(l.text))
                break;
            const kv = splitKey(l.text, l.no);
            if (!kv)
                throw new YamlError(`expected "key: value", got "${l.text.slice(0, 40)}"`, l.no);
            const [key, rest] = kv;
            if (key === "__proto__" || key === "constructor" || key === "prototype")
                throw new YamlError(`key "${key}" is not allowed`, l.no);
            if (Object.prototype.hasOwnProperty.call(obj, key))
                throw new YamlError(`duplicate key "${key}"`, l.no);
            this.i++;
            if (rest === "") {
                const next = this.lines[this.i];
                if (next && next.indent > indent)
                    obj[key] = this.block(next.indent, depth + 1);
                else if (next && next.indent === indent && isSeqItem(next.text))
                    obj[key] = this.sequence(indent, depth + 1);
                else
                    obj[key] = null;
            }
            else
                obj[key] = scalarOrFlow(rest, l.no);
        }
        return obj;
    }
    sequence(indent, depth) {
        const arr = [];
        while (this.i < this.lines.length) {
            const l = this.lines[this.i];
            if (l.indent < indent)
                break;
            if (l.indent > indent)
                throw new YamlError("unexpected indentation", l.no);
            if (!isSeqItem(l.text))
                break;
            const rest = l.text.slice(1).replace(/^ +/, "");
            if (rest === "") {
                this.i++;
                const next = this.lines[this.i];
                if (next && next.indent > indent)
                    arr.push(this.block(next.indent, depth + 1));
                else
                    arr.push(null);
                continue;
            }
            if (splitKey(rest, l.no) && !/^["'\[]/.test(rest)) {
                // "- key: value" starts a mapping whose keys sit at the column of "key".
                const col = indent + (l.text.length - rest.length);
                this.lines[this.i] = { no: l.no, indent: col, text: rest };
                arr.push(this.mapping(col, depth + 1));
                continue;
            }
            this.i++;
            arr.push(scalarOrFlow(rest, l.no));
        }
        return arr;
    }
}
function isSeqItem(text) {
    return text === "-" || text.startsWith("- ");
}
/** Splits "key: rest" (key may be quoted). Returns undefined when the line is not a mapping entry. */
function splitKey(text, no) {
    let key;
    let after;
    if (text.startsWith('"') || text.startsWith("'")) {
        const end = findQuoteEnd(text, 0);
        if (end < 0)
            throw new YamlError("unterminated quoted key", no);
        key = String(parseQuoted(text.slice(0, end + 1), no));
        after = text.slice(end + 1);
        if (!after.startsWith(":"))
            return undefined;
    }
    else {
        const m = /^([^:]*?):(\s|$)/.exec(text);
        if (!m)
            return undefined;
        key = m[1].trim();
        if (!key || /^[\[{&*!|>%@`]/.test(key))
            return undefined;
        after = text.slice(m[1].length);
    }
    return [key, after.slice(1).trim()];
}
function findQuoteEnd(s, start) {
    const q = s[start];
    for (let i = start + 1; i < s.length; i++) {
        if (q === '"' && s[i] === "\\") {
            i++;
            continue;
        }
        if (s[i] === q) {
            if (q === "'" && s[i + 1] === "'") {
                i++;
                continue;
            }
            return i;
        }
    }
    return -1;
}
function parseQuoted(s, no) {
    if (s.startsWith('"')) {
        try {
            return JSON.parse(s);
        }
        catch {
            throw new YamlError("invalid double-quoted string", no);
        }
    }
    return s.slice(1, -1).replace(/''/g, "'");
}
function scalarOrFlow(v, no) {
    const c = v[0];
    if (c === "&" || c === "*" || c === "!")
        throw new YamlError("anchors, aliases and tags are not supported", no);
    if (c === "|" || c === ">")
        throw new YamlError("block scalars (| and >) are not supported", no);
    if (c === "{") {
        if (v === "{}")
            return {};
        throw new YamlError("flow mappings ({...}) are not supported; use an indented block", no);
    }
    if (c === "[") {
        if (!v.endsWith("]"))
            throw new YamlError("unterminated flow sequence", no);
        const inner = v.slice(1, -1).trim();
        if (!inner)
            return [];
        const items = [];
        let i = 0;
        while (i < inner.length) {
            while (inner[i] === " ")
                i++;
            let tok;
            if (inner[i] === '"' || inner[i] === "'") {
                const end = findQuoteEnd(inner, i);
                if (end < 0)
                    throw new YamlError("unterminated string in flow sequence", no);
                tok = inner.slice(i, end + 1);
                i = end + 1;
            }
            else {
                const end = inner.indexOf(",", i);
                tok = (end < 0 ? inner.slice(i) : inner.slice(i, end)).trim();
                i = end < 0 ? inner.length : end;
            }
            if (/^[\[{]/.test(tok))
                throw new YamlError("nested flow collections are not supported", no);
            items.push(scalar(tok.trim(), no));
            while (inner[i] === " ")
                i++;
            if (i < inner.length) {
                if (inner[i] !== ",")
                    throw new YamlError("expected ',' in flow sequence", no);
                i++;
            }
        }
        return items;
    }
    return scalar(v, no);
}
function scalar(v, no) {
    if (v.startsWith('"') || v.startsWith("'")) {
        const end = findQuoteEnd(v, 0);
        if (end !== v.length - 1)
            throw new YamlError("unexpected characters after quoted string", no);
        return parseQuoted(v, no);
    }
    if (v === "~" || v === "null" || v === "Null" || v === "NULL")
        return null;
    if (/^(true|True|TRUE)$/.test(v))
        return true;
    if (/^(false|False|FALSE)$/.test(v))
        return false;
    if (/^[-+]?\d+$/.test(v) && v.length < 16)
        return Number(v);
    return v;
}
