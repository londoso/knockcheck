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
  // Asterisk-masked client fields; see maskName/maskAddress. Raw values never
  // leave the server. null when the source field is empty or on NOT_VALID.
  maskedClientName: string | null;
  maskedClientAddress: string | null;
  // Visit reason, returned RAW (never masked) by design. null on NOT_VALID.
  visitReason: string | null;
}

const NOT_VALID: ValidateResult = {
  valid: false,
  workerName: null,
  companyName: null,
  scheduledTime: null,
  photoUrl: null,
  maskedClientName: null,
  maskedClientAddress: null,
  visitReason: null,
};

/**
 * Mask the client name: for each space-separated word, keep the first
 * min(2, len-1) characters and replace the rest with '*'. Spaces are kept.
 * A 1-char word stays as-is (min(2,0)=0 visible would hide everything; but
 * len-1=0 means nothing is masked, so a single letter stays visible).
 * E.g. "Carlos Perez" -> "Ca**** P****"; "Ana Maria Gomez" -> "An* Ma*** Go***".
 * Returns null for an empty/nullish input (never invents data).
 */
function maskName(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed
    .split(' ')
    .map((word) => {
      if (word.length === 0) return word;
      const visible = Math.min(2, word.length - 1);
      return word.slice(0, visible) + '*'.repeat(word.length - visible);
    })
    .join(' ');
}

/**
 * Mask the client address: within EACH space-separated word, the first 3
 * NON-SPACE characters stay visible and every later alphanumeric character
 * becomes '*'. Spaces and punctuation (commas, '#', '-', etc.) are kept so the
 * shape is recognisable but the street number, apartment and detail are harder
 * to read. The counter resets at each space, so every word shows its own first
 * 3 characters (short 1-2 char numbers stay fully visible).
 * E.g. "Calle 10 #5-23, Apto 302, Bogota" -> "Cal** 10 #5-**, Apt* 302, Bog***".
 * Returns null for an empty/nullish input.
 */
function maskAddress(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  let shown = 0;
  let out = '';
  for (const ch of trimmed) {
    if (ch === ' ') {
      out += ch;
      shown = 0; // Reset per word: each space-separated word shows its own first 3.
      continue;
    }
    if (shown < 3) {
      out += ch;
      shown += 1;
      continue;
    }
    // Mask only alphanumerics (letters/digits, incl. accented); keep punctuation.
    out += /[\p{L}\p{N}]/u.test(ch) ? '*' : ch;
  }
  return out;
}

interface VisitRow {
  workerId?: string;
  accountId?: string;
  scheduledTime?: number;
  status?: string;
  clientName?: string;
  clientAddress?: string;
  visitReason?: string;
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

  // 4. Success: the display fields plus the MASKED client name/address. The raw
  // clientName/clientAddress are masked here and never returned. visitReason is
  // returned RAW (unmasked) by design: the owner wants the resident to see it.
  return {
    valid: true,
    workerName: worker.name ?? '',
    companyName: account.companyName ?? '',
    scheduledTime,
    photoUrl: await presignPhoto(worker.photoKey),
    maskedClientName: maskName(visit.clientName),
    maskedClientAddress: maskAddress(visit.clientAddress),
    visitReason: visit.visitReason ?? null,
  };
};
