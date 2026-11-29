# TODO (real remaining work only)

## Before publishing (founder, ~30 min)
- [ ] `scripts/set-owner.sh <your-github-login>` then `npm run build`, commit
- [ ] `gh auth login` and create the public repo, push `main` (commands in docs/PUBLISH.md)
- [ ] Check that CI is green on Node 18/20/22; fix anything Node-18 specific
- [ ] Enable private vulnerability reporting and Discussions in repo settings
- [ ] Check `npm view trustdiff`; if the name is taken, rename the package (keep the CLI name if possible)
- [ ] `npm publish --access public` (with 2FA), then tag `v0.1.0` and move tag `v0` for the Action
- [ ] Create GitHub Release v0.1.0 from CHANGELOG

## Product (next 2 weeks, driven by feedback)
- [ ] Run trustdiff on 200 public repos found via code search; record false positives; tune defaults
- [ ] Verify whether codegate / onopen / others already offer a PR diff mode; update docs/business.md
- [ ] `trustdiff clone <url>` (scan before opening)
- [ ] GitLab CI template
- [ ] More agents: Windsurf, Cline, Roo, Kiro (beyond MCP), Zed

## Validation (in parallel)
- [ ] 15 conversations with maintainers / tech leads (docs/outreach.md)
- [ ] Show HN after ≥10 external users have tried it and the top false positives are fixed
