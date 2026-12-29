# Security scan (free local tools)

Date: 2026-12-28. Scan 2: 2026-12-28 (gitleaks added; npm audit and semgrep re-run, same counts). Repo: `main`. The paid AWS Security Agent scan was dropped for cost and never started.

## Tools

| Tool | Version | Scope |
|------|---------|-------|
| npm audit | npm 11.19.0 | all deps, and `--omit=dev` |
| semgrep | 1.190.0 | `p/typescript`, `p/react`, `p/secrets` on `src`, `amplify`, `scripts`, `index.html` (42 files, 110 rules, metrics off) |
| detect-secrets | 1.5.0 | all tracked files except `.kiro/skills` |
| gitleaks | 8.30.1 | working tree (`gitleaks dir`, 74.8 MB incl. ignored build dirs) and git history (`gitleaks git`, 73 commits), `--redact` |
| git history regex | git | 77 commits, key patterns (cloud keys, private keys, GitHub/Slack tokens) |

## Counts

| Severity | npm audit (all) | npm audit (prod only) | semgrep | secrets |
|----------|-----------------|-----------------------|---------|---------|
| Critical | 4 | 0 | 0 | 0 |
| High | 41 | 0 | 0 | 0 |
| Moderate | 11 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 0 |

Production dependencies are clean. Every npm finding sits in the dev toolchain (`@aws-amplify/backend`, `@aws-amplify/backend-cli`, which pull the rest). None ships in the browser bundle.

## Findings (severity ranked)

1. **Critical, `handlebars`** (indirect, `package-lock.json:19322`). JavaScript injection via AST type confusion in `compile`. Pulled in by `@aws-amplify/graphql-docs-generator`, `graphql-generator`, `form-generator`. Fix: update `@aws-amplify/backend-cli` (`package.json:23`) when a release drops it. Risk is low: it only runs at build time on trusted input.
2. **High, `lodash`** (indirect, `package-lock.json:20822`). Code injection via `_.template` import key names. Fix: `npm update lodash`, or wait for the Amplify packages to bump it.
3. **High, `@graphql-tools/utils`** (indirect). Prototype pollution in `mergeDeep`. Fix: update `@aws-amplify/backend` (`package.json:22`).
4. **High, `immutable`** (`package-lock.json:19542`). Prototype pollution. Fix: `npm update immutable`.
5. **High, `mysql2`** (`package-lock.json:21149`). SQL injection under `NO_BACKSLASH_ESCAPES`. The app does not use MySQL. Update when possible.
6. **High, `brace-expansion`** (`package-lock.json:17242`). CPU denial of service on crafted patterns. Fix: `npm audit fix` (a fix exists).
7. **High, `zod`**. Memory exhaustion on oversized collections. Fix: update `@aws-amplify/backend`.
8. **High, about 35 `@aws-amplify/*`, `@graphql-codegen/*`, `@aws-blocks/*` packages.** They inherit the issues above. `npm audit` offers `@aws-amplify/backend@0.5.1` as the fix. That is a major downgrade. Do not apply it.
9. **Moderate (11):** `aws-cdk-lib`, `@aws-cdk/*`, `archiver`, `glob`, `minimatch`, `semver`, `zip-stream`, `@aws-amplify/plugin-types`. Dev-time only.

Not run: `npm audit fix --force` (would downgrade Amplify). Nothing was changed in app code.

## Code and secrets

- semgrep: 0 findings.
- detect-secrets: 2 hits, both `skills-lock.json:4-5`. They are git commit and content hashes, not secrets (false positives).
- gitleaks history: 2 hits, both false positives. They are the doc example `--user "local:local"` in two `aws-amplify` skill reference files (commit `6f831f5`, line 43 and line 8).
- gitleaks working tree: 282 hits, 0 real secrets. 2 are the same `local:local` doc examples in tracked `.kiro/skills`. The other 280 are in gitignored, untracked paths: `.amplify` (179) and `cdk.out` (96) build output, `dist` bundle (2), `amplify_outputs.json` (1, the public Amplify client config and AppSync API key, gitignored), `logs/` (2, detect-secrets hash output). All `generic-api-key` entropy matches on generated files. None is committed.
- Real secret found: no. Note: the public QR API key ships in the browser bundle by design and is limited to masked fields.
- Git history regex: no key patterns. No `.env`, `amplify_outputs.json` or `.pem` file was ever committed.
- No `.security-agent/` directory exists, and none is tracked.

## AWS cleanup (us-east-1)

Created for the dropped scan, then deleted with the owner's go. Each verified gone.

| Resource | Delete | Check |
|----------|--------|-------|
| S3 bucket `security-agent-scans-<ACCOUNT>-us-east-1` (emptied first) | exit 0 | `head-bucket` 404 |
| IAM role `SecurityAgentScanRole` (inline policy `SecurityAgentCodeReviewAccess` first) | exit 0 | `get-role` NoSuchEntity |
| Agent space `as-a601411c-a482-4a64-9e92-71cd0260d195` | exit 0 | `batch-get-agent-spaces` lists it as notFound |

No scan, code review job or pentest was ever started. Cost seen: none.
