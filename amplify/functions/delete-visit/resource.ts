import { defineFunction } from '@aws-amplify/backend';

/**
 * Visit cancel function (signed-in company staff only).
 *
 * Backs the `removeVisit` custom mutation. CANCELS a scheduled Visit (soft:
 * sets status='cancelled', the row is kept; owner-scoped: the handler verifies
 * the row belongs to the caller) and, when the assigned worker has
 * notifyOnCancelled=true, sends the worker the CANCELLED email via SES. The
 * email carries only worker-safe fields (date/time, worker name, company) --
 * never any client PII.
 *
 * Table names, user pool, the SES from-address and the IAM grants
 * (ses:SendEmail) are wired in `amplify/backend.ts`; it runs in the data
 * resource group to avoid a circular dependency.
 */
export const deleteVisit = defineFunction({
  name: 'delete-visit',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 15,
  resourceGroupName: 'data',
});
