import { useEffect, useRef, useState } from 'react';
import { FiPause, FiPlay } from 'react-icons/fi';
import { useTheme } from '../context/ThemeContext';
import { limitedDevice } from '../pour/pourStore';
import './machine.css';

export default function Machine() {
  const { isDark } = useTheme();
  const host = useRef(null);
  const controller = useRef(null);
  const [active, setActive] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const node = host.current;
    const media = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    let ticket = 0;
    function stop() {
      ticket++;
      controller.current?.dispose();
      controller.current = null;
      setActive(false);
    }
    async function start() {
      stop();
      const current = ticket;
      if (media.matches || limitedDevice() || navigator.connection?.saveData ||
          !window.ResizeObserver || !window.IntersectionObserver || !window.WebGL2RenderingContext) return;
      try {
        const { mount } = await import('./scene');
        if (ticket !== current) return;
        controller.current = mount(node, stop);
        setActive(true);
      } catch {
        stop(); // Artwork below is also the permanent low-power version.
      }
    }
    // Direct links further down the page should not pay for the WebGL bundle.
    let watcher;
    if (window.IntersectionObserver) {
      watcher = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        watcher.disconnect();
        start();
      }, { rootMargin: '120px' });
      watcher.observe(node);
    }
    media.addEventListener('change', start);
    return () => {
      watcher?.disconnect();
      media.removeEventListener('change', start);
      stop();
    };
  }, []);
  useEffect(() => {
    controller.current?.update(isDark, paused);
  }, [isDark, paused, active]);

  return (
    <div className="instrument" data-live={active || undefined}>
      <div className="instrument-stage" ref={host} aria-hidden="true">
        <img alt="" src={isDark ? '/machine-night.webp' : '/machine-day.webp'} />
      </div>
      {active && <button type="button" className="instrument-toggle"
        aria-label={paused ? 'Play sculpture' : 'Pause sculpture'} onClick={() => setPaused(!paused)}>
        {paused ? <FiPlay /> : <FiPause />}
      </button>}
    </div>
  );
}
