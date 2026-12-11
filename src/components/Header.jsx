// Motion Prompt #245 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#245
// Motion Prompt #150 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#150
//
// Sunset's compact navigation, after Liquid Glass (#40 / #47), in the sky's palette:
// - #245 Shrinking header, adapted: the bar is one compact pill, centred, in both states, so
//   nothing in it moves. At the top of the page it has no glass and the hero sky reads as one
//   picture. Past 24 px of scroll a frosted plate settles in under it (opacity and a 0.96 ->
//   1 scale, 220 ms: transform only, no layout). The plate's tint is the colour of the sky it
//   floats over (data-section, sunset-sky.css), dense enough behind the labels that text
//   passing under the bar becomes a soft smear instead of competing letters.
// - #150 Scrollspy: a brighter bead slides to the section you are reading (0.25 s, cubic out),
//   drawn by clip-path on a full-width strip rather than by animating its width.
// No droplet and no refraction filter: the sunrise is the only intro, and frost renders the
// same in every engine.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FiArrowUpRight, FiFileText, FiMenu, FiMoon, FiSun, FiX } from 'react-icons/fi';
import { useTheme } from '../context/ThemeContext';
import AppLink from './AppLink';
import { useIntroDone } from '../sunset/intro';
import '../sunset/nav.css';

const NAV = [
  { label: 'Platform', href: '#platform' },
  { label: 'Projects', href: '#projects' },
  { label: 'Experience', href: '#experience' },
  { label: 'Skills', href: '#skills' },
  { label: 'Recommendations', href: '#recommendations' },
  { label: 'Contact', href: '#contact' },
  { label: 'Beyond work', href: '/beyond-work', isRoute: true },
];

const SECTIONS = NAV.filter(({ isRoute }) => !isRoute).map(({ href }) => href.slice(1));
const EASE = [0.22, 1, 0.36, 1];
const FLOAT_AT = 24; // px of scroll before the bar gathers into the pill
// #150: the current item is the last section whose top has passed a line 40 px below the
// reading area, which starts under the floating pill (10 px gap + 52 px bar).
const SPY_LINE = 10 + 52 + 40;

// Moves focus to a destination heading once it exists (a lazy route may render a few
// frames later). preventScroll keeps the anchor's smooth scroll undisturbed.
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
  const [state, setState] = useState({ floating: false, active: null, under: undefined });

  useEffect(() => {
    let tops = [];
    let docHeight = 0;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      let active = null;
      let under;
      tops.forEach((top, index) => {
        if (top <= y + SPY_LINE) active = index;
        // The section the bar floats over tints the glass.
        if (top <= y + SPY_LINE - 28) under = SECTIONS[index];
      });
      // Short last sections never reach the line: the bottom of the page counts as "there".
      if (y + window.innerHeight >= docHeight - 2 && tops.length) active = tops.length - 1;
      const next = { floating: y > FLOAT_AT, active: active === null ? null : `#${SECTIONS[active]}`, under };
      setState((previous) => (
        previous.floating === next.floating && previous.active === next.active && previous.under === next.under
          ? previous
          : next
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

// #150: the bead sits behind the active link. Measured from the links themselves, so it
// follows font loading. `left` and `right` are the clip-path insets of a track-wide strip.
function useLens(trackRef, activeHref) {
  const [lens, setLens] = useState({ left: 0, right: 0, on: false, jump: true });

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const place = (jump) => {
      const link = activeHref ? track.querySelector(`a[href="${activeHref}"]`) : null;
      setLens((previous) => {
        if (!link || !link.offsetWidth) return { ...previous, on: false };
        return {
          left: link.offsetLeft,
          right: track.offsetWidth - link.offsetLeft - link.offsetWidth,
          on: true,
          jump: jump || !previous.on,
        };
      });
    };
    place(false);
    const observer = window.ResizeObserver ? new ResizeObserver(() => place(true)) : null;
    observer?.observe(track);
    return () => observer?.disconnect();
  }, [trackRef, activeHref]);

  return lens;
}

export default function Header() {
  const { floating, active, under } = useScrollState();
  const [menuOpen, setMenuOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  const reduceMotion = useReducedMotion();
  const introDone = useIntroDone();
  const headerRef = useRef(null);
  const trackRef = useRef(null);
  const menuButtonRef = useRef(null);
  const lens = useLens(trackRef, active);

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
    window.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerdown', closeOutside);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerdown', closeOutside);
    };
  }, [menuOpen]);

  const closeAnd = (focus) => () => {
    setMenuOpen(false);
    window.requestAnimationFrame(focus);
  };

  return (
    <header
      ref={headerRef}
      className="spatial-header sunset-nav"
      data-section={under}
      data-floating={floating || menuOpen ? '' : undefined}
    >
      <motion.nav
        className="sn-bar"
        aria-label="Primary navigation"
        initial={reduceMotion ? false : { opacity: 0, y: -12 }}
        animate={introDone ? { opacity: 1, y: 0 } : { opacity: 0, y: -12 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.48, ease: EASE }}
      >
        <span className="sn-glass" aria-hidden="true" />

        <a href="#top" className="sn-brand" aria-label="Arihant Jain, back to top">
          <span className="sn-mark" aria-hidden="true">AJ</span>
          <span className="sn-name">Arihant Jain</span>
        </a>

        <div ref={trackRef} className="sn-links">
          <span
            className="sn-lens"
            aria-hidden="true"
            data-on={lens.on ? '' : undefined}
            data-jump={lens.jump ? '' : undefined}
            style={{ clipPath: `inset(0 ${lens.right}px 0 ${lens.left}px round 999px)` }}
          />
          {NAV.map(({ label, href, isRoute }) => (
            isRoute ? (
              <AppLink key={href} to={href} className="sn-link sn-link--route">
                <span>{label}</span>
                <FiArrowUpRight aria-hidden="true" />
              </AppLink>
            ) : (
              <a key={href} href={href} className="sn-link" aria-current={active === href ? 'location' : undefined}>
                {label}
              </a>
            )
          ))}
        </div>

        <div className="sn-actions">
          <button type="button" className="sn-bead" onClick={toggleTheme} aria-label="Toggle theme">
            {isDark ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}
          </button>
          <a
            href="https://arihant416.github.io/resume/index.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="sn-bead sn-resume"
          >
            <FiFileText aria-hidden="true" />
            <span>Resume</span>
          </a>
          <button
            ref={menuButtonRef}
            type="button"
            className="sn-bead sn-menu-button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            aria-controls="sn-sheet"
          >
            {menuOpen ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}
          </button>
        </div>
      </motion.nav>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="sn-sheet"
            className="sn-sheet"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.14, ease: EASE } }}
            transition={{ duration: reduceMotion ? 0.12 : 0.2, ease: EASE }}
          >
            {NAV.map(({ label, href, isRoute }) => (
              isRoute ? (
                <AppLink
                  key={href}
                  to={href}
                  className="sn-sheet-link sn-sheet-link--route"
                  onClick={closeAnd(() => focusHeading(() => document.querySelector('.bw-page h1')))}
                >
                  <span>{label}</span>
                  <FiArrowUpRight aria-hidden="true" />
                </AppLink>
              ) : (
                <a
                  key={href}
                  href={href}
                  className="sn-sheet-link"
                  aria-current={active === href ? 'location' : undefined}
                  onClick={closeAnd(() => focusHeading(headingIn(href)))}
                >
                  {label}
                </a>
              )
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
