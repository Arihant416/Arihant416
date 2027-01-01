import { Component, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { MotionProvider, useMotion } from './context/MotionContext';
import { ThemeProvider } from './context/ThemeContext';
import { RESUME } from './data/contact';
import { hashTarget } from './lib/hashTarget';
import { applyHead, routeFor } from './routes';
import { consumeRouteFocus, requestRouteFocusFor } from './routeFocus';
import Bar from './site/Bar';
import Footer from './site/Footer';
import { useFlow } from './site/flow';
import { fetchWave, wash } from './site/wave';
import Home, { OffTheClock } from './views/Home';
import './site.css';

// Beyond work is its own chunk. Once it has loaded it is kept, so that the page is there at once.
let Beyond = null;
const loadBeyond = () => (Beyond ? Promise.resolve() : import('./views/BeyondWork').then((module) => { Beyond = module.default; }));

// A chunk that can't be fetched (a tab left open across a deploy) reloads into the new build. Only
// once in a while: if it still isn't there, the page says so.
const freshBuild = () => {
  let last = Date.now();
  try { last = Number(sessionStorage.getItem('reloaded')) || 0; sessionStorage.setItem('reloaded', Date.now()); } catch { /* storage blocked */ }
  if (Date.now() - last < 60000) return false;
  window.location.reload();
  return true;
};

const getPathname = () => window.location.pathname.replace(/\/(index\.html)?$/, '') || '/';
const isBeyond = (path) => path === '/beyond-work';

// To the section in the address, or to where the reader was on that page before, or to its top.
const arrive = (hash, y) => {
  const el = document.getElementById(hashTarget(hash));
  if (el && y === undefined) el.scrollIntoView({ behavior: 'instant' }); else window.scrollTo({ top: y ?? 0, behavior: 'instant' });
};

function Site() {
  const { calm } = useMotion();
  const [path, setPath] = useState(getPathname);
  const [ready, setReady] = useState(() => !isBeyond(getPathname()));
  const [lost, setLost] = useState(false);
  const now = useRef(path), still = useRef(calm);
  still.current = calm;

  // A direct visit to Beyond work waits for its chunk; so does nothing else. With the first page up,
  // the other one is fetched quietly.
  useEffect(() => {
    if (!ready) { loadBeyond().then(() => setReady(true), () => { if (!freshBuild()) setLost(true); }); return undefined; }
    const id = window.setTimeout(() => { for (const get of [loadBeyond, fetchWave]) get().catch(() => {}); }, 2500);
    return () => window.clearTimeout(id);
  }, [ready]);

  // A link to a section, once there are sections; again when the fonts are in, if nobody has moved.
  useLayoutEffect(() => {
    if (!ready || !window.location.hash || window.scrollY) return;
    arrive(window.location.hash);
    const at = window.scrollY;
    document.fonts?.ready.then(() => { if (Math.abs(window.scrollY - at) < 2) arrive(window.location.hash); });
  }, [ready]);

  // Each route's title, description, canonical and social tags (src/routes.js), on every navigation;
  // then the focus, to the link that started it (Back, Forward) or to the new page's heading.
  useEffect(() => {
    applyHead(document, routeFor(path));
    consumeRouteFocus(document.querySelector('main h1'));
  }, [path]);

  useEffect(() => {
    let turn = 0;
    const move = async (event) => {
      const next = getPathname(), was = now.current;
      if (next === was) return; // within the page: the browser follows the fragment
      requestRouteFocusFor(was, next, event?.state);
      now.current = next;
      const mine = ++turn;
      if (isBeyond(next)) {
        try { await loadBeyond(); } catch { if (!freshBuild()) setLost(true); return; }
        if (mine !== turn) return;
      }
      const swap = () => { flushSync(() => { setReady(true); setPath(next); }); arrive(window.location.hash, event?.state?.y); };
      if (still.current || event?.hasUAVisualTransition) swap(); else wash(swap); // (a phone's own swipe back needs no second one)
    };
    window.addEventListener('popstate', move);
    window.addEventListener('app:navigate', move);
    return () => { window.removeEventListener('popstate', move); window.removeEventListener('app:navigate', move); };
  }, []);

  useFlow(calm, ready ? path : '');

  if (lost) throw new Error('a part of the site could not be fetched'); // Safety, below, takes it from here
  const home = !isBeyond(path);
  if (!home && !ready) return <div className="route-wait" aria-label="Loading beyond work" />;
  return (
    <div className="site" key={home ? 'home' : 'beyond'}>
      <a className="skip" href={home ? '#experience' : '#main'}>{home ? 'Skip to the work' : 'Skip to the page'}</a>
      <Bar home={home} />
      {home ? <Home /> : <Beyond />}
      <Footer>{home && <OffTheClock />}</Footer>
    </div>
  );
}

// If a page ever fails to render, a visitor still gets a way on, not a blank screen.
class Safety extends Component {
  state = { broken: false };

  static getDerivedStateFromError() { return { broken: true }; }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="broken">
        <h1>This page didn't load properly.</h1>
        <p className="acts"><a className="go" href="/">Reload</a><a className="go line" href={RESUME}>Resume</a></p>
      </main>
    );
  }
}

export default function App() {
  return (
    <ThemeProvider>
      <MotionProvider>
        <Safety>
          <Site />
        </Safety>
      </MotionProvider>
    </ThemeProvider>
  );
}
