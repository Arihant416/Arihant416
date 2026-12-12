import { useCallback, useEffect, useRef, useState } from 'react';
import { FiPause, FiPlay } from 'react-icons/fi';
import { keepRanges } from './text';
import { pieceId } from './pieces';
import { ROUTE_COUNT, dotFrame, laneY, replay, routeStates, setMode, step } from './egressSim';

// The opening's figure: the shared egress framework as a sketch you can switch between its two
// policies, over the two ranges measured in production. Every fact comes from the 'shared egress
// framework' item in experience.js: its text and its range (60–70% -> 90–95% first-attempt
// success). The sketch (egressSim.js) shows how each policy picks a route; it is not live
// traffic, and says so.
//
// The measured rows are the switch: pressing one replays its policy from a fresh frame
// (egressSim.replay) and draws it at once, playing or paused, so the picture always matches the
// caption; the pause state stays as it was. Until the first press the sketch tours both
// (TOUR_MS each). Its frame loop runs only while it is playing, on screen and the tab is
// visible, and under reduced motion it shows one still frame until Play is pressed.
const isRange = (r) => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite);
const TOUR_MS = 5600;
const POOL = 8; // dots on screen at most (tools/checks/egress-sim.mjs)
const LABELS = 'ABCDE';
const STATE_WORD = { up: '', down: 'down', cooldown: 'cooldown' };

// The same curve as egressSim.pointOn, in the lanes box (0–100 both ways).
const lanePath = (i) => `M0 50 C42 50 58 ${laneY(i)} 100 ${laneY(i)}`;

const prefersReducedMotion = () => typeof window !== 'undefined'
  && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

