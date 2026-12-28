import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { hashTarget } from '../lib/hashTarget';
import { isTall } from '../lib/shape';

// Owns the one canvas for every route, and tells the pages how the visit is going. The modes:
//   wait  the words are there, the stage is still loading
//   on    the blocks are up
//   flat  no WebGL 2, forced colours, or the chunk didn't arrive: the pages stand on their own
const StageContext = createContext(null);
const media = (q) => window.matchMedia(q).matches;
const modeAtFirst = () => (media('(forced-colors: active)') ? 'flat' : 'wait');
const shape = () => document.documentElement.classList.toggle('tall', isTall(window.innerWidth, window.innerHeight));
if (typeof window !== 'undefined') shape(); // before the first page is laid out, so that it is laid out once
const PATIENCE = 7000; // ms a slow connection gets to bring the stage before the pages go on without it
const fetchStage = () => import('../stage/index.js');
if (typeof window !== 'undefined' && modeAtFirst() === 'wait') fetchStage().catch(() => {}); // on its way before React has drawn anything

export function StageProvider({ children }) {
  const canvas = useRef(null);
  const [stage, setStage] = useState(null);
  const [mode, setMode] = useState(modeAtFirst);
  const [current, setCurrent] = useState(0);
  const [marked, setMarked] = useState(false); // the name has reached the header
  const { isDark } = useTheme();
  const dark = useRef(isDark);
  dark.current = isDark;
  // Whatever goes wrong up there, the pages stay readable.
  const broken = useRef(null);
  broken.current = (error) => { console.error('stage:', error); stage?.destroy(); canvas.current?.stage?.destroy(); setStage(null); setMode('flat'); };

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.stage = mode;
    if (mode === 'on') return undefined; // from here on the stage decides which layout is up
    window.addEventListener('resize', shape);
    return () => window.removeEventListener('resize', shape);
  }, [mode]);

  useEffect(() => {
    if (mode === 'flat') return undefined;
    let api = null, gone = false;
    const calm = media('(prefers-reduced-motion: reduce)');
    document.documentElement.classList.toggle('calm', calm);
    const ink = (inks, page) => {
      for (const [place, color] of Object.entries(inks)) document.documentElement.style.setProperty(`--${place}`, color);
      const paper = page[dark.current ? 'night' : 'day'][0];
      document.documentElement.style.setProperty('--page', paper);
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', paper));
    };
    ink.mark = (on) => setMarked((was) => (was === on ? was : on));
    const late = setTimeout(() => { gone = true; api?.destroy(); setMode('flat'); }, PATIENCE);
    fetchStage().then(async ({ openStage }) => {
      if (gone) return;
      const coarse = !media('(hover: hover) and (pointer: fine)');
      api = await openStage(canvas.current, { calm, low: coarse || window.innerWidth < 700 || navigator.deviceMemory <= 4, onPage: setCurrent, onInk: ink, onReady: () => { clearTimeout(late); if (!gone) setMode('on'); }, onFail: (error) => broken.current(error) });
      if (gone) { api?.destroy(); return; }
      if (!api) { clearTimeout(late); setMode('flat'); return; }
      api.lamps(!dark.current, true);
      canvas.current.stage = api; // a handle for tests
      setStage(api);
    }).catch((error) => { if (!gone) broken.current(error); });
    return () => { gone = true; clearTimeout(late); api?.destroy(); };
    // Once per visit: a mode change never rebuilds the stage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { stage?.lamps(!isDark); }, [stage, isDark]);

  // On paper there are no sheets that slide: it prints the plain pages.
  useEffect(() => {
    const root = document.documentElement;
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
    const lost = (event) => { event.preventDefault(); broken.current('the browser took the canvas back'); };
    el.addEventListener('webglcontextlost', lost);
    return () => el.removeEventListener('webglcontextlost', lost);
  }, [stage]);

  const value = useMemo(() => ({ stage, mode, current, marked, fail: (error) => broken.current?.(error), turnTo: setCurrent }), [stage, mode, current, marked]);
  return (
    <StageContext.Provider value={value}>
      {children}
      <canvas ref={canvas} className="stage" aria-hidden="true" />
    </StageContext.Provider>
  );
}

export const useStage = () => useContext(StageContext);

// Hands a route's pages to the stage, and takes in-page links to them.
export function usePages(pages, { start = '', scenes } = {}) {
  const { stage, mode, fail, turnTo } = useStage();
  const { isDark } = useTheme();
  useLayoutEffect(() => {
    if (!stage) return;
    try {
      if (scenes) stage.learn(scenes);
      stage.mount(pages, { start });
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
    const i = Math.max(0, pages.findIndex((page) => page.id === start || page.also?.includes(start))), el = document.getElementById(pages[i].id);
    const root = document.documentElement.style, [paper, ink] = pages[i][isDark ? 'night' : 'day'];
    for (const place of ['--bar', '--mark', '--rail']) root.setProperty(place, ink);
    root.setProperty('--page', paper);
    el.dataset.first = '';
    if (i) window.scrollTo({ top: el.offsetTop + window.innerHeight * 0.8, behavior: 'instant' });
    turnTo(i);
    return () => { delete el.dataset.first; };
  }, [mode, pages, start, isDark, turnTo]);

  // Without the stage nobody says which page is up: the bar reads it off the scroll.
  useEffect(() => {
    if (mode !== 'flat') return undefined;
    const root = document.documentElement.style;
    const follow = () => {
      const tops = pages.map(({ id }) => document.getElementById(id)?.getBoundingClientRect().top ?? 0);
      const up = (y) => Math.max(0, tops.filter((top) => top <= y).length - 1), [paper, ink] = pages[up(36)][isDark ? 'night' : 'day'];
      root.setProperty('--bar', ink); root.setProperty('--mark', ink); root.setProperty('--page', paper);
      turnTo(up(window.innerHeight * 0.4));
    };
    follow();
    window.addEventListener('scroll', follow, { passive: true });
    window.addEventListener('resize', follow);
    return () => { window.removeEventListener('scroll', follow); window.removeEventListener('resize', follow); };
  }, [mode, pages, isDark, turnTo]);

  const go = useCallback((id, options) => {
    const i = stage && mode !== 'flat' ? stage.at(id) : -1;
    if (i < 0) return false;
    stage.go(i, options);
    return true;
  }, [stage, mode]);

  useEffect(() => {
    if (!stage || mode === 'flat') return undefined;
    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.('a[href^="#"]');
      if (!link) return;
      const id = hashTarget(link.getAttribute('href'));
      if (!go(id, { focus: event.detail === 0 || link.classList.contains('skip') })) return;
      event.preventDefault();
      if (window.location.hash !== `#${id}`) try { window.history.pushState(null, '', `#${id}`); } catch { /* a sandboxed preview */ }
    };
    const onHash = () => { const id = hashTarget(window.location.hash); if (id) go(id); };
    document.addEventListener('click', onClick);
    window.addEventListener('hashchange', onHash);
    return () => { document.removeEventListener('click', onClick); window.removeEventListener('hashchange', onHash); };
  }, [stage, mode, go]);
  return go;
}
