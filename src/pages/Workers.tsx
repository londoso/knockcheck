import { useEffect, useState, type FormEvent } from 'react'
import { uploadData } from 'aws-amplify/storage'
import { client, createWorker } from '../client'
import { useAccount } from '../hooks/useAccount'

interface WorkerRow {
  id: string
  name: string
  photoKey?: string | null
}

export default function Workers() {
  const { accountId, accounts, createAccount, loading: accountLoading } = useAccount()
  const [workers, setWorkers] = useState<WorkerRow[]>([])
  const [name, setName] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function load() {
    if (!accountId) return
    const { data, errors } = await client.models.Worker.list({
      filter: { accountId: { eq: accountId } },
    })
    if (errors) {
      setError(errors.map((e) => e.message).join(', '))
      return
    }
    setWorkers(data.map((w) => ({ id: w.id, name: w.name, photoKey: w.photoKey })))
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId])

  async function addWorker(e: FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    if (!accountId) {
      setError('Create a company account first.')
      return
    }
    if (!photo) {
      setError('A photo is required to register a worker.')
      return
    }
    try {
      // Private path; the public validate page only ever gets a short-lived
      // presigned URL minted by the validate function, never the raw key.
      const key = `worker-photos/${crypto.randomUUID()}-${photo.name}`
      await uploadData({ path: key, data: photo }).result
      const photoKey = key
      const { errors } = await createWorker({
        name: name.trim(),
        accountId,
        photoKey,
      })
      if (errors) {
        setError(errors.map((er) => er.message).join(', '))
        return
      }
      setMessage('Worker added.')
      setName('')
      setPhoto(null)
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Workers</h1>
        <p className="sub">Your field team</p>
      </div>

      {error && <p className="error">{error}</p>}
      {message && <p className="ok">{message}</p>}

      {!accountLoading && accounts.length === 0 && (
        <div className="card">
          <h2>Create your company account</h2>
          <CreateAccount onCreate={createAccount} />
        </div>
      )}

      {accountId && (
        <div className="card">
          <h2>New worker</h2>
          <form onSubmit={addWorker}>
            <label>
              Name
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label>
              Photo (required)
              <input
                type="file"
                accept="image/jpeg,image/png"
                required
                onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
              />
            </label>
            <button className="btn btn--primary">Add worker</button>
          </form>
        </div>
      )}

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Photo</th>
          </tr>
        </thead>
        <tbody>
          {workers.map((w) => (
            <tr key={w.id}>
              <td>{w.name}</td>
              <td>{w.photoKey ? 'on file' : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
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
