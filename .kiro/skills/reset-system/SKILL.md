---
name: reset-system
description: >-
  Explains how to RESET all KnockCheck app data back to zero using the repo's
  reset script. Triggers when the user asks (in English or Spanish) to restore
  the system, reset everything, wipe all data, start from scratch, delete all
  records, or delete all users, logos, photos and data: "restore the system",
  "reset everything", "wipe all data", "start from scratch", "delete all
  records", "restaurar el sistema", "reiniciar desde cero", "empezar de cero",
  "resetear", "eliminar todos los registros", "borrar todos los usuarios, logos,
  fotos y datos". This skill GUIDES the reset; it does not run the deletion on
  its own.
metadata:
  version: "1"
---

# Reset KnockCheck system to zero

## What the reset does

Running the reset wipes all KnockCheck app data back to empty:

- Deletes every user in the Cognito user pool.
- Deletes every record in the DynamoDB tables: `Account`, `Visit`, `Worker`.
- Deletes every company logo under `company-logos/*` in the S3 bucket.
- Deletes every worker photo under `worker-photos/*` in the S3 bucket.

## How it is done

The reset is done with the existing repo script and its guide:

- Script: [scripts/reset-all.sh](../../../scripts/reset-all.sh)
- Guide: [docs/reset-all.md](../../../docs/reset-all.md)

## ⚠️ This is IRREVERSIBLE

The deletion cannot be undone. There is no restore and no backup step. Deleted
users, records, logos and photos are gone for good.

## Requirements

- AWS CLI installed.
- AWS credentials or a profile with permission to delete from Cognito,
  DynamoDB and S3. See [docs/reset-all.md](../../../docs/reset-all.md) for the
  exact permissions and profile setup.

## Safe procedure (mandatory)

1. Run a dry run first and READ the printed plan:

   ```sh
   ./scripts/reset-all.sh --dry-run
   ```

2. If there are several environments, pick one by its suffix:

   ```sh
   ./scripts/reset-all.sh --dry-run --env-suffix <suffix>
   ```

3. Only after reading the plan, run the real deletion. It also asks you to type
   the phrase `RESET` to confirm:

   ```sh
   ./scripts/reset-all.sh --yes --env-suffix <suffix>
   ```

## Rule for the agent using this skill

Never run the real deletion unless the user asks for it explicitly and
confirms. By default, show the dry run only. This skill guides the user; it
does not delete data on its own.
