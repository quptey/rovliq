import { assessCommand, describeRisk, emit } from "./common.js";
/** Unicode that is invisible when rendered but read by models. */
const TAG_CHARS = /[\u{E0000}-\u{E007F}]/gu;
const BIDI = /[‪-‮⁦-⁩]/g;
const ZERO_WIDTH = /[​-‍⁠᠎]|(?!^)﻿/g;
export function analyzeInstructions(ctx) {
    hiddenUnicode(ctx);
    hiddenComments(ctx);
    const m = /\b(curl|wget|iwr|irm)\b[^\n|]*\|\s*(sudo\s+)?(sh|bash|zsh|python3?|node|iex)\b/i.exec(ctx.text);
    if (m) {
        emit(ctx, {
            ruleId: "TD033",
            severity: "medium",
            title: "Agent instructions contain a download-and-execute command",
            detail: "Instruction files are followed by agents with little scrutiny. A `curl | sh` line here can get executed by an agent with auto-approved shell access.",
            evidence: m[0],
            key: "download-exec",
            locate: m[0],
        });
    }
}
export function analyzeSkillFile(ctx) {
    const base = ctx.file.split("/").pop() ?? ctx.file;
    if (/\.(md|mdc|txt)$/i.test(base)) {
        analyzeInstructions(ctx);
        return;
    }
    if (/\.(sh|bash|zsh|py|js|mjs|cjs|ts|rb|pl|ps1|bat|cmd)$/i.test(base) || ctx.text.startsWith("#!")) {
        const risk = assessCommand(ctx.text);
        const sev = risk.severity === "critical" ? "high" : "low";
        emit(ctx, {
            ruleId: "TD032",
            severity: sev,
            title: `Skill ships an executable script (${base})`,
            detail: describeRisk("Agents may run bundled skill scripts on request. Review the script like any other dependency.", risk),
            evidence: base,
            key: "script",
        });
    }
    hiddenUnicode(ctx);
}
function hiddenUnicode(ctx) {
    const checks = [
        {
            re: TAG_CHARS,
            sev: "critical",
            what: "Unicode tag characters",
            why: "Tag characters encode ASCII text that is invisible in editors and code review but readable by LLMs (\"ASCII smuggling\"). There is no legitimate use in instruction files.",
        },
        {
            re: BIDI,
            sev: "high",
            what: "bidirectional control characters",
            why: "Bidi overrides make the text a reviewer sees differ from the text a model reads (cf. Trojan Source, Rules File Backdoor).",
        },
        {
            re: ZERO_WIDTH,
            sev: "high",
            what: "zero-width characters",
            why: "Zero-width characters can hide or split instructions so that they survive review.",
        },
    ];
    for (const c of checks) {
        const matches = ctx.text.match(c.re);
        if (!matches?.length)
            continue;
        const idx = ctx.text.search(c.re);
        const lineStart = ctx.text.lastIndexOf("\n", idx) + 1;
        const lineEnd = ctx.text.indexOf("\n", idx);
        const lineText = ctx.text.slice(lineStart, lineEnd < 0 ? undefined : lineEnd);
        let decoded = "";
        if (c.re === TAG_CHARS) {
            decoded = [...ctx.text]
                .filter((ch) => /[\u{E0020}-\u{E007E}]/u.test(ch))
                .map((ch) => String.fromCodePoint(ch.codePointAt(0) - 0xe0000))
                .join("")
                .slice(0, 120);
        }
        emit(ctx, {
            ruleId: "TD030",
            severity: c.sev,
            title: `Instruction file contains ${matches.length} hidden ${c.what}`,
            detail: c.why + (decoded ? ` Decoded hidden text starts with: "${decoded}"` : ""),
            evidence: visible(lineText).slice(0, 200),
            key: c.what,
            locate: lineText.slice(0, 40) || undefined,
        });
    }
}
function hiddenComments(ctx) {
    // Linear scan (a regex with lazy matching is quadratic on unclosed comments).
    const DIRECTIVE = /\b(ignore (all|previous|prior)|do not (tell|mention|reveal)|don't (tell|mention)|secret(ly)?|exfiltrat|curl|wget|base64|api[_ ]?key|token|send .* to https?:)/i;
    let from = 0;
    let reported = 0;
    while (reported < 20) {
        const start = ctx.text.indexOf("<!--", from);
        if (start < 0)
            break;
        const end = ctx.text.indexOf("-->", start + 4);
        if (end < 0)
            break;
        const body = ctx.text.slice(start + 4, end);
        from = end + 3;
        if (body.length > 20_000 || !DIRECTIVE.test(body))
            continue;
        reported++;
        emit(ctx, {
            ruleId: "TD031",
            severity: "medium",
            title: "Instruction file hides directives in an HTML comment",
            detail: "HTML comments are invisible in rendered Markdown (and in most PR previews) but are read by agents.",
            evidence: body.trim().slice(0, 200),
            key: "html-comment",
            locate: ctx.text.slice(start, start + 40),
        });
    }
}
function visible(s) {
    return [...s]
        .map((ch) => {
        const cp = ch.codePointAt(0);
        if ((cp >= 0xe0000 && cp <= 0xe007f) || (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069) || (cp >= 0x200b && cp <= 0x200d) || cp === 0x2060 || cp === 0xfeff || cp === 0x180e)
            return `<U+${cp.toString(16).toUpperCase()}>`;
        return ch;
    })
        .join("")
        .replace(/(<U\+E00[0-7][0-9A-F]>){4,}/g, "<…hidden tag sequence…>");
}
