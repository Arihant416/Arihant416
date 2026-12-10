import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FiArrowUpRight, FiFileText, FiMenu, FiMoon, FiSun, FiX } from 'react-icons/fi';
import { useTheme } from '../context/ThemeContext';
import { createLiquidHeader, SPY_LINE } from '../glass/liquidHeader';
import { getIntroPhase } from '../glass/intro';
import AppLink from './AppLink';
import '../glass/glass.css';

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

// Motion Prompt #150 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#150
// Scrollspy: the active item changes over 0.25 s, cubic ease-out.
const SPY_EASE = [0.33, 1, 0.68, 1];
const SPY_DURATION = 0.25;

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
function useScrollSpy() {
  const [activeHref, setActiveHref] = useState(null);
  const [backdrop, setBackdrop] = useState(undefined);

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
        // The section the glass is floating over tints it (sunset-sky.css).
        if (top <= y + SPY_LINE - 28) under = SECTIONS[index];
      });
      // Short last sections never reach the line: the bottom of the page counts as "there".
      if (y + window.innerHeight >= docHeight - 2 && tops.length) active = tops.length - 1;
      setActiveHref(active === null ? null : `#${SECTIONS[active]}`);
      setBackdrop(under);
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

  return { activeHref, backdrop };
}

// The active-section lens: a brighter bead of glass behind the current link.
function useLens(trackRef, activeHref) {
  const [lens, setLens] = useState({ x: 0, w: 0, on: false, jump: true });

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const place = (jump) => {
      const link = activeHref ? track.querySelector(`a[href="${activeHref}"]`) : null;
      setLens((previous) => {
        if (!link) return { ...previous, on: false };
        return { x: link.offsetLeft, w: link.offsetWidth, on: true, jump: jump || !previous.on };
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
  const { activeHref, backdrop } = useScrollSpy();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  const reduceMotion = useReducedMotion();

  const headerRef = useRef(null);
  const barRef = useRef(null);
  const navRef = useRef(null);
  const trackRef = useRef(null);
  const actionsRef = useRef(null);
  const brandNameRef = useRef(null);
  const countRef = useRef(null);
  const fillRef = useRef(null);
  const capLeftRef = useRef(null);
  const columnRef = useRef(null);
  const capRightRef = useRef(null);
  const passRefs = [useRef(null), useRef(null), useRef(null)];
  const menuButtonRef = useRef(null);
  // Read once: whether this mount is the one that plays the droplet.
  const [entrance] = useState(() => (getIntroPhase() === 'drop' ? 'drop' : 'off'));

  const lens = useLens(trackRef, activeHref);

  useLayoutEffect(() => {
    const engine = createLiquidHeader(
      {
        header: headerRef.current,
        bar: barRef.current,
        nav: navRef.current,
        track: trackRef.current,
        actions: actionsRef.current,
        brandName: brandNameRef.current,
        count: countRef.current,
        fill: fillRef.current,
        avoid: document.querySelector('.hero-title'),
        filter: {
          images: [capLeftRef.current, columnRef.current, capRightRef.current],
          passes: passRefs.map((ref) => ref.current),
        },
      },
      { reduceMotion: !!reduceMotion },
    );
    return () => engine.destroy();
    // The refs are stable; the engine is rebuilt only if the motion preference changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduceMotion]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      setMobileMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mobileMenuOpen]);

  const lensTransition = reduceMotion || lens.jump
    ? { x: { duration: 0 }, width: { duration: 0 }, opacity: { duration: reduceMotion ? 0 : SPY_DURATION, ease: SPY_EASE } }
    : { duration: SPY_DURATION, ease: SPY_EASE };

  return (
    <header
      ref={headerRef}
      className="spatial-header lg-header"
      data-section={backdrop}
      data-entrance={reduceMotion ? undefined : entrance}
    >
      {/* Liquid glass (#257): refraction map tiles; hrefs are set from script once the maps exist. */}
      <svg className="lg-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <filter id="lg-refract" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage ref={capLeftRef} data-lg-key="cap-l" x="0" y="0" width="30" height="60" preserveAspectRatio="none" result="capL" />
          <feImage ref={capRightRef} data-lg-key="cap-r" x="30" y="0" width="30" height="60" preserveAspectRatio="none" result="capR" />
          <feImage ref={columnRef} data-lg-key="column" x="29" y="0" width="2" height="60" preserveAspectRatio="none" result="column" />
          <feMerge result="map">
            <feMergeNode in="capL" />
            <feMergeNode in="capR" />
            <feMergeNode in="column" />
          </feMerge>
          {/* Three passes, slightly different strengths per channel: a faint chromatic fringe at the rim. */}
          <feDisplacementMap ref={passRefs[0]} data-lg-key="p0" in="SourceGraphic" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G" result="dR" />
          <feDisplacementMap ref={passRefs[1]} data-lg-key="p1" in="SourceGraphic" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G" result="dG" />
          <feDisplacementMap ref={passRefs[2]} data-lg-key="p2" in="SourceGraphic" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G" result="dB" />
          <feColorMatrix in="dR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cR" />
          <feColorMatrix in="dG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cG" />
          <feColorMatrix in="dB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="cB" />
          <feBlend in="cR" in2="cG" mode="screen" result="rg" />
          <feBlend in="rg" in2="cB" mode="screen" />
        </filter>
      </svg>

      {/* The glass itself: header pill, and on the first visit the loading droplet. Decorative. */}
      <div ref={barRef} className="lg-bar" aria-hidden="true" role="presentation">
        <span ref={fillRef} className="lg-fill" />
        <span ref={countRef} className="lg-count" />
      </div>

      <nav ref={navRef} className="lg-nav" aria-label="Primary navigation">
        <a href="#top" className="lg-brand" aria-label="Arihant Jain, back to top">
          <span className="lg-brand-mark" aria-hidden="true">AJ</span>
          <span className="lg-brand-fold" aria-hidden="true">
            <span ref={brandNameRef} className="lg-brand-name">Arihant Jain</span>
          </span>
        </a>

        <div ref={trackRef} className="lg-track">
          <motion.span
            className="lg-lens"
            aria-hidden="true"
            initial={false}
            animate={{ x: lens.x, width: lens.w, opacity: lens.on ? 1 : 0 }}
            transition={lensTransition}
          />
          {NAV.map(({ label, href, isRoute }) => (
            isRoute ? (
              <AppLink key={href} to={href} className="lg-link lg-link--route">
                <span>{label}</span>
                <FiArrowUpRight aria-hidden="true" />
              </AppLink>
            ) : (
              <a key={href} href={href} className="lg-link" aria-current={activeHref === href ? 'location' : undefined}>
                {label}
              </a>
            )
          ))}
        </div>

        <div ref={actionsRef} className="lg-actions">
          <button
            ref={menuButtonRef}
            type="button"
            className="lg-bead lg-menu-button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={mobileMenuOpen}
            aria-controls="lg-mobile-navigation"
          >
            {mobileMenuOpen ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}
          </button>

          <button type="button" className="lg-bead" onClick={toggleTheme} aria-label="Toggle theme">
            {isDark ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}
          </button>

          <a
            href="https://arihant416.github.io/resume/index.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="lg-bead lg-resume"
          >
            <FiFileText aria-hidden="true" />
            <span>Resume</span>
          </a>
        </div>
      </nav>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="lg-mobile-navigation"
            className="lg-panel"
            initial={reduceMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {NAV.map(({ label, href, isRoute }) => (
              isRoute ? (
                <AppLink
                  key={href}
                  to={href}
                  className="lg-panel-link lg-panel-link--route"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    window.requestAnimationFrame(() => focusHeading(() => document.querySelector('.bw-page h1')));
                  }}
                >
                  <span>{label}</span>
                  <FiArrowUpRight aria-hidden="true" />
                </AppLink>
              ) : (
                <a
                  key={href}
                  href={href}
                  className="lg-panel-link"
                  aria-current={activeHref === href ? 'location' : undefined}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    window.requestAnimationFrame(() => focusHeading(headingIn(href)));
                  }}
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
