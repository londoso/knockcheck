import { Link } from 'react-router-dom'

export default function Home() {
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
      <Link to="/app" className="btn btn--primary">
        Company sign in
      </Link>
    </main>
  )
}
