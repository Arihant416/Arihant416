// The 3D site's words against what they sit on (plain Node, no dependencies). Each page of the
// deck rests on a wash of the page colour at 90% over the WebGL world; the worst case is the
// wash over the world's brightest colour (the guide's body, or the accent pulses). Every text
// colour must be 4.5:1 or better against the bare page and against that worst case, in both
// themes; the accent button's words against its fill too.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/world/world.css', 'utf8');
const block = (selector) => {
  const at = css.indexOf(`${selector} {`);
  assert.ok(at >= 0, `found the block "${selector}"`);
  const body = css.slice(at + selector.length + 2, css.indexOf('}', at));
  return Object.fromEntries([...body.matchAll(/(--w-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
};
const hex = (s) => { const m = /^#([0-9a-f]{6})$/i.exec(s.trim()); assert.ok(m, `"${s}" is a #rrggbb colour`); return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)); };
const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, k) => a.map((v, i) => Math.round(v * (1 - k) + b[i] * k));
const WASH = 0.9;
assert.match(css, /--w-wash: rgba\(7, 9, 12, 0\.9\);/, 'dark wash is the page colour at 90%');
assert.match(css, /--w-wash: rgba\(236, 238, 233, 0\.9\);/, 'light wash is the page colour at 90%');

const rows = [];
for (const [theme, selector] of [['dark', '.world'], ['light', "[data-theme='light'] .world"]]) {
  const t = block(selector);
  const bg = hex(t['--w-bg']);
  const grounds = {
    page: bg,
    'wash over guide': mix(hex(t['--w-robot']), bg, WASH),
    'wash over accent': mix(hex(t['--w-accent']), bg, WASH),
    'wash over white': mix([255, 255, 255], bg, WASH),
  };
  for (const name of ['--w-text', '--w-dim', '--w-muted', '--w-accent', '--w-ok', '--w-linkedin', '--w-instagram']) {
    for (const [g, ground] of Object.entries(grounds)) rows.push([`${theme} ${name} on ${g}`, ratio(hex(t[name]), ground)]);
  }
  rows.push([`${theme} button words on accent`, ratio(hex(t['--w-on-accent']), hex(t['--w-accent']))]);
}
const weakest = rows.reduce((a, b) => (b[1] < a[1] ? b : a));
const failing = rows.filter(([, r]) => r < 4.5);
assert.equal(failing.length, 0, `below 4.5:1: ${failing.map(([n, r]) => `${n} ${r.toFixed(2)}`).join('; ')}`);
console.log(`3D contrast checks: ok (${rows.length} pairs, weakest ${weakest[1].toFixed(2)}:1, ${weakest[0]})`);
