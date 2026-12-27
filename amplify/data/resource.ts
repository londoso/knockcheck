import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { validateVisit } from '../functions/validate/resource';
import { scheduleVisit } from '../functions/schedule-visit/resource';
import { reissueVisitToken } from '../functions/reissue-visit-token/resource';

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
      // S3 key of the worker photo (under `worker-photos/*`); never public.
      photoKey: a.string(),
      accountId: a.id().required(),
    })
    .authorization((allow) => [allow.owner()]),

  // A scheduled visit and its per-visit QR token (stored only as a hash).
  Visit: a
    .model({
      accountId: a.id().required(),
      workerId: a.id().required(),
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
