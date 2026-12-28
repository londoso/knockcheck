#!/usr/bin/env bash
#
# reset-all.sh -- Wipe ALL KnockCheck app data back to zero.
#
# This script deletes, for ONE chosen environment suffix:
#   1) Cognito : every user in the app user pool.
#   2) DynamoDB: every item in Account-<suffix>-NONE, Visit-<suffix>-NONE,
#                Worker-<suffix>-NONE (items only, tables are kept).
#   3) S3      : every object under company-logos/* and worker-photos/*
#                in the app bucket (handles a versioned bucket too).
#
# IRREVERSIBLE. Dry-run is the default; a real delete needs both --yes and
# typing the confirmation phrase.
#
# Usage:
#   scripts/reset-all.sh [--dry-run|--yes] [--env-suffix <suffix>]
#                        [--profile <name>] [--region <name>]
#                        [--pool-id <id>] [--bucket <name>]
#
# See docs/reset-all.md for the full guide.
# Compatible with bash 3.2 (the default on macOS) and later.

set -euo pipefail

# --------------------------------------------------------------------------
# Defaults
# --------------------------------------------------------------------------
DRY_RUN=1                 # dry-run is the DEFAULT; --yes turns it off
ENV_SUFFIX=""
PROFILE=""
REGION=""
POOL_ID=""
BUCKET=""

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
OUTPUTS="$REPO_ROOT/amplify_outputs.json"

CONFIRM_PHRASE="RESET"

# --------------------------------------------------------------------------
# Arg parsing
# --------------------------------------------------------------------------
usage() {
  sed -n '2,21p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
  exit "${1:-0}"
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run)      DRY_RUN=1; shift ;;
    --yes)          DRY_RUN=0; shift ;;
    --env-suffix)   ENV_SUFFIX="${2:?--env-suffix needs a value}"; shift 2 ;;
    --profile)      PROFILE="${2:?--profile needs a value}"; shift 2 ;;
    --region)       REGION="${2:?--region needs a value}"; shift 2 ;;
    --pool-id)      POOL_ID="${2:?--pool-id needs a value}"; shift 2 ;;
    --bucket)       BUCKET="${2:?--bucket needs a value}"; shift 2 ;;
    -h|--help)      usage 0 ;;
    *) echo "ERROR: unknown argument: $1" >&2; usage 1 ;;
  esac
done

command -v aws >/dev/null 2>&1 || { echo "ERROR: aws CLI not found on PATH." >&2; exit 1; }
command -v jq  >/dev/null 2>&1 || { echo "ERROR: jq not found on PATH." >&2; exit 1; }

# --------------------------------------------------------------------------
# Resolve pool id, region and bucket from amplify_outputs.json when possible
# --------------------------------------------------------------------------
if [[ -f "$OUTPUTS" ]]; then
  [[ -z "$POOL_ID" ]] && POOL_ID="$(jq -r '.auth.user_pool_id // empty' "$OUTPUTS")"
  [[ -z "$REGION"  ]] && REGION="$(jq -r '.auth.aws_region // empty'  "$OUTPUTS")"
  [[ -z "$BUCKET"  ]] && BUCKET="$(jq -r '.storage.bucket_name // empty' "$OUTPUTS")"
fi

# Build the AWS CLI arg list only after region is resolved.
AWS_ARGS=()
[[ -n "$PROFILE" ]] && AWS_ARGS+=(--profile "$PROFILE")
[[ -n "$REGION"  ]] && AWS_ARGS+=(--region "$REGION")

aws_() { aws "${AWS_ARGS[@]}" "$@"; }

[[ -n "$POOL_ID" ]] || { echo "ERROR: user pool id not resolved. Pass --pool-id or provide amplify_outputs.json." >&2; exit 1; }
[[ -n "$BUCKET"  ]] || { echo "ERROR: bucket name not resolved. Pass --bucket or provide amplify_outputs.json." >&2; exit 1; }

# --------------------------------------------------------------------------
# Resolve the DynamoDB tables and the env suffix
# --------------------------------------------------------------------------
# All Account-/Visit-/Worker-*-NONE tables.
ALL_TABLES="$(aws_ dynamodb list-tables --output json \
  | jq -r '.TableNames[]' \
  | grep -E '^(Account|Visit|Worker)-.*-NONE$' || true)"

