import { useEffect, useState, type FormEvent } from 'react'
import QRCode from 'qrcode'
import { client } from '../client'
import { useAccount } from '../hooks/useAccount'
import { validateUrl } from '../config'

interface WorkerOption {
  id: string
  name: string
}

interface VisitRow {
  id: string
  workerId: string | null
  workerName: string | null
  scheduledTime: number | null
  status: string | null
  clientName: string | null
  clientAddress: string | null
  visitReason: string | null
}

export default function Visits() {
  const { accountId } = useAccount()
  const [workers, setWorkers] = useState<WorkerOption[]>([])
  const [visits, setVisits] = useState<VisitRow[]>([])
  const [workerId, setWorkerId] = useState('')
  const [when, setWhen] = useState('')
  const [clientName, setClientName] = useState('')
  const [clientAddress, setClientAddress] = useState('')
  const [visitReason, setVisitReason] = useState('')
  const [error, setError] = useState('')

  // The raw token is returned exactly once by scheduleVisit; keep it only long
  // enough to render the QR, never persist it.
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [lastLink, setLastLink] = useState('')

  async function load() {
    if (!accountId) return
    const [w, v] = await Promise.all([
      client.models.Worker.list({ filter: { accountId: { eq: accountId } } }),
      client.models.Visit.list({ filter: { accountId: { eq: accountId } } }),
    ])
    // A row whose required string went missing serialises as a `null` item
    // plus a per-field GraphQL error; the sibling rows still come back. Keep
    // the good rows, drop the nulls, and surface the error without blanking
    // the table. (Deleted workers also leave such partially-null rows.)
    if (v.errors?.length) {
      console.warn('Visit.list returned partial errors:', v.errors)
    }
    setWorkers((w.data ?? []).filter(Boolean).map((x) => ({ id: x.id, name: x.name })))
    setVisits(
      (v.data ?? [])
        .filter((x): x is NonNullable<typeof x> => x != null)
        .map((x) => ({
          id: x.id,
          workerId: x.workerId ?? null,
          workerName: x.workerName ?? null,
          scheduledTime: x.scheduledTime ?? null,
          status: x.status ?? null,
          clientName: x.clientName ?? null,
          clientAddress: x.clientAddress ?? null,
          visitReason: x.visitReason ?? null,
        })),
    )
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId])

  async function schedule(e: FormEvent) {
    e.preventDefault()
    setError('')
    setQrDataUrl('')
    setLastLink('')
    if (!accountId) {
      setError('Create a company account first.')
      return
    }
    try {
      // Epoch seconds, matching the Visit model's a.timestamp() field.
      const scheduledTime = Math.floor(new Date(when).getTime() / 1000)
      const { data, errors } = await client.mutations.scheduleVisit({
        accountId,
        workerId,
        scheduledTime,
        clientName,
        clientAddress,
        visitReason,
      })
      if (errors || !data?.token) {
        setError(errors?.map((er) => er.message).join(', ') ?? 'Could not schedule the visit.')
        return
      }
      const link = validateUrl(data.token)
      setLastLink(link)
      setQrDataUrl(await QRCode.toDataURL(link, { width: 320, margin: 1 }))
      setClientName('')
      setClientAddress('')
      setVisitReason('')
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  async function cancelVisit(id: string) {
    setError('')
    if (!window.confirm('Cancel this scheduled visit?')) return
    try {
      const { data, errors } = await client.mutations.removeVisit({ visitId: id })
      if (errors) {
        setError(errors.map((er) => er.message).join(', '))
        return
      }
      if (data && data.ok === false) {
        setError(data.message ?? 'Could not cancel the visit.')
        return
      }
      void load()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  // Prefer the name stored on the Visit (survives worker deletion). Fall back to
  // the live worker lookup for old rows, then to a dash -- NEVER the raw id.
  const displayWorkerName = (v: VisitRow) =>
    v.workerName || (v.workerId && workers.find((w) => w.id === v.workerId)?.name) || '—'

  return (
    <div>
      <div className="page-head">
        <h1>Visits</h1>
        <p className="sub">Schedule a visit and hand its QR to the worker</p>
      </div>

      {error && <p className="error">{error}</p>}

      {qrDataUrl && (
        <div className="callout-ok">
          <div className="co-title">Visit scheduled · QR for the door</div>
          <img className="co-qr" src={qrDataUrl} alt="Visit validation QR code" />
          <p className="co-hint">
            The worker shows this QR at the door; the resident scans it to confirm
            the visit. The code is valid for 24 hours after the scheduled time.
          </p>
          <a className="co-link" href={lastLink} target="_blank" rel="noreferrer">
            {lastLink}
          </a>
        </div>
      )}

      <div className="card">
        <h2>Schedule a visit</h2>
        <form onSubmit={schedule}>
          <label>
            Worker
            <select value={workerId} onChange={(e) => setWorkerId(e.target.value)} required>
              <option value="">— choose —</option>
              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Date and time
            <input
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
              required
            />
          </label>
          <label>
            Client full name
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              required
            />
          </label>
          <label>
            Client full address
            <textarea
              value={clientAddress}
              onChange={(e) => setClientAddress(e.target.value)}
              rows={2}
              required
            />
          </label>
          <label>
            Reason for visit
            <input
              type="text"
              value={visitReason}
              onChange={(e) => setVisitReason(e.target.value)}
              required
            />
          </label>
          <button className="btn btn--primary">Schedule</button>
        </form>
      </div>

      <table>
        <thead>
          <tr>
            <th>Date and time</th>
            <th>Worker</th>
            <th>Client</th>
            <th>Address</th>
            <th>Reason</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {visits.map((v) => (
            <tr key={v.id}>
              <td>{v.scheduledTime ? new Date(v.scheduledTime * 1000).toLocaleString() : '—'}</td>
              <td>{displayWorkerName(v)}</td>
              <td>{v.clientName ?? '—'}</td>
              <td>{v.clientAddress ?? '—'}</td>
              <td>{v.visitReason ?? '—'}</td>
              <td>
                <span className="badge">{v.status ?? 'scheduled'}</span>
              </td>
              <td>
                {v.status === 'cancelled' ? (
                  '—'
                ) : (
                  <button className="btn btn--danger" onClick={() => void cancelVisit(v.id)}>
                    Cancel
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
