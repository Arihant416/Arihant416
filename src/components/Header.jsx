// The header: a thin bar with the name in mono, the sections and the actions. Transparent at
// the top of the page; past 24 px of scroll it takes the page's ground and a hairline, and an
// accent line under it shows how far down the page you are. The section you are reading is
// marked in the accent (aria-current="location").
import { useEffect, useRef, useState } from 'react';
import { FiArrowUpRight, FiMenu, FiMoon, FiSun, FiX } from 'react-icons/fi';
import { useTheme } from '../context/ThemeContext';
import { RESUME } from '../data/contact';
import AppLink from './AppLink';

const NAV = [
  { label: 'Experience', href: '#experience' },
  { label: 'Projects', href: '#projects' },
  { label: 'Beyond work', href: '/beyond-work', isRoute: true },
  { label: 'Contact', href: '#contact' },
];

// The spy tracks every section in page order, so the mark never stays on Experience while
// Stack or Recommendations is on screen; those have no nav entry, so nothing is marked there.
const SECTIONS = ['experience', 'projects', 'skills', 'recommendations', 'contact'];
const NAV_HREFS = new Set(NAV.filter(({ isRoute }) => !isRoute).map(({ href }) => href));
const FLOAT_AT = 24;
const SPY_LINE = 64 + 40; // 40 px under the bar

// Moves focus to an in-page section's heading from the mobile menu, once it exists.
// preventScroll keeps the anchor's smooth scroll undisturbed. Route links don't use it: the
// route change focuses the new page (src/routeFocus.js).
function focusHeading(findHeading, framesLeft = 120) {
  const heading = findHeading();
  if (heading) {
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
    return;
  }
  if (framesLeft > 0) window.requestAnimationFrame(() => focusHeading(findHeading, framesLeft - 1));
}

const headingIn = (href) => () => {
  const target = document.querySelector(href);
  if (!target) return null;
  return target.matches('h1, h2') ? target : target.querySelector('h1, h2');
};

// Section tops are measured when layout changes, never inside the scroll handler. The
// progress line is written straight to the DOM, so scrolling never re-renders the header.
function useScrollState(progressRef) {
  const [state, setState] = useState({ floating: false, active: null });

  useEffect(() => {
    let tops = [];
    let docHeight = 0;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      let active = null;
      tops.forEach((top, index) => {
        if (top <= y + SPY_LINE) active = index;
      });
      const bottom = y + window.innerHeight >= docHeight - 2;
      if (bottom && tops.length) active = tops.length - 1;
      const range = Math.max(1, docHeight - window.innerHeight);
      progressRef.current?.style.setProperty('--p', Math.min(1, y / range).toFixed(4));
      const href = active === null ? null : `#${SECTIONS[active]}`;
      const next = { floating: y > FLOAT_AT, active: NAV_HREFS.has(href) ? href : null };
      setState((previous) => (
        previous.floating === next.floating && previous.active === next.active ? previous : next
      ));
    };

    const measure = () => {
      const y = window.scrollY;
      tops = SECTIONS.map((id) => {
        const section = document.getElementById(id);
        return section ? section.getBoundingClientRect().top + y : Infinity;
      });
      docHeight = document.documentElement.scrollHeight;
      update();
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    const observer = window.ResizeObserver ? new ResizeObserver(measure) : null;
    observer?.observe(document.body);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    measure();
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      window.cancelAnimationFrame(frame);
    };
  }, [progressRef]);

  return state;
}

// Normal or 3D (src/site/view.js): two pressed-state buttons. Independent of the theme.
function ViewSwitch({ view, onView }) {
  return (
    <div className="seg" role="group" aria-label="View">
      {[['normal', 'Normal'], ['3d', '3D']].map(([value, label]) => (
        <button key={value} type="button" aria-pressed={view === value} onClick={() => onView(value)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export default function Header({ view, onView }) {
  const progressRef = useRef(null);
  const { floating, active } = useScrollState(progressRef);
  const [menuOpen, setMenuOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  const headerRef = useRef(null);
  const menuButtonRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    const closeOutside = (event) => {
      if (!headerRef.current?.contains(event.target)) setMenuOpen(false);
    };
    // Tabbing (or any focus move) out of the header closes the sheet, so it never covers the
    // control that now has focus.
    window.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [menuOpen]);

  const closeAnd = (focus) => () => {
    setMenuOpen(false);
    window.requestAnimationFrame(focus);
  };

  return (
    <header ref={headerRef} className="top-bar" data-floating={floating || menuOpen ? '' : undefined}>
      <nav className="shell top-nav" aria-label="Primary navigation">
        <a href="#top" className="brand" aria-label="Arihant Jain, back to top">Arihant Jain</a>

        <div className="top-links">
          {NAV.map(({ label, href, isRoute }) => (
            isRoute ? (
              <AppLink key={href} id={`nav-${href.slice(1)}`} to={href} className="top-link">
                {label}
              </AppLink>
            ) : (
              <a key={href} href={href} className="top-link" aria-current={active === href ? 'location' : undefined}>
                {label}
              </a>
            )
          ))}
        </div>

        <div className="top-actions">
          <a href={RESUME} target="_blank" rel="noopener noreferrer" className="act act--ghost top-resume">
            Resume
            <FiArrowUpRight aria-hidden="true" />
          </a>
          {onView && <ViewSwitch view={view} onView={onView} />}
          {/* Light / dark: a switch whose checked state is the dark theme. */}
          <button type="button" role="switch" aria-checked={isDark} className="theme-switch" onClick={toggleTheme} aria-label="Toggle theme">
            <span className="track"><span className="thumb">{isDark ? <FiMoon aria-hidden="true" /> : <FiSun aria-hidden="true" />}</span></span>
          </button>
          <button
            ref={menuButtonRef}
            type="button"
            className="box-button menu-button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            aria-controls="top-sheet"
          >
            {menuOpen ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}
          </button>
        </div>
      </nav>

      <div id="top-sheet" className="top-sheet" data-open={menuOpen ? '' : undefined} inert={menuOpen ? undefined : true}>
        {NAV.map(({ label, href, isRoute }) => (
          isRoute ? (
            <AppLink
              key={href}
              id={`nav-sheet-${href.slice(1)}`}
              to={href}
              className="sheet-link"
              onClick={() => setMenuOpen(false)} // the route change focuses the page (src/routeFocus.js)
            >
              {label}
            </AppLink>
          ) : (
            <a
              key={href}
              href={href}
              className="sheet-link"
              aria-current={active === href ? 'location' : undefined}
              onClick={closeAnd(() => focusHeading(headingIn(href)))}
            >
              {label}
            </a>
          )
        ))}
        <a href={RESUME} target="_blank" rel="noopener noreferrer" className="sheet-link">
          Resume
          <FiArrowUpRight aria-hidden="true" style={{ marginLeft: '0.4em' }} />
        </a>
      </div>

      <span ref={progressRef} className="progress" aria-hidden="true" />
    </header>
  );
}
