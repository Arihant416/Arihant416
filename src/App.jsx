import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';

import Header from './components/Header';
import Hero from './components/Hero';
import Experience from './components/Experience';
import Projects from './components/Projects';
import Skills from './components/Skills';
import Testimonials from './components/Testimonials';
import Footer from './components/Footer';
import { hashTarget } from './lib/hashTarget';
import { installReveal, reveal } from './lib/reveal';
import { applyHead, routeFor } from './routes';
import { consumeRouteFocus, requestRouteFocusFor } from './routeFocus';
import { useReveal } from './site/useReveal';
import { useView } from './site/view';
import { useDepth } from './site/depth';
import './site/site.css';

const BeyondWork = lazy(() => import('./components/BeyondWork'));
// 3D mode's scene loads only in 3D mode (src/site/scene).
const Scene3D = lazy(() => import('./site/scene/Scene3D'));

const getPathname = () => window.location.pathname.replace(/\/(index\.html)?$/, '') || '/';

export default function App() {
  const [pathname, setPathname] = useState(getPathname);
  const currentPath = useRef(pathname);
  const homeRef = useRef(null);
  const { view, setView } = useView();
  useReveal(homeRef, pathname);
  useDepth(homeRef, view === '3d' && pathname !== '/beyond-work');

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
        <div ref={homeRef} className="portfolio-home" data-view={view}>
          {/* 3D mode's background: two soft lights (CSS) and the scene, a world with one
              station per section that scrolls with the page. Neither exists in Normal mode. */}
          {view === '3d' && <div className="stage" aria-hidden="true"><i className="stage-glow stage-glow--a" /><i className="stage-glow stage-glow--b" /></div>}
          {view === '3d' && <Suspense fallback={null}><Scene3D /></Suspense>}
          <a className="skip-link" href="#main">Skip to main content</a>
          <Header view={view} onView={setView} />
          <main id="main" tabIndex={-1}>
            <Hero />
            {/* Numbered sections, one column (src/site/site.css). */}
            <section id="experience" className="block"><Experience /></section>
            <section id="projects" className="block"><Projects /></section>
            <section id="skills" className="block"><Skills /></section>
            <section id="recommendations" className="block"><Testimonials /></section>
          </main>
          <Footer />
        </div>
      )}
    </ThemeProvider>
  );
}
