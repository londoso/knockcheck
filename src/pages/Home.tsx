import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
// Real stock headshot for the example result card. Source: Pexels photo 2379004
// (https://www.pexels.com/photo/2379004/). Pexels License: free to use, no
// attribution required, commercial use and redistribution allowed.
import sampleWorkerPhoto from '../assets/sample-worker.jpg'

// The sample QR points at the public validate page of this deployed app so a
// judge can scan it with no sign-in. "demo" is not a real token: no raw token
// is ever stored, and the receiver page shows its graceful "Not valid" state
// for any unknown token. validateVisit stays the only public surface.
const DEMO_VALIDATE_URL = 'https://main.d3l0dt4q6w5bsz.amplifyapp.com/v/demo'

const STEPS = [
  {
    icon: '📅',
    title: '1. Schedule',
    line: 'The company books a visit and a QR is created.',
  },
  {
    icon: '🚪',
    title: '2. At the door',
    line: 'The worker shows the QR.',
  },
  {
    icon: '📱',
    title: '3. Scan',
    line: "The resident scans it to see who's knocking.",
  },
]

export default function Home() {
  const [qrDataUrl, setQrDataUrl] = useState('')

  useEffect(() => {
    let active = true
    QRCode.toDataURL(DEMO_VALIDATE_URL, { width: 320, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url)
      })
      .catch(() => {
        /* leave the QR empty; the link below still works */
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <main className="landing">
      <h1 className="landing__title">KnockCheck</h1>
      <p className="landing__tagline">
        Know who is knocking before you open the door.
      </p>
      <p className="landing__note">
        A home-service company schedules a visit and the worker gets a QR code
        that expires in 24 hours. At the door, the worker shows the QR and the
        resident scans it to confirm who is knocking: name, company, time, and
        photo. No app and no sign-in for the resident.
      </p>

      <div className="landing__cta">
        <Link to="/app" className="btn btn--primary">
          Company sign in
        </Link>
        <Link to="/v/demo" className="btn btn--ghost">
          Someone knocking? Scan their QR
        </Link>
      </div>

      <section className="landing__section" aria-labelledby="how-it-works">
        <h2 id="how-it-works" className="landing__h2">
          How it works
        </h2>
        <ol className="steps">
          {STEPS.map((s) => (
            <li className="step" key={s.title}>
              <span className="step__icon" aria-hidden="true">
                {s.icon}
              </span>
              <span className="step__title">{s.title}</span>
              <span className="step__line">{s.line}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing__section" aria-labelledby="try-it">
        <h2 id="try-it" className="landing__h2">
          Try it
        </h2>
        <div className="landing__qr">
          {qrDataUrl ? (
            <img
              className="landing__qr-img"
              src={qrDataUrl}
              alt="Sample QR code to the public validate page"
            />
          ) : (
            <div className="landing__qr-img landing__qr-ph" aria-hidden="true" />
          )}
        </div>
        <p className="landing__caption">Scan this sample QR. No sign-in needed.</p>
      </section>

      <section className="landing__section" aria-labelledby="sample-result">
        <h2 id="sample-result" className="landing__h2">
          What the resident sees
        </h2>
        <p className="landing__example-label">Example only</p>
        <div className="result-card">
          <img
            className="result-card__avatar"
            src={sampleWorkerPhoto}
            alt="Sample worker photo"
          />
          <div className="result-card__name">Carlos Pérez</div>
          <div className="result-card__company">Acme Plumbing</div>
          <div className="result-card__row">
            <span className="result-card__label">Time</span>
            <span>Today, 3:00 PM</span>
          </div>
          <div className="result-card__row">
            <span className="result-card__label">Status</span>
            <span className="result-card__valid">✓ Valid</span>
          </div>
        </div>
      </section>

      <p className="landing__trust">
        <span aria-hidden="true">🔒</span> Your code expires in 24 hours. We
        never store your phone.
      </p>
    </main>
  )
}
