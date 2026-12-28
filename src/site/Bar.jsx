import { FiMoon, FiSun } from 'react-icons/fi';
import AppLink from '../components/AppLink';
import { useTheme } from '../context/ThemeContext';
import { useStage } from './Stage';

// The bar at the top. The wordmark is where the name of the landing page flies to, so it is set
// in the same face and waits for it (Stage: `marked`).
const NAV = [
  { label: 'Experience', href: '#experience', covers: ['experience', 'faster-identity-checks', 'shared-egress-framework', 'migration-in-stages', 'shared-utilities', 'intimetec'] },
  { label: 'Projects', href: '#projects', covers: ['projects', 'quota'] },
  { label: 'Beyond work', href: '/beyond-work', route: true },
  { label: 'Contact', href: '#contact', covers: ['contact'] },
];

export default function Bar({ pages, route, open, onOverview, overviewRef }) {
  const { isDark, toggleTheme } = useTheme();
  const { mode, current, marked } = useStage();
  const here = pages[current]?.id;
  const home = route === '/';
  const waits = home && mode !== 'flat' && !marked && !(mode === 'wait' && current > 0);
  const Mark = home ? 'a' : AppLink;

  return (
    <header className="bar">
      <Mark {...(home ? { href: '#top' } : { to: '/' })} className="mark" aria-label={home ? 'Arihant Jain, back to the start' : 'Arihant Jain, back to the portfolio'} data-waits={waits || undefined}>
        <span data-mark>Arihant Jain</span>
      </Mark>
      <nav className="nav" aria-label="Main">
        {NAV.map(({ label, href, route: isRoute, covers }) => (
          isRoute || !home
            ? <AppLink key={href} id={isRoute ? 'nav-beyond-work' : undefined} to={isRoute ? href : `/${href}`} aria-current={isRoute && !home ? 'page' : undefined}>{label}</AppLink>
            : <a key={href} href={href} aria-current={covers.includes(here) ? 'location' : undefined}>{label}</a>
        ))}
      </nav>
      <div className="bar-end">
        <button type="button" className="lamp" onClick={toggleTheme} aria-label="Toggle theme" title={isDark ? 'Lights on' : 'Lights off'}>
          {isDark ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}
        </button>
        <button type="button" ref={overviewRef} className="menu" onClick={onOverview} aria-expanded={open} aria-controls="overview">
          {open ? 'Close' : 'Overview'}
        </button>
      </div>
    </header>
  );
}
