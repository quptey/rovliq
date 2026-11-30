# Release report — v0.2.0

Status: **published on GitHub; CI green; release tag pending CI on the final commit.**

| Step | Status |
|---|---|
| Git status clean, history preserved (5 commits from 0.1.0 + new commits on `main`) | done |
| Secret scan of tracked files (token formats, private keys, npm tokens) | done — only detection-pattern definitions match |
| Personal data in commits | commits authored as `quptey <295519718+quptey@users.noreply.github.com>` (GitHub no-reply address) |
| License | Apache-2.0 (`LICENSE`) |
| Dependencies | 0 runtime; dev: typescript, @types/node, ajv, ajv-draft-04 (`npm audit` runs in CI) |
| Workflows | `ci.yml`, `release.yml`; third-party actions pinned by commit SHA |
| README / docs | complete; documented commands verified by `scripts/check-docs.mjs` |
| npm naming | `trustdiff` taken by another project → renamed; published as `@quptey/rovliq` |
| Git remote | origin = https://github.com/quptey/trustdiff.git |
| GitHub authorisation | founder signed in; pushes via git credential manager |
| GitHub repository | **public**: https://github.com/quptey/trustdiff (created empty by the founder, then pushed) |
| CI on GitHub | first run found 2 bugs (fixed); all 7 jobs green on 855303e |
| GitHub Release | created by the release workflow when tag v0.2.0 is pushed (see below) |
| npm package | `@quptey/rovliq@0.2.1` published 2026-11-29 via `npm stage publish` + approval (see FINAL_VALIDATION_REPORT.md) |

## Exact steps to publish (founder, ~10 minutes)

Option A — let the agent finish it: sign in to GitHub in the app's built-in browser, then ask the agent to continue. It will create the empty public repository `quptey/trustdiff`, push `main`, watch CI, and tag the release after CI is green.

Option B — yourself, from this folder:

```bash
# 1. Create an EMPTY public repository named trustdiff at https://github.com/new
#    (no README, no license, no .gitignore)

# 2. Push
git remote add origin https://github.com/quptey/trustdiff.git
git push -u origin main

# 3. Wait for the "ci" workflow to be green (Actions tab). Fix anything platform-specific.

# 4. Release (creates the GitHub Release from CHANGELOG.md and the moving tag v0)
git tag -a v0.2.0 -m "trustdiff v0.2.0"
git push origin v0.2.0

# 5. Optional npm: create/confirm the npm account "quptey" with 2FA, add an
#    automation token as the repository secret NPM_TOKEN, then re-run the release job
#    (or: npm publish --access public from a clean checkout).
```

## Verification after publishing

- [x] README renders
- [x] `ci` workflow green on all matrix jobs, including the `action` job
- [ ] Release `v0.2.0` exists; tag `v0` points to it
- [x] `npx --yes github:quptey/trustdiff --version` prints `0.2.0`
- [x] A test PR changing `.claude/settings.json` gets one comment, which is updated (not duplicated) after a second commit; job summary and annotations present ([#1](https://github.com/quptey/trustdiff/pull/1), closed)
- [ ] A PR from a fork gets the job summary and a notice, no failed comment step

Nothing above is marked done until it is observed on GitHub.
