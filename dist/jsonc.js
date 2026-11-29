/**
 * Minimal JSONC reader: strips // and /* *\/ comments and trailing commas,
 * then uses JSON.parse. VS Code and several agents accept JSONC.
 * Returns undefined (never throws) when the text is not valid.
 */
export function parseJsonc(text) {
    const stripped = stripTrailingCommas(stripComments(text.replace(/^﻿/, "")));
    if (stripped.trim() === "")
        return undefined;
    try {
        return JSON.parse(stripped);
    }
    catch {
        return undefined;
    }
}
function stripComments(text) {
    let out = "";
    let i = 0;
    let inString = false;
    while (i < text.length) {
        const ch = text[i];
        const next = text[i + 1];
        if (inString) {
            out += ch;
            if (ch === "\\") {
                out += next ?? "";
                i += 2;
                continue;
            }
            if (ch === '"')
                inString = false;
            i++;
            continue;
        }
        if (ch === '"') {
            inString = true;
            out += ch;
            i++;
            continue;
        }
        if (ch === "/" && next === "/") {
            while (i < text.length && text[i] !== "\n")
                i++;
            continue;
        }
        if (ch === "/" && next === "*") {
            i += 2;
            while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) {
                // keep newlines so line numbers stay stable
                if (text[i] === "\n")
                    out += "\n";
                i++;
            }
            i += 2;
            continue;
        }
        out += ch;
        i++;
    }
    return out;
}
function stripTrailingCommas(text) {
    let out = "";
    let inString = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (inString) {
            out += ch;
            if (ch === "\\") {
                out += text[i + 1] ?? "";
                i++;
            }
            else if (ch === '"')
                inString = false;
            continue;
        }
        if (ch === '"') {
            inString = true;
            out += ch;
            continue;
        }
        if (ch === ",") {
            let j = i + 1;
            while (j < text.length && /\s/.test(text[j]))
                j++;
            if (text[j] === "}" || text[j] === "]")
                continue;
        }
        out += ch;
    }
    return out;
}
export function isRecord(v) {
    return typeof v === "object" && v !== null && !Array.isArray(v);
}
/** 1-based line of the first occurrence of `needle`, or undefined. */
export function lineOf(text, needle) {
    if (!needle)
        return undefined;
    const idx = text.indexOf(needle);
    if (idx < 0)
        return undefined;
    let line = 1;
    for (let i = 0; i < idx; i++)
        if (text.charCodeAt(i) === 10)
            line++;
    return line;
}
