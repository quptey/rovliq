import { analyzeFile } from "./analyzers/index.js";
import { analyzePair } from "./analyzers/pair.js";
import { emit, type Ctx } from "./analyzers/common.js";
import { loadConfigFrom, suppressionReason } from "./config.js";
import { collectSurface } from "./surface.js";
import type { ChangedSurface, DiffResult, FileSource, Finding, ScanResult, Summary, Suppressed, SurfaceFile, TrustdiffConfig } from "./types.js";
import { SEVERITY_ORDER } from "./types.js";
import { VERSION } from "./version.js";

const TOOL = { name: "trustdiff" as const, version: VERSION };

/** Loads the policy from the source's root (.trustdiff.yml, .trustdiff.yaml or .trustdiff.json). */
export function loadConfig(source: FileSource, explicitPath?: string): TrustdiffConfig {
  return loadConfigFrom(source, explicitPath);
}

function analyzeAll(surface: SurfaceFile[], config: TrustdiffConfig): Finding[] {
  const out: Finding[] = [];
  for (const f of surface) out.push(...analyzeFile(f, config));
  return dedupe(out);
}

function dedupe(findings: Finding[]): Finding[] {
  const seen = new Set<string>();
  return findings.filter((f) => (seen.has(f.fingerprint) ? false : (seen.add(f.fingerprint), true)));
}

/** Applies per-rule severity overrides from the policy. */
function applyOverrides(findings: Finding[], config: TrustdiffConfig): Finding[] {
  return findings.map((f) => {
    const sev = config.rules[f.ruleId]?.severity;
    return sev && sev !== f.severity ? { ...f, severity: sev } : f;
  });
}

function partition(findings: Finding[], config: TrustdiffConfig): { kept: Finding[]; suppressed: Suppressed[] } {
  const kept: Finding[] = [];
  const suppressed: Suppressed[] = [];
  for (const f of findings) {
    const reason = suppressionReason(f, config);
    if (reason) suppressed.push({ finding: f, reason });
    else kept.push(f);
  }
  return { kept, suppressed };
}

export function sortFindings(f: Finding[]): Finding[] {
  return [...f].sort(
    (a, b) =>
      SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity] ||
      a.file.localeCompare(b.file) ||
      (a.line ?? Number.MAX_SAFE_INTEGER) - (b.line ?? Number.MAX_SAFE_INTEGER) ||
      a.ruleId.localeCompare(b.ruleId),
  );
}

export function summarize(f: Finding[]): Summary {
  const s: Summary = { critical: 0, high: 0, medium: 0, low: 0, info: 0, total: f.length };
  for (const x of f) s[x.severity]++;
  return s;
}

/** Scan a single tree: every risky item currently present. */
export function scan(source: FileSource, config: TrustdiffConfig = loadConfig(source)): ScanResult {
  const surface = collectSurface(source);
  const all = applyOverrides(analyzeAll(surface, config), config);
  const { kept, suppressed } = partition(all, config);
  const findings = sortFindings(kept);
  return {
    tool: TOOL,
    mode: "scan",
    source: source.label,
    surface: surface.map(({ path, kind, agent }) => ({ path, kind, agent })),
    findings,
    summary: summarize(findings),
    suppressed,
    ignored: suppressed.length,
    policy: { source: config.source ?? "built-in defaults", warnings: [...config.warnings] },
  };
}

const POLICY_KIND = "trustdiff-config";

/**
 * Compare two trees and report only what `head` adds to the agent execution surface.
 *
 * Security note: the policy is always read from `base`, so a pull request cannot silence
 * its own findings. A change to the policy file is itself reported (TD040).
 */
