import { useEffect, useState } from 'react'
import { getUrl } from 'aws-amplify/storage'

/**
 * Resolve a short-lived presigned GET URL for a company logo stored under
 * `company-logos/*`. Returns null while loading, when there is no key, or when
 * the presign fails (so callers simply render no logo). Re-presigns when the
 * key changes.
 */
export function useLogoUrl(logoKey: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    if (!logoKey) {
      setUrl(null)
      return
    }
    getUrl({ path: logoKey })
      .then((res) => {
        if (active) setUrl(res.url.toString())
      })
      .catch(() => {
        if (active) setUrl(null)
      })
    return () => {
      active = false
    }
  }, [logoKey])

  return url
}
