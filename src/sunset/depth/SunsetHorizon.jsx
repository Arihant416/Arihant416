// Motion Prompt #073 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#073
// Motion Prompt #016 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#016
//
// The horizon the sun goes down behind, between Projects and Experience. A short sticky scene:
// it rides up with the page, holds at the bottom of the viewport while the sun (SunsetSky)
// sets behind its ridges, then leaves with Experience, which stands on its near ridge.
//
// Two ported moves drive its layers (sky glow, far ridge, middle ridge, near ridge + buildings):
// - #073 Parallax scrolling: on scroll each layer moves by scroll × factor (sky and sun 0.15,
//   far hills 0.4, near hills 0.7, content 1.0).
// - #016 Parallax: the pointer (or tilt) pans a camera; each layer is offset by pan × factor in
//   the opposite direction (moon 0.1, far ridge 0.28, middle ridge 0.6, front hill 1.25).
import { useEffect, useRef, useState } from 'react';
import { FiSmartphone } from 'react-icons/fi';
import { isLimitedDevice } from '../intro';
import { measureBand, sceneTopOnScreen } from './geometry';
import './horizon.css';

// #073 factors, unchanged. The near ridge is the ground the next section stands on: 1.0.
const SCROLL_FACTOR = { sky: 0.15, far: 0.4, mid: 0.7, near: 1 };
// The demo's hero scrolls 120 px; this scene is in view for a whole screen of scroll, so the
// lag (1 - factor) is applied to 40% of the scroll: the ratios between layers stay exactly
// #073's, and the far ridge never travels more than 0.24 of the scene out of place.
const SCROLL_TRAVEL = 0.4;
// #016 factors, unchanged (its stars 0.05 and nearest shapes 2.1 have no layer here).
const PAN_FACTOR = { sky: 0.1, far: 0.28, mid: 0.6, near: 1.25 };
// #016 pans the camera ±108 px across a 539 px card; here it is "a few px" of extra depth.
const PAN_PX = 10;
const PAN_PX_NARROW = 8;
const PAN_Y = 0.35; // vertical pan relative to horizontal (approved prototype)
const FOLLOW = 0.06; // per 60 fps frame, easing toward the target (approved prototype)
const IDLE_MS = 2500; // touch: start the idle drift after this long without input

const clampUnit = (value) => Math.max(-1, Math.min(1, value));

function stillReason() {
  if (typeof window === 'undefined') return true;
  return (
    window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches ||
    Boolean(navigator.connection?.saveData) ||
    isLimitedDevice() ||
    !window.ResizeObserver ||
    !window.IntersectionObserver
  );
}

function gyroAllowed() {
  const policy = document.permissionsPolicy || document.featurePolicy;
  if (!policy?.allowsFeature) return true;
  return policy.allowsFeature('gyroscope') || policy.allowsFeature('accelerometer');
}

