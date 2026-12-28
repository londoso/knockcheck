import { defineFunction } from '@aws-amplify/backend';

/**
 * Worker login creation function (company staff only: owner/admin).
 *
 * Backs the `createWorkerLogin` custom mutation. When the company registers a
 * worker (Option A), this creates a Cognito user for the worker's email in the
 * `worker` group, sends the email invite with a temporary password, and returns
 * the new user's `sub` so the caller can store it on the Worker row (`loginSub`)
 * and scope that worker's visits to them.
 *
 * It never touches the public validate surface. The user pool id and the Cognito
 * admin IAM permissions are wired in `amplify/backend.ts`.
 */
export const createWorkerLogin = defineFunction({
  name: 'create-worker-login',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 15,
});
