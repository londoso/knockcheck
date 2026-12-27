import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import {
  CognitoIdentityProviderClient,
  AdminDeleteUserCommand,
  ListUsersCommand,
  UserNotFoundException,
} from '@aws-sdk/client-cognito-identity-provider';
import { env } from '$amplify/env/delete-worker';

/**
 * Delete a worker fully, owner-scoped.
 *
 * Order: verify ownership, then remove the Cognito login (so the email is
 * freed), then the S3 photo, then the Worker row last. Each external delete is
 * best-effort and tolerant of an already-gone resource, so a partial earlier
 * run can be completed by re-running. The row is deleted last so a failure
 * mid-way leaves the worker still listed (and re-deletable) rather than
 * orphaning a login/photo with no row pointing at them.
 */

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const s3 = new S3Client({});
const cognito = new CognitoIdentityProviderClient({});

interface WorkerRow {
  id?: string;
  owner?: string;
  photoKey?: string;
  loginSub?: string;
}

interface Result {
  ok: boolean;
  message?: string;
}

/** Amplify owner-auth stores `${sub}::${username}`; the caller owns the row
 * when either half matches their identity. */
function callerOwns(owner: string | undefined, sub: string, username: string): boolean {
  if (!owner) return false;
  if (owner === `${sub}::${username}`) return true;
  const [ownerSub] = owner.split('::');
  return ownerSub === sub;
}

/** Find the Cognito username for a given sub so AdminDeleteUser can target it.
 * The worker was created with email as username, but we never trust a stored
 * email here -- we resolve by the immutable sub. */
async function usernameForSub(userPoolId: string, sub: string): Promise<string | undefined> {
  const res = await cognito.send(
    new ListUsersCommand({
      UserPoolId: userPoolId,
      Filter: `sub = "${sub}"`,
      Limit: 1,
    }),
  );
  return res.Users?.[0]?.Username;
}

export const handler = async (event: {
  arguments?: { workerId?: string };
  identity?: { username?: string; sub?: string };
}): Promise<Result> => {
  const workerId = event.arguments?.workerId;
  if (!workerId) return { ok: false, message: 'workerId is required' };

  const sub = event.identity?.sub;
  if (!sub) return { ok: false, message: 'unauthenticated' };
  const username = event.identity?.username ?? sub;

  // 1. Load the row and verify ownership before deleting anything.
  const got = await ddb.send(
    new GetCommand({ TableName: env.WORKER_TABLE_NAME, Key: { id: workerId } }),
  );
  const worker = got.Item as WorkerRow | undefined;
  if (!worker) return { ok: false, message: 'Worker not found.' };
  if (!callerOwns(worker.owner, sub, username)) {
    return { ok: false, message: 'You do not have access to this worker.' };
  }

  // 2. Cognito login (free the email). Best-effort, tolerant of missing user.
  if (worker.loginSub) {
    try {
      const cognitoUsername = await usernameForSub(env.USER_POOL_ID, worker.loginSub);
      if (cognitoUsername) {
        await cognito.send(
          new AdminDeleteUserCommand({
            UserPoolId: env.USER_POOL_ID,
            Username: cognitoUsername,
          }),
        );
      }
    } catch (err) {
      if (!(err instanceof UserNotFoundException)) {
        return {
          ok: false,
          message: err instanceof Error ? `Could not delete the login: ${err.message}` : 'Could not delete the login.',
        };
      }
    }
  }

  // 3. S3 photo. DeleteObject is idempotent (no error if the key is gone).
  if (worker.photoKey) {
    try {
      await s3.send(
        new DeleteObjectCommand({ Bucket: env.PHOTO_BUCKET_NAME, Key: worker.photoKey }),
      );
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? `Could not delete the photo: ${err.message}` : 'Could not delete the photo.',
      };
    }
  }

  // 4. The Worker row, last.
  await ddb.send(
    new DeleteCommand({ TableName: env.WORKER_TABLE_NAME, Key: { id: workerId } }),
  );

  return { ok: true };
};
