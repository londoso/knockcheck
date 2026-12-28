import { useEffect, useState } from 'react'
import { client, createAccount as createAccountApi, updateAccount as updateAccountApi } from '../client'

interface AccountRow {
  id: string
  companyName: string
  logoKey: string | null
}

/**
 * Loads the signed-in staff member's company accounts (owner-scoped, so only
 * their own rows come back) and tracks the selected one. Workers and Visits
 * both need an accountId; this is the single place that resolves it.
 */
export function useAccount() {
  const [accounts, setAccounts] = useState<AccountRow[]>([])
  const [accountId, setAccountId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    const { data } = await client.models.Account.list()
    const rows = data.map((a) => ({
      id: a.id,
      companyName: a.companyName,
      logoKey: a.logoKey ?? null,
    }))
    setAccounts(rows)
    setAccountId((current) => current ?? rows[0]?.id ?? null)
    setLoading(false)
  }

  useEffect(() => {
    void load()
  }, [])

  async function createAccount(companyName: string) {
    const { data } = await createAccountApi({ companyName })
    if (data) {
      setAccounts((prev) => [
        ...prev,
        { id: data.id, companyName: data.companyName, logoKey: data.logoKey ?? null },
      ])
      setAccountId(data.id)
    }
  }

  // Update the selected company's name and/or logo key. Updates local state so
  // the header and voucher reflect the change without a full reload.
  async function updateAccount(input: { companyName?: string; logoKey?: string }) {
    if (!accountId) return
    const { data, errors } = await updateAccountApi({ id: accountId, ...input })
    if (errors) throw new Error(errors.map((e) => e.message).join(', '))
    if (data) {
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === accountId
            ? { ...a, companyName: data.companyName, logoKey: data.logoKey ?? null }
            : a,
        ),
      )
    }
  }

  const selected = accounts.find((a) => a.id === accountId) ?? null
  const companyName = selected?.companyName ?? null
  const logoKey = selected?.logoKey ?? null

  return {
    accounts,
    accountId,
    companyName,
    logoKey,
    setAccountId,
    createAccount,
    updateAccount,
    loading,
  }
}