if [[ -z "$ALL_TABLES" ]]; then
  echo "ERROR: no Account-/Visit-/Worker-*-NONE tables found in this account/region." >&2
  exit 1
fi

# Unique suffixes: strip the leading prefix and the trailing -NONE.
SUFFIXES="$(printf '%s\n' "$ALL_TABLES" \
  | sed -E 's/^(Account|Visit|Worker)-(.*)-NONE$/\2/' \
  | sort -u)"
SUFFIX_COUNT="$(printf '%s\n' "$SUFFIXES" | grep -c . || true)"

echo "Environments (table suffixes) found:"
printf '%s\n' "$SUFFIXES" | sed 's/^/  - /'

if [[ -z "$ENV_SUFFIX" ]]; then
  if [[ "$SUFFIX_COUNT" -eq 1 ]]; then
    ENV_SUFFIX="$SUFFIXES"
    echo "Only one environment present; using suffix: $ENV_SUFFIX"
  else
    # More than one environment: REQUIRE an explicit choice. Never touch all.
    echo ""
    echo "Multiple environments found. You MUST pick one; this script will NOT"
    echo "reset every environment at once."
    if [[ -t 0 ]]; then
      PS3="Choose the environment suffix to reset: "
      # shellcheck disable=SC2086
      select choice in $SUFFIXES; do
        [[ -n "${choice:-}" ]] && { ENV_SUFFIX="$choice"; break; }
        echo "Invalid choice."
      done
    else
      echo "Re-run with --env-suffix <one of the suffixes listed above>" >&2
      exit 1
    fi
  fi
fi

# Validate the chosen suffix against what exists.
if ! printf '%s\n' "$SUFFIXES" | grep -qx "$ENV_SUFFIX"; then
  echo "ERROR: suffix '$ENV_SUFFIX' is not one of the environments found." >&2
  exit 1
fi

TABLES=("Account-${ENV_SUFFIX}-NONE" "Visit-${ENV_SUFFIX}-NONE" "Worker-${ENV_SUFFIX}-NONE")
PREFIXES=("company-logos/" "worker-photos/")

# --------------------------------------------------------------------------
# Show the plan BEFORE asking for confirmation
# --------------------------------------------------------------------------
echo ""
echo "=========================================================================="
echo " KnockCheck reset-all -- PLAN"
echo "=========================================================================="
if [[ $DRY_RUN -eq 1 ]]; then
  echo " Mode        : DRY-RUN (nothing deleted)"
else
  echo " Mode        : REAL DELETE (irreversible)"
fi
echo " AWS profile : ${PROFILE:-<default>}"
echo " Region      : ${REGION:-<default>}"
echo " User pool   : $POOL_ID"
echo " Bucket      : $BUCKET"
echo " S3 prefixes : ${PREFIXES[*]}"
echo " Env suffix  : $ENV_SUFFIX"
echo " DynamoDB    : ${TABLES[*]}"
echo "=========================================================================="
echo ""

# --------------------------------------------------------------------------
# Confirmation guard for a real delete
# --------------------------------------------------------------------------
if [[ $DRY_RUN -eq 0 ]]; then
  echo "This will PERMANENTLY DELETE the data above. This cannot be undone."
  if [[ -t 0 ]]; then
    read -r -p "Type '$CONFIRM_PHRASE' to proceed: " typed
    [[ "$typed" == "$CONFIRM_PHRASE" ]] || { echo "Aborted: phrase did not match." >&2; exit 1; }
  else
    echo "ERROR: real delete needs an interactive terminal to confirm the phrase." >&2
    exit 1
  fi
fi

