import { Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home'
import Workers from './pages/Workers'
import Visits from './pages/Visits'
import Vouchers from './pages/Vouchers'
import Settings from './pages/Settings'
import Validate from './pages/Validate'
import StaffLayout from './components/StaffLayout'
import './App.css'

/**
 * KnockCheck routes.
 *
 * Public, no login:
 *   /           landing
 *   /v/:token   receiver validate page (the door scan)
 *
 * Company staff (owner/admin), behind Amplify Auth sign-in:
 *   /app/visits    schedule visits, show the QR
 *   /app/workers   list and add workers
 *   /app/vouchers  print QR vouchers by date (re-issues a fresh token each time)
 *   /app/settings  edit company name and logo
 */
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/v/:token" element={<Validate />} />

      <Route path="/app" element={<StaffLayout />}>
        <Route index element={<Navigate to="visits" replace />} />
        <Route path="visits" element={<Visits />} />
        <Route path="workers" element={<Workers />} />
        <Route path="vouchers" element={<Vouchers />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
