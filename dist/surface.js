const INSTRUCTION_BASENAMES = new Set([
    "CLAUDE.md",
    "CLAUDE.local.md",
    "AGENTS.md",
    "AGENTS.override.md",
    "GEMINI.md",
    ".cursorrules",
    ".windsurfrules",
    ".clinerules",
]);
const MATCHERS = [
    { kind: "trustdiff-config", agent: "trustdiff", test: (p) => p === ".trustdiff.json" || p === ".trustdiff.yml" || p === ".trustdiff.yaml" },
    {
        kind: "claude-settings",
        agent: "claude-code",
        test: (p) => /(^|\/)\.claude\/settings(\.local)?\.json$/.test(p),
    },
    { kind: "gemini-settings", agent: "gemini-cli", test: (p) => /(^|\/)\.gemini\/settings\.json$/.test(p) },
    {
        kind: "mcp-config",
        agent: "generic-mcp",
        test: (p) => /(^|\/)(\.mcp\.json|\.cursor\/mcp\.json|\.vscode\/mcp\.json|\.roo\/mcp\.json|\.kiro\/settings\/mcp\.json)$/.test(p),
    },
    { kind: "codex-config", agent: "codex", test: (p) => /(^|\/)\.codex\/config\.toml$/.test(p) },
    { kind: "vscode-tasks", agent: "vscode-copilot", test: (p) => /(^|\/)\.vscode\/tasks\.json$/.test(p) },
    {
        kind: "vscode-settings",
        agent: "vscode-copilot",
        test: (p) => /(^|\/)\.vscode\/settings\.json$/.test(p) || p.endsWith(".code-workspace"),
    },
    { kind: "cursor-environment", agent: "cursor", test: (p) => /(^|\/)\.cursor\/environment\.json$/.test(p) },
    { kind: "cursor-hooks", agent: "cursor", test: (p) => /(^|\/)\.cursor\/hooks\.json$/.test(p) },
    {
        kind: "skill-file",
        agent: "any-agent",
        test: (p) => /(^|\/)\.(claude|agents|cursor|codex|gemini|github)\/skills\/.+/.test(p),
    },
    {
        kind: "instructions",
        agent: "any-agent",
        test: (p, base) => INSTRUCTION_BASENAMES.has(base) ||
            /(^|\/)\.cursor\/rules\/.+\.mdc?$/.test(p) ||
            /(^|\/)\.github\/copilot-instructions\.md$/.test(p) ||
            /(^|\/)\.github\/(instructions|prompts|chatmodes|agents)\/.+\.md$/.test(p) ||
            /(^|\/)\.claude\/(commands|agents)\/.+\.md$/.test(p) ||
            /(^|\/)\.windsurf\/rules\/.+\.md$/.test(p) ||
            /(^|\/)\.clinerules\/.+\.(md|txt)$/.test(p) ||
            /(^|\/)\.roo\/rules(-[a-z0-9-]+)?\/.+\.(md|txt)$/.test(p) ||
            /(^|\/)\.kiro\/steering\/.+\.md$/.test(p) ||
            /(^|\/)\.gemini\/commands\/.+\.toml$/.test(p),
    },
];
const SKIP_DIRS = /(^|\/)(node_modules|\.git|dist|build|vendor|\.venv|venv|__pycache__|target|\.next|coverage)(\/|$)/;
export function classify(path) {
    if (SKIP_DIRS.test(path))
        return undefined;
    const base = path.split("/").pop() ?? path;
    for (const m of MATCHERS) {
        if (m.test(path, base))
            return { kind: m.kind, agent: m.agent };
    }
    return undefined;
}
/** Agent config larger than this is not parsed (and is reported instead of silently skipped). */
export const MAX_FILE_BYTES = 1024 * 1024;
function resolveLink(path, target) {
    if (target.startsWith("/") || /^[A-Za-z]:/.test(target) || target.startsWith("\\"))
        return undefined;
    const parts = path.split("/").slice(0, -1);
    for (const seg of target.replace(/\\/g, "/").split("/")) {
        if (seg === "" || seg === ".")
            continue;
        if (seg === "..") {
            if (!parts.length)
                return undefined;
            parts.pop();
        }
        else
            parts.push(seg);
    }
    return parts.join("/");
}
export function collectSurface(source) {
    const out = [];
    const paths = source.listFiles();
    // Batch-load candidate files when the source supports it (git revisions).
    const pre = source.prefetch;
    if (pre)
        pre.call(source, paths.filter((p) => classify(p) !== undefined));
    for (const path of paths) {
        const c = classify(path);
        if (!c)
            continue;
        const info = source.info?.(path);
        const file = { path, kind: c.kind, agent: c.agent, content: "" };
        if (info?.symlinkTo !== undefined) {
            // Agents follow symlinks, so the target's content is what matters.
            const target = info.symlinkTo.trim();
            file.symlinkTo = target;
            const resolved = resolveLink(path, target);
            const tInfo = resolved !== undefined ? source.info?.(resolved) : undefined;
            if (resolved === undefined) {
                file.content = `\u0000symlink:${target}`;
                file.skipped = { reason: `is a symbolic link to ${target}, outside the repository; its content cannot be reviewed`, severity: "high" };
            }
            else if (tInfo?.symlinkTo !== undefined) {
                file.content = `\u0000symlink:${target}`;
                file.skipped = { reason: `is a chain of symbolic links (${target}); not followed`, severity: "medium" };
            }
            else {
                const content = source.read(resolved);
                if (content === undefined) {
                    file.content = `\u0000symlink:${target}`;
                    file.skipped = { reason: `is a symbolic link to ${target}, which does not exist`, severity: "low" };
                }
                else
                    file.content = content;
            }
            if (!file.skipped && (tInfo?.size ?? 0) > MAX_FILE_BYTES) {
                file.content = `\u0000oversize:${tInfo.size}`;
                file.skipped = { reason: `points to a file larger than ${MAX_FILE_BYTES / 1024 / 1024} MB, which was not analysed`, severity: "high" };
            }
            if (!file.skipped && file.kind === "skill-file" && file.content.slice(0, 8192).includes("\u0000"))
                continue;
            out.push(file);
            continue;
        }
        if (info?.size !== undefined && info.size > MAX_FILE_BYTES) {
            file.content = `\u0000oversize:${info.size}`;
            file.skipped = { reason: `is ${(info.size / 1024 / 1024).toFixed(1)} MB, larger than the ${MAX_FILE_BYTES / 1024 / 1024} MB analysis limit; agents will still load it`, severity: "high" };
            out.push(file);
            continue;
        }
        const content = source.read(path);
        if (content === undefined)
            continue;
        if (content.length > MAX_FILE_BYTES) {
            file.content = `\u0000oversize:${content.length}`;
            file.skipped = { reason: `is larger than the ${MAX_FILE_BYTES / 1024 / 1024} MB analysis limit; agents will still load it`, severity: "high" };
            out.push(file);
            continue;
        }
        if (content.slice(0, 8192).includes("\u0000")) {
            // Compiled tools or images inside a skill folder are normal; binary agent config is not.
            if (c.kind === "skill-file")
                continue;
            file.content = content;
            file.skipped = { reason: "contains binary (NUL) bytes and was not analysed", severity: "medium" };
            out.push(file);
            continue;
        }
        file.content = content;
        out.push(file);
    }
    out.sort((a, b) => a.path.localeCompare(b.path));
    return out;
}
