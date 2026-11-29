# Business notes (working hypotheses)

> Everything in this file is a **hypothesis** unless it links to a source. No user, customer or revenue exists yet.

## Problem and buyer

| | |
|---|---|
| **User** | Maintainer or reviewer of a repo that ships agent config (`.claude/`, `.mcp.json`, `.cursor/`, `AGENTS.md`) |
| **Buyer (team plan)** | Tech lead / head of platform / security lead at a 10–200 developer company that has adopted coding agents |
| **Pain** | A small config change in a PR can make every teammate's agent run a command, auto-start an unpinned MCP server or send API traffic to a third party, and nobody reviews these files carefully |
| **Evidence the risk is real** | Check Point: CVE-2025-59536 / CVE-2026-21852 (Feb 2026); Cursor CVE-2026-26268; "Miasma" worm planting SessionStart hooks; Snyk ToxicSkills (Feb 2026) |
| **Evidence people pay** | **None yet for this wedge.** Adjacent: Socket ($25/dev/mo, min. 5), Snyk Evo (enterprise), Endor Labs Coding Agent Governance (enterprise), GitHub Enterprise AI Controls (enterprise) |

## Competition (checked 2026-11-29, not exhaustive)

| Tool | What it does | Overlap | Notes |
|---|---|---|---|
| dotclaude-security (npm) | Scans a repo's `.claude/` for the Check Point footguns | High for Claude Code scan | Claude-only, point-in-time |
| codegate (jonathansantilli) | "Inspect before trust" scanner incl. remote URL scan | High for scan | Diff/PR mode not verified |
| onopen (NULVEC) | VS Code + agent + MCP "what runs on open" scanner | High for scan | Diff/PR mode not verified |
| aisecscan (PyPI) | "Checkov for your AI stack", Claude Code focus | High | Python |
| clauditor (PyPI) | Claude Code config scanner incl. CODEOWNERS checks | Medium–high | Claude-only |
| agentshield, deepsafe-scan, repo-guardian, agent-security-scanner-mcp | Various agent-config scanners | Medium | Mostly single-agent or LLM-assisted |
| Snyk agent-scan, Cisco skill-scanner / mcp-scanner / DefenseClaw | Skill and MCP **content** scanning (tool poisoning, malicious SKILL.md) | Low–medium | Complementary: they judge content, we track execution surface changes |
| microsoft/apm, Sentry dotagents, Vercel skills, skillfold, truecopy | Install + lockfile for skills/MCP | Low | Package managers, not PR review |
| Endor Labs Coding Agent Governance, GitHub Enterprise AI Controls | Enterprise workstation/agent governance | Medium for "team" plan | Enterprise sales; not repo-PR-diff focused |

**Honest read:** the *scanning* idea is crowded and free. trustdiff's bet is the *review workflow*: diff-only signal, base-branch policy, one PR comment across all agents. If competitors add a diff mode (cheap for them), the OSS differentiation shrinks to quality and coverage. The paid wedge must therefore be the **team layer**, not the scanner.

## Monetization hypothesis

| Tier | Price (hypothesis, unvalidated) | Contents |
|---|---|---|
| Free / OSS | $0 forever | CLI, GitHub Action, all rules, SARIF, PR comments, self-hosted use |
| Team | ~$49 / org / month (≤25 devs) | Hosted GitHub App: org-wide inventory of agent surface per repo, central policy (approved MCP servers, allowed hosts) applied to all repos, exception log (who accepted which fingerprint, when, why), Slack alerts on critical changes |
| Business | ~$199+ / org / month | SSO, audit export for SOC 2 / ISO 27001 evidence, GitLab support, longer history |

Rules for pricing:
- The free tool must fully solve the single-repo PR review problem. Paid = multi-repo coordination and evidence.
- Do not build billing until at least 3 teams have agreed to pay (LOI or prepayment).
- Payments for a Kazakhstan-based founder: Stripe does not list Kazakhstan as a supported business country; Polar (Merchant of Record) documents payouts to Kazakhstan via Stripe Connect Express. **Verify on polar.sh and stripe.com/global before relying on it.**

## Metrics (stars are not a KPI)

| Metric | How to measure (privacy-preserving) |
|---|---|
| Installs | npm weekly downloads; GitHub "Used by" / code search for `uses: quptey/trustdiff` |
| Activation | Repos where the Action ran on ≥1 PR that changed agent surface (visible only via public repos or users who tell us; **no telemetry in the CLI**) |
| Weekly active repos | Public repos with a trustdiff run in the last 7 days (GitHub code search + Actions badges), plus Team-plan app data |
| Retention | Repos still running the Action 4 weeks after adding it |
| Repeated runs | Team-plan app: PRs reviewed per repo per week |
| Signal quality | Share of findings users ignore by fingerprint within 1 day (proxy for false positives) |
| Contributors / PRs | GitHub insights |
| Conversion to paid, MRR | Billing provider once Team exists |

