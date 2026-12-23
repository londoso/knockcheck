import { defineStorage } from '@aws-amplify/backend';

/**
 * Worker photo storage for KnockCheck.
 *
 * Photos live under `worker-photos/*`. Company staff (signed in) upload and
 * read them. The public receiver page never lists the bucket; it only ever
 * receives a short-lived presigned URL minted inside the validate function,
 * mirroring a short-lived presigned GET. The validate function is
 * granted read access to this bucket in `amplify/backend.ts`.
 */
export const storage = defineStorage({
  name: 'knockcheck-worker-photos',
  access: (allow) => ({
    'worker-photos/*': [
      allow.authenticated.to(['read', 'write', 'delete']),
    ],
  }),
});
