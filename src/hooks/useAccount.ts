import { useEffect, useState } from 'react'
import { client, createAccount as createAccountApi } from '../client'

interface AccountRow {
  id: string
  companyName: string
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
    const rows = data.map((a) => ({ id: a.id, companyName: a.companyName }))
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
      setAccounts((prev) => [...prev, { id: data.id, companyName: data.companyName }])
      setAccountId(data.id)
    }
  }

  const companyName = accounts.find((a) => a.id === accountId)?.companyName ?? null

  return { accounts, accountId, companyName, setAccountId, createAccount, loading }
}
