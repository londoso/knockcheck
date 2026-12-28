import { useEffect, useState, type FormEvent } from 'react'
import { uploadData } from 'aws-amplify/storage'
import { useAccount } from '../hooks/useAccount'
import { useLogoUrl } from '../hooks/useLogoUrl'

/**
 * Company settings for the signed-in owner: edit the company name and upload a
 * logo. The logo is stored in S3 under `company-logos/*` (owner/admin access)
 * and its key saved to Account.logoKey. The stored row stays owner-scoped, so
 * only this company ever reads it. Nothing here touches the public validate
 * surface.
 */
export default function Settings() {
  const { accountId, accounts, companyName, logoKey, createAccount, updateAccount, loading } =
    useAccount()
  const [name, setName] = useState('')
  const [logo, setLogo] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const logoUrl = useLogoUrl(logoKey)

  useEffect(() => {
    setName(companyName ?? '')
  }, [companyName])

  async function save(e: FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    if (!accountId) {
      setError('Create your company account first.')
      return
    }
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Company name is required.')
      return
    }
    setBusy(true)
    try {
      const update: { companyName?: string; logoKey?: string } = { companyName: trimmed }
      if (logo) {
        const key = `company-logos/${crypto.randomUUID()}-${logo.name}`
        await uploadData({ path: key, data: logo }).result
        update.logoKey = key
      }
      await updateAccount(update)
      setLogo(null)
      setMessage('Company settings saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Company settings</h1>
        <p className="sub">Your company name and logo</p>
      </div>

      {error && <p className="error">{error}</p>}
      {message && <p className="ok">{message}</p>}

      {!loading && accounts.length === 0 && (
        <div className="card">
          <h2>Create your company account</h2>
          <CreateAccount onCreate={createAccount} />
        </div>
      )}

      {accountId && (
        <div className="card">
          <form onSubmit={save}>
            <label>
              Company name
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label>
              Logo (optional)
              <input
                type="file"
                accept="image/jpeg,image/png,image/svg+xml"
                onChange={(e) => setLogo(e.target.files?.[0] ?? null)}
              />
            </label>
            {logoUrl && (
              <div className="settings-logo-preview">
                <span className="sub">Current logo</span>
                <img src={logoUrl} alt="Company logo" className="settings-logo-preview__img" />
              </div>
            )}
            <button className="btn btn--primary" disabled={busy}>
              {busy ? 'Saving…' : 'Save settings'}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

function CreateAccount({ onCreate }: { onCreate: (name: string) => Promise<void> }) {
  const [companyName, setCompanyName] = useState('')
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        await onCreate(companyName.trim())
      }}
    >
      <label>
        Company name
        <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} required />
      </label>
      <button className="btn btn--primary">Create account</button>
    </form>
  )
}
