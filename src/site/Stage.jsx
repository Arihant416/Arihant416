import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { hashTarget } from '../lib/hashTarget';
import { keep, kept } from '../lib/keep';
import { isTall } from '../lib/shape';

// Owns the one canvas for every route, and tells the pages how the visit is going. The modes:
//   wait  the words are there, the stage is still loading
//   on    the blocks are up
//   flat  the same pages, plain, one under the other: somebody asked to read them that way (`plain`),
//         or there is no WebGL 2, or forced colours, or the chunk didn't arrive
// `less` is less motion: what the system asks for, or the switch in the overview. Both choices are kept
// for the next visit. `calm`: the blocks stand still, for that reason or because the machine is slow.
const StageContext = createContext(null);
const root = document.documentElement;
const media = (q) => window.matchMedia(q);
const reduce = media('(prefers-reduced-motion: reduce)');
const plainAtFirst = () => kept('view') === 'plain';
const lessAtFirst = () => (kept('motion') ? kept('motion') === 'less' : reduce.matches);
const modeAtFirst = () => (plainAtFirst() || media('(forced-colors: active)').matches ? 'flat' : 'wait');
const shape = () => root.classList.toggle('tall', isTall(window.innerWidth, window.innerHeight));
// before the first page is laid out, so that it is laid out once
shape();
root.dataset.stage = modeAtFirst();
root.classList.toggle('less', lessAtFirst());
const PATIENCE = 7000; // ms a slow connection gets to bring the stage before the pages go on without it
const fetchStage = () => import('../stage/index.js');
if (modeAtFirst() === 'wait') fetchStage().catch(() => {}); // on its way before React has drawn anything

// The bar, the wordmark and the small dominoes at the side are written in the ink of the paper behind them,
// and the window has the colour of that paper. Each gets its own: a variable on the root would have the
// browser restyle every page whenever a sheet slides past one of them.
const WHERE = { bar: 'header.bar', mark: 'header.bar .mark', rail: '.rail' };
const worn = { inks: {}, paper: '' };
const dress = (inks = worn.inks, paper = worn.paper) => {
  Object.assign(worn.inks, inks); worn.paper = paper;
  for (const [name, color] of Object.entries(inks)) for (const el of document.querySelectorAll(WHERE[name])) el.style.color = color;
  root.style.backgroundColor = paper;
  document.querySelector(WHERE.bar)?.style.setProperty('--page', paper);
};

