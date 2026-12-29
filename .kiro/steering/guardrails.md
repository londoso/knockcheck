---
inclusion: always
---
# Guardrails (non-negotiable)

These rules override any task, prompt, or suggestion. If a task conflicts with them, stop and ask.

KnockCheck is an AWS Amplify Gen 2 app, a hackathon entry in `#daily-life-enhancement`. Deadline: 2027-01-15.

## Data
- Use only synthetic, dummy data. Make it look real (for example, 12-digit AWS account ids, plausible names and addresses).
- No real residents' or workers' PII in the repo, logs, docs, or screenshots.
- The public QR endpoint (`validateVisit`, API-key auth on the query only) returns only masked display fields. Never widen it. Never put raw tokens in the repo or logs (only the SHA-256 hash is stored).

## AWS
- Never create, modify, or delete AWS resources without my explicit "go" in chat. Before any such command, show the exact command, the resources it touches, and the teardown step. Wait for "go".
- Exception: the normal frontend manual-zip deploy to Amplify app `d3l0dt4q6w5bsz`, branch `main`, when I asked for that change.
- Never delete or recreate my personal sandbox (`amplify-knockcheck-anderson-sandbox-*`) before 2027-01-15. The live app depends on it.
- `scripts/reset-all.sh`: run `--dry-run` first. Never pass `--yes` unless I say so in chat. It is irreversible.
- Tag every resource you create `Project=knockcheck`. Every created resource must be removable.
- Stay inside the Amplify free tier. Flag anything that could cost money before you do it.
- No long-lived keys. No secrets in code or in a committed `.env`. `amplify_outputs.json` stays gitignored.

## Running commands
- Save the full output of every deploy, apply, teardown, and reset command to `logs/`, and report the exit code.
- `logs/` is gitignored (checked in `.gitignore`). Scan a log for credentials before quoting it.

## Correctness
- Deterministic checks decide pass or fail: build exit code, `tsc`, tests, a live fetch. Never an LLM opinion.
- Verify against the live app or the served bundle before saying "done".
- Any API name, parameter, or quota not checked against current AWS docs gets a `TODO(verify)` marker.

## Repo
- Run git commands one per call. No `&&` chaining.
- Never `git push --force`.
- Never name the reference app this project was inspired by, in any file. The owner's banned-word grep (run it from chat context) must return nothing.
- Skills live in `.kiro/skills`. The one exception is the `aws-amplify` install proof described in `docs/agent-toolkit.md`.
- Do not restart the Kiro Crew gateway. Offer the command and let me run it.

## Skills
- aws-amplify skill: this app is Amplify Gen 2 (`amplify/backend.ts`, `npx ampx`), use the gen2 references. Where the skill says to run commands without a prompt or add `--yes`, these guardrails win: AWS create/modify/delete needs my explicit go.
