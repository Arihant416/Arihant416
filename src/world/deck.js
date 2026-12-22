import { useEffect } from 'react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motionAllowed } from './track';

gsap.registerPlugin(ScrollTrigger);

export const OFFSET = 88; // the page's scroll-padding-top (index.css): where in-page links land in both views

// An element's top in the document, from offsetTop (which ignores the deck's transforms).
export function pageTop(el) {
  let y = 0;
  for (let node = el; node; node = node.offsetParent) y += node.offsetTop;
  return y;
}

// The deck: smooth scrolling (Lenis) and, per page, two scroll-scrubbed moves (GSAP
// ScrollTrigger). A page rises out of depth as it comes up the screen, and tilts back and fades
// into the distance as you leave it. Only transform and opacity move. With reduced motion there
// is neither: plain scrolling and flat pages.
export function useDeck(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !motionAllowed()) return undefined;

    const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.95 });
    const onTick = (time) => lenis.raf(time * 1000);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      root.querySelectorAll('.w-page').forEach((page, index) => {
        const sheet = page.querySelector('.w-sheet');
        if (!sheet) return;
        if (index > 0) {
          gsap.fromTo(sheet,
            { rotationX: 14, z: -260, yPercent: 0, y: 120, opacity: 0, transformPerspective: 1400, transformOrigin: '50% 0%' },
            {
              rotationX: 0, z: 0, y: 0, opacity: 1, ease: 'power1.out',
              scrollTrigger: { trigger: page, start: 'top 98%', end: 'top 42%', scrub: 0.6 },
            });
        }
        if (page.id !== 'contact') {
          gsap.fromTo(sheet,
            { rotationX: 0, z: 0, opacity: 1 },
            {
              rotationX: -12, z: -320, opacity: 0.08, ease: 'power1.in', immediateRender: false,
              transformPerspective: 1400, transformOrigin: '50% 100%',
              scrollTrigger: { trigger: page, start: 'bottom 62%', end: 'bottom 6%', scrub: 0.6 },
            });
        }
      });
    }, root);

    // In-page links glide there, landing under the header (76 px), measured without the
    // deck's transforms.
    const onClick = (event) => {
      const link = event.target.closest?.('a[href^="#"]');
      if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      const id = decodeURIComponent(link.getAttribute('href').slice(1));
      const target = id === 'top' ? document.body : document.getElementById(id);
      if (!target) return;
      event.preventDefault();
      lenis.scrollTo(id === 'top' ? 0 : pageTop(target) - OFFSET, { duration: 1.15 });
      window.history.pushState(null, '', `#${id}`);
    };
    document.addEventListener('click', onClick);

    // Layout settles after fonts and the lazy scene: measure again then.
    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    const late = window.setTimeout(refresh, 900);

    return () => {
      window.clearTimeout(late);
      document.removeEventListener('click', onClick);
      ctx.revert();
      gsap.ticker.remove(onTick);
      lenis.destroy();
    };
  }, [rootRef]);
}
