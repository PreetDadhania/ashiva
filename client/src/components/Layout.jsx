import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CircleHelp,
  LayoutDashboard,
  LogOut,
  Moon,
  Recycle,
  Scale,
  Sun,
  UserRound,
  Users,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { applyTheme, currentTheme } from '../theme';
import HelpModal from './HelpModal';

// Plain-language labels so a first-time user knows what each section is for.
const NAV = [
  { to: '/', label: 'Home', long: 'Home', icon: LayoutDashboard, end: true },
  { to: '/purchases', label: 'Buy', long: 'Buy Waste', icon: ArrowDownToLine },
  { to: '/sales', label: 'Sell', long: 'Sell Granules', icon: ArrowUpFromLine },
  { to: '/customers', label: 'Parties', long: 'Customers', icon: Users },
  { to: '/losses', label: 'Wastage', long: 'Wastage', icon: Scale },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const buyActive = pathname.startsWith('/purchases') || pathname.startsWith('/suppliers');
  const [helpOpen, setHelpOpen] = useState(false);
  const [theme, setTheme] = useState(currentTheme());

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setTheme(next);
  };

  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-logo"><Recycle size={22} /></span>
          <span>Ashiva</span>
        </div>
        <div className="brand-company" title={user.companyName}>{user.companyName}</div>
        <nav className="side-nav" aria-label="Main">
          {NAV.map(({ to, long, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive || (to === '/purchases' && buyActive) ? 'side-link active' : 'side-link')}>
              <Icon size={20} />
              <span>{long}</span>
            </NavLink>
          ))}
        </nav>
        <div className="side-bottom">
          <NavLink to="/profile" className={({ isActive }) => (isActive ? 'side-link active' : 'side-link')}>
            <UserRound size={20} />
            <span>My profile</span>
          </NavLink>
          <button className="side-link side-help" onClick={() => setHelpOpen(true)}>
            <CircleHelp size={20} />
            <span>How it works</span>
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-brand">
            <span className="brand-logo"><Recycle size={20} /></span>
            <span className="topbar-app">Ashiva</span>
            <span className="topbar-sep" aria-hidden="true" />
            <span className="topbar-company" title={user.companyName}>{user.companyName}</span>
          </div>
          <span className="topbar-date">{today}</span>
          <div className="topbar-actions">
            <button className="icon-btn" onClick={() => setHelpOpen(true)} aria-label="Help">
              <CircleHelp size={22} />
            </button>
            <button className="icon-btn" onClick={toggleTheme} aria-label="Switch light or dark mode">
              {theme === 'dark' ? <Sun size={22} /> : <Moon size={22} />}
            </button>
            <NavLink to="/profile" className="icon-btn" aria-label="My profile">
              <UserRound size={22} />
            </NavLink>
            <button className="icon-btn" onClick={logout} aria-label="Sign out">
              <LogOut size={22} />
            </button>
          </div>
        </header>

        <main className="page">
          <Outlet />
        </main>
      </div>

      {/* Phones: bottom tab bar */}
      <nav className="bottomnav" aria-label="Main">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive || (to === '/purchases' && buyActive) ? 'bottom-link active' : 'bottom-link')}>
            <Icon size={22} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
    </div>
  );
}
