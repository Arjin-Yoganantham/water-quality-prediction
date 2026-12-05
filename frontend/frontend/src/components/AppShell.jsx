import { useState } from 'react'
import {
  Activity,
  BarChart3,
  ChevronRight,
  Droplets,
  FlaskConical,
  LayoutDashboard,
  Menu,
  Waves,
  X,
} from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { getHealth } from '../services/api.js'
import useApiResource from '../hooks/useApiResource.js'

const navigation = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/prediction', label: 'Water prediction', icon: FlaskConical },
  { to: '/analytics', label: 'Dataset analytics', icon: Activity },
  { to: '/models', label: 'Model comparison', icon: BarChart3 },
]

const routeNames = {
  '/': 'Overview',
  '/prediction': 'Prediction workspace',
  '/analytics': 'Dataset analytics',
  '/models': 'Model comparison',
}

function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const health = useApiResource(getHealth)

  return (
    <div className="app-shell">
      {menuOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Droplets size={23} strokeWidth={2.2} /></div>
          <div>
            <span className="brand-name">AquaInsight</span>
            <span className="brand-caption">WATER INTELLIGENCE</span>
          </div>
          <button
            className="icon-button sidebar-close"
            type="button"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <div className="nav-section-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Primary navigation">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={18} strokeWidth={1.9} />
              <span>{label}</span>
              <ChevronRight className="nav-chevron" size={15} />
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-watermark"><Waves size={17} /> WATER QUALITY / ML</div>
          <div className="sidebar-note">
            <span className="sidebar-note-icon"><Droplets size={16} /></span>
            <p>Data-led insights for a healthier water future.</p>
          </div>
          <div className="sidebar-version">EDUCATIONAL SCREENING TOOL</div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button menu-button"
              type="button"
              aria-label="Open navigation"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div className="breadcrumb">
              <span>WORKSPACE</span>
              <ChevronRight size={14} />
              <strong>{routeNames[location.pathname] || 'Overview'}</strong>
            </div>
          </div>
          <div className="backend-status" aria-live="polite">
            <span className={`status-dot ${health.data ? 'status-online' : health.loading ? 'status-loading' : 'status-offline'}`} />
            <span>{health.data ? 'API connected' : health.loading ? 'Connecting' : 'API unavailable'}</span>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>

        <footer className="safety-footer">
          <span className="safety-symbol">i</span>
          <p>
            This system provides educational and preliminary water-quality screening
            predictions. It does not certify drinking-water safety. Laboratory testing
            and applicable water-quality standards are necessary to determine whether
            water is safe to drink.
          </p>
        </footer>
      </div>
    </div>
  )
}

export default AppShell
