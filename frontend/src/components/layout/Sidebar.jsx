import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../ds';
import './Sidebar.css';

const NAV = [
  { key: 'today',   label: '◈ Today',   to: '/' },
  { key: 'week',    label: '▦ Week',    to: '/week' },
  { key: 'monthly', label: '◎ Monthly', to: '/monthly' },
  { key: 'review',  label: '✦ Review',  to: '/review' },
];

/**
 * Sidebar — the shared left rail for every deep-work page. Renders the brand,
 * primary nav (with `active` highlighted), an optional widgets slot, and a
 * sign-out button. Built on the design system (Button + tokens).
 */
export default function Sidebar({ active, children }) {
  const navigate = useNavigate();
  const { logout } = useAuth();

  return (
    <aside className="dw-sidebar">
      <div className="dw-brand">
        <span className="dw-brand-dot" />
        DeepWork
      </div>

      <nav className="dw-nav">
        {NAV.map((item) => (
          <button
            key={item.key}
            className={`dw-nav-item ${active === item.key ? 'is-active' : ''}`}
            onClick={() => navigate(item.to)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {children}

      <div className="dw-sidebar-footer">
        <Button
          variant="secondary"
          size="sm"
          fullWidth
          onClick={() => { logout(); navigate('/login'); }}
        >
          Sign out
        </Button>
      </div>
    </aside>
  );
}
