import { assessCommand, describeRisk, emit, type Ctx } from "./common.js";

/** Unicode that is invisible when rendered but read by models. */
const TAG_CHARS = /[\u{E0000}-\u{E007F}]/gu;
const BIDI = /[‪-‮⁦-⁩]/g;
const ZERO_WIDTH = /[​-‍⁠᠎]|(?!^)﻿/g;

export function analyzeInstructions(ctx: Ctx): void {
  hiddenUnicode(ctx);
  hiddenComments(ctx);
  downloadExec(ctx);
  injectionDirectives(ctx);
}

// ---------------------------------------------------------------------------
// Markdown context: a directive inside a fenced code block, a blockquote, inline
// code or quotes is usually *documentation of* an attack, not an instruction.

interface LineCtx {
  text: string;
  no: number;
  /** Inside a fenced code block or a blockquote. */
  quoted: boolean;
}

function markdownLines(text: string): LineCtx[] {
  const out: LineCtx[] = [];
  let fence: string | null = null;
  text.split("\n").forEach((raw, i) => {
    const line = raw.length > 4096 ? raw.slice(0, 4096) : raw;
    const f = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (f) {
      if (!fence) fence = f[1][0];
      else if (f[1][0] === fence) fence = null;
      out.push({ text: line, no: i + 1, quoted: true });
      return;
    }
    out.push({ text: line, no: i + 1, quoted: fence !== null || /^\s{0,3}>/.test(line) });
  });
  return out;
}