Any future telemetry must be opt-in, documented in README, and limited to counts (no file contents, no repo names).

## Continue / pivot / kill (decide at day 30)

- **Continue** if: ≥20 conversations with tech leads/maintainers, ≥5 repos run the Action for 2+ weeks without being removed, ≥3 teams say yes to a paid pilot (LOI or prepayment).
- **Pivot** if: people like the scan but not the PR gate → focus on `trustdiff clone` / "safe to open?" for individuals; or only security teams care → enterprise inventory instead of PR review.
- **Kill** if: <2 teams willing to pay after 25 conversations, or GitHub/Anthropic/Snyk ship equivalent diff review for free in the platform.

## Paid-feature research (nothing built until demand is shown)

| Candidate | Who would buy | What would prove demand |
|---|---|---|
| Organisation-wide policy (one policy for all repos) | platform / security lead | ≥ 3 teams asking to "set it once" |
| Centralised risk report / inventory | CTO, security | teams with ≥ 20 repos asking "where do we use MCP X?" |
| Team dashboard | engineering managers | repeated requests to see trends, not single PRs |
| Historical audit of agent-surface changes | security / compliance | auditors asking for evidence |
| Policy enforcement (required check across org) | security | teams adding the Action to many repos by hand |
| Enterprise integrations (Slack, Jira, SIEM) | SecOps | concrete integration asks in interviews |
| Compliance evidence (SOC 2 / ISO 27001) | compliance | audit findings about AI tooling |
| Custom rules | security engineers | rules requested that are org-specific |
| Private deployment / GitHub Enterprise Server | regulated companies | GHES / air-gapped requests |
| Team-wide monitoring of user-level agent config | security | hardest; only if repeatedly requested |

The free CLI and Action keep every rule. Paid would be multi-repo coordination and evidence.

## Customer interview script (15 questions)

Goal: learn, not pitch. 20–30 minutes. Do not describe trustdiff until question 12.

1. Which AI coding agents do your developers use (Claude Code, Cursor, Copilot, Codex, Gemini CLI, others)? Sanctioned or not?
2. Is any agent configuration committed to your repositories? Which files?
3. Who is allowed to change those files, and is that written down anywhere (CODEOWNERS, policy)?
4. Walk me through the last change to agent config you remember. Who reviewed it, and what did they look at?
5. Has an agent ever done something unexpected because of repository config or instructions? What happened?
6. How do you decide which MCP servers developers may use? Is that enforced?
7. Do you allow agents to run shell commands without confirmation? Who decided?
8. If a contributor added a SessionStart hook in a PR today, how would you find out?
9. What do you use today for this (CODEOWNERS, Snyk, Socket, GitHub Advanced Security, internal scripts, nothing)? What do you dislike about it?
10. How many repositories would need this? Who would own the alerts?
11. What is the cost of a false positive for your team? At what noise level would you remove such a check?
12. (Show the demo output.) What here would you block a merge on? What is noise?
13. What would have to be true for you to install this in one repo this week?
14. Is there anything here you would need across all repos rather than per repo? Who would pay for that, from which budget?
15. Who else should I talk to?

Record answers verbatim; tag each with the segment (maintainer, tech lead, security, DevSecOps). No answer is extrapolated into "demand" unless it is a concrete commitment (install, pilot, LOI, payment).

## Paid pilot offer (template — only to teams that answered 12–14 positively)

> **trustdiff Team pilot — 6 weeks**
> - We set up the trustdiff Action across up to 20 of your repositories with a policy that accepts your current agent configuration, so only new changes are reported.
> - Weekly 30-minute review of findings and false positives; rules tuned to your setup.
> - A one-page inventory of agent hooks, MCP servers, endpoints and permissions across those repos at the start and end of the pilot.
> - You own all configuration; everything runs in your CI; no code or data leaves your GitHub.
> - Price: a fixed pilot fee agreed up front (to be set after the first 5 interviews; not published). Full refund if after 2 weeks you decide it is not useful.
> - Success criteria agreed in writing before start (e.g. "every agent-config change in the pilot repos is reviewed by a code owner").

No customers, testimonials, revenue or willingness-to-pay exist yet. Do not claim any.
