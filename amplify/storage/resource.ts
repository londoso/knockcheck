import { defineStorage } from '@aws-amplify/backend';

/**
 * Worker photo storage for KnockCheck.
 *
 * Photos live under `worker-photos/*`. Company staff (signed in) upload and
 * read them. The public receiver page never lists the bucket; it only ever
 * receives a short-lived presigned URL minted inside the validate function,
 * mirroring a short-lived presigned GET. The validate function is
 * granted read access to this bucket in `amplify/backend.ts`.
 *
 * Because the user pool uses Cognito groups (owner/admin/worker), a signed-in
 * staff user assumes their GROUP role, not the generic `authenticated` role.
 * The group roles carry no S3 policy by default, so the grant must target the
 * groups that upload: `owner` and `admin`. The `worker` group does not upload
 * photos, so it gets no grant here. The `authenticated` grant is kept as a
 * belt-and-suspenders fallback for any signed-in identity not in a group.
 */
export const storage = defineStorage({
  name: 'knockcheck-worker-photos',
  access: (allow) => ({
    'worker-photos/*': [
      allow.groups(['owner', 'admin']).to(['read', 'write', 'delete']),
      allow.authenticated.to(['read', 'write', 'delete']),
    ],
    // Company logos. Owner/admin staff upload, read and delete them. The
    // `worker` group gets READ-ONLY: a worker must read their own company's
    // logo to render it in the voucher header (same as the owner voucher).
    // Without this read grant the worker's group role has no S3 policy for
    // this prefix, so the presigned getUrl returns a 403 and the <img> breaks.
    // Workers never upload or delete a logo, so no write/delete for them. Not a
    // public prefix; the app reads a logo via a short-lived presigned getUrl.
    'company-logos/*': [
      allow.groups(['owner', 'admin']).to(['read', 'write', 'delete']),
      allow.groups(['worker']).to(['read']),
      allow.authenticated.to(['read', 'write', 'delete']),
    ],
  }),
});
