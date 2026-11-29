// Project lint: security invariants of the codebase plus basic hygiene.
// trustdiff analyses untrusted repositories, so these are enforced, not suggested.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const problems = [];
const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const rel = (f) => f.split("\\").join("/");
const src = walk("src").filter((f) => f.endsWith(".ts"));
const text = [...src, ...walk("test"), ...walk("scripts"), "action.yml", "README.md"].filter((f) => /\.(ts|mjs|md|yml|json)$/.test(f));

for (const f of text) {
  const t = readFileSync(f, "utf8");
  if (t.includes("\u0000")) problems.push(`${rel(f)}: contains a NUL byte`);
  if (t.includes("\r\n")) problems.push(`${rel(f)}: uses CRLF line endings`);
}

for (const f of src) {
  const t = readFileSync(f, "utf8");
  const r = rel(f);
  const code = t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const bad = (msg) => problems.push(`${r}: ${msg}`);
  if (/\beval\s*\(|new Function\s*\(/.test(code)) bad("uses eval / new Function");
  if (/from\s+["']node:child_process["']/.test(code) && r !== "src/sources.ts") bad("only src/sources.ts may spawn processes (git)");
  if (/(^|[^.\w])(exec|execSync|spawn|spawnSync)\s*\(/m.test(code)) bad("use execFileSync with an argument array (no shell)");
  if (/shell\s*:\s*true/.test(code)) bad("shell: true is forbidden");
  if (/(^|[^.\w])fetch\s*\(|\bf\(\s*`\$\{base\}/.test(code) && r !== "src/github.ts") bad("network access is only allowed in src/github.ts (PR comments)");
  if (/from\s+["']node:(http|https|net|dgram|tls)["']/.test(code)) bad("no raw network modules");
  if (/console\.log\(/.test(code) && r !== "src/action.ts") bad("use process.stdout/stderr, not console.log");
  if (/[ \t]+$/m.test(t)) bad("trailing whitespace");
}

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
if (Object.keys(pkg.dependencies ?? {}).length) problems.push("package.json: runtime dependencies are not allowed (the Action runs dist/ directly)");

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`lint: ${src.length} source files and ${text.length} text files OK`);