export function StageProvider({ children }) {
  const canvas = useRef(null);
  const [stage, setStage] = useState(null);
  const [mode, setMode] = useState(modeAtFirst);
  const [plain, setPlain] = useState(plainAtFirst);
  const [less, setLess] = useState(lessAtFirst);
  const [calm, setCalm] = useState(less);
  const [current, setCurrent] = useState(0);
  const [marked, setMarked] = useState(false); // the name has reached the header
  const { isDark } = useTheme();
  const now = useRef({});
  now.current = { isDark, less };
  // Whatever goes wrong up there, the pages stay readable. The layout changes at once, so that usePages
  // finds the page that was up at its new place.
  const flatten = useRef(null);
  flatten.current = () => { stage?.destroy(); canvas.current?.stage?.destroy(); root.dataset.stage = 'flat'; setStage(null); setMode('flat'); };
  const fail = useCallback((error) => { console.error('stage:', error); flatten.current(); }, []);

  useLayoutEffect(() => {
    root.dataset.stage = mode;
    if (mode === 'on') return undefined; // from here on the stage decides which layout is up
    window.addEventListener('resize', shape);
    return () => window.removeEventListener('resize', shape);
  }, [mode]);

  useEffect(() => {
    if (plain || media('(forced-colors: active)').matches) return undefined;
    let api = null, gone = false;
    const el = canvas.current;
    const ink = (inks, page) => {
      const paper = page[now.current.isDark ? 'night' : 'day'][0];
      dress(inks, paper);
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', paper));
    };
    ink.mark = (on) => setMarked((was) => (was === on ? was : on));
    const late = setTimeout(() => { gone = true; api?.destroy(); flatten.current(); }, PATIENCE);
    fetchStage().then(async ({ openStage }) => {
      if (gone) return;
      const coarse = !media('(hover: hover) and (pointer: fine)').matches;
      api = await openStage(el, { calm: now.current.less, low: coarse || window.innerWidth < 700 || navigator.deviceMemory <= 4, onPage: setCurrent, onInk: ink, onCalm: setCalm, onReady: () => { clearTimeout(late); if (!gone) setMode('on'); }, onFail: fail });
      if (gone) { api?.destroy(); return; }
      if (!api) { clearTimeout(late); flatten.current(); return; }
      api.lamps(!now.current.isDark, true);
      el.stage = api; // a handle for tests
      setStage(api);
    }).catch((error) => { if (!gone) { clearTimeout(late); fail(error); } });
    return () => { gone = true; clearTimeout(late); api?.destroy(); };
  }, [plain, fail]);

  useEffect(() => { stage?.lamps(!isDark); }, [stage, isDark]);

  // Less motion, from here or from the system's settings, also while the page is open. The last word
  // counts: a change in the system's settings puts an earlier choice made here aside.
  useLayoutEffect(() => { root.classList.toggle('less', less); stage?.still(less); }, [stage, less]);
  useEffect(() => {
    const follow = () => { keep('motion', null); setLess(reduce.matches); };
    reduce.addEventListener('change', follow);
    return () => reduce.removeEventListener('change', follow);
  }, []);
  const quieten = useCallback((on) => { keep('motion', on === reduce.matches ? null : on ? 'less' : 'full'); setLess(on); }, []);

  // Everything on one plain page, or back to the blocks (on a new canvas: see its key).
  const read = useCallback((on) => {
    keep('view', on ? 'plain' : null);
    setPlain(on);
    if (on) flatten.current(); else { root.dataset.stage = 'wait'; setMode('wait'); }
  }, []);

  // On paper there are no sheets that slide: it prints the plain pages.
  useEffect(() => {
    let was = null;
    const before = () => { was = root.dataset.stage; root.dataset.stage = 'flat'; };
    const after = () => { if (was) root.dataset.stage = was; was = null; };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after); };
  }, []);

  // A context the browser takes back (a phone short of memory) leaves the pages readable.
  useEffect(() => {
    const el = canvas.current;
    const lost = (event) => { event.preventDefault(); fail('the browser took the canvas back'); };
    el.addEventListener('webglcontextlost', lost);
    return () => el.removeEventListener('webglcontextlost', lost);
  }, [stage, plain, fail]);

  const value = useMemo(() => ({ stage, mode, plain, less, calm, current, marked, fail, read, quieten, turnTo: setCurrent }), [stage, mode, plain, less, calm, current, marked, fail, read, quieten]);
  return (
    <StageContext.Provider value={value}>
      {children}
      <canvas key={plain ? 'plain' : 'blocks'} ref={canvas} className="stage" aria-hidden="true" />
    </StageContext.Provider>
  );
}

export const useStage = () => useContext(StageContext);

// Each entry of the browser's history knows which page was up on it, so that Back, Forward and a
// reload return to that page. (The address only changes when a link is followed.)
const remember = (page) => {
  try { if (page && window.history.state?.page !== page) window.history.replaceState({ ...window.history.state, page }, ''); } catch { /* a sandboxed preview */ }
};

