import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { client } from '../client'

interface VisitView {
  valid: boolean
  workerName: string | null
  companyName: string | null
  scheduledTime: number | null
  photoUrl: string | null
  maskedClientName: string | null
  maskedClientAddress: string | null
}

type State =
  | { kind: 'loading' }
  | { kind: 'valid'; view: VisitView }
  | { kind: 'invalid' }

/**
 * Public receiver page (no sign-in). The worker shows the QR at the door and
 * the resident lands here. It calls the public `validateVisit` query with the
 * API key auth mode and shows only the four display fields, or ONE generic
 * "not valid" message for every failure (missing, invalid, cancelled, expired)
 * so tokens cannot be enumerated.
 */
export default function Validate() {
  const { token } = useParams<{ token: string }>()
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    let active = true
    async function run() {
      try {
        const { data, errors } = await client.queries.validateVisit(
          { token: token ?? '' },
          { authMode: 'apiKey' },
        )
        if (!active) return
        if (errors || !data?.valid) {
          setState({ kind: 'invalid' })
          return
        }
        setState({ kind: 'valid', view: data as VisitView })
      } catch {
        if (active) setState({ kind: 'invalid' })
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [token])

  if (state.kind === 'loading') {
    return (
      <main className="validate">
        <p>Checking…</p>
      </main>
    )
  }

  if (state.kind === 'invalid') {
    return (
      <main className="validate">
        <h1>Not valid</h1>
        <p>
          This code is not valid. If you did not expect a visit, do not open the
          door.
        </p>
      </main>
    )
  }

  const { view } = state
  const time =
    view.scheduledTime != null
      ? new Date(view.scheduledTime * 1000).toLocaleString()
      : ''

  return (
    <main className="validate">
      <h1>Visit confirmed</h1>
      {view.photoUrl && (
        <img className="validate__photo" src={view.photoUrl} alt={`Photo of ${view.workerName ?? 'the worker'}`} />
      )}
      <dl className="validate__fields">
        <dt>Worker</dt>
        <dd>{view.workerName}</dd>
        <dt>Company</dt>
        <dd>{view.companyName}</dd>
        <dt>Scheduled time</dt>
        <dd>{time}</dd>
        {view.maskedClientName && (
          <>
            <dt>Client</dt>
            <dd>{view.maskedClientName}</dd>
          </>
        )}
        {view.maskedClientAddress && (
          <>
            <dt>Address</dt>
            <dd>{view.maskedClientAddress}</dd>
          </>
        )}
      </dl>
      <p className="validate__warn">
        If you do not recognize this person or the service, do not let them in
        and contact your local authorities.
      </p>
    </main>
  )
}
