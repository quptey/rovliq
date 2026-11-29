# Configuration

trustdiff works without configuration. A policy file lets a team set the threshold, expected hosts, per-rule settings and reviewed exceptions.

## Where the policy comes from

| Mode | Policy is read from |
|---|---|
| `scan` | the scanned directory |
| `diff`, `scan --base`, GitHub Action | **the base revision** — never from the change being reviewed |

Lookup order: `--config <path>` / Action input `config`, else `.trustdiff.yml`, `.trustdiff.yaml`, `.trustdiff.json` at the repository root (first found; a warning lists extras). Any change to the policy file in a PR is reported as **TD040** (high) and only takes effect after merge. Protect it with CODEOWNERS.

## Schema (version 1)

```yaml
version: 1               # optional; must be 1
failOn: high             # critical | high | medium | low | info | never (alias: fail-on)
allowHosts:              # alias: allow-hosts
  - llm-gateway.internal.example.com
  - "*.corp.example.com" # subdomains of corp.example.com
rules:
  TD013:
    severity: medium     # override the severity
  TD032:
    enabled: false       # disable a rule (reported as a warning)
allowlist:
  - rule: TD010          # rule id and/or fingerprint is required
    path: ".mcp.json"    # optional glob: * within a segment, ** across segments
    fingerprint: 0123abcd0123abcd   # optional, from a report
    reason: Reviewed by @platform-team      # required
    expires: 2027-06-30  # optional, YYYY-MM-DD
```

JSON / JSONC with the same keys is accepted (`.trustdiff.json`). The legacy key `ignore` (0.1.0) still works; entries without a reason produce a warning.

## Validation

The policy is strict because a silently ignored typo could switch protection off:

- unknown top-level keys, unknown rule ids, unknown keys inside `rules.<id>` or allowlist entries → error, exit 2;
- `allowlist` entries without `rule`/`fingerprint`, or without `reason` → error;
- `allowHosts` entries that are not bare hostnames, or too broad (`*`, `*.com`) → error;
- `TD040` cannot be disabled or allowlisted;
- invalid YAML features (anchors, aliases, tags, block scalars, flow mappings, multiple documents, tabs) → error with a line number. The YAML reader supports only the subset needed here.

## Visibility

Every report shows the policy source, warnings (disabled/downgraded rules, expired entries, `failOn: never`, path-only legacy ignores) and each suppressed finding with its reason. Nothing is hidden silently.

## Expiry

An entry whose `expires` date is before today (UTC) is not applied and produces a warning, so the finding reappears in reviews.

## Example

[examples/trustdiff.yml](../examples/trustdiff.yml).
