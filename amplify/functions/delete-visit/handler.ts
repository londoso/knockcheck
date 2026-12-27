import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { env } from '$amplify/env/delete-visit';
import { notifyWorker } from '../shared/notify';

/**
 * Cancel a scheduled visit, owner-scoped, and notify the worker if subscribed.
 *
 * This is a SOFT cancel: the Visit row is kept and its `status` is set to
 * 'cancelled' (no hard delete). Ownership is verified against the stored owner
 * field before any change. If the assigned worker has notifyOnCancelled=true,
 * the CANCELLED email is sent (worker-safe fields only) before the row is
 * updated, so the worker/company details are available to build the message.
 * The notification is best-effort and never blocks the cancel.
 *
 * If the visit is already cancelled, this is a no-op: it returns ok with a
 * message and does NOT re-send the email.
 */

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

interface VisitRow {
  id?: string;
  owner?: string;
  accountId?: string;
  workerId?: string;
  scheduledTime?: number;
  status?: string;
}

interface WorkerRow {
  name?: string;
  email?: string;
  notifyOnCancelled?: boolean;
}

interface AccountRow {
  companyName?: string;
}

interface Result {
  ok: boolean;
  message?: string;
}

function callerOwns(owner: string | undefined, sub: string, username: string): boolean {
  if (!owner) return false;
  if (owner === `${sub}::${username}`) return true;
  const [ownerSub] = owner.split('::');
  return ownerSub === sub;
}

export const handler = async (event: {
  arguments?: { visitId?: string };
  identity?: { username?: string; sub?: string };
}): Promise<Result> => {
  const visitId = event.arguments?.visitId;
  if (!visitId) return { ok: false, message: 'visitId is required' };

  const sub = event.identity?.sub;
  if (!sub) return { ok: false, message: 'unauthenticated' };
  const username = event.identity?.username ?? sub;

  // 1. Load and verify ownership.
  const got = await ddb.send(
    new GetCommand({ TableName: env.VISIT_TABLE_NAME, Key: { id: visitId } }),
  );
  const visit = got.Item as VisitRow | undefined;
  if (!visit) return { ok: false, message: 'Visit not found.' };
  if (!callerOwns(visit.owner, sub, username)) {
    return { ok: false, message: 'You do not have access to this visit.' };
  }

  // Already cancelled: no-op, don't re-send the email.
  if (visit.status === 'cancelled') {
    return { ok: true, message: 'Visit is already cancelled.' };
  }

  // 2. Notify the worker (worker-safe fields only) BEFORE cancelling, if subscribed.
  if (visit.workerId) {
    try {
      const workerRes = await ddb.send(
        new GetCommand({ TableName: env.WORKER_TABLE_NAME, Key: { id: visit.workerId } }),
      );
      const worker = workerRes.Item as WorkerRow | undefined;
      if (worker?.notifyOnCancelled && worker.email) {
        let companyName = '';
        if (visit.accountId) {
          const accountRes = await ddb.send(
            new GetCommand({ TableName: env.ACCOUNT_TABLE_NAME, Key: { id: visit.accountId } }),
          );
          companyName = (accountRes.Item as AccountRow | undefined)?.companyName ?? '';
        }
        await notifyWorker({
          fromAddress: env.SES_FROM_ADDRESS,
          toAddress: worker.email,
          kind: 'cancelled',
          workerName: worker.name ?? '',
          companyName,
          scheduledTime: Number(visit.scheduledTime ?? 0),
        });
      }
    } catch {
      // Notification is best-effort; proceed to cancel regardless.
    }
  }

  // 3. Cancel the row (soft): set status='cancelled', keep the row.
  await ddb.send(
    new UpdateCommand({
      TableName: env.VISIT_TABLE_NAME,
      Key: { id: visitId },
      UpdateExpression: 'SET #status = :cancelled, #updatedAt = :now',
      ExpressionAttributeNames: { '#status': 'status', '#updatedAt': 'updatedAt' },
      ExpressionAttributeValues: {
        ':cancelled': 'cancelled',
        ':now': new Date().toISOString(),
      },
    }),
  );

  return { ok: true };
};
