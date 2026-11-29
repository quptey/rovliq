// Runs every test/*.test.mjs with the built-in test runner (works on Node 20+ and on Windows,
// where the shell does not expand globs).
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
const only = process.argv.slice(2);
const files = readdirSync("test")
  .filter((f) => f.endsWith(".test.mjs"))
  .filter((f) => !only.length || only.some((o) => f.includes(o)))
  .map((f) => `test/${f}`);
const r = spawnSync(process.execPath, ["--test", ...files], { stdio: "inherit" });
process.exit(r.status ?? 1);