export default function SunsetHorizon() {
  const rootRef = useRef(null);
  const tiltRef = useRef(null);
  const [still, setStill] = useState(stillReason);
  const [tiltAsk, setTiltAsk] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    const update = () => setStill(stillReason());
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (still) return undefined;
    const root = rootRef.current;
    const page = root.closest('.portfolio-home') || document.body;
    const scene = root.querySelector('.sunset-horizon__scene');
    const layers = [...root.querySelectorAll('[data-depth]')].map((element) => ({
      element,
      depth: element.dataset.depth,
      written: '',
    }));
    const touch = window.matchMedia('(pointer: coarse)');
    const Orientation = window.DeviceOrientationEvent;

    const sp = { x: 0, y: 0, tx: 0, ty: 0, gyro: false, b0: null, lastInput: -Infinity, drag: null };
    let band = null;
    let width = 0;
    let visible = false;
    let frame = 0;
    let lastTime = 0;
    let samples = 0;
    let slowFrames = 0;
    let stopped = false;
    let listening = false;

    const request = () => {
      if (!frame && visible && !stopped) frame = window.requestAnimationFrame(paint);
    };

    function paint(time) {
      frame = 0;
      const elapsed = lastTime ? time - lastTime : 0;
      // Same over-budget guard as SunsetSky: a phone that cannot hold the frame rate goes still.
      if (touch.matches && elapsed > 0 && elapsed < 90) {
        samples += 1;
        if (elapsed > 24) slowFrames += 1;
        if (samples === 20) {
          if (slowFrames >= 14) {
            stop();
            return;
          }
          samples = 0;
          slowFrames = 0;
        }
      }

      const drifting = touch.matches && !sp.gyro && !sp.drag && time - sp.lastInput > IDLE_MS;
      if (drifting) {
        // Very slow idle drift (14 s and 19 s periods) when nothing else moves the camera.
        const t = time / 1000;
        sp.tx = Math.sin(t * 0.45) * 0.4;
        sp.ty = Math.cos(t * 0.33) * 0.28;
      }
      const k = 1 - Math.pow(1 - FOLLOW, Math.min(elapsed || 16.7, 64) / 16.7);
      sp.x += (sp.tx - sp.x) * k;
      sp.y += (sp.ty - sp.y) * k;
      const settled = Math.abs(sp.tx - sp.x) < 0.002 && Math.abs(sp.ty - sp.y) < 0.002;
      if (settled) {
        sp.x = sp.tx;
        sp.y = sp.ty;
      }

      const viewport = window.innerHeight;
      // How far the scene is from its pinned spot: > 0 on the way in, 0 pinned, < 0 leaving.
      const offset = band
        ? Math.max(-viewport, Math.min(band.height, sceneTopOnScreen(window.scrollY, viewport, band) - (viewport - band.height)))
        : 0;
      const pan = width < 768 ? PAN_PX_NARROW : PAN_PX;
      for (const layer of layers) {
        const lag = -(1 - SCROLL_FACTOR[layer.depth]) * SCROLL_TRAVEL * offset;
        const amount = pan * PAN_FACTOR[layer.depth];
        const value = `translate3d(${(-sp.x * amount).toFixed(1)}px, ${(lag - sp.y * amount * PAN_Y).toFixed(1)}px, 0)`;
        if (value === layer.written) continue;
        layer.written = value;
        layer.element.style.transform = value;
      }

      if (!settled || drifting) {
        lastTime = time;
        frame = window.requestAnimationFrame(paint);
      } else {
        lastTime = 0;
        samples = 0;
        slowFrames = 0;
      }
    }

    const onScroll = () => request();

    const onPointer = (event) => {
      if (event.pointerType === 'touch') {
        if (!sp.drag || sp.gyro) return;
        // Touch drag across the scene pans the camera; vertical swipes still scroll (pan-y).
        sp.tx = clampUnit(sp.drag.tx + (event.clientX - sp.drag.x) / (width * 0.5));
        sp.ty = clampUnit(sp.drag.ty + (event.clientY - sp.drag.y) / (window.innerHeight * 0.5));
      } else {
        sp.tx = clampUnit((event.clientX / window.innerWidth) * 2 - 1);
        sp.ty = clampUnit((event.clientY / window.innerHeight) * 2 - 1);
      }
      sp.lastInput = performance.now();
      request();
    };

    const onPointerDown = (event) => {
      if (event.pointerType !== 'touch' || sp.gyro) return;
      sp.drag = { x: event.clientX, y: event.clientY, tx: sp.tx, ty: sp.ty };
      sp.lastInput = performance.now();
    };

    const onPointerUp = () => {
      sp.drag = null;
      sp.lastInput = performance.now();
    };

    const onLeave = (event) => {
      if (event.relatedTarget || touch.matches) return;
      sp.tx = 0;
      sp.ty = 0;
      request();
    };

    const onOrientation = (event) => {
      if (event.gamma == null || event.beta == null) return;
      if (!sp.gyro) {
        sp.gyro = true;
        setTiltAsk(false);
      }
      // Slowly re-centre on however the phone is being held (approved prototype).
      if (sp.b0 == null) sp.b0 = event.beta;
      else sp.b0 += (event.beta - sp.b0) * 0.004;
      sp.tx = clampUnit(event.gamma / 25);
      sp.ty = clampUnit((event.beta - sp.b0) / 25);
      request();
    };

    // Phones: listen to the gyroscope straight away where the permissions policy allows it.
    // Where the browser also has requestPermission (iOS), data only arrives after an explicit
    // tap, so the Tilt button is offered only if a second passes on screen with no data:
    // Android never sees it, and a device that can never send data is not asked.
    const canTilt = Boolean(touch.matches && Orientation && gyroAllowed());
    const asksPermission = canTilt && typeof Orientation.requestPermission === 'function';
    let askTimer = 0;

    function listen(on) {
      if (on === listening) return;
      listening = on;
      const method = on ? 'addEventListener' : 'removeEventListener';
      window[method]('scroll', onScroll, { passive: true });
      window[method]('pointermove', onPointer, { passive: true });
      scene[method]('pointerdown', onPointerDown, { passive: true });
      window[method]('pointerup', onPointerUp, { passive: true });
      window[method]('pointercancel', onPointerUp, { passive: true });
      document.documentElement[method]('pointerout', onLeave, { passive: true });
      if (canTilt) window[method]('deviceorientation', onOrientation);
      window.clearTimeout(askTimer);
      if (on && asksPermission && !sp.gyro) {
        askTimer = window.setTimeout(() => {
          if (!sp.gyro && !stopped) setTiltAsk(true);
        }, 1000);
      }
    }

    // iOS: only an explicit tap may ask for the gyroscope. The button calls this directly from
    // its click handler (a user gesture); whatever the answer, it goes away.
    tiltRef.current = () => {
      setTiltAsk(false);
      // Granted: the listener already attached starts receiving data. Refused: drag + drift.
      Orientation.requestPermission().catch(() => {});
    };

    function measure() {
      band = measureBand(root);
      width = root.clientWidth;
      request();
    }

    function stop() {
      stopped = true;
      listen(false);
      window.cancelAnimationFrame(frame);
      frame = 0;
      layers.forEach(({ element }) => element.style.removeProperty('transform'));
      setTiltAsk(false);
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) root.dataset.visible = '';
      else delete root.dataset.visible;
      listen(visible && !stopped);
      if (visible) {
        measure();
      } else {
        window.cancelAnimationFrame(frame);
        frame = 0;
        lastTime = 0;
      }
    }, { rootMargin: '10% 0px' });
    observer.observe(root);

    const resize = new ResizeObserver(measure);
    resize.observe(root);
    for (const section of page.querySelectorAll('main > section')) resize.observe(section);

    return () => {
      window.clearTimeout(askTimer);
      observer.disconnect();
      resize.disconnect();
      stop();
      delete root.dataset.visible;
      tiltRef.current = null;
    };
  }, [still]);

  return (
    <div ref={rootRef} className="sunset-horizon" data-mode={still ? 'still' : 'live'}>
      <div className="sunset-horizon__room" />
      <div className="sunset-horizon__sky" aria-hidden="true">
        <i className="sunset-horizon__glow" data-depth="sky" />
      </div>
      <div className="sunset-horizon__scene">
        <div className="sunset-horizon__art" aria-hidden="true">
          <i className="sunset-horizon__ridge sunset-horizon__ridge--far" data-depth="far" />
          <i className="sunset-horizon__ridge sunset-horizon__ridge--mid" data-depth="mid" />
          <div className="sunset-horizon__near" data-depth="near">
            <i className="sunset-horizon__ridge sunset-horizon__ridge--near" />
            <i className="sunset-horizon__structures" />
            <svg className="sunset-horizon__beacon" viewBox="0 0 400 250" preserveAspectRatio="xMaxYMid meet">
              <g>
                <circle className="halo" cx="320" cy="18" r="9" />
                <circle cx="320" cy="18" r="2.6" />
              </g>
            </svg>
          </div>
        </div>
        {tiltAsk && !still && (
          <button type="button" className="sunset-horizon__tilt" onClick={() => tiltRef.current?.()} aria-label="Enable tilt">
            <FiSmartphone aria-hidden="true" />
            <span>Tilt</span>
          </button>
        )}
      </div>
    </div>
  );
}
