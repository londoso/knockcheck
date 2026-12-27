import { createHash, randomBytes } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, GetCommand } from '@aws-sdk/lib-dynamodb';
import { env } from '$amplify/env/schedule-visit';
import { notifyWorker } from '../shared/notify';

interface WorkerRow {
  name?: string;
  email?: string;
  notifyOnScheduled?: boolean;
}

interface AccountRow {
  companyName?: string;
}

/**
 * Mint a visit token and persist only its hash.
 *
 * - `newOpaqueToken()` yields >= 128 bits of entropy, URL-safe.
 * - Only `sha256(token)` is stored, never the raw token.
 * - The raw token is returned to the caller exactly once (for the QR).
 */

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

function newOpaqueToken(): string {
  // 32 random bytes (256 bits), URL-safe encoding.
  return randomBytes(32).toString('base64url');
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

interface ScheduleResult {
  visitId: string;
  /** Raw token, returned ONCE so the frontend can build the QR. Never stored. */
  token: string;
}

export const handler = async (event: {
  arguments?: {
    accountId?: string;
    workerId?: string;
    scheduledTime?: number;
    clientName?: string;
    clientAddress?: string;
    visitReason?: string;
  };
  identity?: { username?: string; sub?: string; claims?: Record<string, unknown> };
}): Promise<ScheduleResult> => {
  const { accountId, workerId, scheduledTime, clientName, clientAddress, visitReason } =
    event.arguments ?? {};
  if (!accountId || !workerId || !scheduledTime) {
    throw new Error('accountId, workerId and scheduledTime are required');
  }
  if (!clientName || !clientAddress || !visitReason) {
    throw new Error('clientName, clientAddress and visitReason are required');
  }

  // The signed-in caller owns the row, so owner-based auth scopes reads to them.
  // Amplify owner-auth compares the stored value against `${sub}::${username}`,
  // so the owner field must carry both. When username is absent, fall back to
  // sub so it becomes `sub::sub` (matching how the Worker model is written).
  const sub = event.identity?.sub;
  if (!sub) {
    throw new Error('unauthenticated');
  }
  const username = event.identity?.username ?? sub;
  const owner = `${sub}::${username}`;

  const token = newOpaqueToken();
  const visitId = randomBytes(16).toString('hex');
  const nowIso = new Date().toISOString();

  // Look up the worker's name once, up front, so it is persisted ON the Visit
  // row. Stored here it survives the worker being deleted, so the Visits table
  // can always show a name instead of a dangling id. The same lookup result is
  // reused below for the best-effort notification.
  let worker: WorkerRow | undefined;
  try {
    const workerRes = await ddb.send(
      new GetCommand({ TableName: env.WORKER_TABLE_NAME, Key: { id: workerId } }),
    );
    worker = workerRes.Item as WorkerRow | undefined;
  } catch {
    // A failed lookup must not block scheduling; workerName is left unset and
    // the frontend falls back to the live name or a dash.
  }

  await ddb.send(
    new PutCommand({
      TableName: env.VISIT_TABLE_NAME,
      Item: {
        id: visitId,
        accountId,
        workerId,
        workerName: worker?.name ?? null,
        scheduledTime: Number(scheduledTime),
        // Private client details, staff-only. Never read by the public validate path.
        clientName,
        clientAddress,
        visitReason,
        status: 'scheduled',
        tokenHash: sha256Hex(token), // store ONLY the hash; never the raw token
        createdAt: nowIso,
        updatedAt: nowIso,
        // Amplify owner-auth fields: `owner` must carry the identity claim.
        owner,
      },
      ConditionExpression: 'attribute_not_exists(id)',
    }),
  );

  // Notify the assigned worker if they are subscribed. Worker-safe fields only
  // (date/time, their name, company) -- never any client PII. Best-effort: a
  // failed or unsubscribed notification never fails the scheduling. Reuses the
  // worker looked up above for workerName.
  try {
    if (worker?.notifyOnScheduled && worker.email) {
      const accountRes = await ddb.send(
        new GetCommand({ TableName: env.ACCOUNT_TABLE_NAME, Key: { id: accountId } }),
      );
      const companyName = (accountRes.Item as AccountRow | undefined)?.companyName ?? '';
      await notifyWorker({
        fromAddress: env.SES_FROM_ADDRESS,
        toAddress: worker.email,
        kind: 'scheduled',
        workerName: worker.name ?? '',
        companyName,
        scheduledTime: Number(scheduledTime),
      });
    }
  } catch {
    // Notification is best-effort; the visit is already scheduled.
  }

  return { visitId, token };
};
