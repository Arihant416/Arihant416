// Contrast (plain Node, no dependencies). Every text colour the site draws must read at 4.5:1 or
// better on the grounds it sits on, in both themes and both modes (Normal and 3D): the page, its panels (the quota console, the
// recommendation cards) and the accent's own fill. The palette lives in src/index.css; the
// footer's network names (their brand colours, Arihant's decision of Dec 12) in
// src/site/site.css, each stop checked against the page.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const base = readFileSync('src/index.css', 'utf8');
const site = readFileSync('src/site/site.css', 'utf8');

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

const THEMES = {
  dark: { palette: block(base, ":root,\n[data-theme='dark']"), brand: block(site, '.site-footer') },
  light: { palette: block(base, "[data-theme='light']"), brand: block(site, "[data-theme='light'] .site-footer") },
};
const NETS = [['LinkedIn', '--b-li', null], ['GitHub', '--b-gh', '--b-gh-solid'], ['X', '--b-x', '--b-x-solid'], ['Instagram', '--b-ig', '--b-ig-solid']];
const MIN = 4.5;
const rows = [];

for (const [theme, { palette, brand }] of Object.entries(THEMES)) {
  const c = (name) => hex(palette[name]);
  const pair = (label, fg, bg) => {
    const r = ratio(fg, bg);
    rows.push([theme, label, r]);
    assert.ok(r >= MIN, `${theme}: ${label} ${show(fg)} on ${show(bg)} is ${r.toFixed(2)}:1, under ${MIN}`);
  };
  for (const ground of ['--bg', '--surface', '--surface2']) {
    for (const ink of ['--text', '--dim', '--muted', '--accent', '--ok', '--bad']) pair(`${ink} on ${ground}`, c(ink), c(ground));
  }
  pair('--on-accent on --accent', c('--on-accent'), c('--accent'));
  for (const [name, stops, solid] of NETS) {
    const colours = [...list(brand[stops]), ...(solid ? [hex(brand[solid])] : [])];
    // The names sit on a card (--surface) over the page (--bg); both grounds are checked.
    const worst = Math.min(...colours.flatMap((col) => [ratio(col, c('--bg')), ratio(col, c('--surface'))]));
    rows.push([theme, name, worst]);
    assert.ok(worst >= MIN, `${theme}: ${name}'s weakest colour is ${worst.toFixed(2)}:1 on its ground, under ${MIN}`);
  }
}

// 3D mode lays a faint accent light (12%) behind the page's words: every text colour must still
// pass where the light is strongest. Both modes share the palette, so this covers all four
// theme x mode combinations.
for (const [theme, { palette }] of Object.entries(THEMES)) {
  const bg = hex(palette['--bg']); const accent = hex(palette['--accent']);
  const lit = bg.map((v, i) => Math.round(v * 0.88 + accent[i] * 0.12));
  for (const ink of ['--text', '--dim', '--muted', '--accent']) {
    const r = ratio(hex(palette[ink]), lit);
    rows.push([`${theme} 3D`, `${ink} on the lit page`, r]);
    assert.ok(r >= MIN, `${theme} 3D: ${ink} on the lit page ${show(lit)} is ${r.toFixed(2)}:1, under ${MIN}`);
  }
}

// The browser chrome and the pre-paint script follow the page's ground.
const index = readFileSync('index.html', 'utf8');
for (const [theme, { palette }] of Object.entries(THEMES)) {
  assert.ok(index.includes(palette['--bg']), `index.html carries the ${theme} ground ${palette['--bg']}`);
}

if (process.argv.includes('--table')) for (const [k, l, r] of rows) console.log(`${k.padEnd(6)} ${l.padEnd(28)} ${r.toFixed(2)}:1`);
console.log(`contrast checks: ok (${rows.length} pairs, weakest ${Math.min(...rows.map((r) => r[2])).toFixed(2)}:1)`);
