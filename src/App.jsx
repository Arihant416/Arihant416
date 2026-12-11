import { lazy, Suspense, useEffect, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';

import Header from './components/Header';
import Hero from './components/Hero';
import Systems from './components/Systems';
import Experience from './components/Experience';
import Projects from './components/Projects';
import Skills from './components/Skills';
import Testimonials from './components/Testimonials';
import Footer from './components/Footer';
import SunsetSky from './sunset/SunsetSky';
import SunsetHorizon from './sunset/depth/SunsetHorizon';
import { hashTarget } from './lib/hashTarget';
import SunsetDawn from './sunset/SunsetDawn';

const BeyondWork = lazy(() => import('./components/BeyondWork'));

const getPathname = () => window.location.pathname.replace(/\/(index\.html)?$/, '') || '/';

export default function App() {
  const [pathname, setPathname] = useState(getPathname);

  // A deep link (/#projects) is resolved after the page has rendered: the browser's own
  // fragment scroll runs before React has put the target in the document.
  useEffect(() => {
    const id = hashTarget(window.location.hash);
    if (!id || pathname !== '/') return undefined;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    return () => window.cancelAnimationFrame(frame);
    // Only on first render of the home page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const updatePathname = () => setPathname(getPathname());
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
          <SunsetSky />
          <a className="skip-link" href="#main">Skip to main content</a>
          <Header />
          <main id="main" tabIndex={-1}>
            <Hero />
            {/* Order is the same at every width (Iteration 2 design). */}
            <section id="platform"><Systems /></section>
            <section id="projects"><Projects /></section>
            {/* The horizon the sun goes down behind, between the day and night sections. */}
            <SunsetHorizon />
            <section id="experience" className="sunset-night"><Experience /></section>
            <section id="skills" className="sunset-night"><Skills /></section>
            <section id="recommendations" className="sunset-night"><Testimonials /></section>
          </main>
          <Footer />
          {/* Sunrise preloader: once per session; its disc becomes the sky's sun. */}
          <SunsetDawn />
        </div>
      )}
    </ThemeProvider>
  );
}