export function diff(base: FileSource, head: FileSource, config: TrustdiffConfig = loadConfig(base)): DiffResult {
  const baseSurface = collectSurface(base);
  const headSurface = collectSurface(head);
  const baseMap = new Map(baseSurface.map((f) => [f.path, f]));
  const headMap = new Map(headSurface.map((f) => [f.path, f]));

  const changed: ChangedSurface[] = [];
  const added: SurfaceFile[] = [];
  const deleted: SurfaceFile[] = [];
  for (const f of headSurface) {
    const b = baseMap.get(f.path);
    if (!b) added.push(f);
    else if (b.content !== f.content) changed.push({ path: f.path, kind: f.kind, agent: f.agent, change: "modified" });
  }
  for (const f of baseSurface) if (!headMap.has(f.path)) deleted.push(f);

  // Rename detection: identical content, same kind. Renamed files are compared against their old content.
  const renamedFrom = new Map<string, SurfaceFile>();
  for (const a of added) {
    const i = deleted.findIndex((d) => d.kind === a.kind && d.content === a.content);
    if (i >= 0) {
      renamedFrom.set(a.path, deleted[i]);
      changed.push({ path: a.path, kind: a.kind, agent: a.agent, change: "renamed", from: deleted[i].path });
      deleted.splice(i, 1);
    } else changed.push({ path: a.path, kind: a.kind, agent: a.agent, change: "added" });
  }
  for (const d of deleted) changed.push({ path: d.path, kind: d.kind, agent: d.agent, change: "deleted" });
  changed.sort((a, b) => a.path.localeCompare(b.path));

  // Only analyse files that changed; unchanged files cannot introduce findings.
  const changedHead = headSurface.filter((f) => changed.some((c) => c.path === f.path && c.change !== "deleted"));
  // Base findings are computed under the head path for renamed files so fingerprints line up.
  const baseCompare: SurfaceFile[] = [];
  for (const c of changed) {
    if (c.change === "modified" || c.change === "deleted") baseCompare.push(baseMap.get(c.path)!);
    if (c.change === "renamed") baseCompare.push({ ...renamedFrom.get(c.path)!, path: c.path });
  }
  const baseFindings = applyOverrides(analyzeAll(baseCompare, config), config);
  const headFindings = applyOverrides(analyzeAll(changedHead, config), config);

  // Restrictions removed between revisions (TD009), including deleted files.
  for (const c of changed) {
    if (c.change === "modified") headFindings.push(...applyOverrides(analyzePair(baseMap.get(c.path)!, headMap.get(c.path), config), config));
    if (c.change === "deleted") headFindings.push(...applyOverrides(analyzePair(baseMap.get(c.path)!, undefined, config), config));
  }

  // A custom policy path (--config) is not part of the surface; check it explicitly.
  const src = config.source;
  if (src && !changed.some((c) => c.path === src) && src !== "built-in defaults" && base.read(src) !== head.read(src)) {
    changed.push({ path: src, kind: POLICY_KIND, agent: "trustdiff", change: head.read(src) === undefined ? "deleted" : "modified" });
  }
  for (const policyChange of changed.filter((c) => c.kind === POLICY_KIND)) {
    const ctx: Ctx = { file: policyChange.path, agent: "trustdiff", text: headMap.get(policyChange.path)?.content ?? "", config, out: [] };
    emit(ctx, {
      ruleId: "TD040",
      severity: "high",
      title: `trustdiff policy file ${policyChange.change}`,
      detail:
        "Changes to the trustdiff policy (allowlist, rules, allowHosts, failOn) take effect only after merge and must be reviewed by a code owner. This change was evaluated with the base-branch policy.",
      evidence: policyChange.change,
      key: "policy",
    });
    headFindings.push(...ctx.out);
  }

  const baseFps = new Set(baseFindings.map((f) => f.fingerprint));
  const headFps = new Set(headFindings.map((f) => f.fingerprint));
  const introducedAll = dedupe(headFindings.filter((f) => !baseFps.has(f.fingerprint))).map((f) => annotateChange(f, baseFindings));
  const { kept, suppressed } = partition(introducedAll, config);
  const resolved = baseFindings.filter((f) => !headFps.has(f.fingerprint));
  const introduced = sortFindings(kept);

  return {
    tool: TOOL,
    mode: "diff",
    base: base.label,
    head: head.label,
    surfaceFiles: headSurface.length,
    changedSurface: changed,
    introduced,
    resolved: sortFindings(resolved),
    summary: summarize(introduced),
    suppressed,
    ignored: suppressed.length,
    policy: { source: config.source ?? "built-in defaults", warnings: [...config.warnings] },
  };
}

/** Marks a finding as "modified" when exactly one base finding of the same rule sits at the same logical key. */
function annotateChange(f: Finding, baseFindings: Finding[]): Finding {
  if (f.ruleId === "TD009" || f.ruleId === "TD040") return { ...f, change: "added" };
  const prev = baseFindings.filter((b) => b.ruleId === f.ruleId && b.file === f.file && b.key === f.key);
  if (prev.length === 1) return { ...f, change: "modified", previousEvidence: prev[0].evidence };
  // A server/hook whose rule changed (e.g. pinned → unpinned) is still a modification of an existing item.
  const sameKey = baseFindings.filter((b) => b.file === f.file && b.key === f.key && b.ruleId !== f.ruleId);
  if (sameKey.length === 1 && /^(mcpServers|servers|mcp_servers|mcp\.servers)\./.test(f.key)) return { ...f, change: "modified", previousEvidence: sameKey[0].evidence };
  return { ...f, change: "added" };
}

export function exceedsThreshold(findings: Finding[], failOn: TrustdiffConfig["failOn"]): boolean {
  if (failOn === "never") return false;
  return findings.some((f) => SEVERITY_ORDER[f.severity] >= SEVERITY_ORDER[failOn]);
}
