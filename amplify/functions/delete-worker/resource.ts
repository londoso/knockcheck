import { defineFunction } from '@aws-amplify/backend';

/**
 * Worker deletion function (signed-in company staff only).
 *
 * Backs the `deleteWorker` custom mutation. Deleting a worker removes three
 * things that a browser cannot touch safely: the Worker row, its S3 photo
 * (admin delete on the bucket), and its own Cognito login user (AdminDeleteUser,
 * so the email is freed). The handler first loads the Worker row and verifies
 * it belongs to the caller (owner match) before deleting anything.
 *
 * Table name, bucket name, user pool id and the IAM grants are wired in
 * `amplify/backend.ts`; it runs in the data resource group to avoid a circular
 * dependency.
 */
export const deleteWorker = defineFunction({
  name: 'delete-worker',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 15,
  resourceGroupName: 'data',
});
