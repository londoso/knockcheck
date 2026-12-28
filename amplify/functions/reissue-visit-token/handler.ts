import { createHash, randomBytes } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  UpdateCommand,
  GetCommand,
  QueryCommand,
} from '@aws-sdk/lib-dynamodb';
import { env } from '$amplify/env/reissue-visit-token';

/**
 * Re-issue a visit's QR token and persist only its hash.
 *
 * Because the raw token is NEVER stored (only sha256(token) lives on the Visit
 * row), the original QR cannot be reprinted. To print a voucher again, this
 * function mints a FRESH token, rotates the Visit's `tokenHash` to the new
 * token's hash, and returns the raw token to the caller exactly once (for the
 * QR). The old token stops validating the instant its hash is overwritten.
 *
 * Validity window: the public validate path measures the 24h window from the
 * visit's `scheduledTime` (now > scheduledTime + 24h). Re-issuing does NOT move
 * scheduledTime, so the reprinted QR is valid for the same 24h window as the
 * original. The reissue merely replaces the credential; it does not extend or
 * reset the schedule-anchored expiry.
 *
 * - `newOpaqueToken()` yields 256 bits of entropy, URL-safe.
 * - Only `sha256(token)` is stored, never the raw token.
 * - Two callers may reissue, each scoped to their OWN visit:
 *     - company staff: the owner-scoped condition (`owner = ${sub}::${username}`)
 *       ensures a company can only rotate its own visit;
 *     - the assigned worker: resolved from the caller's `sub` to their Worker
 *       row (byLoginSub index); reissue is allowed only when the visit's
 *       workerId matches that worker. A worker can never rotate another
 *       worker's or another company's token.
 */

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

function newOpaqueToken(): string {
  // 32 random bytes (256 bits), URL-safe encoding.
  return randomBytes(32).toString('base64url');
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

interface ReissueResult {
  visitId: string;
  /** Raw token, returned ONCE so the frontend can build the QR. Never stored. */
  token: string;
}

export const handler = async (event: {
  arguments?: { visitId?: string };
  identity?: { username?: string; sub?: string; claims?: Record<string, unknown> };
}): Promise<ReissueResult> => {
  const { visitId } = event.arguments ?? {};
  if (!visitId) {
    throw new Error('visitId is required');
  }

  // The signed-in caller owns the row; owner-based auth scopes writes to them.
  // Owner-auth stores the value as `${sub}::${username}`, so the condition must
  // match that same form. When username is absent, fall back to sub (`sub::sub`).
  const sub = event.identity?.sub;
  if (!sub) {
    throw new Error('unauthenticated');
  }
  const username = event.identity?.username ?? sub;
  const owner = `${sub}::${username}`;

  // Is the caller the worker assigned to this visit? Resolve sub -> Worker row,
  // then require the visit's workerId to match that worker.
  let workerScopedId: string | undefined;
  const byLogin = await ddb.send(
    new QueryCommand({
      TableName: env.WORKER_TABLE_NAME,
      IndexName: 'byLoginSub',
      KeyConditionExpression: 'loginSub = :s',
      ExpressionAttributeValues: { ':s': sub },
      Limit: 1,
    }),
  );
  const myWorker = byLogin.Items?.[0] as { id?: string } | undefined;
  if (myWorker?.id) {
    const visitRes = await ddb.send(
      new GetCommand({ TableName: env.VISIT_TABLE_NAME, Key: { id: visitId } }),
    );
    const visit = visitRes.Item as { workerId?: string } | undefined;
    if (visit?.workerId && visit.workerId === myWorker.id) {
      workerScopedId = myWorker.id;
    }
  }

  const token = newOpaqueToken();
  const nowIso = new Date().toISOString();

  // Rotate the stored hash. Staff are scoped by the owner condition; a worker
  // is scoped by their own workerId. Both guarantee a caller can only rotate a
  // visit that is theirs, so no one can re-issue another party's token.
  await ddb.send(
    new UpdateCommand({
      TableName: env.VISIT_TABLE_NAME,
      Key: { id: visitId },
      UpdateExpression: 'SET tokenHash = :h, updatedAt = :u',
      ConditionExpression: workerScopedId
        ? 'attribute_exists(id) AND workerId = :wid'
        : 'attribute_exists(id) AND #owner = :owner',
      ExpressionAttributeNames: workerScopedId ? undefined : { '#owner': 'owner' },
      ExpressionAttributeValues: workerScopedId
        ? {
            ':h': sha256Hex(token),
            ':u': nowIso,
            ':wid': workerScopedId,
          }
        : {
            ':h': sha256Hex(token), // store ONLY the hash; never the raw token
            ':u': nowIso,
            ':owner': owner,
          },
    }),
  );

  return { visitId, token };
};
