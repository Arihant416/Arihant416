// The no-JavaScript text page (src/fallback.js): both routes' HTML carries real copy, every
// item the app shows is there, and the public copy rules hold in what it renders.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FALLBACK_STYLE, fallbackBody, withFallback } from '../../src/fallback.js';
import { workExperience, projects } from '../../src/data/experience.js';
import { testimonials } from '../../src/data/testimonials.js';
import { tools } from '../../src/data/skills.js';
import { headline, facts } from '../../src/data/hero.js';
import { EMAIL_DOMAIN, EMAIL_USER } from '../../src/data/contact.js';
import { favorites } from '../../src/data/beyondWork.js';

const index = readFileSync('index.html', 'utf8');
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const text = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');

// Built the way vite.config.mjs does it: home into index.html, then a second route from that.
const homeHtml = withFallback(index, '/');
const beyondHtml = withFallback(homeHtml, '/beyond-work');
for (const [path, html] of [['/', homeHtml], ['/beyond-work', beyondHtml]]) {
  assert.equal(html.split(FALLBACK_STYLE).length, 2, `${path}: the text page's style is in <head> once`);
  assert.ok(html.indexOf(FALLBACK_STYLE) < html.indexOf('</head>'), `${path}: style sits in <head>`);
  assert.equal((html.match(/<noscript id="nojs">/g) ?? []).length, 1, `${path}: one text page`);
  assert.ok(!/You need to enable JavaScript/.test(html), `${path}: the placeholder is replaced`);
}
assert.ok(!beyondHtml.includes(headline), 'beyond-work does not carry the home text page');

const home = fallbackBody('/');
const homeText = text(home);
const must = [
  headline, `${EMAIL_USER} at ${EMAIL_DOMAIN}`, ...facts.map((f) => f.value),
  'shared egress framework', 'session library', 'multi-region', 'shared-utilities',
  ...projects.map((p) => p.name),
  ...workExperience.flatMap((e) => [e.company, ...e.roles.map((r) => r.title)]),
  ...tools.map((t) => t.name),
  ...testimonials.map((t) => t.name),
];
for (const item of must) assert.ok(homeText.includes(item), `home text page shows "${item}"`);
// The email address is never written whole into what ships (Arihant, Dec 12): not in either
// route's HTML, nor in the source, where only its two parts live (src/data/contact.js).
const whole = `${EMAIL_USER}@${EMAIL_DOMAIN}`;
for (const [path, html] of [['/', homeHtml], ['/beyond-work', beyondHtml]]) {
  assert.ok(!html.includes(whole), `${path}: the whole email address is not in the HTML`);
}
const beyondText = text(fallbackBody('/beyond-work'));
for (const f of favorites) assert.ok(beyondText.includes(f.title), `beyond-work text page shows "${f.title}"`);
assert.ok(/isn't here/.test(text(fallbackBody('/404'))), '404 body');

// Markup stays simple and balanced, with no script.
for (const path of ['/', '/beyond-work', '/404']) {
  const body = fallbackBody(path);
  assert.ok(!/<script|on\w+=/i.test(body), `${path}: no script in the text page`);
  for (const tag of ['li', 'ul', 'ol', 'p', 'h1', 'h2', 'h3', 'h4', 'dl', 'div', 'a', 'blockquote', 'code']) {
    const open = (body.match(new RegExp(`<${tag}[\\s>]`, 'g')) ?? []).length;
    const close = (body.match(new RegExp(`</${tag}>`, 'g')) ?? []).length;
    assert.equal(open, close, `${path}: <${tag}> balanced`);
  }
  assert.ok(!/\*\*/.test(body), `${path}: no raw **markup**`);
}

// Public copy rules (Arihant, Dec 12): no crawling, scraping or proxy words, no dollar figures,
// no family on the homepage.
const RULES = [/\bcrawl/i, /\bscrap(e|ing|er)/i, /\bprox(y|ies)\b/i, /\$\s?\d/, /\bdad\b|father|daughter/i];
for (const rule of RULES) assert.ok(!rule.test(homeText), `home text page breaks a copy rule (${rule})`);
for (const rule of RULES.slice(0, 4)) assert.ok(!rule.test(beyondText), `beyond-work text page breaks a copy rule (${rule})`);

console.log(`fallback checks: ok (home ${homeText.length} chars, beyond-work ${beyondText.length} chars)`);
