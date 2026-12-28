import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand, GetCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { env } from '$amplify/env/my-visits';

/**
 * A signed-in worker's own visits, in a safe shape.
 *
 * Resolve the caller's Cognito `sub` to their Worker row (through the
 * `byLoginSub` index), then return ONLY that worker's visits. By the owner's
 * decision each item now carries the client's name, address and visit reason
 * for the worker's OWN visits: worker name, company name, scheduled time,
 * status, plus clientName/clientAddress/visitReason. The byLoginSub ->
 * workerId scoping is unchanged, so a caller never sees another worker's or
 * company's visits. A caller with no matching Worker row (e.g. company staff,
 * or a worker not yet linked) gets an empty list. The public validateVisit
 * surface is untouched and still masks these fields.
 *
 * shortcut: visits are read with a Scan + workerId filter because the Visit
 * table has no byWorkerId index. At hackathon scale this is fine; add a
 * `byWorkerId` secondary index and switch to a Query if visit volume grows.
 */

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

interface WorkerRow {
  id?: string;
  name?: string;
  accountId?: string;
}

interface VisitRow {
  id?: string;
  workerId?: string;
  scheduledTime?: number;
  status?: string;
  clientName?: string;
  clientAddress?: string;
  visitReason?: string;
}

interface MyVisitItem {
  visitId: string;
  workerName: string;
  companyName: string;
  scheduledTime: number;
  status: string;
  clientName: string;
  clientAddress: string;
  visitReason: string;
}

interface MyVisitsResult {
  workerName: string | null;
  companyName: string | null;
  // Company logo S3 key, same for all of this worker's visits. The frontend
  // presigns it (useLogoUrl) to show the logo on the voucher, like the owner.
  logoKey: string | null;
  visits: MyVisitItem[];
}

const EMPTY: MyVisitsResult = { workerName: null, companyName: null, logoKey: null, visits: [] };

export const handler = async (event: {
  identity?: { sub?: string };
}): Promise<MyVisitsResult> => {
  const sub = event.identity?.sub;
  if (!sub) return EMPTY;

  // 1. Resolve the caller to their own Worker row by loginSub.
  const byLogin = await ddb.send(
    new QueryCommand({
      TableName: env.WORKER_TABLE_NAME,
      IndexName: 'byLoginSub',
      KeyConditionExpression: 'loginSub = :s',
      ExpressionAttributeValues: { ':s': sub },
      Limit: 1,
    }),
  );
  const worker = byLogin.Items?.[0] as WorkerRow | undefined;
  if (!worker?.id) return EMPTY;

  // 2. Company name and logo key for the voucher header.
  let companyName = '';
  let logoKey: string | null = null;
  if (worker.accountId) {
    const accountRes = await ddb.send(
      new GetCommand({ TableName: env.ACCOUNT_TABLE_NAME, Key: { id: worker.accountId } }),
    );
    const account = accountRes.Item as { companyName?: string; logoKey?: string } | undefined;
    companyName = account?.companyName ?? '';
    logoKey = account?.logoKey ?? null;
  }

  // 3. This worker's visits only (scan + filter by workerId).
  const workerName = worker.name ?? '';
  const visits: MyVisitItem[] = [];
  let lastKey: Record<string, unknown> | undefined;
  do {
    const page = await ddb.send(
      new ScanCommand({
        TableName: env.VISIT_TABLE_NAME,
        FilterExpression: 'workerId = :w',
        ExpressionAttributeValues: { ':w': worker.id },
        ExclusiveStartKey: lastKey,
      }),
    );
    for (const item of (page.Items ?? []) as VisitRow[]) {
      if (!item.id) continue;
      visits.push({
        visitId: item.id,
        workerName,
        companyName,
        scheduledTime: Number(item.scheduledTime ?? 0),
        status: item.status ?? 'scheduled',
        // Owner's decision: the assigned worker sees the client details for
        // their OWN visits. Still scoped to this worker only (filter above).
        clientName: item.clientName ?? '',
        clientAddress: item.clientAddress ?? '',
        visitReason: item.visitReason ?? '',
      });
    }
    lastKey = page.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (lastKey);

  visits.sort((a, b) => a.scheduledTime - b.scheduledTime);
  return { workerName, companyName, logoKey, visits };
};
