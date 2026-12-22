// Pour Drop's navigation: Sunset's floating pill (after Liquid Glass #40/#47), in paper.
// Motion Prompt #245 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#245
// Motion Prompt #150 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#150
//
// - #245 Shrinking header, adapted: one pill as wide as the content, the same in both states, so no
//   layout property ever animates. At the top of the page it has no plate; past 24 px of scroll
//   a paper plate settles in under it (opacity and a 0.96 -> 1 scale, 220 ms).
// - #150 Scrollspy: a cobalt marker under the section you are reading slides there (250 ms),
//   moved by transform, never by width or left.
// - The wordmark is the preloader's landing place: during the intro its first word is held
//   hidden, and the flying name takes its place on the same pixels (src/pour/PourTide.jsx).
// No refraction, no droplet: the ink is the page's one bold element.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FiFileText, FiMenu, FiMoon, FiSun, FiX } from 'react-icons/fi';
import { useTheme } from '../context/ThemeContext';
import { RESUME } from '../data/contact';
import AppLink from './AppLink';
import { usePour } from '../pour/pourStore';
import '../pour/nav.css';

const NAV = [
  { label: 'Experience', href: '#experience' },
  { label: 'Projects', href: '#projects' },
  { label: 'Beyond work', href: '/beyond-work', isRoute: true },
  { label: 'Contact', href: '#contact' },
];

// The spy tracks every section, in page order, so the marker never stays on Experience while
// Skills or Recommendations is on screen; those have no nav entry, so the marker hides there.
const SECTIONS = ['experience', 'projects', 'skills', 'recommendations', 'contact'];
const NAV_HREFS = new Set(NAV.filter(({ isRoute }) => !isRoute).map(({ href }) => href));
const FLOAT_AT = 24; // px of scroll before the bar gathers into the pill
// #150: the current item is the last section whose top has passed a line 40 px below the
// reading area, which starts under the floating pill (8 px gap + 52 px bar).
const SPY_LINE = 8 + 52 + 40;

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

// Section tops are measured when layout changes, never inside the scroll handler.
function useScrollState() {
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
      // Short last sections never reach the line: the bottom of the page counts as "there".
      if (y + window.innerHeight >= docHeight - 2 && tops.length) active = tops.length - 1;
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
  }, []);

  return state;
}

// #150: the marker sits under the active link. Measured from the links themselves (so it
// follows font loading) and moved by transform: translateX to the link, scaleX to its width.
function useMarker(trackRef, activeHref) {
  const [marker, setMarker] = useState({ x: 0, w: 0, on: false, jump: true });

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const place = (jump) => {
      const link = activeHref ? track.querySelector(`a[href="${activeHref}"]`) : null;
      setMarker((previous) => {
        if (!link || !link.offsetWidth) return { ...previous, on: false };
        const inset = 12; // the marker spans the label, not the link's padding
        return { x: link.offsetLeft + inset, w: Math.max(8, link.offsetWidth - inset * 2), on: true, jump: jump || !previous.on };
      });
    };
    place(false);
    const observer = window.ResizeObserver ? new ResizeObserver(() => place(true)) : null;
    observer?.observe(track);
    return () => observer?.disconnect();
  }, [trackRef, activeHref]);

  return marker;
}

export default function Header({ view = 'normal', onView }) {
  const { floating, active } = useScrollState();
  const [menuOpen, setMenuOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  const { intro, landed } = usePour();
  const headerRef = useRef(null);
  const trackRef = useRef(null);
  const menuButtonRef = useRef(null);
  const marker = useMarker(trackRef, active);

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
    // control that now has focus (Astra P2-02).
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

  // While the preloader's name is still on its way here, the wordmark waits: its first word
  // is the name's landing place, and "Jain" joins it once it has landed.
  const awaiting = intro !== 'done' && !landed;

  return (
    <header
      ref={headerRef}
      className="pd-nav"
      data-floating={floating || menuOpen ? '' : undefined}
    >
      <nav className="pd-bar" aria-label="Primary navigation">
        <span className="pd-plate" aria-hidden="true" />

        <a href="#top" className="pd-brand" aria-label="Arihant Jain, back to top" data-awaiting={awaiting ? '' : undefined}>
          <span className="pd-brand-first">Arihant</span>
          {' '}
          <span className="pd-brand-rest">Jain</span>
        </a>

        <div ref={trackRef} className="pd-links">
          <span
            className="pd-marker"
            aria-hidden="true"
            data-on={marker.on ? '' : undefined}
            data-jump={marker.jump ? '' : undefined}
            style={{ transform: `translateX(${marker.x}px) scaleX(${marker.w / 100})` }}
          />
          {NAV.map(({ label, href, isRoute }) => (
            isRoute ? (
              <AppLink key={href} id={`nav-${href.slice(1)}`} to={href} className="pd-link pd-link--route">
                {label}
              </AppLink>
            ) : (
              <a key={href} href={href} className="pd-link" aria-current={active === href ? 'location' : undefined}>
                {label}
              </a>
            )
          ))}
        </div>

        <div className="pd-actions">
          {onView && (
            <button
              type="button"
              className="pd-bead pd-view"
              aria-pressed={view === '3d'}
              aria-label="3D view"
              title={view === '3d' ? 'Back to the normal view' : 'Switch to the 3D view'}
              onClick={() => onView(view === '3d' ? 'normal' : '3d')}
            >
              <span aria-hidden="true">3D</span>
            </button>
          )}
          <button type="button" className="pd-bead" onClick={toggleTheme} aria-label="Toggle theme">
            {isDark ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}
          </button>
          <a
            href={RESUME}
            target="_blank"
            rel="noopener noreferrer"
            className="pd-bead pd-resume"
          >
            <FiFileText aria-hidden="true" />
            <span>Resume</span>
          </a>
          <button
            ref={menuButtonRef}
            type="button"
            className="pd-bead pd-menu-button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            aria-controls="pd-sheet"
          >
            {menuOpen ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}
          </button>
        </div>
      </nav>

      <div id="pd-sheet" className="pd-sheet" data-open={menuOpen ? '' : undefined} inert={menuOpen ? undefined : true}>
        {NAV.map(({ label, href, isRoute }) => (
          isRoute ? (
            <AppLink
              key={href}
              id={`nav-sheet-${href.slice(1)}`}
              to={href}
              className="pd-sheet-link pd-sheet-link--route"
              onClick={() => setMenuOpen(false)} // the route change focuses the page (src/routeFocus.js)
            >
              {label}
            </AppLink>
          ) : (
            <a
              key={href}
              href={href}
              className="pd-sheet-link"
              aria-current={active === href ? 'location' : undefined}
              onClick={closeAnd(() => focusHeading(headingIn(href)))}
            >
              {label}
            </a>
          )
        ))}
      </div>
    </header>
  );
}