# --------------------------------------------------------------------------
# 1) Cognito -- delete all users in the pool
# --------------------------------------------------------------------------
reset_cognito() {
  echo "--- Cognito: $POOL_ID ---"
  local count=0 token="" page u
  while :; do
    if [[ -n "$token" ]]; then
      page="$(aws_ cognito-idp list-users --user-pool-id "$POOL_ID" --max-items 60 --starting-token "$token" --output json)"
    else
      page="$(aws_ cognito-idp list-users --user-pool-id "$POOL_ID" --max-items 60 --output json)"
    fi
    while IFS= read -r u; do
      [[ -z "$u" ]] && continue
      count=$((count + 1))
      if [[ $DRY_RUN -eq 0 ]]; then
        aws_ cognito-idp admin-delete-user --user-pool-id "$POOL_ID" --username "$u"
      fi
    done < <(echo "$page" | jq -r '.Users[].Username')
    token="$(echo "$page" | jq -r '.NextToken // empty')"
    [[ -z "$token" ]] && break
  done
  if [[ $DRY_RUN -eq 1 ]]; then
    echo "Cognito users that WOULD be deleted: $count"
  else
    echo "Cognito users deleted: $count"
  fi
}

# --------------------------------------------------------------------------
# 2) DynamoDB -- delete every item in each table
# --------------------------------------------------------------------------
# Flush a DynamoDB delete batch read on stdin (one {DeleteRequest:...} per line).
# $1 = table name. Honours the 25-per-batch limit and retries unprocessed.
flush_batch() {
  local table="$1" req attempt=0 backoff=1 resp unproc
  req="$(jq -s -c --arg t "$table" '{($t): .}')"
  while :; do
    resp="$(aws_ dynamodb batch-write-item --request-items "$req" --output json)"
    unproc="$(echo "$resp" | jq -c '.UnprocessedItems // {}')"
    [[ "$unproc" == "{}" || "$unproc" == "null" ]] && break
    attempt=$((attempt + 1))
    if [[ $attempt -gt 8 ]]; then
      echo "ERROR: unprocessed items still remain after retries for $table" >&2
      exit 1
    fi
    sleep "$backoff"; backoff=$((backoff * 2))
    req="$unproc"
  done
}

reset_dynamo() {
  local table keys_json proj names_json proj_parts i k count token page item
  local delreq batch_tmp batch_n
  for table in "${TABLES[@]}"; do
    echo "--- DynamoDB: $table ---"
    # Key attribute names (hash + optional range).
    keys_json="$(aws_ dynamodb describe-table --table-name "$table" --output json \
      | jq -c '[.Table.KeySchema[].AttributeName]')"

    # Projection expression using aliases to dodge reserved words.
    proj_parts=""; names_json="{}"; i=0
    while IFS= read -r k; do
      [[ -z "$k" ]] && continue
      proj_parts="${proj_parts:+$proj_parts,}#k$i"
      names_json="$(echo "$names_json" | jq -c --arg a "#k$i" --arg n "$k" '. + {($a): $n}')"
      i=$((i + 1))
    done < <(echo "$keys_json" | jq -r '.[]')
    proj="$proj_parts"

    count=0; token=""
    # Temp file collects DeleteRequest lines; flushed every 25.
    batch_tmp="$(mktemp)"; batch_n=0
    while :; do
      if [[ -n "$token" ]]; then
        page="$(aws_ dynamodb scan --table-name "$table" \
          --projection-expression "$proj" \
          --expression-attribute-names "$names_json" \
          --max-items 200 --starting-token "$token" --output json)"
      else
        page="$(aws_ dynamodb scan --table-name "$table" \
          --projection-expression "$proj" \
          --expression-attribute-names "$names_json" \
          --max-items 200 --output json)"
      fi

      # Each item is already a map of ONLY the key attributes.
      while IFS= read -r item; do
        [[ -z "$item" ]] && continue
        count=$((count + 1))
        if [[ $DRY_RUN -eq 0 ]]; then
          delreq="$(jq -c '{DeleteRequest:{Key:.}}' <<<"$item")"
          echo "$delreq" >>"$batch_tmp"
          batch_n=$((batch_n + 1))
          if [[ $batch_n -eq 25 ]]; then
            flush_batch "$table" <"$batch_tmp"
            : >"$batch_tmp"; batch_n=0
          fi
        fi
      done < <(echo "$page" | jq -c '.Items[]')

      token="$(echo "$page" | jq -r '.NextToken // empty')"
      [[ -z "$token" ]] && break
    done

    if [[ $DRY_RUN -eq 0 && $batch_n -gt 0 ]]; then
      flush_batch "$table" <"$batch_tmp"
    fi
    rm -f "$batch_tmp"

    if [[ $DRY_RUN -eq 1 ]]; then
      echo "Items that WOULD be deleted in $table: $count"
    else
      echo "Items deleted in $table: $count"
    fi
  done
}

