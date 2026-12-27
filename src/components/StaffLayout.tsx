import { Authenticator, ThemeProvider, createTheme } from '@aws-amplify/ui-react'
import { NavLink, Outlet, Link } from 'react-router-dom'
import { useGroups } from '../hooks/useGroups'
import { useAccount } from '../hooks/useAccount'
import { useLogoUrl } from '../hooks/useLogoUrl'
import MyVisits from '../pages/MyVisits'

/**
 * Branded header shown above the Authenticator form on both the Sign In and
 * Create Account tabs, so the login/register page reads as the KnockCheck
 * product rather than a bare AWS widget.
 */
const authComponents = {
  Header() {
    return (
      <div className="auth-brand">
        <span className="auth-brand__wordmark">KnockCheck</span>
        <span className="auth-brand__tagline">Company sign in</span>
      </div>
    )
  },
}

/**
 * Dark-brand theme for the Amplify UI Authenticator. The design tokens map the
 * stock light widget onto the KnockCheck palette (accent purple #aa3bff, dark
 * background #16171d, light text #f3f4f6 / muted #9ca3af) so the sign-in and
 * sign-up cards read as part of the product. Purely visual: no auth behaviour,
 * fields, or validation change.
 */
const brandTheme = createTheme({
  name: 'knockcheck-dark',
  tokens: {
    colors: {
      font: {
        primary: { value: '#f3f4f6' },
        secondary: { value: '#9ca3af' },
        interactive: { value: '#c98bff' },
      },
      background: {
        primary: { value: '#1d1f27' },
        secondary: { value: '#16171d' },
      },
      border: {
        primary: { value: 'rgba(255, 255, 255, 0.14)' },
        secondary: { value: 'rgba(255, 255, 255, 0.1)' },
      },
      brand: {
        primary: {
          10: { value: 'rgba(170, 59, 255, 0.1)' },
          20: { value: 'rgba(170, 59, 255, 0.2)' },
          40: { value: '#c98bff' },
          60: { value: '#b761ff' },
          80: { value: '#aa3bff' },
          90: { value: '#9a2bf0' },
          100: { value: '#8a1fdb' },
        },
      },
    },
    components: {
      authenticator: {
        router: {
          backgroundColor: { value: '#1d1f27' },
          borderColor: { value: 'rgba(255, 255, 255, 0.14)' },
          boxShadow: { value: '0 10px 40px rgba(0, 0, 0, 0.45)' },
        },
      },
      tabs: {
        item: {
          color: { value: '#9ca3af' },
          _active: {
            color: { value: '#f3f4f6' },
            borderColor: { value: '#aa3bff' },
          },
          _hover: { color: { value: '#f3f4f6' } },
        },
      },
      button: {
        primary: {
          backgroundColor: { value: '#aa3bff' },
          color: { value: '#ffffff' },
          _hover: { backgroundColor: { value: '#9a2bf0' } },
          _focus: { backgroundColor: { value: '#9a2bf0' } },
          _active: { backgroundColor: { value: '#8a1fdb' } },
        },
        link: { color: { value: '#c98bff' } },
      },
      fieldcontrol: {
        color: { value: '#f3f4f6' },
        borderColor: { value: 'rgba(255, 255, 255, 0.18)' },
        _focus: { borderColor: { value: '#aa3bff' } },
      },
      field: {
        label: { color: { value: '#9ca3af' } },
      },
      heading: {
        color: { value: '#f3f4f6' },
      },
    },
  },
})

/**
 * Staff area shell. The Amplify `Authenticator` gates everything inside with
 * email sign-in (the backend `defineAuth` uses email login and owner/admin
 * groups). A visit receiver never reaches this area; they use the public
 * validate page instead.
 */
export default function StaffLayout() {
  return (
    <ThemeProvider theme={brandTheme}>
      <div className="auth-shell">
        <Authenticator components={authComponents}>
          {({ signOut, user }) => (
            <AuthedArea signOut={signOut} loginId={user?.signInDetails?.loginId} />
          )}
        </Authenticator>
      </div>
    </ThemeProvider>
  )
}

/**
 * Route the signed-in user by Cognito group. A `worker`-group user (and no
 * staff group) lands on their own view — never the company staff panel. A
 * company user (owner/admin) keeps the unchanged staff area.
 */
function AuthedArea({
  signOut,
  loginId,
}: {
  signOut?: () => void
  loginId?: string
}) {
  const groups = useGroups()

  if (groups === null) {
    return (
      <div className="staff">
        <main className="staff__main">
          <p>Loading…</p>
        </main>
      </div>
    )
  }

  const isWorker = groups.includes('worker') && !groups.includes('owner') && !groups.includes('admin')

  if (isWorker) {
    return (
      <div className="staff">
        <nav className="staff__nav">
          <Link to="/" className="staff__brand">
            KnockCheck
          </Link>
          <span className="staff__spacer" />
          <span className="staff__who">{loginId}</span>
          <button className="btn btn--ghost" onClick={signOut}>
            Sign out
          </button>
        </nav>
        <main className="staff__main">
          <MyVisits />
        </main>
      </div>
    )
  }

  return <StaffArea signOut={signOut} loginId={loginId} />
}

/**
 * The company staff panel (owner/admin). Split into its own component so it can
 * read the signed-in company's logo via hooks and show it in the header. The
 * logo is presigned and company-scoped; it is empty until the owner uploads one
 * in Settings.
 */
function StaffArea({
  signOut,
  loginId,
}: {
  signOut?: () => void
  loginId?: string
}) {
  const { companyName, logoKey } = useAccount()
  const logoUrl = useLogoUrl(logoKey)

  return (
    <div className="staff">
      <nav className="staff__nav">
        <Link to="/" className="staff__brand">
          {logoUrl && <img className="staff__logo" src={logoUrl} alt="Company logo" />}
          <span className="staff__wordmark">KnockCheck</span>
          {companyName && <span className="staff__company">{companyName}</span>}
        </Link>
        <div className="staff__links">
          <NavLink to="/app/visits">Visits</NavLink>
          <NavLink to="/app/workers">Workers</NavLink>
          <NavLink to="/app/vouchers">Vouchers</NavLink>
          <NavLink to="/app/settings">Settings</NavLink>
        </div>
        <div className="staff__user">
          <span className="staff__who">{loginId}</span>
          <button className="btn btn--ghost" onClick={signOut}>
            Sign out
          </button>
        </div>
      </nav>
      <main className="staff__main">
        <Outlet />
      </main>
    </div>
  )
}
