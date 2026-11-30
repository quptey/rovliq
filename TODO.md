# TODO (real remaining work only)

## Blocked on the founder
- [ ] Decide the name: keep `rovliq` or rename before wide launch (NAMING.md)
- [ ] npm releases from CI: bypass-2FA tokens lose direct publishing (npm, ~Jan 2027). Configure npm trusted publishing (GitHub OIDC) for `@quptey/rovliq`, or keep publishing manually with `npm stage publish` + approval
- [ ] Repo settings: enable private vulnerability reporting, Discussions; protect `main`; add topics

## After the first push
- [ ] SARIF upload to code scanning on a real repository
- [ ] Test PR from a fork — confirm the comment is skipped with a notice and the summary is present
- [ ] Tag `v0.2.0` → release workflow creates the Release and moves `v0`; update TEST_REPORT/RELEASE_REPORT with the real results

## Product (driven by feedback)
- [ ] Run ROVLIQ on ≥ 100 public repositories that ship agent config; record false positives per rule; tune defaults
- [ ] Analyse in-repo scripts referenced by hooks
- [ ] CODEOWNERS check for agent paths
- [ ] `rovliq clone <url>`; GitLab CI template; more agents (Zed, JetBrains AI, Amazon Q, Windsurf MCP)

## Validation (in parallel, by the founder personally)
- [ ] Fill the 30-contact sheet in docs/outreach.md; 15 interviews with the script in docs/business.md
- [ ] Show HN / Reddit only after ≥ 10 external users tried it and the top false positives are fixed
