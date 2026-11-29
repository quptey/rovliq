# Privacy

- **No telemetry.** trustdiff collects nothing: no usage counts, no crash reports, no file names. If telemetry is ever added it will be opt-in, documented here first, and limited to counts.
- **No network in the CLI.** `scan` and `diff` make no network requests. They read files and call the local `git` binary.
- **One network call in the Action.** The Action's comment step calls the GitHub REST API (the `GITHUB_API_URL` of your runner) with your workflow token to list, create or update the trustdiff PR comment. The body is the same Markdown report you see in the job summary.
- **No content leaves your machine or runner** except that comment, which you can turn off (`comment: false`).
- **Secrets are masked.** When a token-shaped value appears in agent config, reports show only its first characters followed by `…[masked]`.
- **No LLM.** Analysis is deterministic pattern matching; nothing is sent to a model.
- **Reports are files you choose.** trustdiff writes only to `--output`, `--sarif`, `--markdown`, `--json` paths (and, in the Action, `$RUNNER_TEMP` and `$GITHUB_STEP_SUMMARY`).
