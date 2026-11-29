// Runs every `trustdiff …` command that appears in a ```bash block of the README and docs/
// against a real temporary repository, and fails if any of them is a usage error (exit 2).
// Commands that need placeholders (<ref>, $VARS, path/to, other tags) are listed as skipped.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const CLI = resolve("dist/cli.js");
const files = ["README.md", ...readdirSync("docs").filter((f) => f.endsWith(".md")).map((f) => `docs/${f}`)];

const commands = [];
for (const f of files) {
  const text = readFileSync(f, "utf8");
  for (const m of text.matchAll(/```bash\n([\s\S]*?)```/g)) {
    for (const raw of m[1].split("\n")) {
      const line = raw.replace(/\s+#.*$/, "").trim();
      const m2 = /^(?:npx --yes github:quptey\/trustdiff(?:#\S+)?|trustdiff|node dist\/cli\.js)\s*(.*)$/.exec(line);
      if (m2) commands.push({ file: f, line, args: m2[1] });
    }
  }
}

const dir = mkdtempSync(join(tmpdir(), "trustdiff-docs-"));
const g = (...a) => execFileSync("git", a, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const put = (p, c) => {
  mkdirSync(dirname(join(dir, p)), { recursive: true });
  writeFileSync(join(dir, p), c);
};
let failed = 0;
try {
  g("init", "-q", "-b", "main");
  g("config", "user.email", "d@example.com");
  g("config", "user.name", "d");
  g("config", "commit.gpgsign", "false");
  put("README.md", "x\n");
  g("add", "-A");
  g("commit", "-qm", "base");
  g("remote", "add", "origin", dir);
  g("fetch", "-q", "origin");
  g("checkout", "-qb", "feature");
  put(".mcp.json", JSON.stringify({ mcpServers: { d: { command: "npx", args: ["-y", "docs-mcp"] } } }));
  g("add", "-A");
  g("commit", "-qm", "feature");
  for (const c of commands) {
    if (/[<$]|path\/to|v1\.[23]\.0|--repo/.test(c.args)) {
      console.log(`skip  ${c.file}: ${c.line}`);
      continue;
    }
    const args = c.args.split(/\s+/).filter(Boolean);
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1", GITHUB_BASE_REF: "" } });
    const ok = r.status === 0 || r.status === 1;
    if (!ok) failed++;
    console.log(`${ok ? "ok  " : "FAIL"}  ${c.file}: ${c.line}  (exit ${r.status})${ok ? "" : "\n      " + r.stderr.trim()}`);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(`${commands.length} documented commands, ${failed} failed`);
process.exit(failed ? 1 : 0);
