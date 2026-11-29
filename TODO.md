# TODO (real remaining work only)

## Blocked on the founder
- [ ] Sign in to GitHub (or create an empty public repo `quptey/trustdiff` without README/license) so `main` can be pushed — see RELEASE_REPORT.md
- [ ] Decide the name: keep `trustdiff` or rename before wide launch (NAMING.md)
- [ ] npm: create/confirm the npm account `quptey` (2FA), add an `NPM_TOKEN` repository secret if npm publishing from CI is wanted
- [ ] Repo settings: enable private vulnerability reporting, Discussions; protect `main`; add topics

## After the first push
- [ ] CI green on Linux/Windows/macOS, Node 20/22/24 (fix anything platform-specific)
- [ ] Open a test PR that changes `.claude/settings.json` — confirm the comment is created, then updated on a second commit, job summary and annotations appear, SARIF uploads
- [ ] Test PR from a fork — confirm the comment is skipped with a notice and the summary is present
- [ ] Verify `npx --yes github:quptey/trustdiff --version`
- [ ] Tag `v0.2.0` → release workflow creates the Release and moves `v0`; update TEST_REPORT/RELEASE_REPORT with the real results

## Product (driven by feedback)
- [ ] Run trustdiff on ≥ 100 public repositories that ship agent config; record false positives per rule; tune defaults
- [ ] Analyse in-repo scripts referenced by hooks
- [ ] CODEOWNERS check for agent paths
- [ ] `trustdiff clone <url>`; GitLab CI template; more agents (Zed, JetBrains AI, Amazon Q, Windsurf MCP)

## Validation (in parallel, by the founder personally)
- [ ] Fill the 30-contact sheet in docs/outreach.md; 15 interviews with the script in docs/business.md
- [ ] Show HN / Reddit only after ≥ 10 external users tried it and the top false positives are fixed
