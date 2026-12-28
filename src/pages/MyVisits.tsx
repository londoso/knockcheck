import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { client } from '../client'
import { useLogoUrl } from '../hooks/useLogoUrl'
import { validateUrl } from '../config'

interface MyVisitRow {
  visitId: string
  workerName: string
  companyName: string
  scheduledTime: number
  status: string | null
  // Client details for the worker's OWN visits (owner's decision). These come
  // only from myVisits, which returns this worker's visits alone.
  clientName: string
  clientAddress: string
  visitReason: string
}

// A voucher ready to print: the visit and a freshly re-issued QR.
interface Voucher {
  visitId: string
  workerName: string
  companyName: string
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

/**
 * The signed-in worker's own view. It calls the `myVisits` query, which returns
 * ONLY this worker's visits, now including the client's name, address and visit
 * reason for those visits (the owner's decision to show the assigned worker the
 * client details). The worker picks a day and prints QR vouchers for their own
 * visits, reusing the same voucher card/CSS as the staff Vouchers page. Each
 * voucher re-issues a fresh token (never stored raw); reissue is scoped so a
 * worker can only reissue their own.
 */
export default function MyVisits() {
  const [rows, setRows] = useState<MyVisitRow[]>([])
  const [workerName, setWorkerName] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [logoKey, setLogoKey] = useState<string | null>(null)
  const logoUrl = useLogoUrl(logoKey)
  const [date, setDate] = useState(() => toDateInputValue(new Date()))
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const { data, errors } = await client.queries.myVisits()
      if (errors) {
        setError(errors.map((e) => e.message).join(', '))
        return
      }
      setWorkerName(data?.workerName ?? '')
      setCompanyName(data?.companyName ?? '')
      setLogoKey(data?.logoKey ?? null)
      const list = (data?.visits ?? []).filter((v): v is NonNullable<typeof v> => v != null)
      setRows(
        list.map((v) => ({
          visitId: v.visitId ?? '',
          workerName: v.workerName ?? '',
          companyName: v.companyName ?? '',
          scheduledTime: v.scheduledTime ?? 0,
          status: v.status ?? 'scheduled',
          clientName: v.clientName ?? '',
          clientAddress: v.clientAddress ?? '',
          visitReason: v.visitReason ?? '',
        })),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  // Visits on the chosen day, cancelled ones left out (no printable voucher).
  const matching = useMemo(
    () =>
      rows
        .filter((v) => (v.status ?? 'scheduled') !== 'cancelled')
        .filter((v) => onLocalDate(v.scheduledTime, date))
        .sort((a, b) => a.scheduledTime - b.scheduledTime),
    [rows, date],
  )

  async function buildVouchers() {
    setError('')
    setBusy(true)
    setVouchers([])
    try {
      const built: Voucher[] = []
      for (const v of matching) {
        // Reuse reissueVisitToken; scoped server-side so a worker can only
        // reissue their OWN visit. Returns the raw token once for the QR.
        const { data, errors } = await client.mutations.reissueVisitToken({
          visitId: v.visitId,
        })
        if (errors || !data?.token) {
          setError(errors?.map((e) => e.message).join(', ') ?? 'Could not re-issue a token.')
          return
        }
        const link = validateUrl(data.token)
        built.push({
          visitId: v.visitId,
          workerName: v.workerName,
          companyName: v.companyName,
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
        <h1>My visits</h1>
        <p className="sub">
          {workerName ? `${workerName} · ` : ''}
          {companyName || 'Your scheduled visits'}
        </p>
      </div>

      {error && <p className="error no-print">{error}</p>}

      {loading ? (
        <p className="no-print">Loading your visits…</p>
      ) : (
        <div className="card no-print">
          <h2>Print your vouchers</h2>
          <label>
            Date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <p className="sub">
            {matching.length === 0
              ? rows.length === 0
                ? 'You have no visits scheduled yet.'
                : 'No visits on this day. Pick another date.'
              : `${matching.length} visit${matching.length === 1 ? '' : 's'} on this day.`}
          </p>
          <p className="sub">
            Generating a voucher mints a fresh QR for each visit. Any QR printed
            earlier for the same visit stops working. The new QR stays valid for the
            visit's usual 24-hour window after its scheduled time.
          </p>
          <button
            className="btn btn--primary"
            onClick={buildVouchers}
            disabled={busy || matching.length === 0}
            title={
              matching.length === 0
                ? 'Pick a day that has at least one visit to enable this.'
                : undefined
            }
          >
            {busy ? 'Generating…' : 'Generate my vouchers'}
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
                  <div className="voucher__company">{vc.companyName || 'KnockCheck'}</div>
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
