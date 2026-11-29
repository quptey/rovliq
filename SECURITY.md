# Security policy

## Reporting a vulnerability in trustdiff

Please **do not open a public issue**. Use GitHub's private vulnerability reporting: *Security → Report a vulnerability* on this repository. You will get an acknowledgement within 5 working days.

Examples of in-scope issues:

- trustdiff executing, evaluating or fetching anything from the repository it scans.
- A crafted repository that makes trustdiff crash, hang or exhaust memory in CI.
- Output injection, e.g. scanned content that breaks out of the Markdown PR comment or SARIF in a harmful way.
- A way for a pull request to change the policy it is evaluated against.
- Bypasses: a configuration that demonstrably executes code in a supported agent but is not reported. (These can also be filed as normal issues if you prefer; mark them as security-relevant.)

## Design guarantees

- trustdiff only reads files (`fs.readFileSync`, `git ls-tree`, `git show`). Git is invoked with `execFileSync` and validated revision names, never through a shell.
- No network access, no telemetry, no LLM calls.
- Secrets detected in configs are masked in every output format.
- In `diff` mode the policy file is read from the base revision.

## Supported versions

Only the latest minor release receives fixes while the project is 0.x.
