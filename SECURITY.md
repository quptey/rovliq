# Security policy

## Reporting a vulnerability in trustdiff

Please **do not open a public issue**. Use GitHub's private vulnerability reporting: *Security → Report a vulnerability* on this repository. You will get an acknowledgement within 5 working days. Please include a minimal repository or config that reproduces the issue.

In scope:

- trustdiff executing, evaluating, installing or fetching anything from the repository it analyses.
- A crafted repository that makes trustdiff crash, hang or exhaust memory in CI.
- Output injection: analysed content that breaks out of the Markdown PR comment, the annotations or SARIF in a harmful way.
- A way for a pull request to change the policy it is evaluated against, or to make the Action edit a comment it did not write.
- Token exposure in the GitHub Action.
- Bypasses: a configuration that demonstrably makes a supported agent execute code or send data, and that trustdiff does not report. (You may also file these as normal issues; mark them security-relevant.)

## Threat model

The full threat model, with the mitigation and the test for each threat, is in [docs/security-model.md](docs/security-model.md). Summary:

- **trustdiff analyses untrusted code and configuration without executing it.** Analysers only read text. The only subprocess is `git` (plumbing commands, argument arrays, `core.fsmonitor` disabled, no prompts, timeouts). A lint step enforces this in CI.
- **No network access in the CLI, no telemetry, no LLM.** The Action makes one kind of network call: the GitHub API, to post its own PR comment.
- **Policy from the base revision** in diff mode; changing it is reported (TD040, cannot be disabled).
- **Skipped is never clean:** oversized, binary, unparsable or outward-pointing symlinked agent files are reported (TD050).
- **Secrets are masked** in every output format.
- **Minimal Action permissions:** `contents: read`; `pull-requests: write` only for the optional comment; no `pull_request_target` required; fork PRs fall back to the job summary.
- **Supply chain:** zero runtime dependencies; workflow actions pinned by commit SHA; no third-party actions inside `action.yml`.

## Supported versions

Only the latest minor release receives fixes while the project is 0.x.
