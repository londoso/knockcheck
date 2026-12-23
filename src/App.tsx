import { Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home'
import Workers from './pages/Workers'
import Visits from './pages/Visits'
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
 *   /app/visits   schedule visits, show the QR
 *   /app/workers  list and add workers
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
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
