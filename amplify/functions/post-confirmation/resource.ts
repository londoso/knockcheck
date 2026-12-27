import { defineFunction } from '@aws-amplify/backend';

/**
 * Post-confirmation Cognito trigger.
 *
 * In this MVP every user who signs up through the app is a company owner:
 * there is no worker self-signup. Worker logins are created by the
 * `createWorkerLogin` function with AdminCreateUser and are added to the
 * `worker` group by that handler, not here.
 *
 * On confirmation this adds the user to the `owner` group ONLY when they are
 * in no group yet, so a worker (already in `worker` at confirmation time) is
 * never also made an owner. It is idempotent and never throws, so it can never
 * block sign-in. The user pool id and the AdminAddUserToGroup IAM permission
 * are wired in `amplify/backend.ts`.
 */
export const postConfirmation = defineFunction({
  name: 'post-confirmation',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 15,
});
