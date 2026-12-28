import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { client } from '../client'
import { useAccount } from '../hooks/useAccount'
import { useLogoUrl } from '../hooks/useLogoUrl'
import { validateUrl } from '../config'

interface WorkerOption {
  id: string
  name: string
}

interface VisitRow {
  id: string
  workerId: string
  scheduledTime: number
  status: string | null
  // Staff-only client details. Safe to print on the voucher (the company
  // prints it); NEVER sent to the public validate surface.
  clientName: string
  clientAddress: string
  visitReason: string
}

// A voucher ready to print: the visit, its worker, and a freshly re-issued QR.
interface Voucher {
  visitId: string
  workerName: string
  scheduledTime: number
  clientName: string
  clientAddress: string
  visitReason: string
  qrDataUrl: string
  link: string
}

// Return YYYY-MM-DD for a local Date, the value shape a date <input> expects.
function toDateInputValue(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// True when an epoch-seconds timestamp falls on the given YYYY-MM-DD local day.
function onLocalDate(epochSeconds: number, dateStr: string): boolean {
  return toDateInputValue(new Date(epochSeconds * 1000)) === dateStr
}

export default function Vouchers() {
  const { accountId, accounts, companyName, logoKey } = useAccount()
  const logoUrl = useLogoUrl(logoKey)
  const [workers, setWorkers] = useState<WorkerOption[]>([])
  const [visits, setVisits] = useState<VisitRow[]>([])
  const [date, setDate] = useState(() => toDateInputValue(new Date()))
  const [workerFilter, setWorkerFilter] = useState('all')
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    if (!accountId) return
    const [w, v] = await Promise.all([
      client.models.Worker.list({ filter: { accountId: { eq: accountId } } }),
      client.models.Visit.list({ filter: { accountId: { eq: accountId } } }),
    ])
    setWorkers(w.data.map((x) => ({ id: x.id, name: x.name })))
    setVisits(
      v.data.map((x) => ({
        id: x.id,
        workerId: x.workerId,
        scheduledTime: x.scheduledTime,
        status: x.status,
        clientName: x.clientName,
        clientAddress: x.clientAddress,
        visitReason: x.visitReason,
      })),
    )
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId])

  const workerName = (id: string) => workers.find((w) => w.id === id)?.name ?? id

  // Visits that match the chosen date and worker filter. Cancelled visits are
  // left out: a cancelled visit should not produce a printable voucher.
  const matching = useMemo(
    () =>
      visits
        .filter((v) => (v.status ?? 'scheduled') !== 'cancelled')
        .filter((v) => onLocalDate(v.scheduledTime, date))
        .filter((v) => workerFilter === 'all' || v.workerId === workerFilter)
        .sort((a, b) => a.scheduledTime - b.scheduledTime),
    [visits, date, workerFilter],
  )

  // Build the printable vouchers. Each voucher RE-ISSUES a fresh token for its
  // visit: the raw original token was never stored, so the only way to show a
  // scannable QR again is to mint a new one. Re-issuing rotates the stored hash
  // and invalidates any previously printed QR for that visit.
  async function buildVouchers() {
    setError('')
    setBusy(true)
    setVouchers([])
    try {
      const built: Voucher[] = []
      for (const v of matching) {
        const { data, errors } = await client.mutations.reissueVisitToken({
          visitId: v.id,
        })
        if (errors || !data?.token) {
          setError(errors?.map((e) => e.message).join(', ') ?? 'Could not re-issue a token.')
          return
        }
        const link = validateUrl(data.token)
        built.push({
          visitId: v.id,
          workerName: workerName(v.workerId),
          scheduledTime: v.scheduledTime,
          clientName: v.clientName,
          clientAddress: v.clientAddress,
          visitReason: v.visitReason,
          qrDataUrl: await QRCode.toDataURL(link, { width: 320, margin: 1 }),
          link,
        })
      }
      setVouchers(built)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="page-head no-print">
        <h1>Vouchers</h1>
        <p className="sub">Pick a date, generate fresh QR vouchers, and print them</p>
      </div>

      {error && <p className="error no-print">{error}</p>}

      {!accountId && accounts.length === 0 && (
        <p className="no-print">Create a company account on the Workers page first.</p>
      )}

      {accountId && (
        <div className="card no-print">
          <h2>Choose what to print</h2>
          <label>
            Date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            Worker
            <select value={workerFilter} onChange={(e) => setWorkerFilter(e.target.value)}>
              <option value="all">All workers</option>
              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
          <p className="sub">
            {matching.length === 0
              ? visits.length === 0
                ? 'No visits yet. Schedule a visit on the Visits page first.'
                : 'No visits match this date and worker. The Generate button stays off until at least one matches, so change the date or worker.'
              : `${matching.length} visit${matching.length === 1 ? '' : 's'} match.`}
          </p>
          <p className="sub">
            Generating a voucher re-issues a fresh QR for each visit. Any QR printed
            earlier for the same visit stops working. The new QR stays valid for the
            visit's usual 24-hour window after its scheduled time.
          </p>
          <button
            className="btn btn--primary"
            onClick={buildVouchers}
            disabled={busy || matching.length === 0}
            title={
              matching.length === 0
                ? 'Pick a date and worker that have at least one visit to enable this.'
                : undefined
            }
          >
            {busy ? 'Generating…' : 'Generate vouchers'}
          </button>
          {vouchers.length > 0 && (
            <button
              className="btn btn--ghost"
              style={{ marginInlineStart: '0.75rem' }}
              onClick={() => window.print()}
            >
              Print
            </button>
          )}
        </div>
      )}

      {vouchers.length > 0 && (
        <div className="vouchers">
          {vouchers.map((vc) => (
            <article key={vc.visitId} className="voucher">
              <img className="voucher__qr" src={vc.qrDataUrl} alt="Visit validation QR code" />
              <div className="voucher__body">
                <div className="voucher__brand">
                  {logoUrl && (
                    <img className="voucher__logo" src={logoUrl} alt="Company logo" />
                  )}
                  <div className="voucher__company">{companyName ?? 'KnockCheck'}</div>
                </div>
                <div className="voucher__worker">{vc.workerName}</div>
                <div className="voucher__when">
                  {new Date(vc.scheduledTime * 1000).toLocaleString()}
                </div>
                <div className="voucher__client">
                  <div className="voucher__client-name">{vc.clientName}</div>
                  <div className="voucher__client-address">{vc.clientAddress}</div>
                  <div className="voucher__reason">Reason: {vc.visitReason}</div>
                </div>
                <div className="voucher__note">
                  Scan at the door. Valid for 24 hours after the scheduled time.
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
