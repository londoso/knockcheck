import { generateClient } from 'aws-amplify/data'
import type { Schema } from '../amplify/data/resource'

// One typed Amplify Data client at module scope (never inside a component).
export const client = generateClient<Schema>()

/**
 * Typed create helpers.
 *
 * Known Amplify limitation: when a schema holds custom operations
 * (scheduleVisit / validateVisit) alongside models, the generated
 * `models.*.create` INPUT type mis-infers required string fields as `string[]`
 * under strict TypeScript. Reads and every other call are correct. These
 * wrappers pin the correct input shape at the one boundary and localise the
 * single cast, so call sites stay fully type-checked.
 * shortcut: drop these wrappers once @aws-amplify/data-schema fixes the
 * custom-type + model create-input inference (tracked upstream).
 */
export interface AccountInput {
  companyName: string
  logoKey?: string
}

export interface AccountUpdateInput {
  id: string
  companyName?: string
  logoKey?: string
}

export interface WorkerInput {
  name: string
  email: string
  accountId: string
  photoKey?: string
  loginSub?: string
  notifyOnScheduled?: boolean
  notifyOnCancelled?: boolean
}

export function createAccount(input: AccountInput) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return client.models.Account.create(input as any)
}

export function updateAccount(input: AccountUpdateInput) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return client.models.Account.update(input as any)
}

export function createWorker(input: WorkerInput) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return client.models.Worker.create(input as any)
}
