import { Authenticator } from '@aws-amplify/ui-react'
import { NavLink, Outlet, Link } from 'react-router-dom'

/**
 * Staff area shell. The Amplify `Authenticator` gates everything inside with
 * email sign-in (the backend `defineAuth` uses email login and owner/admin
 * groups). A visit receiver never reaches this area; they use the public
 * validate page instead.
 */
export default function StaffLayout() {
  return (
    <Authenticator>
      {({ signOut, user }) => (
        <div className="staff">
          <nav className="staff__nav">
            <Link to="/" className="staff__brand">
              KnockCheck
            </Link>
            <NavLink to="/app/visits">Visits</NavLink>
            <NavLink to="/app/workers">Workers</NavLink>
            <NavLink to="/app/vouchers">Vouchers</NavLink>
            <span className="staff__spacer" />
            <span className="staff__who">{user?.signInDetails?.loginId}</span>
            <button className="btn btn--ghost" onClick={signOut}>
              Sign out
            </button>
          </nav>
          <main className="staff__main">
            <Outlet />
          </main>
        </div>
      )}
    </Authenticator>
  )
}
