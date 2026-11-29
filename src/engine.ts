import { analyzeFile } from "./analyzers/index.js";
import { emit, type Ctx } from "./analyzers/common.js";
import { CONFIG_FILE, isIgnored, parseConfig } from "./config.js";
import { collectSurface } from "./surface.js";
import type { DiffResult, FileSource, Finding, ScanResult, SurfaceFile, TrustdiffConfig } from "./types.js";
import { SEVERITY_ORDER } from "./types.js";

export function loadConfig(source: FileSource): TrustdiffConfig {
  return parseConfig(source.read(CONFIG_FILE));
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

export function sortFindings(f: Finding[]): Finding[] {
  return [...f].sort(
    (a, b) => SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity] || a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0),
  );
}

/** Scan a single tree: every risky item currently present. */
export function scan(source: FileSource, config: TrustdiffConfig = loadConfig(source)): ScanResult {
  const surface = collectSurface(source);
  const all = analyzeAll(surface, config);
  const kept = all.filter((f) => !isIgnored(f, config));
  return {
    source: source.label,
    surface: surface.map(({ path, kind, agent }) => ({ path, kind, agent })),
    findings: sortFindings(kept),
    ignored: all.length - kept.length,
  };
}

/**
 * Compare two trees and report only what `head` adds to the agent execution surface.
 *
 * Security note: the policy (.trustdiff.json) is always read from `base`, so a pull request
 * cannot silence its own findings. A change to the policy file is itself reported.
 */
export function diff(base: FileSource, head: FileSource, config: TrustdiffConfig = loadConfig(base)): DiffResult {
  const baseSurface = collectSurface(base);
  const headSurface = collectSurface(head);
  const baseMap = new Map(baseSurface.map((f) => [f.path, f]));
  const headMap = new Map(headSurface.map((f) => [f.path, f]));

  const changedSurface: DiffResult["changedSurface"] = [];
  for (const f of headSurface) {
    const b = baseMap.get(f.path);
    if (!b) changedSurface.push({ path: f.path, kind: f.kind, agent: f.agent, change: "added" });
    else if (b.content !== f.content) changedSurface.push({ path: f.path, kind: f.kind, agent: f.agent, change: "modified" });
  }
  for (const f of baseSurface) {
    if (!headMap.has(f.path)) changedSurface.push({ path: f.path, kind: f.kind, agent: f.agent, change: "deleted" });
  }
  changedSurface.sort((a, b) => a.path.localeCompare(b.path));

  // Only analyse files that changed; unchanged files cannot introduce findings.
  const changedPaths = new Set(changedSurface.map((c) => c.path));
  const baseFindings = analyzeAll(baseSurface.filter((f) => changedPaths.has(f.path)), config);
  const headFindings = analyzeAll(headSurface.filter((f) => changedPaths.has(f.path)), config);

  const policyChange = changedSurface.find((c) => c.kind === "trustdiff-config");
  if (policyChange) {
    const ctx: Ctx = { file: policyChange.path, agent: "trustdiff", text: headMap.get(policyChange.path)?.content ?? "", config, out: [] };
    emit(ctx, {
      ruleId: "TD040",
      severity: "high",
      title: `trustdiff policy file ${policyChange.change}`,
      detail: "Changes to .trustdiff.json (ignores, allowHosts, failOn) take effect only after merge and must be reviewed by a code owner. This PR was evaluated with the base branch policy.",
      evidence: policyChange.change,
      key: "policy",
    });
    headFindings.push(...ctx.out);
  }

  const baseFps = new Set(baseFindings.map((f) => f.fingerprint));
  const headFps = new Set(headFindings.map((f) => f.fingerprint));
  const introducedAll = headFindings.filter((f) => !baseFps.has(f.fingerprint));
  const introduced = introducedAll.filter((f) => f.ruleId === "TD040" || !isIgnored(f, config));
  const resolved = baseFindings.filter((f) => !headFps.has(f.fingerprint));

  return {
    base: base.label,
    head: head.label,
    changedSurface,
    introduced: sortFindings(introduced),
    resolved: sortFindings(resolved),
    ignored: introducedAll.length - introduced.length,
  };
}

export function exceedsThreshold(findings: Finding[], failOn: TrustdiffConfig["failOn"]): boolean {
  return findings.some((f) => SEVERITY_ORDER[f.severity] >= SEVERITY_ORDER[failOn]);
}
