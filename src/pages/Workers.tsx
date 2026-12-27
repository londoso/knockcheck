import { useEffect, useState, type FormEvent } from 'react'
import { uploadData } from 'aws-amplify/storage'
import { client, createWorker } from '../client'
import { useAccount } from '../hooks/useAccount'

interface WorkerRow {
  id: string
  name: string
  email?: string | null
  photoKey?: string | null
  notifyOnScheduled?: boolean | null
  notifyOnCancelled?: boolean | null
}

export default function Workers() {
  const { accountId, accounts, createAccount, loading: accountLoading } = useAccount()
  const [workers, setWorkers] = useState<WorkerRow[]>([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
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
    setWorkers(
      data.map((w) => ({
        id: w.id,
        name: w.name,
        email: w.email,
        photoKey: w.photoKey,
        notifyOnScheduled: w.notifyOnScheduled,
        notifyOnCancelled: w.notifyOnCancelled,
      })),
    )
  }

  async function removeWorker(id: string) {
    setError('')
    setMessage('')
    if (!window.confirm('Delete this worker? This removes their login and photo.')) return
    try {
      const { data, errors } = await client.mutations.removeWorker({ workerId: id })
      if (errors) {
        setError(errors.map((er) => er.message).join(', '))
        return
      }
      if (data && data.ok === false) {
        setError(data.message ?? 'Could not delete the worker.')
        return
      }
      setMessage('Worker deleted.')
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  async function toggleNotify(
    id: string,
    field: 'notifyOnScheduled' | 'notifyOnCancelled',
    next: boolean,
  ) {
    setError('')
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { errors } = await client.models.Worker.update({ id, [field]: next } as any)
      if (errors) {
        setError(errors.map((er) => er.message).join(', '))
        return
      }
      setWorkers((prev) =>
        prev.map((w) => (w.id === id ? { ...w, [field]: next } : w)),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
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
    const workerEmail = email.trim().toLowerCase()
    if (!workerEmail) {
      setError('An email is required so the worker can sign in.')
      return
    }
    try {
      // Private path; the public validate page only ever gets a short-lived
      // presigned URL minted by the validate function, never the raw key.
      const key = `worker-photos/${crypto.randomUUID()}-${photo.name}`
      await uploadData({ path: key, data: photo }).result
      const photoKey = key

      // Create the worker's own Cognito login (owner/admin only). Returns the
      // new user's sub so we can scope that worker's visits to them. If the
      // email already has a login, this links it and reports a clear message
      // instead of crashing.
      const { data: login, errors: loginErrors } = await client.mutations.createWorkerLogin({
        email: workerEmail,
      })
      if (loginErrors) {
        setError(loginErrors.map((er) => er.message).join(', '))
        return
      }
      const loginSub = login?.loginSub ?? undefined

      const { errors } = await createWorker({
        name: name.trim(),
        email: workerEmail,
        accountId,
        photoKey,
        loginSub,
      })
      if (errors) {
        setError(errors.map((er) => er.message).join(', '))
        return
      }
      setMessage(
        login?.ok
          ? 'Worker added. A sign-in invite was emailed to them.'
          : `Worker added. ${login?.message ?? 'The email already had a login; it was linked to this worker.'}`,
      )
      setName('')
      setEmail('')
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
              Email (required — the worker signs in with this)
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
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
            <th>Email</th>
            <th>Photo</th>
            <th>Notify</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {workers.map((w) => (
            <tr key={w.id}>
              <td>{w.name}</td>
              <td>{w.email ?? '—'}</td>
              <td>{w.photoKey ? 'on file' : '—'}</td>
              <td>
                <div className="notify-toggles">
                  <label className="notify-toggle">
                    <input
                      type="checkbox"
                      checked={Boolean(w.notifyOnScheduled)}
                      onChange={(e) =>
                        void toggleNotify(w.id, 'notifyOnScheduled', e.target.checked)
                      }
                    />
                    Scheduled
                  </label>
                  <label className="notify-toggle">
                    <input
                      type="checkbox"
                      checked={Boolean(w.notifyOnCancelled)}
                      onChange={(e) =>
                        void toggleNotify(w.id, 'notifyOnCancelled', e.target.checked)
                      }
                    />
                    Cancelled
                  </label>
                </div>
              </td>
              <td>
                <button className="btn btn--danger" onClick={() => void removeWorker(w.id)}>
                  Delete
                </button>
              </td>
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
