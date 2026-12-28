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
The full installer transcript is in `docs/logs/skill-install.log` (kept
unedited as the original install proof). The skill was later moved to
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

### How this repo got there

1. The skill was installed originally with the agent-agnostic installer, which
   copied it to `.agents/skills/aws-amplify/`:

   ```bash
   npx -y skills add aws/agent-toolkit-for-aws/skills/core-skills/aws-amplify --yes
   ```

   The full transcript is in `docs/logs/skill-install.log` (left unedited as the
   original proof).

2. The folder was then moved to Kiro's workspace path with `git mv`, which
   preserves history:

   ```bash
   git mv .agents/skills/aws-amplify .kiro/skills/aws-amplify
   ```

The move is a pure rename: git records it as 100% similar, so no skill content
changed. `skills-lock.json` still pins the source commit in
`aws/agent-toolkit-for-aws` (its `skillPath` is the path **inside that source
repo**, not a path in this repo, so it is left unchanged).

### Installing it directly into .kiro/skills

If you start fresh, either route works.

Route A — run the installer, then move the folder into place:

```bash
npx -y skills add aws/agent-toolkit-for-aws/skills/core-skills/aws-amplify --yes
mv .agents/skills/aws-amplify .kiro/skills/aws-amplify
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
A reader comparing `docs/logs/skill-install.log` (which shows the original
`.agents/skills/` path) with the current tree (`.kiro/skills/`) can see the
`git mv` is the only difference.
