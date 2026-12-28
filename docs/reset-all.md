# Reset all KnockCheck data to zero

`scripts/reset-all.sh` wipes **all** KnockCheck application data for one
environment back to an empty state. It is meant to be run by hand.

> ## ⚠️ WARNING — THIS IS IRREVERSIBLE
> A real run **permanently deletes** Cognito users, DynamoDB records, and S3
> objects. There is no undo. Always run a `--dry-run` first and read the plan.
> The real delete runs only with `--yes` **and** by typing the confirmation
> phrase `RESET`.

## What it deletes

For the **one** environment you choose, the script removes:

| System   | What is deleted                                                        | What is kept        |
| -------- | ---------------------------------------------------------------------- | ------------------- |
| Cognito  | Every user in the app user pool                                        | The user pool       |
| DynamoDB | Every item in `Account-<suffix>-NONE`, `Visit-<suffix>-NONE`, `Worker-<suffix>-NONE` | The tables themselves |
| S3       | Every object under `company-logos/*` and `worker-photos/*`             | The bucket          |

It never deletes the tables, the pool, or the bucket — only their contents.

## Prerequisites

- **AWS CLI v2** and **jq** installed and on your `PATH`.
- **AWS credentials** for the account that hosts KnockCheck, via your default
  profile or a named one (`--profile`).
- **IAM permissions** for the identity you run as:
  - Cognito: `cognito-idp:ListUsers`, `cognito-idp:AdminDeleteUser`
  - DynamoDB: `dynamodb:ListTables`, `dynamodb:DescribeTable`, `dynamodb:Scan`,
    `dynamodb:BatchWriteItem`
  - S3: `s3:GetBucketVersioning`, `s3:ListBucket`, `s3:ListBucketVersions`,
    `s3:DeleteObject`, `s3:DeleteObjectVersion`
- `amplify_outputs.json` at the repo root (optional). When present, the script
  reads the user pool id, region, and bucket name from it. When absent, pass
  `--pool-id`, `--region`, and `--bucket` on the command line.

## How names are resolved

Nothing is hardcoded.

- **User pool, region, bucket**: read from `amplify_outputs.json`
  (`auth.user_pool_id`, `auth.aws_region`, `storage.bucket_name`), or from the
  `--pool-id` / `--region` / `--bucket` flags.
- **DynamoDB tables**: the script runs `aws dynamodb list-tables` and keeps the
  ones matching `Account-*-NONE`, `Visit-*-NONE`, `Worker-*-NONE`.

## Choosing an environment

An Amplify sandbox/branch adds a random suffix to table names, so one account
can hold **several** environments, e.g. `Account-dfnfea7cofe5xdpzkenuzrpwhi-NONE`
and `Account-ulab67olyzeafnwh6sbdbhguqq-NONE`.

- If **one** environment exists, the script uses it automatically.
- If **more than one** exists, the script **refuses to guess** and will not
  reset them all. Pick one with `--env-suffix <suffix>`, or let the script
  prompt you to choose when you run it interactively.

The Cognito user pool and the S3 bucket are shared across environments, so they
are identified by id/name, not by suffix.

## Options

| Flag                   | Meaning                                                      |
| ---------------------- | ------------------------------------------------------------ |
| `--dry-run`            | List what would be deleted, delete nothing. **This is the default.** |
| `--yes`                | Perform the real delete (still asks for the phrase `RESET`). |
| `--env-suffix <s>`     | Which environment to reset (required when several exist).    |
| `--profile <name>`     | AWS profile to use (default profile otherwise).              |
| `--region <name>`      | AWS region (otherwise from `amplify_outputs.json`).          |
| `--pool-id <id>`       | Override the resolved user pool id.                          |
| `--bucket <name>`      | Override the resolved bucket name.                           |
| `-h`, `--help`         | Show usage.                                                  |

## How to run

**1. Always dry-run first** and read the printed plan and counts:

```bash
./scripts/reset-all.sh --dry-run
```

With several environments, name one:

```bash
./scripts/reset-all.sh --dry-run --env-suffix dfnfea7cofe5xdpzkenuzrpwhi
```

**2. Real delete**, once you are sure. It prints the plan, then asks you to
type `RESET`:

```bash
./scripts/reset-all.sh --yes --env-suffix dfnfea7cofe5xdpzkenuzrpwhi
```

Using a named profile and explicit region:

```bash
./scripts/reset-all.sh --dry-run \
  --profile my-profile --region us-east-1 \
  --env-suffix dfnfea7cofe5xdpzkenuzrpwhi
```

## Safety behavior

- **Dry-run is the default.** You must pass `--yes` for any deletion.
- Even with `--yes`, the script prints the full plan (pool, bucket, tables) and
  requires you to type `RESET` in an interactive terminal before deleting.
- A real delete aborts if there is no interactive terminal to confirm in.
- With multiple environments and no `--env-suffix`, the script stops rather
  than touch everything.
- The script is **idempotent**: running it again on already-empty resources
  deletes nothing and reports zero counts.

## Implementation notes

- Cognito: paginates `list-users`, then `admin-delete-user` per user.
- DynamoDB: `describe-table` for the key schema, paginated `scan` projecting
  only the keys, then `batch-write-item` deletes in batches of 25 with retry of
  unprocessed items.
- S3: checks bucket versioning. On an unversioned bucket it uses
  `list-objects-v2` + `delete-objects` (1000 per batch). On a versioned bucket
  it uses `list-object-versions` and deletes every version and delete-marker.
