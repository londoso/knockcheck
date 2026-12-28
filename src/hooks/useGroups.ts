import { useEffect, useState } from 'react'
import { fetchAuthSession } from 'aws-amplify/auth'

/**
 * Read the signed-in user's Cognito groups from the ID token
 * (`cognito:groups`). Used to route a `worker`-group user to their own view
 * instead of the company staff panel. Returns `null` while loading.
 */
export function useGroups(): string[] | null {
  const [groups, setGroups] = useState<string[] | null>(null)

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const session = await fetchAuthSession()
        const claim = session.tokens?.idToken?.payload['cognito:groups']
        const list = Array.isArray(claim) ? (claim as string[]) : []
        if (active) setGroups(list)
      } catch {
        if (active) setGroups([])
      }
    })()
    return () => {
      active = false
    }
  }, [])

  return groups
}
