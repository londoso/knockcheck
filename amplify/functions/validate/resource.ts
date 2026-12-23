import { defineFunction } from '@aws-amplify/backend';

/**
 * Public receiver-validate function.
 *
 * This is the only publicly reachable backend surface. It backs the
 * `validateVisit` custom query (gated with `allow.publicApiKey()` on the query
 * ONLY, never on a model). It resolves a visit by the sha256 hash of the
 * token, applies the 24h expiry check in code, flattens every failure to one
 * generic response (anti-enumeration), and returns only four display fields.
 *
 * Table names and the photo bucket are injected, and read/presign access is
 * granted, in `amplify/backend.ts`. It runs in the data resource group so the
 * grants do not create a circular dependency.
 */
export const validateVisit = defineFunction({
  name: 'validate-visit',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 10,
  resourceGroupName: 'data',
});
