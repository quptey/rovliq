# Troubleshooting

**`could not find a base revision (tried …)`**
Pass `--base <ref>`. In CI make sure the target branch exists locally: `git fetch origin main` and use `--base origin/main`.

**`base revision not found: … (is actions/checkout using fetch-depth: 0?)`**
Use `fetch-depth: 0` in `actions/checkout`. The Action also tries to fetch the base commit itself and falls back to a full scan with a warning if it cannot.

**`warning: no merge-base between …`**
A shallow clone without shared history. trustdiff compares against the base tip instead, which can attribute later base-branch changes to your PR. Fetch more history.

**`not a git repository`**
`diff` / `scan --base` need git. `scan` without `--base` works anywhere.

**`invalid policy: .trustdiff.yml: …`**
The policy is strict on purpose; the message names the key or line. See [configuration.md](configuration.md). In diff mode remember the policy is read from the **base** branch: fixing it in the PR does not help until it is merged.

**The PR comment does not appear**
- PRs from forks: expected (read-only token); see the job summary.
- Missing `permissions: pull-requests: write` → the log shows `Could not post the PR comment (HTTP 403 …)`.
- PRs that do not touch agent files get no comment by design.
- `comment: false`, or the event is not `pull_request`.

**A finding is a false positive**
Allowlist it by fingerprint with a reason (and ideally an expiry) in the base-branch policy, and please open a "False positive" issue with the (redacted) config so the rule can be fixed.

**SARIF upload fails or shows nothing**
Use `if: always()` on the upload step (the trustdiff step fails when it finds something). Code scanning on private repositories needs GitHub Code Security / Advanced Security, and `security-events: write`.

**Windows: `npm test` symlink test skipped**
Creating symlinks on Windows needs Developer Mode or admin rights; that one test is skipped there and runs in Linux/macOS CI.

**Exit code 2 in the Action**
The step log shows the error line starting with `trustdiff:`. Most often a missing base revision or an invalid policy.
