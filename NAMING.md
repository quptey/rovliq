# Naming

## Decision (2026-11-30): ROVLIQ

The project was renamed from **trustdiff** to **ROVLIQ** in 0.2.1.

| Item | Value |
|---|---|
| Brand | ROVLIQ |
| GitHub repository | `quptey/rovliq` (renamed from `quptey/trustdiff`; history, tags and releases kept) |
| GitHub Action | `uses: quptey/rovliq@v0` |
| CLI | `rovliq` (alias `trustdiff` kept for compatibility) |
| npm package | [`@quptey/rovliq`](https://www.npmjs.com/package/@quptey/rovliq) — published (0.2.1) |

## Availability checks (2026-11-30, public npm registry and GitHub REST API, unauthenticated)

| Name | Result |
|---|---|
| npm `rovliq` | free (404) |
| npm `@quptey/rovliq` | free (404); publishing needs an npm user/org `quptey` |
| GitHub `quptey/rovliq` | free (404) before the rename |
| GitHub repositories named "rovliq" | 0 results |

These checks only show that the npm and GitHub names were unused. They are **not** a trademark search; no claim is made that the name is legally free. Domains and social handles were not checked.

The alternative considered, "Agent Surface Diff" (`agent-surface-diff`), was also free on npm and GitHub but sits close to existing "agent surface" / "permission diff" terminology; the founder chose ROVLIQ.

## Why trustdiff was dropped (checked 2026-11-29)

- npm `trustdiff` belongs to an unrelated project (`github.com/nikhilcybrosys/trustdiff`, "flag trust changes in lockfile diffs"). `npx trustdiff` runs that package, not this tool.
- Several other GitHub repositories named trustdiff exist in the same security / supply-chain space (`vahapogut/trustdiff`, `duliangkuan/trustdiff`, `zaid20091-art/trustdiff`, …).

## What still uses the old name, on purpose

- The `trustdiff` binary alias, `.trustdiff.*` policy files and the `<!-- trustdiff-report -->` comment marker are still recognised so existing users are not broken.
- SARIF `partialFingerprints` key `trustdiff/v1` (changing it would reset code-scanning alerts).
- Historical documents (CHANGELOG entries before 0.2.1, BUILD_LOG.md, AUDIT_REPORT.md) and the v0.2.0 release keep the name they were written with.
