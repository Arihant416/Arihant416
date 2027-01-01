import { useEffect } from 'react';
import { clamp, ease } from '../sky/night';

// How words come and go: they rise into place as they come up the page and dissolve, line by line, as they
// leave under the bar, and while the page moves they trail it by a hair, headings more than text. The sentence at the
// start lights up word by word instead, and one of its words is not so sure of itself. All of it follows the
// scroll, so words that have stopped are always all there. (With less motion: nothing.)
const flicker = (t) => 1 - 0.82 * Math.sin(t * Math.PI * 3) ** 2; // three times, and none at either end
const BAR = 52, FADE = 54; // px: how far down words are gone under the bar, and over how many more they come back
export function useFlow(calm, page) {
  useEffect(() => {
    if (calm || !page) return undefined;
    let words = [], H = 0, end = 0, y = window.scrollY, frame = 0, last = 0;
    const measure = () => {
      H = window.innerHeight; end = document.documentElement.scrollHeight - H;
      words = [...document.querySelectorAll('.land > *, .m, .statement h2 span')].map((el) => {
        const was = words.find((it) => it.el === el), box = el.getBoundingClientRect(), top = box.top + window.scrollY - (was?.by ?? 0), big = /^H[1-3]$/.test(el.tagName), word = el.dataset.word;
        // the last words of a page have less room to arrive in and never leave, and the first are there from the start
        // (and on a phone held sideways all of them are there sooner)
        const bottom = top + box.height;
        return { el, top, bottom, room: Math.min(H * (H < 480 ? 0.14 : 0.26), Math.max(1, end - (top - H))), wait: word ? H * (0.03 + word * 0.03) : 0, shaky: el.className === 'shaky', first: top < H, last: bottom - end > 0, by: was?.by ?? 0, light: was?.light ?? 1, veil: was?.veil ?? null, fade: top < H ? clamp(top - BAR, 1, FADE) : FADE, trail: word ? 0 : big ? 0.11 : 0.05, step: word ? 0 : big ? 64 : 38, aside: el.classList.contains('row') ? window.innerWidth * 0.22 : 0 };
      });
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016), to = window.scrollY, far = clamp(to - y, -320, 320);
      last = now; y = to - far * Math.exp(-dt * 9);
      const behind = to - y;
      for (const it of words) {
        const top = it.top - to, bottom = it.bottom - to;
        if (top > H * 1.3 || bottom < -H * 0.3) continue;
        const come = it.first ? 1 : ease((H - top - it.wait) / it.room), by = (1 - come) * it.step + behind * it.trail;
        const light = (it.wait ? 0.09 + 0.91 * come : come) * (it.shaky ? flicker(come) : 1), high = Math.round(BAR - top - by), veil = it.last || high + it.fade < 1 ? null : high;
        const aside = (1 - come) * it.aside; // what moves sideways also comes in from the side
        if (Math.abs(by - it.by) > 0.05) { it.by = by; it.el.style.transform = Math.abs(by) < 0.05 ? '' : `translate3d(${aside.toFixed(1)}px,${by.toFixed(2)}px,0)`; }
        if (Math.abs(light - it.light) > 0.004 || (light === 1 && it.light !== 1)) { it.light = light; it.el.style.opacity = light === 1 ? '' : light.toFixed(3); }
        if (veil !== it.veil) { it.veil = veil; it.el.style.maskImage = veil === null ? '' : `linear-gradient(transparent ${veil}px, #000 ${veil + it.fade}px)`; }
      }
      frame = Math.abs(behind) > 0.2 ? requestAnimationFrame(draw) : 0;
    };
    const wake = () => { frame ||= requestAnimationFrame((now) => { last = now - 16; draw(now); }); };
    const again = () => { measure(); wake(); };
    const shapes = new ResizeObserver(again);
    shapes.observe(document.getElementById('main'));
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', again);
    document.fonts?.ready.then(again);
    again();
    return () => {
      cancelAnimationFrame(frame); shapes.disconnect();
      window.removeEventListener('scroll', wake); window.removeEventListener('resize', again);
      for (const { el } of words) { el.style.transform = ''; el.style.opacity = ''; el.style.maskImage = ''; }
    };
  }, [calm, page]);
}
