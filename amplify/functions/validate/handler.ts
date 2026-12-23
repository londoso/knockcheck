import { createHash } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand, GetCommand } from '@aws-sdk/lib-dynamodb';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '$amplify/env/validate-visit';

/**
 * Receiver validation (the only public backend surface).
 *
 * - Resolve the visit by sha256(token) through the `byTokenHash` index.
 * - Apply the 24h expiry in code (never DynamoDB TTL): `now > scheduledTime + 24h`.
 * - Flatten missing / invalid / cancelled / expired to ONE generic response so
 *   an attacker cannot tell valid tokens from invalid ones (anti-enumeration).
 * - On success return only four display fields; never the token, hash, or any
 *   client PII.
 */

// Visit lifecycle window: a visit validates for 24h after its scheduled time.
// A visit validates for 24 hours after its scheduled time.
const WINDOW_SECONDS = 24 * 60 * 60;

// Photo presign lifetime: short-lived (5 minutes).
const PHOTO_URL_TTL_SECONDS = 5 * 60;

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const s3 = new S3Client({});

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/** The single generic answer for every invalid case. */
interface ValidateResult {
  valid: boolean;
  workerName: string | null;
  companyName: string | null;
  scheduledTime: number | null;
  photoUrl: string | null;
}

const NOT_VALID: ValidateResult = {
  valid: false,
  workerName: null,
  companyName: null,
  scheduledTime: null,
  photoUrl: null,
};

interface VisitRow {
  workerId?: string;
  accountId?: string;
  scheduledTime?: number;
  status?: string;
}

interface WorkerRow {
  name?: string;
  photoKey?: string;
}

interface AccountRow {
  companyName?: string;
}

async function presignPhoto(photoKey?: string): Promise<string | null> {
  if (!photoKey) return null;
  try {
    return await getSignedUrl(
      s3,
      new GetObjectCommand({ Bucket: env.PHOTO_BUCKET_NAME, Key: photoKey }),
      { expiresIn: PHOTO_URL_TTL_SECONDS },
    );
  } catch {
    // Signing must never turn a valid visit into an error; show it without a photo.
    return null;
  }
}

export const handler = async (event: {
  arguments?: { token?: string };
}): Promise<ValidateResult> => {
  const token = event.arguments?.token ?? '';
  if (!token) return NOT_VALID;

  // 1. Resolve the visit by token hash (never by the raw token).
  const byHash = await ddb.send(
    new QueryCommand({
      TableName: env.VISIT_TABLE_NAME,
      IndexName: 'byTokenHash',
      KeyConditionExpression: 'tokenHash = :h',
      ExpressionAttributeValues: { ':h': sha256Hex(token) },
      Limit: 1,
    }),
  );
  const visit = byHash.Items?.[0] as VisitRow | undefined;

  // Missing or cancelled => generic (same as invalid).
  if (!visit || visit.status === 'cancelled') return NOT_VALID;

  // 2. 24h expiry, evaluated here (not TTL).
  const scheduledTime = Number(visit.scheduledTime ?? 0);
  const now = Math.floor(Date.now() / 1000);
  if (!scheduledTime || now > scheduledTime + WINDOW_SECONDS) return NOT_VALID;

  // 3. Load worker and company; any gap => generic.
  if (!visit.workerId || !visit.accountId) return NOT_VALID;
  const [workerRes, accountRes] = await Promise.all([
    ddb.send(new GetCommand({ TableName: env.WORKER_TABLE_NAME, Key: { id: visit.workerId } })),
    ddb.send(new GetCommand({ TableName: env.ACCOUNT_TABLE_NAME, Key: { id: visit.accountId } })),
  ]);
  const worker = workerRes.Item as WorkerRow | undefined;
  const account = accountRes.Item as AccountRow | undefined;
  if (!worker || !account) return NOT_VALID;

  // 4. Success: only the four display fields, nothing else.
  return {
    valid: true,
    workerName: worker.name ?? '',
    companyName: account.companyName ?? '',
    scheduledTime,
    photoUrl: await presignPhoto(worker.photoKey),
  };
};
