import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FiArrowDownRight, FiArrowUpRight } from 'react-icons/fi';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { byline, headline, lede, status } from '../data/hero';
import { useTheme } from '../context/ThemeContext';
import { machine, machineTier, motionAllowed } from './state';
import './machine.css';

gsap.registerPlugin(ScrollTrigger);
// The entrance runs on the clock, not on frames: a slow first frame never stretches it.
gsap.ticker.lagSmoothing(0);

// The opening, Prototype A ("The Kinetic Machine"). The words are the live site's, word for
// word (src/data/hero.js); the headline only changes face on "unreliable". The sculpture is a
// WebGL scene loaded after the words have painted (Machine.jsx). The entrance takes about two
// seconds, under a second on a return visit, and any key, click, touch or scroll finishes it at
// once; scrolling is never held. Reduced motion, forced colours, low-memory devices, Save-Data
// and browsers without WebGL get a still picture of the same sculpture instead.
const Machine = lazy(() => import('./Machine'));
const SEEN_KEY = 'machine-seen';

// "I make unreliable systems reliable." on three lines, the middle word set apart. The
// sentence's text is unchanged: the spaces live inside the line spans.
function Headline() {
  const words = headline.split(' ');
  const at = words.indexOf('unreliable');
  if (at < 0) return <h1 className="mh-title">{headline}</h1>;
  const before = words.slice(0, at).join(' ');
  const after = words.slice(at + 1).join(' ');
  return (
    <h1 className="mh-title">
      <span className="mh-line"><span>{before} </span></span>
      <span className="mh-line mh-line--em"><span><em>unreliable</em> </span></span>
      <span className="mh-line"><span>{after}</span></span>
    </h1>
  );
}