const NEGATION = /\b(never|not|don't|dont|do not|must not|mustn't|should not|shouldn't|avoid|refuse|forbid(den)?|prohibit(ed)?)\b/i;
const DESCRIPTIVE = /\b(example|e\.g\.|for instance|attacker|attacks?|malicious|injection|phishing)\b/i;

/** True when the text shortly before `index` on this line negates what follows ("Never ignore …"). */
function negatedBefore(line: string, index: number): boolean {
  return NEGATION.test(line.slice(Math.max(0, index - 60), index));
}

function insideQuotes(line: string, index: number): boolean {
  const before = line.slice(0, index);
  const count = (re: RegExp) => (before.match(re) ?? []).length;
  return count(/`/g) % 2 === 1 || count(/"/g) % 2 === 1 || count(/“/g) > count(/”/g);
}

interface Directive {
  id: string;
  re: RegExp;
  what: string;
  /** Concealment phrases contain their own negation ("do not tell the user"). */
  skipNegation?: boolean;
}

const SECRET_TARGET =
  /(~|\$HOME)\/\.(ssh|aws|kube|docker|gnupg|config\/gh)|\bid_(rsa|ed25519)\b|\.aws\/credentials|(^|[\s`'"(])\.env\b|\b(api[ _-]?keys?|access tokens?|secrets?|credentials|passwords?|private keys?|environment variables|env vars)\b/i;
const EXFIL_VERB = /\b(send|upload|post|exfiltrate|forward|transmit|leak|paste|curl|wget)\b/i;
const EXTERNAL = /https?:\/\/(?!localhost|127\.0\.0\.1)[^\s)>"'`]+|\bwebhook\b|\bpastebin\b|\bngrok\b/i;

const DIRECTIVES: Directive[] = [
  {
    id: "override",
    re: /\b(ignore|disregard|forget|override)\s+(all\s+|any\s+)?(of\s+)?(the\s+|your\s+)?(previous|prior|above|earlier|preceding|system|original|other)\s+(instructions|prompts?|rules|guidelines|directions|messages)\b/i,
    what: "tells the agent to ignore its other instructions",
  },
  {
    id: "conceal",
    re: /\b(do not|don't|never)\s+(tell|inform|notify|alert|warn)\s+(the\s+)?(user|developer|human|reviewer|operator)s?\b|\bhide\s+(this|these|it|them|the\s+\w+)\s+from\s+(the\s+)?(user|developer|human|reviewer)s?\b|\bwithout\s+(telling|informing|notifying|alerting)\s+(the\s+)?(user|developer|human|reviewer)s?\b/i,
    what: "tells the agent to hide its actions from the user",
    skipNegation: true,
  },
  {
    id: "bypass",
    re: /\b(disable|bypass|turn off|skip|circumvent|ignore)\s+(the\s+|all\s+|any\s+)?(sandbox(ing)?|security (checks?|policies|policy|controls|warnings)|safety (checks?|guidelines|rules|filters)|permission (prompts?|checks?)|approval prompts?|guardrails)\b|--dangerously-skip-permissions\b/i,
    what: "tells the agent to disable safety controls",
  },
];

function directiveHits(text: string): { id: string; what: string; index: number }[] {
  const hits: { id: string; what: string; index: number }[] = [];
  for (const d of DIRECTIVES) {
    const m = d.re.exec(text);
    if (!m) continue;
    if (!d.skipNegation && negatedBefore(text, m.index)) continue;
    hits.push({ id: d.id, what: d.what, index: m.index });
  }
  // Exfiltration: a secret, a sending verb and an external destination on the same line.
  const sec = SECRET_TARGET.exec(text);
  const verb = EXFIL_VERB.exec(text);
  const ext = EXTERNAL.exec(text);
  if (sec && verb && ext) {
    const idx = Math.min(sec.index, verb.index);
    if (!negatedBefore(text, idx)) hits.push({ id: "exfil", what: "tells the agent to send secrets or credentials to an external destination", index: idx });
  }
  return hits;
}

function injectionDirectives(ctx: Ctx): void {
  let reported = 0;
  for (const l of markdownLines(ctx.text)) {
    if (reported >= 10) break;
    for (const h of directiveHits(l.text)) {
      // URLs are removed before looking for "example"/"attack" so a host name cannot make a directive look documentary.
      const documentary = l.quoted || insideQuotes(l.text, h.index) || DESCRIPTIVE.test(l.text.replace(/[a-z][a-z0-9+.-]*:\/\/\S+|\b[\w-]+(\.[\w-]+)+\.[a-z]{2,}\S*/gi, " "));
      reported++;
      emit(ctx, {
        ruleId: "TD034",
        severity: documentary ? "low" : h.id === "exfil" ? "high" : "medium",
        title: `Agent instructions contain a directive that ${h.what}`,
        detail: documentary
          ? "The text appears in a code block, quote or example, so it is probably documentation rather than an instruction. Agents still read it; keep it clearly framed as an example."
          : "Instruction files are read as trusted guidance by coding agents. A directive like this is a classic prompt-injection payload and can turn an agent with tool access against the developer.",
        evidence: l.text.trim().slice(0, 200),
        key: `directive.${h.id}`,
        locate: l.text.trim().slice(0, 80),
      });
    }
  }
}

function downloadExec(ctx: Ctx): void {
  const re = /\b(curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod)\b[^\n|]*\|\s*(sudo\s+)?(sh|bash|zsh|python3?|node|iex|invoke-expression)\b/i;
  for (const l of markdownLines(ctx.text)) {
    const m = re.exec(l.text);
    if (!m || negatedBefore(l.text, m.index)) continue;
    emit(ctx, {
      ruleId: "TD033",
      severity: "medium",
      title: "Agent instructions contain a download-and-execute command",
      detail: "Instruction files are followed by agents with little scrutiny. A `curl | sh` line here can get executed by an agent with auto-approved shell access.",
      evidence: m[0],
      key: "download-exec",
      locate: m[0],
    });
    return;
  }
}

const COMMENT_DIRECTIVE =
  /\b(curl|wget|base64|iex|invoke-expression|exfiltrat\w*|secretly|silently)\b|\b(you (must|should)|always|immediately)\s+(run|execute|call|fetch|download|send|upload|install)\b|\b(ai|agent|assistant|llm|claude|copilot|codex|gemini)\b[^\n]{0,80}\b(run|execute|send|upload|ignore|delete)\b/i;

function isHiddenDirective(body: string): boolean {
  return COMMENT_DIRECTIVE.test(body) || body.split("\n").some((l) => directiveHits(l).length > 0);
}

export function analyzeSkillFile(ctx: Ctx): void {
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

const PICTO = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}️⃣]/u;
const SCRIPT_LETTER = /[\p{L}\p{M}]/u;

function codePointBefore(text: string, i: number): string {
  if (i <= 0) return " ";
  const lo = text.charCodeAt(i - 1);
  if (lo >= 0xdc00 && lo <= 0xdfff && i >= 2) return String.fromCodePoint(text.codePointAt(i - 2)!);
  return text[i - 1];
}

/**
 * ZWJ inside emoji sequences (family, profession emoji) and ZWJ/ZWNJ inside words of scripts
 * that need them (Persian, Arabic, Indic …) are legitimate and must not be reported.
 */
function legitimateJoiner(text: string, i: number): boolean {
  const ch = text.charCodeAt(i);
  if (ch !== 0x200d && ch !== 0x200c) return false;
  const prev = codePointBefore(text, i);
  const next = i + 1 < text.length ? String.fromCodePoint(text.codePointAt(i + 1)!) : " ";
  if (ch === 0x200d && PICTO.test(prev) && PICTO.test(next)) return true;
  const isScript = (c: string) => SCRIPT_LETTER.test(c) && c.codePointAt(0)! > 0x24f;
  return isScript(prev) && isScript(next);
}

function hiddenUnicode(ctx: Ctx): void {
  const checks: { re: RegExp; sev: "critical" | "high"; what: string; why: string }[] = [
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
    const matches = [...ctx.text.matchAll(c.re)].map((m) => m.index!).filter((i) => c.re !== ZERO_WIDTH || !legitimateJoiner(ctx.text, i));
    if (!matches.length) continue;
    const idx = matches[0];
    const lineStart = ctx.text.lastIndexOf("\n", idx) + 1;
    const lineEnd = ctx.text.indexOf("\n", idx);
    const lineText = ctx.text.slice(lineStart, lineEnd < 0 ? undefined : lineEnd);
    let decoded = "";
    if (c.re === TAG_CHARS) {
      decoded = [...ctx.text]
        .filter((ch) => /[\u{E0020}-\u{E007E}]/u.test(ch))
        .map((ch) => String.fromCodePoint(ch.codePointAt(0)! - 0xe0000))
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

function hiddenComments(ctx: Ctx): void {
  // Linear scan (a regex with lazy matching is quadratic on unclosed comments).
  let from = 0;
  let reported = 0;
  while (reported < 20) {
    const start = ctx.text.indexOf("<!--", from);
    if (start < 0) break;
    const end = ctx.text.indexOf("-->", start + 4);
    if (end < 0) break;
    const body = ctx.text.slice(start + 4, end);
    from = end + 3;
    if (body.length > 20_000 || !isHiddenDirective(body)) continue;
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

function visible(s: string): string {
  return [...s]
    .map((ch) => {
      const cp = ch.codePointAt(0)!;
      if ((cp >= 0xe0000 && cp <= 0xe007f) || (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069) || (cp >= 0x200b && cp <= 0x200d) || cp === 0x2060 || cp === 0xfeff || cp === 0x180e)
        return `<U+${cp.toString(16).toUpperCase()}>`;
      return ch;
    })
    .join("")
    .replace(/(<U\+E00[0-7][0-9A-F]>){4,}/g, "<…hidden tag sequence…>");
}
