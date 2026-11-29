// Performance and hostile-input tests. Budgets are generous so they hold on slow CI runners;
// they exist to catch super-linear behaviour, not to benchmark.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { assessCommand } from "../dist/analyzers/common.js";
import { analyzeFile } from "../dist/analyzers/index.js";
import { classify } from "../dist/surface.js";
import { parseConfig } from "../dist/config.js";
import { parseYaml } from "../dist/yaml.js";
import { parseJsonc } from "../dist/jsonc.js";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "dist", "cli.js");
const CFG = parseConfig(undefined);

function timed(fn) {
  const t = process.hrtime.bigint();
  const r = fn();
  return { r, ms: Number(process.hrtime.bigint() - t) / 1e6 };
}

test("hostile inputs stay linear", () => {
  const inputs = {
    "AGENTS.md": [
      "<!--".repeat(50_000),
      "ignore ".repeat(100_000),
      ("a".repeat(5000) + "\n").repeat(150),
      "```\n".repeat(30_000),
      ">".repeat(500_000),
      "curl " + "x".repeat(400_000) + " | sh",
      "\u200B".repeat(200_000),
      String.fromCodePoint(0xe0041).repeat(100_000),
    ],
    ".claude/settings.json": [
      "[".repeat(100_000),
      '{"a":' + '"\\\\'.repeat(100_000),
      JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ command: "rm -rf " + "-r ".repeat(50_000) + "/" }] }] } }),
      JSON.stringify({ permissions: { allow: Array.from({ length: 20_000 }, (_, i) => `Bash(tool${i}:*)`) } }),
    ],
    ".codex/config.toml": ['"'.repeat(200_000), "[mcp_servers.x]\nargs = [" + '"a",'.repeat(50_000) + "]\n"],
  };
  for (const [path, list] of Object.entries(inputs)) {
    for (const content of list) {
      const { ms } = timed(() => analyzeFile({ path, content, ...classify(path) }, CFG));
      assert.ok(ms < 3000, `${path} took ${ms.toFixed(0)} ms on input starting ${JSON.stringify(content.slice(0, 20))}`);
    }
  }
  for (const cmd of ["a|".repeat(200_000), "curl " + " ".repeat(300_000), "rm -" + "r".repeat(300_000), ("echo x;" + " ".repeat(4000) + "\n").repeat(6000)]) {
    const { ms } = timed(() => assessCommand(cmd));
    assert.ok(ms < 3000, `assessCommand took ${ms.toFixed(0)} ms`);
  }
  const { ms: y } = timed(() => {
    try {
      parseYaml("a:\n" + "  - b: [" + "x, ".repeat(100_000) + "y]\n");
    } catch {}
  });
  assert.ok(y < 3000, `yaml took ${y} ms`);
  const { ms: j } = timed(() => parseJsonc("/*".repeat(200_000)));
  assert.ok(j < 3000, `jsonc took ${j} ms`);
});

test("a large repository with many agent files is scanned quickly", { timeout: 240_000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), "trustdiff-perf-"));
  const g = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  try {
    g("init", "-q", "-b", "main");
    g("config", "user.email", "t@example.com");
    g("config", "user.name", "t");
    g("config", "commit.gpgsign", "false");
    // 5,000 ordinary files and 300 agent files across 100 packages.
    for (let p = 0; p < 100; p++) {
      const base = join(dir, "packages", `pkg${p}`);
      mkdirSync(join(base, "src"), { recursive: true });
      mkdirSync(join(base, ".claude", "skills", "s"), { recursive: true });
      for (let f = 0; f < 50; f++) writeFileSync(join(base, "src", `f${f}.ts`), `export const x${f} = ${f};\n`);
      writeFileSync(join(base, ".mcp.json"), JSON.stringify({ mcpServers: { db: { command: "npx", args: ["-y", `db-mcp@1.0.${p}`] } } }));
      writeFileSync(join(base, "AGENTS.md"), "# Package rules\n\nRun tests with npm test.\n".repeat(50));
      writeFileSync(join(base, ".claude", "skills", "s", "SKILL.md"), "---\nname: s\n---\nDo things.\n");
    }
    g("add", "-A");
    g("commit", "-qm", "base");
    g("checkout", "-qb", "pr");
    writeFileSync(join(dir, "packages", "pkg7", ".mcp.json"), JSON.stringify({ mcpServers: { db: { command: "npx", args: ["-y", "db-mcp"] } } }));
    g("commit", "-qam", "pr");

    const t0 = Date.now();
    const d = spawnSync(process.execPath, [CLI, "diff", "--base", "main", "--format", "json"], { cwd: dir, encoding: "utf8" });
    const diffMs = Date.now() - t0;
    assert.equal(d.status, 1, d.stderr);
    const j = JSON.parse(d.stdout);
    assert.equal(j.surfaceFiles, 300);
    assert.equal(j.introduced.length, 1);
    const t1 = Date.now();
    const s = spawnSync(process.execPath, [CLI, "scan", "--format", "json"], { cwd: dir, encoding: "utf8" });
    const scanMs = Date.now() - t1;
    assert.equal(JSON.parse(s.stdout).surface.length, 300);
    console.log(`perf: diff ${diffMs} ms, scan ${scanMs} ms (5,000 source files, 300 agent files)`);
    assert.ok(diffMs < 60_000 && scanMs < 30_000, `too slow: diff ${diffMs} ms, scan ${scanMs} ms`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