export default function EgressStory({ item, className = '', style, ref }) {
  const before = item.range?.before;
  const after = item.range?.after;
  const hasRange = isRange(before) && isRange(after);
  const title = item.name.charAt(0).toUpperCase() + item.name.slice(1);

  const [mode, setModeState] = useState('random');
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [routes, setRoutes] = useState(() => routeStates(replay('random'), 'random'));
  const sim = useRef(null);
  const modeRef = useRef('random');
  const touring = useRef(true); // until a row is pressed
  const tourAt = useRef(TOUR_MS);
  const dots = useRef([]);
  const box = useRef(null);
  const onScreen = useRef(false);
  const wake = useRef(() => {}); // starts or stops the frame loop when visibility changes

  if (!sim.current) sim.current = replay('random');

  // Draw the current frame: dots by direct style writes (no re-render per frame), the routes'
  // labels by state, only when one changes.
  const draw = useCallback(() => {
    const s = sim.current;
    const els = dots.current;
    const live = s.dots.slice(-POOL);
    els.forEach((el, k) => {
      if (!el) return;
      const dot = live[k];
      if (!dot) {
        el.style.opacity = '0';
        return;
      }
      const f = dotFrame(s, dot);
      el.style.left = `${f.x}%`;
      el.style.top = `${f.y}%`;
      el.style.opacity = f.opacity.toFixed(3);
      el.dataset.state = f.state;
    });
    const next = routeStates(s, modeRef.current);
    setRoutes((prev) => (prev.join() === next.join() ? prev : next));
  }, []);

  // The tour switches policy in place, mid-run, while it plays.
  const tour = useCallback((next) => {
    modeRef.current = next;
    setMode(sim.current, next);
    setModeState(next);
  }, []);

  // A press replays the policy from a frame that shows it, and draws that frame now, whether or
  // not the loop is running. Pause stays as it was.
  const choose = useCallback((next) => {
    touring.current = false;
    modeRef.current = next;
    sim.current = replay(next);
    tourAt.current = sim.current.t + TOUR_MS;
    setModeState(next);
    draw();
  }, [draw]);

  // The first frame, and the still picture under reduced motion.
  useEffect(() => { draw(); }, [draw]);

  // Only while on screen.
  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      onScreen.current = true;
      return undefined;
    }
    const io = new IntersectionObserver(([entry]) => {
      onScreen.current = entry.isIntersecting;
      wake.current();
    }, { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The frame loop: scheduled only while playing, on screen and the tab is visible; otherwise no
  // frames are requested at all.
  useEffect(() => {
    if (!playing || !hasRange) return undefined;
    let frame = 0;
    let last = 0;
    const tick = (now) => {
      const dt = last ? now - last : 16;
      last = now;
      step(sim.current, dt, modeRef.current);
      if (touring.current && sim.current.t >= tourAt.current) {
        tourAt.current = sim.current.t + TOUR_MS;
        tour(modeRef.current === 'random' ? 'health' : 'random');
      }
      draw();
      frame = window.requestAnimationFrame(tick);
    };
    const sync = () => {
      const run = onScreen.current && !document.hidden;
      if (run && !frame) {
        last = 0;
        frame = window.requestAnimationFrame(tick);
      } else if (!run && frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    wake.current = sync;
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      wake.current = () => {};
      document.removeEventListener('visibilitychange', sync);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [playing, hasRange, draw, tour]);

  const rows = hasRange ? [
    { policy: 'random', name: 'Random route selection', span: before },
    { policy: 'health', name: 'Health-checked cooldowns', span: after, isNew: true },
  ] : [];

  return (
    <article ref={ref} id={pieceId(item.name)} className={`plate route ${className}`} style={style} aria-labelledby="route-title">
      {/* The story's earlier name, so old links (#health-aware-routing) still land here. */}
      <span id="health-aware-routing" className="anchor-alias" aria-hidden="true" />
      <h3 id="route-title" className="route-title">{title}</h3>
      <p className="route-text">{keepRanges(item.text)}</p>

      {hasRange && (
        <>
          <figure className="egress" aria-labelledby="egress-caption">
            <figcaption className="egress-head">
              <span id="egress-caption" className="egress-caption">
                {mode === 'health'
                  ? <><b>Health-checked:</b> a failing route sits out a cooldown</>
                  : <><b>Random:</b> any route, failing or not</>}
              </span>
              <button
                type="button"
                className="egress-play"
                aria-label={playing ? 'Pause the sketch' : 'Play the sketch'}
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? <FiPause aria-hidden="true" /> : <FiPlay aria-hidden="true" />}
              </button>
            </figcaption>

            <div ref={box} className="egress-sim" aria-hidden="true">
              <p className="egress-src"><b>120+</b><span>APIs</span></p>
              <div className="egress-lanes">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
                  {Array.from({ length: ROUTE_COUNT }, (_, i) => (
                    <path key={i} d={lanePath(i)} data-state={routes[i]} vectorEffect="non-scaling-stroke" />
                  ))}
                </svg>
                {Array.from({ length: POOL }, (_, k) => (
                  <i key={k} ref={(el) => { dots.current[k] = el; }} className="egress-dot" />
                ))}
              </div>
              <ol className="egress-routes">
                {routes.map((state, i) => (
                  <li key={LABELS[i]} data-state={state}>
                    <span>Route {LABELS[i]}</span>
                    {STATE_WORD[state] && <small>{STATE_WORD[state]}</small>}
                  </li>
                ))}
              </ol>
            </div>
            <p className="egress-note">A sketch of each policy, not live traffic. Press a row below to replay it.</p>
          </figure>

          <div className="route-chart" role="group" aria-labelledby="route-measure">
            <p id="route-measure" className="route-measure">First-attempt success, measured in production</p>
            <div className="route-rows">
              {rows.map(({ policy, name, span: [low, high], isNew }) => (
                <button
                  key={policy}
                  type="button"
                  className={`route-row ${isNew ? 'is-new' : ''}`}
                  aria-pressed={mode === policy}
                  onClick={() => choose(policy)}
                >
                  <span className="route-name">{name}</span>
                  <span className="route-value">{keepRanges(`${low}–${high}%`)}</span>
                  <span className="route-bar" aria-hidden="true">
                    <i style={{ '--low': low, '--high': high }} />
                  </span>
                </button>
              ))}
            </div>
            <p className="route-axis" aria-hidden="true"><span>0</span><span>50</span><span>100%</span></p>
          </div>
        </>
      )}
    </article>
  );
}
