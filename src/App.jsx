import { Component, useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ThemeProvider } from './context/ThemeContext';
import { RESUME } from './data/contact';
import { hashTarget } from './lib/hashTarget';
import { HOME } from './pages';
import { applyHead, routeFor } from './routes';
import { consumeRouteFocus, requestRouteFocusFor } from './routeFocus';
import Bar from './site/Bar';
import Footer from './site/Footer';
import Overview from './site/Overview';
import Rail from './site/Rail';
import { StageProvider, useStage } from './site/Stage';
import Home, { HOME_LIST, HOME_NAMES } from './views/Home';
import './blocks.css';

// Beyond work is its own chunk. Once it has loaded it is kept, so the page is there in the same
// frame the sheet covers the old one.
let beyond = null;
const loadBeyond = () => (beyond ? Promise.resolve(beyond) : import('./views/BeyondWork').then((module) => (beyond = module)));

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

function Site() {
  const { stage, mode } = useStage();
  const [route, setRoute] = useState(() => ({ path: getPathname(), start: window.history.state?.page || hashTarget(window.location.hash) }));
  const [ready, setReady] = useState(() => !isBeyond(getPathname()));
  const [open, setOpen] = useState(false);
  const [lost, setLost] = useState(false);
  const overview = useRef(null);
  const path = useRef(route.path);
  const onStage = useRef(null);
  onStage.current = mode === 'on' ? stage : null;

  // A direct visit to Beyond work waits for its chunk; so does nothing else.
  useEffect(() => {
    if (ready) return;
    loadBeyond().then(() => setReady(true), () => { if (!freshBuild()) setLost(true); });
  }, [ready]);
  // With the first page up, fetch the other one quietly.
  useEffect(() => {
    if (mode === 'wait') return undefined;
    const id = window.setTimeout(() => { loadBeyond().catch(() => {}); }, 2500);
    return () => window.clearTimeout(id);
  }, [mode]);

  // Each route's title, description, canonical and social tags (src/routes.js), on every navigation.
  useEffect(() => { applyHead(document, routeFor(route.path)); }, [route.path]);
  // After an in-app route change, focus the link that started it (Back, Forward) or the new page's
  // heading (src/routeFocus.js).
  useEffect(() => {
    const at = route.start ? document.getElementById(route.start)?.closest('.pg') : null;
    consumeRouteFocus(at?.querySelector('h1, h2') ?? document.querySelector('main h1'));
    // The start belongs to the arrival, not to later renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.path]);

  useEffect(() => {
    let turn = 0;
    const move = async (event) => {
      const next = getPathname(), was = path.current;
      if (next === was) return; // within the page: Stage.jsx follows the fragment
      requestRouteFocusFor(was, next, event?.state);
      path.current = next;
      const mine = ++turn, start = event?.state?.page || hashTarget(window.location.hash);
          const module = isBeyond(next) ? await loadBeyond().catch(() => { if (!freshBuild()) setLost(true); return null; }) : null;
      if (mine !== turn || (isBeyond(next) && !module)) return;
      const swap = () => { flushSync(() => { setOpen(false); setReady(true); setRoute({ path: next, start }); }); };
      const on = onStage.current;
      if (!on) { swap(); return; } // usePages finds the page
      const pages = module ? module.pages : HOME;
      if (module) on.learn(module.scenes);
      on.leave(pages.find((page) => page.id === start || page.also?.includes(start)) ?? pages[0], swap);
    };
    window.addEventListener('popstate', move);
    window.addEventListener('app:navigate', move);
    return () => { window.removeEventListener('popstate', move); window.removeEventListener('app:navigate', move); };
  }, []);

  const close = useCallback(() => setOpen(false), []);
  if (lost) throw new Error('a part of the site could not be fetched'); // Safety, below, takes it from here
  const there = isBeyond(route.path);
  if (there && !ready) return <div className="route-wait" aria-label="Loading beyond work" />;
  const pages = there ? beyond.pages : HOME;
  const View = there ? beyond.default : Home;

  return (
    <div className="site" key={there ? 'beyond' : 'home'}>
      <a className="skip" inert={open || undefined} href={there ? '#main' : '#experience'}>{there ? 'Skip to the page' : 'Skip to the work'}</a>
      <Bar pages={pages} route={there ? '/beyond-work' : '/'} open={open} onOverview={() => setOpen((was) => !was)} overviewRef={overview} />
      <div className="under" inert={open || undefined}>
        <View start={route.start} />
        <Footer />
        <Rail pages={pages} names={there ? beyond.names : HOME_NAMES} />
      </div>
      <Overview open={open} onClose={close} pages={pages} list={there ? beyond.list : HOME_LIST} home={!there} buttonRef={overview} />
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
        <h1 className="ask">This page didn't load properly.</h1>
        <p className="acts"><a className="go" href="/">Reload</a><a className="go line" href={RESUME}>Resume</a></p>
      </main>
    );
  }
}

export default function App() {
  return (
    <ThemeProvider>
      <Safety>
        <StageProvider>
          <Site />
        </StageProvider>
      </Safety>
    </ThemeProvider>
  );
}
