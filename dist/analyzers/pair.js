import { isRecord, parseJsonc } from "../jsonc.js";
import { emit } from "./common.js";
/**
 * Rules that only make sense when comparing two revisions of the same file:
 * a restriction that existed in base and is gone in head (TD009).
 * `head` is undefined when the file was deleted.
 */
export function analyzePair(base, head, config) {
    const ctx = { file: head?.path ?? base.path, agent: base.agent, text: head?.content ?? "", config, out: [] };
    const b = parseJsonc(base.content);
    if (!isRecord(b))
        return [];
    let h = {};
    if (head) {
        h = parseJsonc(head.content);
        // Unparseable head is reported by TD050; do not guess what was removed.
        if (!isRecord(h))
            return [];
    }
    const hr = h;
    const deleted = head === undefined;
    const kind = base.kind;
    if (kind === "claude-settings")
        claude(ctx, b, hr, deleted);
    if (kind === "gemini-settings")
        gemini(ctx, b, hr, deleted);
    return ctx.out;
}
function strings(v) {
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").map((x) => x.trim()) : [];
}
function removed(base, head) {
    const hs = new Set(head);
    return [...new Set(base)].filter((x) => x && !hs.has(x));
}
function claude(ctx, b, h, deleted) {
    const bp = isRecord(b.permissions) ? b.permissions : {};
    const hp = isRecord(h.permissions) ? h.permissions : {};
    const why = deleted ? " (the settings file was deleted)" : "";
    for (const r of removed(strings(bp.deny), strings(hp.deny))) {
        emit(ctx, {
            ruleId: "TD009",
            severity: "high",
            title: `Claude Code deny rule removed: ${r}`,
            detail: `The agent was blocked from ${r} in the base revision and no longer is${why}. Unless another rule covers it, the action now only needs approval, or none if an allow rule matches.`,
            evidence: `permissions.deny: -${r}`,
            key: `permissions.deny.${r}`,
        });
    }
    for (const r of removed(strings(bp.ask), strings(hp.ask))) {
        emit(ctx, {
            ruleId: "TD009",
            severity: "medium",
            title: `Claude Code ask rule removed: ${r}`,
            detail: `The agent had to ask before ${r} in the base revision${why}; it may now proceed under the default mode or a matching allow rule.`,
            evidence: `permissions.ask: -${r}`,
            key: `permissions.ask.${r}`,
        });
    }
    if (bp.disableBypassPermissionsMode === "disable" && hp.disableBypassPermissionsMode !== "disable") {
        emit(ctx, {
            ruleId: "TD009",
            severity: "high",
            title: "Claude Code: the lock on bypassPermissions mode was removed",
            detail: `disableBypassPermissionsMode: "disable" prevented anyone from running the agent with all permission checks off${why}.`,
            evidence: "permissions.disableBypassPermissionsMode: -disable",
            key: "permissions.disableBypassPermissionsMode",
        });
    }
    const bs = isRecord(b.sandbox) ? b.sandbox : {};
    const hs = isRecord(h.sandbox) ? h.sandbox : {};
    if (bs.enabled === true && hs.enabled !== true) {
        emit(ctx, {
            ruleId: "TD009",
            severity: "high",
            title: "Claude Code sandbox disabled",
            detail: `The base revision ran agent shell commands in Claude Code's sandbox; this change turns it off${why}.`,
            evidence: `sandbox.enabled: true -> ${JSON.stringify(hs.enabled ?? null)}`,
            key: "sandbox.enabled",
            locate: '"sandbox"',
        });
    }
    if (hs.allowUnsandboxedCommands === true && bs.allowUnsandboxedCommands !== true && bs.enabled === true) {
        emit(ctx, {
            ruleId: "TD009",
            severity: "medium",
            title: "Claude Code sandbox now allows unsandboxed commands",
            detail: "allowUnsandboxedCommands lets the agent retry commands outside the sandbox.",
            evidence: "sandbox.allowUnsandboxedCommands: true",
            key: "sandbox.allowUnsandboxedCommands",
            locate: '"allowUnsandboxedCommands"',
        });
    }
}
function gemini(ctx, b, h, deleted) {
    const pick = (j) => [...strings(j.excludeTools), ...(isRecord(j.tools) ? strings(j.tools.exclude) : [])];
    for (const r of removed(pick(b), pick(h))) {
        emit(ctx, {
            ruleId: "TD009",
            severity: "medium",
            title: `Gemini CLI excluded tool re-enabled: ${r}`,
            detail: `The tool was excluded in the base revision${deleted ? " (the settings file was deleted)" : ""}.`,
            evidence: `excludeTools: -${r}`,
            key: `excludeTools.${r}`,
        });
    }
}