# --------------------------------------------------------------------------
# 3) S3 -- delete every object under each prefix (versioned or not)
# --------------------------------------------------------------------------
reset_s3() {
  local versioned prefix
  echo "--- S3: s3://$BUCKET ---"
  # An unversioned bucket returns an empty body; treat empty as "Disabled".
  versioned="$(aws_ s3api get-bucket-versioning --bucket "$BUCKET" --output json 2>/dev/null | jq -r '.Status // empty')"
  [[ -z "$versioned" ]] && versioned="Disabled"
  echo "Bucket versioning: $versioned"

  for prefix in "${PREFIXES[@]}"; do
    echo "Prefix: $prefix"
    if [[ "$versioned" == "Enabled" || "$versioned" == "Suspended" ]]; then
      delete_s3_versions "$prefix"
    else
      delete_s3_current "$prefix"
    fi
  done
}

# Non-versioned bucket: list-objects-v2 + delete-objects in batches of 1000.
delete_s3_current() {
  local prefix="$1" token="" page n del count=0
  while :; do
    if [[ -n "$token" ]]; then
      page="$(aws_ s3api list-objects-v2 --bucket "$BUCKET" --prefix "$prefix" --max-keys 1000 --continuation-token "$token" --output json)"
    else
      page="$(aws_ s3api list-objects-v2 --bucket "$BUCKET" --prefix "$prefix" --max-keys 1000 --output json)"
    fi
    n="$(echo "$page" | jq '(.Contents // []) | length')"
    count=$((count + n))
    if [[ $DRY_RUN -eq 0 && "$n" -gt 0 ]]; then
      del="$(echo "$page" | jq -c '{Objects: [(.Contents // [])[] | {Key: .Key}], Quiet: true}')"
      aws_ s3api delete-objects --bucket "$BUCKET" --delete "$del" >/dev/null
    fi
    token="$(echo "$page" | jq -r '.NextContinuationToken // empty')"
    [[ -z "$token" ]] && break
  done
  if [[ $DRY_RUN -eq 1 ]]; then
    echo "  objects that WOULD be deleted: $count"
  else
    echo "  objects deleted: $count"
  fi
}

# Versioned bucket: delete every version AND every delete-marker.
delete_s3_versions() {
  local prefix="$1" kmarker="" vmarker="" page n del truncated count=0
  while :; do
    local args=(--bucket "$BUCKET" --prefix "$prefix" --max-keys 1000 --output json)
    [[ -n "$kmarker" ]] && args+=(--key-marker "$kmarker")
    [[ -n "$vmarker" ]] && args+=(--version-id-marker "$vmarker")
    page="$(aws_ s3api list-object-versions "${args[@]}")"

    n="$(echo "$page" | jq '((.Versions // []) + (.DeleteMarkers // [])) | length')"
    count=$((count + n))
    if [[ $DRY_RUN -eq 0 && "$n" -gt 0 ]]; then
      del="$(echo "$page" | jq -c '{Objects: [((.Versions // []) + (.DeleteMarkers // []))[] | {Key: .Key, VersionId: .VersionId}], Quiet: true}')"
      aws_ s3api delete-objects --bucket "$BUCKET" --delete "$del" >/dev/null
    fi

    truncated="$(echo "$page" | jq -r '.IsTruncated')"
    [[ "$truncated" != "true" ]] && break
    kmarker="$(echo "$page" | jq -r '.NextKeyMarker // empty')"
    vmarker="$(echo "$page" | jq -r '.NextVersionIdMarker // empty')"
  done
  if [[ $DRY_RUN -eq 1 ]]; then
    echo "  object versions + markers that WOULD be deleted: $count"
  else
    echo "  object versions + markers deleted: $count"
  fi
}

# --------------------------------------------------------------------------
# Run
# --------------------------------------------------------------------------
reset_cognito
reset_dynamo
reset_s3

echo ""
echo "=========================================================================="
if [[ $DRY_RUN -eq 1 ]]; then
  echo " DRY-RUN complete. Nothing was deleted. Re-run with --yes to delete."
else
  echo " RESET complete for environment '$ENV_SUFFIX'."
fi
echo "=========================================================================="
