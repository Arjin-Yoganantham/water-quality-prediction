import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell.jsx'

const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const DatasetAnalytics = lazy(() => import('./pages/DatasetAnalytics.jsx'))
const ModelComparison = lazy(() => import('./pages/ModelComparison.jsx'))
const Prediction = lazy(() => import('./pages/Prediction.jsx'))

function SuspendedPage({ children }) {
  return (
    <Suspense fallback={<div className="resource-state" role="status"><span className="loading-spinner" />Opening page…</div>}>
      {children}
    </Suspense>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<SuspendedPage><Dashboard /></SuspendedPage>} />
          <Route path="prediction" element={<SuspendedPage><Prediction /></SuspendedPage>} />
          <Route path="analytics" element={<SuspendedPage><DatasetAnalytics /></SuspendedPage>} />
          <Route path="models" element={<SuspendedPage><ModelComparison /></SuspendedPage>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