// Hands a route's pages to the stage, and takes in-page links to them.
export function usePages(pages, { start = '', scenes } = {}) {
  const { stage, mode, current, fail, turnTo } = useStage();
  const { isDark } = useTheme();
  // The page asked for on arrival, and from then on the one that is up: when the layout changes, it stays.
  const place = useRef(start), arrived = useRef(false);
  useLayoutEffect(() => { dress(); }, [pages]); // another route brings a bar of its own
  useLayoutEffect(() => {
    if (!stage) return;
    try {
      if (scenes) stage.learn(scenes);
      stage.mount(pages, { start: place.current });
    } catch (error) { fail(error); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, pages]);

  // Fonts change the width of words; the blocks keep clear of them.
  useEffect(() => {
    if (!stage) return undefined;
    let live = true;
    document.fonts?.ready.then(() => { if (live) stage.measure(); });
    return () => { live = false; };
  }, [stage, pages]);

  // Until the stage is up, the page you came for is simply there, and the bar is in its ink.
  useLayoutEffect(() => {
    if (mode !== 'wait') return undefined;
    const i = Math.max(0, pages.findIndex((page) => page.id === place.current || page.also?.includes(place.current))), el = document.getElementById(pages[i].id);
    const [paper, ink] = pages[i][isDark ? 'night' : 'day'];
    dress({ bar: ink, mark: ink, rail: ink }, paper);
    el.dataset.first = '';
    window.scrollTo({ top: i ? el.offsetTop + window.innerHeight * 0.8 : 0, behavior: 'instant' });
    turnTo(i);
    return () => { delete el.dataset.first; };
  }, [mode, pages, isDark, turnTo]);

  // The plain pages are as long as their words: go to where that page starts now. The fonts, when they
  // arrive, may move it a little.
  useLayoutEffect(() => {
    if (mode !== 'flat') return undefined;
    const el = document.getElementById(place.current)?.closest('.pg'), go = () => { window.scrollTo({ top: el?.previousElementSibling || el?.tagName === 'FOOTER' ? el.offsetTop : 0, behavior: 'instant' }); return window.scrollY; };
    let live = true;
    const at = go();
    document.fonts?.ready.then(() => { if (live && Math.abs(window.scrollY - at) < 2) go(); });
    return () => { live = false; };
  }, [mode, pages]);

  // Without the stage nobody says which page is up: the bar reads it off the scroll.
  useEffect(() => {
    if (mode !== 'flat') return undefined;
    const follow = () => {
      const all = pages.map(({ id }) => document.getElementById(id)), tops = all.map((el) => el?.getBoundingClientRect().top ?? 0);
      const up = (y) => Math.max(0, tops.filter((top) => top <= y).length - 1), [paper, ink] = pages[up(36)][isDark ? 'night' : 'day'], here = up(window.innerHeight * 0.4);
      dress({ bar: ink, mark: ink }, paper);
      all.forEach((el, i) => { if (el) el.dataset.on = i === here ? 'in' : i < here ? 'past' : 'next'; });
      turnTo(here);
    };
    follow();
    window.addEventListener('scroll', follow, { passive: true });
    window.addEventListener('resize', follow);
    return () => { window.removeEventListener('scroll', follow); window.removeEventListener('resize', follow); };
  }, [mode, pages, isDark, turnTo]);

  useEffect(() => {
    if (!arrived.current) { arrived.current = true; return undefined; } // `current` is still the last route's
    place.current = pages[current]?.id ?? '';
    const id = window.setTimeout(() => remember(place.current), 300);
    return () => window.clearTimeout(id);
  }, [pages, current]);

  const go = useCallback((id, options) => {
    const i = stage && mode !== 'flat' ? stage.at(id) : -1;
    if (i < 0) return false;
    stage.go(i, options);
    return true;
  }, [stage, mode]);

  useEffect(() => {
    if (!stage || mode === 'flat') return undefined;
    const path = window.location.pathname;
    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.('a[href^="#"]');
      if (!link) return;
      const id = hashTarget(link.getAttribute('href')), from = pages[stage.page]?.id;
      if (!go(id, { focus: event.detail === 0 || link.classList.contains('skip') })) return;
      event.preventDefault();
      remember(from);
      if (window.location.hash !== `#${id}`) try { window.history.pushState(null, '', `#${id}`); } catch { /* a sandboxed preview */ }
    };
    // Back and Forward, and a fragment typed by hand. Another route is App.jsx's.
    const onPop = (event) => { if (window.location.pathname === path) go(event.state?.page || hashTarget(window.location.hash) || pages[0].id); };
    // Back from another site: the page comes out of the browser's cache as it was, but scrolled to the top.
    const onShow = (event) => { if (event.persisted) go(place.current, { instant: true }); };
    const auto = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual'; // the stage takes them there
    document.addEventListener('click', onClick);
    window.addEventListener('popstate', onPop);
    window.addEventListener('pageshow', onShow);
    return () => { window.history.scrollRestoration = auto; document.removeEventListener('click', onClick); window.removeEventListener('popstate', onPop); window.removeEventListener('pageshow', onShow); };
  }, [stage, mode, pages, go]);
  return go;
}
