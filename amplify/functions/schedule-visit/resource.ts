import { defineFunction } from '@aws-amplify/backend';

/**
 * Visit scheduling function (signed-in company staff only).
 *
 * Backs the `scheduleVisit` custom mutation, gated with `allow.authenticated()`
 * on the mutation. It mints an opaque random token, persists ONLY
 * sha256(token) on the Visit row, and returns the raw token to the caller
 * exactly once so the frontend can render the QR. The raw token is never
 * stored.
 *
 * Table name and write access are wired in `amplify/backend.ts`; it runs in
 * the data resource group to avoid a circular dependency.
 */
export const scheduleVisit = defineFunction({
  name: 'schedule-visit',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 10,
  resourceGroupName: 'data',
});
