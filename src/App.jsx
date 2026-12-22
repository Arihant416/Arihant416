import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';

import Header from './components/Header';
// Prototype A: the kinetic machine opening replaces the text-led hero (src/components/Hero.jsx).
import MachineHero from './machine/MachineHero';
import Experience from './components/Experience';
import Projects from './components/Projects';
import Skills from './components/Skills';
import Testimonials from './components/Testimonials';
import Footer from './components/Footer';
import PourTide from './pour/PourTide';
import FocusRing from './pour/FocusRing';
import { hashTarget } from './lib/hashTarget';
import { installReveal, reveal } from './lib/reveal';
import { applyHead, routeFor } from './routes';
import { consumeRouteFocus, requestRouteFocusFor } from './routeFocus';
import './pour/page.css';

const BeyondWork = lazy(() => import('./components/BeyondWork'));

const getPathname = () => window.location.pathname.replace(/\/(index\.html)?$/, '') || '/';

export default function App() {
  const [pathname, setPathname] = useState(getPathname);
  const currentPath = useRef(pathname);

  // A deep link (/#projects) is resolved after the page has rendered: the browser's own
  // fragment scroll runs before React has put the target in the document. hashTarget treats a
  // fragment that can't be decoded as no fragment (a malformed one used to blank the page).
  useEffect(() => {
    const id = hashTarget(window.location.hash);
    if (!id || pathname !== '/') return undefined;
    const frame = window.requestAnimationFrame(() => {
      const el = document.getElementById(id);
      reveal(el); // a deep link into a closed disclosure (More from this role) opens it
      el?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    return () => window.cancelAnimationFrame(frame);
    // Only on first render of the home page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A link or hash change into a closed disclosure (More from this role) opens it.
  useEffect(() => (pathname === '/' ? installReveal(window, hashTarget) : undefined), [pathname]);

  // Each route's title, description, canonical and social tags (src/routes.js), on every
  // navigation: a direct visit, an in-app link, back and forward all end on the right head.
  useEffect(() => {
    applyHead(document, routeFor(pathname));
  }, [pathname]);

  // After an in-app route change, focus the link that started it (Back / Forward) or the new
  // page's heading (src/routeFocus.js). This covers a page already mounted in this commit:
  // home, or a cached Beyond work chunk. The first lazy load of Beyond work consumes the
  // request from its own mount effect instead.
  useEffect(() => {
    consumeRouteFocus(document.querySelector('#main h1, .bw-page h1'));
  }, [pathname]);

  useEffect(() => {
    // Ask for focus before the route state changes: a child's effects run before App's. Only
    // a real route change asks; a popstate that moves within the page (a fragment) doesn't.
    // Back and Forward carry the entry's saved origin link (src/routeFocus.js).
    const updatePathname = (event) => {
      const next = getPathname();
      requestRouteFocusFor(currentPath.current, next, event?.state);
      currentPath.current = next;
      setPathname(next);
    };
    window.addEventListener('popstate', updatePathname);
    window.addEventListener('app:navigate', updatePathname);
    return () => {
      window.removeEventListener('popstate', updatePathname);
      window.removeEventListener('app:navigate', updatePathname);
    };
  }, []);

  return (
    <ThemeProvider>
      {pathname === '/beyond-work' ? (
        <Suspense fallback={<div className="bw-route-loading" aria-label="Loading beyond work" />}>
          <BeyondWork />
        </Suspense>
      ) : (
        <div className="portfolio-home">
          <PourTide />
          <a className="skip-link" href="#main">Skip to main content</a>
          <Header />
          <main id="main" tabIndex={-1}>
            <MachineHero />
            {/* Order is the same at every width; see src/pour/page.css for the grid. */}
            <section id="experience"><Experience /></section>
            <section id="projects"><Projects /></section>
            <section id="skills"><Skills /></section>
            <section id="recommendations"><Testimonials /></section>
          </main>
          <Footer />
          <FocusRing />
        </div>
      )}
    </ThemeProvider>
  );
}
