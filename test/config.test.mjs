import { test } from "node:test";
import assert from "node:assert/strict";
import { parseYaml } from "../dist/yaml.js";
import { parseConfig, suppressionReason, loadConfigFrom, safePolicyPath } from "../dist/config.js";
import { scan } from "../dist/engine.js";

const Y = (s) => parseConfig(s, { name: ".rovliq.yml", now: new Date("2026-11-29T00:00:00Z") });

class Mem {
  constructor(files) {
    this.files = files;
    this.label = "mem";
  }
  listFiles() {
    return Object.keys(this.files);
  }
  read(p) {
    return this.files[p];
  }
}

test("yaml: the supported subset", () => {
  const doc = `# policy
version: 1
failOn: medium   # comment
allowHosts: [llm.corp.example, "*.gw.corp.example"]
rules:
  TD001:
    enabled: true
    severity: high
allowlist:
  - rule: TD013
    path: ".mcp.json"
    reason: 'Reviewed: it''s our server # not a comment'
    expires: 2027-01-30
  -
    fingerprint: abc
    reason: x
empty:
`;
  assert.deepEqual(parseYaml(doc), {
    version: 1,
    failOn: "medium",
    allowHosts: ["llm.corp.example", "*.gw.corp.example"],
    rules: { TD001: { enabled: true, severity: "high" } },
    allowlist: [
      { rule: "TD013", path: ".mcp.json", reason: "Reviewed: it's our server # not a comment", expires: "2027-01-30" },
      { fingerprint: "abc", reason: "x" },
    ],
    empty: null,
  });
  assert.deepEqual(parseYaml("list:\n- a\n- b\n"), { list: ["a", "b"] });
  assert.equal(parseYaml(""), undefined);
  assert.equal(parseYaml("# only comments\n---\n"), undefined);
  assert.deepEqual(parseYaml("\uFEFFa: 1\r\nb: true\r\n"), { a: 1, b: true });
});

test("yaml: rejects what it does not support, with line numbers", () => {
  for (const [src, re] of [
    ["a: &x 1\nb: *x", /anchors/],
    ["a: |\n  text", /block scalars/],
    ["a: {b: 1}", /flow mappings/],
    ["a: 1\n---\nb: 2", /multiple YAML documents/],
    ["a:\n\tb: 1", /tabs/],
    ["a: 1\na: 2", /line 2: duplicate key/],
    ["a:\n  b: 1\n    c: 2", /indentation/],
    ["__proto__: 1", /not allowed/],
    ["a: \"unterminated", /line 1/],
    ["just a sentence", /expected "key: value"/],
  ]) {
    assert.throws(() => parseYaml(src), re, src);
  }
  // Deep nesting is bounded.
  let deep = "";
  for (let i = 0; i < 40; i++) deep += " ".repeat(i) + "k:\n";
  assert.throws(() => parseYaml(deep), /too deep/);
});

test("config: validation errors are explicit", () => {
  for (const [src, re] of [
    ["version: 2", /version must be 1/],
    ["failon: high", /unknown key "failon"/],
    ["failOn: severe", /failOn must be/],
    ["rules:\n  TD999:\n    enabled: false", /unknown rule id/],
    ["rules:\n  TD001:\n    enabled: nope", /enabled must be true or false/],
    ["rules:\n  TD001:\n    level: high", /unknown key "level"/],
    ["allowlist:\n  - rule: TD001", /reason is required/],
    ["allowlist:\n  - path: '**'\n    reason: everything", /need a rule or a fingerprint/],
    ["allowlist:\n  - rule: TD001\n    reason: x\n    expires: tomorrow", /expires must be a date/],
    ["allowHosts: ['*']", /too broad/],
    ["allowHosts: ['https://x.example']", /bare hostname/],
    ["- a\n- b", /YAML mapping/],
  ]) {
    assert.throws(() => Y(src), re, src);
  }
  assert.throws(() => parseConfig("{ not json", { name: ".rovliq.json" }), /not a valid JSON object/);
});

test("config: allowlist reasons, expiry and rule overrides", () => {
  const cfg = Y(`allowlist:
  - rule: TD013
    path: .mcp.json
    reason: Internal MCP gateway, reviewed by security
    expires: 2027-01-30
  - rule: TD011
    reason: Old exception
    expires: 2026-01-01
rules:
  TD010:
    enabled: false
  TD021:
    severity: low
`);
  assert.equal(suppressionReason({ ruleId: "TD013", file: ".mcp.json", fingerprint: "x" }, cfg), "Internal MCP gateway, reviewed by security (expires 2027-01-30)");
  assert.equal(suppressionReason({ ruleId: "TD013", file: "other/.mcp.json", fingerprint: "x" }, cfg), undefined);
  assert.equal(suppressionReason({ ruleId: "TD011", file: ".mcp.json", fingerprint: "x" }, cfg), undefined, "expired entries are not applied");
  assert.equal(suppressionReason({ ruleId: "TD010", file: ".mcp.json", fingerprint: "x" }, cfg), "rule TD010 disabled by policy");
  assert.ok(cfg.warnings.some((w) => w.includes("expired on 2026-01-01")));
  assert.ok(cfg.warnings.some((w) => w.includes("TD010") && w.includes("disabled")));
  assert.ok(cfg.warnings.some((w) => w.includes("TD021 is downgraded")));

  // Suppressed findings are listed with their reason, severity overrides apply.
  const src = new Mem({
    ".mcp.json": JSON.stringify({ mcpServers: { gw: { url: "https://mcp.corp.example" }, local: { command: "node", args: ["s.js"] } } }),
    ".vscode/settings.json": JSON.stringify({ "chat.tools.autoApprove": true }),
  });
  const r = scan(src, cfg);
  assert.deepEqual(r.suppressed.map((s) => s.finding.ruleId).sort(), ["TD010", "TD013"]);
  assert.equal(r.findings.find((f) => f.ruleId === "TD021").severity, "low");
  assert.equal(r.ignored, 2);
});

test("config: JSON policy (legacy) still works; files are looked up in order", () => {
  const legacy = parseConfig(JSON.stringify({ failOn: "critical", ignore: [{ rule: "TD013" }], allowHosts: ["gw.corp.example"] }));
  assert.equal(legacy.failOn, "critical");
  assert.ok(legacy.warnings.some((w) => w.includes("no reason")));
  const both = loadConfigFrom(new Mem({ ".rovliq.yml": "failOn: low", ".rovliq.json": '{"failOn":"critical"}' }));
  assert.equal(both.failOn, "low");
  assert.ok(both.warnings.some((w) => w.includes("several policy files")));
  const missing = loadConfigFrom(new Mem({}), "config/trustdiff.yml");
  assert.ok(missing.warnings[0].includes("not found"));
  assert.throws(() => safePolicyPath("../outside.yml"), /relative/);
  assert.throws(() => safePolicyPath("/etc/passwd"), /relative/);
  assert.equal(safePolicyPath("./ci/.rovliq.yml"), "ci/.rovliq.yml");
});

test("rename compatibility: legacy .trustdiff.* policy files are still read; .rovliq.* wins", () => {
  const legacy = loadConfigFrom(new Mem({ ".trustdiff.yml": "failOn: critical\n" }));
  assert.equal(legacy.failOn, "critical");
  assert.equal(legacy.source, ".trustdiff.yml");
  const both = loadConfigFrom(new Mem({ ".rovliq.yml": "failOn: low\n", ".trustdiff.yml": "failOn: critical\n" }));
  assert.equal(both.failOn, "low");
  assert.equal(both.source, ".rovliq.yml");
});
