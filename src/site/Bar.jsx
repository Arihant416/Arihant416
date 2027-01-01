import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { FiMenu, FiMoon, FiPause, FiPlay, FiSun, FiX } from 'react-icons/fi';
import AppLink from '../components/AppLink';
import { useMotion } from '../context/MotionContext';
import { useTheme } from '../context/ThemeContext';
import { RESUME } from '../data/contact';
import { HAZE, NIGHT } from '../tints';
import { Out } from './Section';

const NAV = [
  { label: 'Experience', href: '#experience', covers: ['experience', 'faster-identity-checks', 'shared-egress-framework', 'migration-in-stages', 'shared-utilities', 'intimetec'] },
  { label: 'Projects', href: '#projects', covers: ['projects'] },
  { label: 'Beyond work', href: '/beyond-work', route: true },
  { label: 'Contact', href: '#contact', covers: ['contact'], both: true }, // both routes end on it
];

// Which section is under the eye, for the mark in the navigation.
function useHere(home) {
  const [here, setHere] = useState('');
  useEffect(() => {
    let frame = 0;
    const root = document.documentElement;
    const look = () => {
      frame = 0;
      const all = [...document.querySelectorAll('section[id], footer[id]')], line = window.innerHeight * 0.4;
      const end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      setHere((end ? all.at(-1) : all.findLast((el) => el.getBoundingClientRect().top <= line))?.id ?? '');
      // What is behind the bar: the water at the end, the sand before it, the photograph at the top of Beyond
      // Work. Over the home page the sky says it itself (sky/Sky.jsx).
      const shore = document.querySelector('.beach.last picture')?.getBoundingClientRect(), photo = document.querySelector('.shore')?.getBoundingClientRect();
      if (shore && shore.top + shore.height * 0.52 < 40) root.dataset.tone = 'night';
      else if (shore && shore.top < 10) root.dataset.tone = 'day';
      else if (!home) root.dataset.tone = photo && photo.top <= 24 && photo.top + photo.height * 0.42 > 72 ? 'night' : 'day';
      else if (root.dataset.sky !== 'yes') root.dataset.tone = document.querySelector('.fold')?.getBoundingClientRect().top > 60 ? 'night' : 'day';
    };
    const later = () => { frame ||= requestAnimationFrame(look); };
    look();
    window.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', later); window.removeEventListener('resize', later); };
  }, [home]);
  return here;
}

export default function Bar({ home }) {
  const { isDark, toggleTheme } = useTheme(), { calm, quieten } = useMotion();
  const [open, setOpen] = useState(false);
  const here = useHere(home), bar = useRef(null), button = useRef(null);
  const Mark = home ? 'a' : AppLink;
  // Day and night fade into each other where the browser can do that.
  const lights = () => { if (document.startViewTransition && !calm) document.startViewTransition(() => flushSync(toggleTheme)); else toggleTheme(); };

  // The browser's own colour (a phone's status bar) goes with what is behind the bar.
  useEffect(() => {
    const root = document.documentElement, set = () => { const dusk = isDark || root.dataset.tone === 'night'; document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute('content', dusk ? NIGHT : HAZE)); };
    const watch = new MutationObserver(set);
    watch.observe(root, { attributes: true, attributeFilter: ['data-tone'] });
    set();
    return () => watch.disconnect();
  }, [isDark]);

  // The menu of a phone. Opened with a key, it puts the focus on its first link. It closes with Escape, with a
  // press outside it, when the focus leaves it, and when it has done its job.
  const turn = (event) => {
    flushSync(() => setOpen(!open));
    if (!open && event.detail === 0) bar.current.querySelector('.nav a').focus();
  };
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    const onOut = (event) => { if (!bar.current.contains(event.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onOut);
    document.addEventListener('focusin', onOut);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onOut); document.removeEventListener('focusin', onOut); };
  }, [open]);

  return (
    <header className="bar" ref={bar} data-name={home && (here === 'top' || !here) ? 'off' : undefined}>
      <Mark {...(home ? { href: '#top' } : { to: '/' })} className="mark" aria-label={home ? 'Arihant Jain, back to the top' : 'Arihant Jain, back to the portfolio'}>Arihant Jain</Mark>
      <nav className="nav" id="nav" aria-label="Main" data-open={open || undefined} onClick={(event) => { if (event.target.closest('a')) setOpen(false); }}>
        {NAV.map(({ label, href, route, covers, both }) => (
          route || !(home || both)
            ? <AppLink key={href} id={route ? 'nav-beyond-work' : undefined} to={route ? href : `/${href}`} aria-current={route && !home ? 'page' : undefined}>{label}</AppLink>
            : <a key={href} href={href} aria-current={covers.includes(here) ? 'location' : undefined}>{label}</a>
        ))}
        <Out href={RESUME} className="late">Resume</Out>
      </nav>
      <div className="bar-end">
        <Out href={RESUME} className="cv">Resume</Out>
        <button type="button" className="icon" onClick={() => quieten(!calm)} aria-pressed={calm} aria-label="Pause the motion" title={calm ? 'Play' : 'Pause'}>{calm ? <FiPlay aria-hidden="true" /> : <FiPause aria-hidden="true" />}</button>
        <button type="button" className="icon" onClick={lights} aria-label="Toggle theme" title={isDark ? 'Lights on' : 'Lights off'}>{isDark ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}</button>
        <button type="button" ref={button} className="icon menu" onClick={turn} aria-label="Menu" aria-expanded={open} aria-controls="nav">{open ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}</button>
      </div>
    </header>
  );
}
