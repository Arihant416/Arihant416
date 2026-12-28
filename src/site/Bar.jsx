import { FiFileText, FiMoon, FiSun } from 'react-icons/fi';
import AppLink from '../components/AppLink';
import { useTheme } from '../context/ThemeContext';
import { RESUME } from '../data/contact';
import { Out } from './Page';
import { useStage } from './Stage';

// The bar at the top. The wordmark is where the name of the landing page flies to, so it is set
// in the same face and waits for it (Stage: `marked`).
const NAV = [
  { label: 'Experience', href: '#experience', covers: ['experience', 'faster-identity-checks', 'shared-egress-framework', 'migration-in-stages', 'shared-utilities', 'intimetec'] },
  { label: 'Projects', href: '#projects', covers: ['projects', 'quota'] },
  { label: 'Beyond work', href: '/beyond-work', route: true },
  { label: 'Contact', href: '#contact', covers: ['contact'], both: true }, // both routes end on it
];

export function Lamp() {
  const { isDark, toggleTheme } = useTheme();
  return (
    <button type="button" className="lamp" onClick={toggleTheme} aria-label="Toggle theme" title={isDark ? 'Lights on' : 'Lights off'}>
      {isDark ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}
    </button>
  );
}

export default function Bar({ pages, route, open, onOverview, overviewRef }) {
  const { mode, current, marked } = useStage();
  const here = pages[current]?.id;
  const home = route === '/';
  const waits = home && mode !== 'flat' && !marked && !(mode === 'wait' && current > 0);
  const Mark = home ? 'a' : AppLink;

  // While the overview is open it has its own right end of the bar (Overview.jsx).
  return (
    <header className="bar" inert={open || undefined}>
      <Mark {...(home ? { href: '#top' } : { to: '/' })} className="mark" aria-label={home ? 'Arihant Jain, back to the start' : 'Arihant Jain, back to the portfolio'} data-waits={waits || undefined}>
        <span data-mark>Arihant Jain</span>
      </Mark>
      <nav className="nav" aria-label="Main">
        {NAV.map(({ label, href, route: isRoute, covers, both }) => (
          isRoute || !(home || both)
            ? <AppLink key={href} id={isRoute ? 'nav-beyond-work' : undefined} to={isRoute ? href : `/${href}`} aria-current={isRoute && !home ? 'page' : undefined}>{label}</AppLink>
            : <a key={href} href={href} aria-current={covers.includes(here) ? 'location' : undefined}>{label}</a>
        ))}
      </nav>
      <div className="bar-end">
        {/* a word on a wide screen, an icon on a phone */}
        <Out href={RESUME} className="cv" title="Resume"><FiFileText aria-hidden="true" /><span>Resume</span></Out>
        <Lamp />
        <button type="button" ref={overviewRef} className="menu" onClick={onOverview} aria-haspopup="dialog" aria-expanded={open}>Overview</button>
      </div>
    </header>
  );
}
