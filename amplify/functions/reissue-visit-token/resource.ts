import { defineFunction } from '@aws-amplify/backend';

/**
 * Visit token re-issue function (signed-in company staff only).
 *
 * Backs the `reissueVisitToken` custom mutation, gated with
 * `allow.authenticated()` on the mutation. Because the raw QR token is NEVER
 * stored (only its sha256 hash lives on the Visit row), the original QR cannot
 * be reprinted. To print a voucher again, staff must mint a FRESH token for the
 * visit: this function rotates the Visit's `tokenHash` to the new token's hash
 * and returns the raw token to the caller exactly once so the page can render
 * the QR. The raw token is never stored.
 *
 * Re-issuing resets the 24h validity window: the public validate path measures
 * the window from the visit's scheduled time, so a reprinted QR is valid for
 * the same window as the original. (No separate issue timestamp is stored.)
 *
 * Table name and write access are wired in `amplify/backend.ts`; it runs in the
 * data resource group to avoid a circular dependency.
 */
export const reissueVisitToken = defineFunction({
  name: 'reissue-visit-token',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 10,
  resourceGroupName: 'data',
});
