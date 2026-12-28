import { defineFunction } from '@aws-amplify/backend';

/**
 * Worker's own visits query (signed-in worker only).
 *
 * Backs the `myVisits` custom query, gated with `allow.authenticated()`. It
 * resolves the caller's Cognito `sub` to their Worker row (through the
 * `byLoginSub` index), then returns ONLY that worker's visits in a safe shape:
 * worker name, company name, scheduled time and status. It never returns the
 * client PII (clientName/clientAddress/visitReason) and never another worker's
 * visits. A caller with no matching Worker row gets an empty list.
 *
 * Table names and read access are wired in `amplify/backend.ts`; it runs in the
 * data resource group to avoid a circular dependency.
 */
export const myVisits = defineFunction({
  name: 'my-visits',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 10,
  resourceGroupName: 'data',
});
