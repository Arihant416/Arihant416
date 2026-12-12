// Footer contrast (plain Node, no dependencies; Astra P1-03, P2-01). The contact footer sits on
// the ink in all four modes: light or dark theme, with the pour live (difference blend) or still
// (reduced motion, low-end, Save-Data). Every colour the footer draws, the button's words and
// fill, the muted line and each stop of each network's name, must be 4.5:1 or better against
// that ground. Under the live blend what shows is |ink - colour| per channel, so live colours
// are checked as they display, and must show the same colour as still mode.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync('src/pour/page.css', 'utf8');
const pour = readFileSync('src/pour/pour.css', 'utf8');

const block = (css, selector) => {
  const at = css.indexOf(`${selector} {`);
  assert.ok(at >= 0, `found the block "${selector}"`);
  const body = css.slice(at + selector.length + 2, css.indexOf('}', at));
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
};
const hex = (s) => { const m = /^#([0-9a-f]{6})$/i.exec(s.trim()); assert.ok(m, `"${s}" is a #rrggbb colour`); return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)); };
const list = (s) => s.split(',').map(hex);
const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const show = (c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

const INK = {
  light: hex(block(pour, "[data-theme='light']")['--pour-ink']),
  dark: hex(block(pour, ":root,\n[data-theme='dark']")['--pour-ink']),
};
const LIVE_TEXT = {
  light: block(pour, "[data-theme='light'] :is(.portfolio-home[data-pour='live'] .ink, .pour-drop)"),
  dark: block(pour, "[data-theme='dark'] :is(.portfolio-home[data-pour='live'] .ink, .pour-drop)"),
};
const STILL_TEXT = {
  light: block(pour, "[data-theme='light'] .portfolio-home[data-pour='still'] .site-footer"),
  dark: block(pour, "[data-theme='dark'] .portfolio-home[data-pour='still'] .site-footer"),
};
const BRAND = {
  'light still': block(page, "[data-theme='light'] .foot"),
  'dark still': block(page, '.foot'),
  'light live': block(page, "[data-theme='light'] .portfolio-home[data-pour='live'] .foot"),
  'dark live': block(page, "[data-theme='dark'] .portfolio-home[data-pour='live'] .foot"),
};
// In still mode there is no blend and the page's paper (--bg) is not the ground, so the
// button's words take the ink's colour.
assert.match(page, /\.portfolio-home\[data-pour='still'\] \.foot-cta \{ color: var\(--pour-ink\); \}/, 'still button words use the ink');

const NETS = [['LinkedIn', '--b-li', null], ['GitHub', '--b-gh', '--b-gh-solid'], ['X', '--b-x', '--b-x-solid'], ['Instagram', '--b-ig', '--b-ig-solid']];
const MIN = 4.5;
const rows = [];
for (const theme of ['light', 'dark']) {
  const ground = INK[theme];
  for (const mode of ['live', 'still']) {
    const live = mode === 'live';
    const shown = (c) => (live ? c.map((v, i) => Math.abs(ground[i] - v)) : c);
    const words = live ? LIVE_TEXT[theme] : STILL_TEXT[theme];
    const key = `${theme} ${mode}`;
    const button = { fill: shown(hex(words['--text'])), words: live ? shown([0, 0, 0]) : ground };
    const pair = (label, fg, bg) => { const r = ratio(fg, bg); rows.push([key, label, r]); assert.ok(r >= MIN, `${key}: ${label} ${show(fg)} on ${show(bg)} is ${r.toFixed(2)}:1, under ${MIN}`); return r; };
    pair('button fill on the ground', button.fill, ground);
    pair('button words on its fill', button.words, button.fill);
    pair('muted line', shown(hex(words['--muted'])), ground);
    for (const [name, stops, solid] of NETS) {
      const colours = [...list(BRAND[key][stops]), ...(solid ? [hex(BRAND[key][solid])] : [])].map(shown);
      const worst = Math.min(...colours.map((c) => ratio(c, ground)));
      rows.push([key, name, worst]);
      assert.ok(worst >= MIN, `${key}: ${name}'s weakest colour is ${worst.toFixed(2)}:1, under ${MIN}`);
    }
  }
  // Live shows the colours still mode prints, to within a step, except where encoding clamps.
  for (const [, stops, solid] of NETS) {
    for (const v of [stops, solid].filter(Boolean)) {
      const real = list(BRAND[`${theme} still`][v]);
      const enc = list(BRAND[`${theme} live`][v]);
      real.forEach((c, i) => c.forEach((ch, j) => {
        const e = enc[i][j];
        if (e === 255 || e === 0) return;
        assert.ok(Math.abs(Math.abs(ground[j] - e) - ch) <= 1, `${theme}: ${v} stop ${i + 1} shows ${show(enc[i].map((x, k) => Math.abs(ground[k] - x)))} live, not ${show(c)}`);
      }));
    }
  }
}

if (process.argv.includes('--table')) for (const [k, l, r] of rows) console.log(`${k.padEnd(12)} ${l.padEnd(26)} ${r.toFixed(2)}:1`);
console.log(`contrast checks: ok (${rows.length} pairs, weakest ${Math.min(...rows.map((r) => r[2])).toFixed(2)}:1)`);
