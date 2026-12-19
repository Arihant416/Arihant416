// The no-JavaScript text page (src/fallback.js): both routes' HTML carries real copy, every
// item the app shows is there, and the public copy rules hold in what it renders.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FALLBACK_STYLE, fallbackBody, withFallback } from '../../src/fallback.js';
import { workExperience, projects } from '../../src/data/experience.js';
import { testimonials } from '../../src/data/testimonials.js';
import { tools } from '../../src/data/skills.js';
import { headline } from '../../src/data/hero.js';
import { EMAIL_DOMAIN, EMAIL_USER } from '../../src/data/contact.js';
import { favorites } from '../../src/data/beyondWork.js';
import { pieceId, roleId } from '../../src/components/pieces.js';

const index = readFileSync('index.html', 'utf8');
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// Inline tags go without a space (so "<strong>1.45s</strong>." stays "1.45s."); others become one.
const text = (html) => unescape(html.replace(/<\/?(?:strong|b|em|code)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');

// Built the way vite.config.mjs does it: home into index.html, then a second route from that.
const homeHtml = withFallback(index, '/');
const beyondHtml = withFallback(homeHtml, '/beyond-work');
for (const [path, html] of [['/', homeHtml], ['/beyond-work', beyondHtml]]) {
  assert.equal(html.split(FALLBACK_STYLE).length, 2, `${path}: the text page's style is in <head> once`);
  assert.ok(html.indexOf(FALLBACK_STYLE) < html.indexOf('</head>'), `${path}: style sits in <head>`);
  assert.equal((html.match(/<noscript id="nojs">/g) ?? []).length, 1, `${path}: one text page`);
  assert.ok(!/You need to enable JavaScript/.test(html), `${path}: the placeholder is replaced`);
}
// Only the text page is compared: this copy of the HTML keeps the home <head>, whose image alt
// now quotes the headline (the build gives /beyond-work its own head, vite.config.mjs).
const nojsOf = (html) => html.match(/<noscript id="nojs">[\s\S]*?<\/noscript>/)[0];
assert.ok(!nojsOf(beyondHtml).includes(headline), 'beyond-work does not carry the home text page');

const home = fallbackBody('/');
const homeText = text(home);
const must = [
  headline,
  ...workExperience.flatMap((e) => e.roles.flatMap((r) => (r.built ?? []).filter((b) => b.point)
    .flatMap((b) => [b.point.replace(/\*\*/g, ''), b.detail]))),
  ...projects.map((p) => p.name),
  ...workExperience.flatMap((e) => [e.company, ...e.roles.map((r) => r.title)]),
  ...tools.map((t) => t.name),
  ...testimonials.map((t) => t.name),
];
for (const item of must) assert.ok(homeText.includes(item), `home text page shows "${item}"`);
// The email address never ships in a readable form (Arihant, Dec 12; Astra P1-01): not whole,
// not spelled out ("at", "[at]", "&#64;", "%40", " dot "), in no route's HTML and, when a build
// exists, in no built file. Only the button assembles it, from its two parts in
// src/data/contact.js. The text page carries neither part.
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const AT = String.raw`\s*(?:@|&#0*64;|&#x0*40;|%40|\\u0040|[[({]\s*at\s*[\])}]|\bat\b)\s*`;
const DOT = String.raw`\s*(?:\.|&#0*46;|%2e|[[({]\s*dot\s*[\])}]|\bdot\b)\s*`;
const address = new RegExp(esc(EMAIL_USER) + AT + EMAIL_DOMAIN.split('.').map(esc).join(DOT), 'i');
const leaks = (label, body) => assert.ok(!address.test(body), `${label}: no email address, whole or spelled out`);
// The pattern itself catches the forms it claims to.
for (const form of [`${EMAIL_USER}@${EMAIL_DOMAIN}`, `${EMAIL_USER} at ${EMAIL_DOMAIN}`,
  `${EMAIL_USER} [at] ${EMAIL_DOMAIN.replace(/\./g, ' [dot] ')}`, `${EMAIL_USER}&#64;${EMAIL_DOMAIN}`,
  `${EMAIL_USER}%40${EMAIL_DOMAIN}`, `${EMAIL_USER.toUpperCase()} AT ${EMAIL_DOMAIN.replace(/\./g, ' dot ')}`]) {
  assert.ok(address.test(form), `the address check catches "${form.replace(EMAIL_USER, 'user')}"`);
}
for (const path of ['/', '/beyond-work', '/404']) {
  const body = fallbackBody(path);
  leaks(`${path} text page`, body);
  assert.ok(!body.toLowerCase().includes(EMAIL_USER.toLowerCase()), `${path}: the text page has no part of the address`);
}
for (const [path, html] of [['/', homeHtml], ['/beyond-work', beyondHtml]]) leaks(`${path} HTML`, html);
const walk = (dir) => readdirSync(dir, { withFileTypes: true })
  .flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
if (existsSync('dist')) {
  for (const file of walk('dist').filter((f) => /\.(html|js|css|json|txt|xml|svg)$/.test(f))) leaks(file, readFileSync(file, 'utf8'));
}
for (const file of walk('src').filter((f) => /\.(js|jsx|css|html)$/.test(f))) leaks(file, readFileSync(file, 'utf8'));

// The app's anchors land in the text page too (Astra P2-06): sections, roles, built pieces.
const ids = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const homeIds = ids(home);
for (const id of ['experience', 'projects', 'skills', 'recommendations', 'contact',
  ...workExperience.flatMap((e) => e.roles.map((r) => roleId(r.title))),
  ...workExperience.flatMap((e) => e.roles.flatMap((r) => (r.built ?? []).filter((b) => b.point).map((b) => pieceId(b.name))))]) {
  assert.ok(homeIds.has(id), `home text page has #${id}`);
}
// Old anchors (role.aliases) land without JavaScript too, #platform and #health-aware-routing
// among them (Arihant, Dec 19).
for (const id of ['platform', 'health-aware-routing']) assert.ok(homeIds.has(id), `home text page has #${id}`);
for (const id of workExperience.flatMap((e) => e.roles.flatMap((r) => r.aliases ?? []))) {
  assert.ok(homeIds.has(id), `home text page has the old anchor #${id}`);
}
for (const id of ['watchlist', 'off-screen']) assert.ok(ids(fallbackBody('/beyond-work')).has(id), `beyond-work text page has #${id}`);
for (const path of ['/', '/beyond-work']) {
  const all = [...fallbackBody(path).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(all).size, all.length, `${path}: text page ids are unique`);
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
