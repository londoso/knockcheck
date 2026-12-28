# AWS Agent Toolkit — Amplify skill (hackathon proof)

The "Amplify your Ideas" hackathon requires proof that the **AWS Amplify skill
from the AWS Agent Toolkit** was installed and used to build this app. This
file is that proof.

## What the Agent Toolkit is

The [Agent Toolkit for AWS](https://github.com/aws/agent-toolkit-for-aws) gives
AI coding agents curated AWS skills. The Amplify skill (`aws-amplify`) teaches
the agent the Amplify CLI commands to create, deploy, and manage an app.

## How the skill was installed

AWS documents two install routes:

1. `aws agent-toolkit add-skill --skill-name aws-amplify` — needs AWS CLI
   **v2.44+**. The CLI on this machine is **v2.15.36** (see
   `docs/build-proof.md`), which has no `agent-toolkit` command group, so this
   route was not available without upgrading the system CLI.
2. The agent-agnostic installer `npx skills add`, which copies the same skill
   files from the Agent Toolkit repository into the project. This is the route
   used here.

Command run (from the repo root):

```bash
npx -y skills add aws/agent-toolkit-for-aws/skills/core-skills/aws-amplify --yes
```

Result: the installer copied the skill to `.agents/skills/aws-amplify/` (its
`SKILL.md` plus a `references/` library), the default output path of
`npx skills add`. `skills-lock.json` at the repo root pins the source commit.
The transcript of that first install is in `docs/logs/skill-install-agents.log`
(kept unedited as the original install proof). The skill now lives in
`.kiro/skills/aws-amplify/` — see "Installing the skill into Kiro
(.kiro/skills)" below.

Installed skill source:

- Repo: `aws/agent-toolkit-for-aws`
- Path: `skills/core-skills/aws-amplify`
- Pinned commit: see `skills-lock.json`

## How the skill was used to build

The scaffold followed the Amplify Gen 2 procedure from the skill's
`references/gen2-scaffolding.md`:

1. Scaffold a Vite + React + TypeScript frontend (framework scaffolder first,
   per the skill's "web greenfield" rule).
2. `npm create amplify@latest -y` — adds the Gen 2 backend (`amplify/`,
   `defineBackend`, `defineAuth`, `defineData`) and installs backend deps.
3. Keep `node_modules/`, `amplify_outputs.json`, `.amplify/` gitignored, as the
   skill requires (`amplify_outputs.json` is generated, never committed).

## Build verification (no AWS deploy in this scaffold task)

See `docs/build-proof.md` for the captured results:

- `npm install` and `npm run build` (tsc + Vite) pass.
- `tsc --noEmit -p amplify/tsconfig.json` passes (backend typechecks).
- The backend **synthesizes to CloudFormation locally** with
  `npx cdk synth` (Amplify context injected via `cdk.json`), exit 0, producing
  a Cognito auth stack and an AppSync data stack — all **without deploying to a
  real AWS account**.

`npx ampx sandbox` (and `ampx deploy`) would deploy real resources, so they
were intentionally not run in this scaffold task. Deployment to AWS Amplify
Hosting on the free tier happens in a later task.

## Installing the skill into Kiro (.kiro/skills)

Kiro reads workspace skills from `.kiro/skills/<name>/SKILL.md`. The scope table
in the official docs lists `.kiro/skills/` as the Workspace scope
(["Agent Skills"](https://kiro.dev/docs/skills/), accessed 2026-12-28). So the
`aws-amplify` skill lives at `.kiro/skills/aws-amplify/`.

### Why the install is two steps

The `skills` CLI installs per **agent**, and each agent has a fixed skills
directory. Its Kiro agent, `kiro-cli`, installs into `.agents/skills/` — none of
the CLI's agents writes to `.kiro/skills/` (there it only *reads* legacy skills).
But Kiro reads **workspace** skills from `.kiro/skills/`
(["Agent Skills"](https://kiro.dev/docs/skills/), accessed 2026-12-28). So the
skill is installed with the CLI and then **moved** into `.kiro/skills/`.

### How this repo got there

1. The skill was installed with the agent-agnostic installer, targeting the
   `kiro-cli` agent, which copied it to `.agents/skills/aws-amplify/`:

   ```bash
   npx -y skills add aws/agent-toolkit-for-aws/skills/core-skills/aws-amplify -a kiro-cli --copy --yes
   ```

2. The folder was moved into Kiro's workspace path:

   ```bash
   mkdir -p .kiro/skills && mv .agents/skills/aws-amplify .kiro/skills/aws-amplify
   ```

Both steps were run for real in a throwaway directory and captured in
`docs/logs/skill-install.log` (header with `date -u`, CLI version, and each
command before its output). That log is the **real run to `.kiro/skills`**. The
earlier `docs/logs/skill-install-agents.log` is the **original install to
`.agents/skills/`**, which was then relocated into this repo with `git mv`
(a 100% rename, so no skill content changed). Both logs are left unedited.

The installed skill matched the one already in the repo byte for byte
(`diff -r` reported no differences; identical `computedHash` in
`skills-lock.json`), so the repo skill was not changed. `skills-lock.json` still
pins the source commit in `aws/agent-toolkit-for-aws` (its `skillPath` is the
path **inside that source repo**, not a path in this repo, so it is left
unchanged).

### Installing it directly into .kiro/skills

If you start fresh, either route works.

Route A — run the installer (agent `kiro-cli`), then move the folder into place:

```bash
npx -y skills add aws/agent-toolkit-for-aws/skills/core-skills/aws-amplify -a kiro-cli --copy --yes
mkdir -p .kiro/skills && mv .agents/skills/aws-amplify .kiro/skills/aws-amplify
```

Route B — copy the `SKILL.md` and `references/` from the source repo straight
into `.kiro/skills/aws-amplify/`:

```bash
mkdir -p .kiro/skills/aws-amplify
# from a checkout of aws/agent-toolkit-for-aws:
cp -R skills/core-skills/aws-amplify/SKILL.md \
      skills/core-skills/aws-amplify/references \
      .kiro/skills/aws-amplify/
```

Either way the result is `.kiro/skills/aws-amplify/SKILL.md` plus its
`references/` library, which is exactly what Kiro loads as a workspace skill.

## AWS Security Agent plugin (`aws-agents-for-devsecops`)

Source: `aws/agent-toolkit-for-aws`, dir `plugins/aws-agents-for-devsecops`
(v2.1.0, commit `bb7730c`). Kiro's official route is Powers panel >
Add power from GitHub
(`https://github.com/aws/agent-toolkit-for-aws/tree/main/plugins/aws-agents-for-devsecops`).
Here it was installed by files instead. Log: `docs/logs/security-agent-install.log`.

Installed:

- 13 skills, copied unchanged into `.kiro/skills/` (setup, setup-ops-agent,
  setup-security-agent, scanning/diff-scanning/pentesting/threat-modeling/
  remediating-with-aws-security-agent, investigating-incidents/chatting-with/
  coordinating-multi-space-ops-agent, running-release-tests,
  analyzing-release-readiness).
- `.kiro/CHANGELOG.md` (the skills link to it).
- No steering files: the plugin ships none. Its slash commands are not copied
  (Kiro has no plugin commands); the skills cover the same flows.

Owner steps (not done by the agent):

1. MCP config. Writes under `.kiro/settings/` are denied to the agent. Run:

   ```bash
   mkdir -p .kiro/settings && cp docs/security-agent-mcp.json .kiro/settings/mcp.json
   ```

   If `.kiro/settings/mcp.json` already exists, merge the `aws-ops-agent`
   entry by hand. The file holds no secret: the token comes from the
   `OPS_AGENT_TOKEN` environment variable.
2. Setup (`setup`, `setup-security-agent`). It creates AWS resources (agent
   space, IAM role, S3 bucket), so it needs the owner's explicit "go" and the
   `Project=knockcheck` tag. Scans and pen tests also act on AWS. Do not run
   any of this without "go".