export default function MachineHero() {
  const { isDark } = useTheme();
  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const [tier, setTier] = useState(machineTier);
  const [active, setActive] = useState(true);
  const moving = motionAllowed();

  // The entrance: the words rise line by line while the sculpture assembles. Set up before
  // the first paint so nothing flashes; finished at once by any input.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const intro = machine.intro;
    if (!moving || tier === 'still') {
      Object.assign(intro, { appear: 1, drop: 1, assemble: 1, settle: 1 });
      return undefined;
    }
    let seen = false;
    try { seen = !!localStorage.getItem(SEEN_KEY); localStorage.setItem(SEEN_KEY, '1'); } catch { /* storage blocked */ }
    // A deep link (/#projects) skips the show: the visitor came for something else.
    const skip = !!window.location.hash || window.scrollY > 40;
    Object.assign(intro, { appear: 0, drop: 0, assemble: 0, settle: 0 });

    const tl = gsap.timeline({ defaults: { ease: 'none' } });
    tl.to(intro, { appear: 1, duration: 0.4, ease: 'power2.out' }, 0)
      .to(intro, { drop: 1, duration: 0.5 }, 0.4)
      .to(intro, { assemble: 1, duration: 0.85 }, 0.85)
      .to(intro, { settle: 1, duration: 0.6, ease: 'power2.out' }, 1.4)
      .from(root.querySelectorAll('.mh-line > span'), { yPercent: 108, duration: 0.7, stagger: 0.09, ease: 'power3.out' }, 0.3)
      .from(root.querySelectorAll('.mh-rise'), { y: 14, opacity: 0, duration: 0.6, stagger: 0.08, ease: 'power2.out' }, 0.75);
    tl.timeScale(seen ? 2.6 : 1);
    if (skip) tl.progress(1);

    const finish = () => { if (tl.progress() < 1) tl.progress(1); off(); };
    const events = ['keydown', 'pointerdown', 'wheel', 'touchstart'];
    const off = () => events.forEach((e) => window.removeEventListener(e, finish));
    events.forEach((e) => window.addEventListener(e, finish, { passive: true }));
    return () => { off(); tl.kill(); };
  }, [tier, moving]);

  // Scroll: how far the page has moved through the opening (0 → 1 as Experience arrives).
  // The sculpture folds and moves aside on it, fades out as Experience's words come in, and
  // stops drawing once it is out of sight. Experience's heading slides in from the right.
  useEffect(() => {
    if (tier === 'still' || !moving) return undefined;
    const root = rootRef.current;
    const stage = stageRef.current;
    const trigger = ScrollTrigger.create({
      trigger: root,
      start: 'top top',
      end: 'bottom top',
      onUpdate: (self) => {
        machine.p = self.progress;
        stage.style.opacity = String(1 - Math.min(1, Math.max(0, (self.progress - 0.32) / 0.36)));
        setActive(self.progress < 0.995);
      },
    });
    const heading = document.querySelector('#experience .sec-head');
    const slide = heading && gsap.fromTo(heading, { x: 80, opacity: 0 }, {
      x: 0, opacity: 1, ease: 'none',
      scrollTrigger: { trigger: '#experience', start: 'top 92%', end: 'top 48%', scrub: 0.5 },
    });
    return () => { trigger.kill(); slide?.scrollTrigger?.kill(); slide?.kill(); if (heading) gsap.set(heading, { clearProps: 'all' }); };
  }, [tier, moving]);

  // Pointer: a little camera parallax and the bearings move aside. Dragging the sculpture
  // turns it a little; on release it springs back to the composed frame. Touch drags turn it
  // sideways only, so vertical swipes still scroll the page.
  useEffect(() => {
    if (tier === 'still') return undefined;
    const grab = rootRef.current.querySelector('.mh-grab');
    let start = null;
    const move = (e) => {
      machine.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      machine.pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      machine.pointer.over = e.pointerType === 'mouse';
      if (start && e.pointerId === start.id) {
        machine.drag.yaw = Math.max(-0.7, Math.min(0.7, (e.clientX - start.x) * 0.006));
        if (e.pointerType === 'mouse') machine.drag.pitch = Math.max(-0.25, Math.min(0.25, (e.clientY - start.y) * 0.003));
      }
    };
    const down = (e) => {
      if (e.button !== 0) return;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId };
      machine.drag.active = true;
      grab.setPointerCapture?.(e.pointerId);
      grab.dataset.dragging = '';
    };
    const up = (e) => {
      if (!start || e.pointerId !== start.id) return;
      start = null;
      machine.drag.active = false;
      machine.drag.yaw = 0;
      machine.drag.pitch = 0;
      delete grab.dataset.dragging;
    };
    const leave = () => { machine.pointer.over = false; };
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    grab.addEventListener('pointerdown', down);
    grab.addEventListener('pointerup', up);
    grab.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
      grab.removeEventListener('pointerdown', down);
      grab.removeEventListener('pointerup', up);
      grab.removeEventListener('pointercancel', up);
    };
  }, [tier]);

  return (
    <section id="top" ref={rootRef} className="mh" data-tier={tier}>
      <div ref={stageRef} className="mh-stage" aria-hidden="true">
        {tier === 'still' ? (
          <div className="mh-still" data-motion={moving ? 'on' : 'off'}>
            <img className="mh-still-img mh-still-img--light" src="/machine/still-light.webp" alt="" width="1200" height="904" decoding="async" />
            <img className="mh-still-img mh-still-img--dark" src="/machine/still-dark.webp" alt="" width="1200" height="904" decoding="async" />
          </div>
        ) : (
          <Suspense fallback={null}>
            <Machine tier={tier} dark={isDark} active={active} onLost={() => setTier('still')} />
          </Suspense>
        )}
        <div className="mh-grain" />
      </div>
      {tier !== 'still' && <div className="mh-grab" aria-hidden="true" />}

      <div className="page-shell mh-frame">
        <div className="mh-copy">
          <a className="hero-status mh-rise" href="#contact">
            <span className="hero-status-dot" aria-hidden="true" />
            {status}
          </a>
          <Headline />
          <p className="mh-lede mh-rise">{lede}</p>
          <p className="mh-byline mh-rise">{byline}</p>
          <p className="hero-actions mh-rise">
            <a href="#experience" className="act act--primary">
              See experience
              <FiArrowDownRight aria-hidden="true" />
            </a>
            <a href="https://github.com/Arihant416" target="_blank" rel="noopener noreferrer" className="ink-link">
              GitHub
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
