import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { validateVisit } from '../functions/validate/resource';
import { scheduleVisit } from '../functions/schedule-visit/resource';
import { reissueVisitToken } from '../functions/reissue-visit-token/resource';
import { createWorkerLogin } from '../functions/create-worker-login/resource';
import { myVisits } from '../functions/my-visits/resource';
import { deleteWorker } from '../functions/delete-worker/resource';
import { deleteVisit } from '../functions/delete-visit/resource';

/**
 * KnockCheck data backend.
 *
 * A company (Account) has staff (AppUser) and workers (Worker); each Visit
 * mints a per-visit QR token that validates for 24h. The raw token is NEVER
 * stored: only its sha256 hash lives on the Visit row, looked up through the
 * `byTokenHash` secondary index.
 *
 * All four models use owner-based auth, so a company only ever reads its own
 * rows. The ONLY public surface is the `validateVisit` custom query, gated on
 * the query itself (never on a model). `scheduleVisit` and `validateVisit` are
 * backed by Lambda functions that hold the token-minting and 24h-expiry logic.
 */
const schema = a.schema({
  // A company account.
  Account: a
    .model({
      companyName: a.string().required(),
      // S3 key of the company logo (under `company-logos/*`), optional.
      // Staff-only, owner-scoped like the rest of the row.
      logoKey: a.string(),
    })
    .authorization((allow) => [allow.owner()]),

  // A staff user (owner or admin) of a company account.
  AppUser: a
    .model({
      email: a.email().required(),
      role: a.enum(['owner', 'admin']),
      accountId: a.id().required(),
    })
    .authorization((allow) => [allow.owner()]),

  // A field worker who gets scheduled to visits.
  Worker: a
    .model({
      name: a.string().required(),
      // Login email for the worker's own Cognito user (Option A: the company
      // sets it at registration). Required.
      email: a.email().required(),
      // S3 key of the worker photo (under `worker-photos/*`); never public.
      photoKey: a.string(),
      accountId: a.id().required(),
      // Cognito `sub` of the worker's own login, stored so `myVisits` can scope
      // visits to the signed-in worker. Set by `createWorkerLogin`.
      loginSub: a.string(),
      // Two independent email subscriptions. When true, the worker is emailed
      // (at Worker.email) on that event: notifyOnScheduled for a new visit,
      // notifyOnCancelled for a cancellation. Only worker-safe fields are sent
      // (date/time, their name, company) -- never any client PII.
      notifyOnScheduled: a.boolean().default(false),
      notifyOnCancelled: a.boolean().default(false),
    })
    // Secondary index so `myVisits` resolves the caller's sub -> Worker row.
    .secondaryIndexes((index) => [index('loginSub').name('byLoginSub')])
    .authorization((allow) => [allow.owner()]),

  // A scheduled visit and its per-visit QR token (stored only as a hash).
  Visit: a
    .model({
      accountId: a.id().required(),
      workerId: a.id().required(),
      // Worker's display name, copied onto the Visit at creation so it survives
      // the worker being deleted. Staff-only; NEVER added to validateVisit.
      workerName: a.string(),
      // Epoch SECONDS (a.timestamp()).
      scheduledTime: a.timestamp().required(),
      // Private client details, staff-only. NEVER returned by validateVisit.
      clientName: a.string().required(),
      clientAddress: a.string().required(),
      visitReason: a.string().required(),
      status: a.enum(['scheduled', 'cancelled']),
      // sha256(token) only; the raw token is returned once by scheduleVisit.
      tokenHash: a.string().required(),
      createdAt: a.datetime(),
    })
    // Secondary index for the public validate path to resolve by token hash.
    .secondaryIndexes((index) => [index('tokenHash').name('byTokenHash')])
    .authorization((allow) => [allow.owner()]),

  // Return shapes of the custom operations, named so the generated client
  // infers model create inputs correctly (inline custom types in a schema that
  // also has models degrade those inputs under strict TypeScript).
  ScheduleVisitResult: a.customType({
    visitId: a.string(),
    token: a.string(),
  }),

  ReissueVisitTokenResult: a.customType({
    visitId: a.string(),
    token: a.string(),
  }),

  ValidateVisitResult: a.customType({
    valid: a.boolean(),
    workerName: a.string(),
    companyName: a.string(),
    scheduledTime: a.timestamp(),
    photoUrl: a.string(),
    // Masked client fields: the raw clientName/clientAddress NEVER leave the
    // server; only these asterisk-masked forms do (masking in the handler).
    maskedClientName: a.string(),
    maskedClientAddress: a.string(),
    // Visit reason, returned RAW (unmasked) on purpose: the owner wants the
    // resident to see the full stated reason for the visit.
    visitReason: a.string(),
  }),

  DeleteWorkerResult: a.customType({
    ok: a.boolean(),
    message: a.string(),
  }),

  DeleteVisitResult: a.customType({
    ok: a.boolean(),
    message: a.string(),
  }),

  CreateWorkerLoginResult: a.customType({
    // true when a Cognito user was created or already belonged to this worker;
    // false with a human-readable `message` when the email is unavailable.
    ok: a.boolean(),
    loginSub: a.string(),
    message: a.string(),
  }),

  // One visit as the signed-in worker sees it, for their own day and voucher.
  // By the owner's decision the worker DOES see the client's name, address and
  // visit reason for their OWN visits (clientName/clientAddress/visitReason):
  // this exposes client PII to the assigned worker on purpose. The myVisits
  // handler still returns ONLY the caller's own visits, so no other worker's or
  // company's client data is reachable. The public validateVisit surface is
  // unchanged and still masks these fields.
  MyVisitItem: a.customType({
    visitId: a.string(),
    workerName: a.string(),
    companyName: a.string(),
    scheduledTime: a.timestamp(),
    status: a.string(),
    clientName: a.string(),
    clientAddress: a.string(),
    visitReason: a.string(),
  }),

  MyVisitsResult: a.customType({
    workerName: a.string(),
    companyName: a.string(),
    // Company logo S3 key (same for all the worker's visits), so the worker's
    // voucher header can show the company logo like the owner's.
    logoKey: a.string(),
    visits: a.ref('MyVisitItem').array(),
  }),

  // Custom mutation: mint a token, store only its hash, return the raw token
  // once. Signed-in company staff only.
  scheduleVisit: a
    .mutation()
    .arguments({
      accountId: a.id().required(),
      workerId: a.id().required(),
      scheduledTime: a.timestamp().required(),
      clientName: a.string().required(),
      clientAddress: a.string().required(),
      visitReason: a.string().required(),
    })
    .returns(a.ref('ScheduleVisitResult'))
    .handler(a.handler.function(scheduleVisit))
    .authorization((allow) => [allow.authenticated()]),

  // Custom mutation: re-issue a visit's token (the raw original was never
  // stored, so printing a voucher again mints a fresh token). Rotates the
  // stored hash and returns the raw token once. Signed-in company staff only;
  // this never widens the public surface.
  reissueVisitToken: a
    .mutation()
    .arguments({
      visitId: a.id().required(),
    })
    .returns(a.ref('ReissueVisitTokenResult'))
    .handler(a.handler.function(reissueVisitToken))
    .authorization((allow) => [allow.authenticated()]),

  // Custom mutation: create the worker's own Cognito login (Option A). Called
  // by company staff (owner/admin) when registering a worker: it creates a
  // Cognito user for the email in the `worker` group, emails the invite, and
  // returns the new user's `sub` so the caller stores it on the Worker row.
  // Restricted to the owner and admin groups.
  createWorkerLogin: a
    .mutation()
    .arguments({
      email: a.email().required(),
    })
    .returns(a.ref('CreateWorkerLoginResult'))
    .handler(a.handler.function(createWorkerLogin))
    .authorization((allow) => [allow.groups(['owner', 'admin'])]),

  // Custom mutation: delete a worker fully. The S3 photo delete and the Cognito
  // AdminDeleteUser (to free the email) need admin privileges the browser does
  // not have, so this runs in a Lambda. It is owner-scoped in the handler: the
  // Worker row is loaded and its owner is checked against the caller before any
  // deletion. Signed-in company staff only.
  // Named `removeWorker` (not `deleteWorker`) because Amplify auto-generates a
  // `deleteWorker` mutation for the Worker model; a custom op of that name
  // collides. This is the full-cleanup delete (row + photo + Cognito login).
  removeWorker: a
    .mutation()
    .arguments({
      workerId: a.id().required(),
    })
    .returns(a.ref('DeleteWorkerResult'))
    .handler(a.handler.function(deleteWorker))
    .authorization((allow) => [allow.authenticated()]),

  // Custom mutation: CANCEL a scheduled visit (soft: sets status='cancelled',
  // the row is kept) and, when the assigned worker has notifyOnCancelled=true,
  // send them the CANCELLED email (worker-safe fields only, no client PII).
  // Owner-scoped in the handler. Signed-in company staff only.
  // Named `removeVisit` (not `deleteVisit`) because Amplify auto-generates a
  // `deleteVisit` mutation for the Visit model; a custom op of that name
  // collides. This cancel also sends the worker's CANCELLED email.
  removeVisit: a
    .mutation()
    .arguments({
      visitId: a.id().required(),
    })
    .returns(a.ref('DeleteVisitResult'))
    .handler(a.handler.function(deleteVisit))
    .authorization((allow) => [allow.authenticated()]),

  // Custom query: a signed-in worker reads ONLY their own visits, in a safe
  // shape with no client PII. The handler resolves the caller's sub to their
  // Worker row and returns that worker's visits only. Any authenticated user
  // may call it, but a non-worker (no matching Worker row) gets an empty list.
  myVisits: a
    .query()
    .returns(a.ref('MyVisitsResult'))
    .handler(a.handler.function(myVisits))
    .authorization((allow) => [allow.authenticated()]),

  // The ONE public surface: resolve a token, apply the 24h check in code,
  // flatten all failures to one response, return only four display fields.
  validateVisit: a
    .query()
    .arguments({ token: a.string().required() })
    .returns(a.ref('ValidateVisitResult'))
    .handler(a.handler.function(validateVisit))
    // Public gate on the QUERY ONLY, never on a model.
    .authorization((allow) => [allow.publicApiKey()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    // Owner/authenticated models need userPool; the public validate query uses
    // the API key, so apiKey must stay configured alongside it.
    defaultAuthorizationMode: 'userPool',
    apiKeyAuthorizationMode: { expiresInDays: 30 },
  },
});
