// Every route's head comes from one list (src/routes.js), used by the app and by the build.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ROUTES, SITE, applyHead, headFor, routeFor } from '../../src/routes.js';

assert.equal(ROUTES[0].path, '/', 'the home route comes first (index.html takes its head)');
const paths = new Set();
for (const route of ROUTES) {
  assert.ok(!paths.has(route.path), `${route.path}: listed once`);
  paths.add(route.path);
  for (const key of ['title', 'description', 'image', 'imageAlt']) assert.ok(route[key], `${route.path}: has a ${key}`);
  assert.ok(route.image.startsWith(`${SITE}/`), `${route.path}: the social image is on the site`);
  readFileSync(new URL(`../../public/${route.image.slice(SITE.length + 1)}`, import.meta.url)); // the image exists
}
assert.equal(routeFor('/beyond-work').path, '/beyond-work');
assert.equal(routeFor('/no-such-page').path, '/', 'unknown paths render, and are titled, as home');

// index.html ships the home route's own tags, picture included.
for (const [attr, key, content] of headFor(ROUTES[0]).meta) {
  const tag = readFileSync(new URL('../../index.html', import.meta.url), 'utf8').match(new RegExp(`<meta\\s+${attr}="${key}"\\s+content="([^"]*)"`));
  assert.equal(tag?.[1], content, `index.html: ${key}`);
}
// Every picture in public/ is one a page uses, or an old share still points to; figures printed in
// a picture can't be searched, so nothing else is left lying there.
const SHARED_BEFORE = ['og-image.png', 'og-reliability.jpg', 'og-beyond-work.png'];
for (const name of readdirSync(new URL('../../public/', import.meta.url)).filter((n) => /\.(png|jpe?g|webp)$/.test(n))) {
  assert.ok(SHARED_BEFORE.includes(name) || ROUTES.some((r) => r.image.endsWith(`/${name}`)), `public/${name} is used by a page`);
}

// Vercel serves each non-home route's own HTML (a direct visit gets the right head before JS).
const vercel = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
for (const route of ROUTES.slice(1)) {
  assert.ok(vercel.rewrites.some((r) => r.source === route.path && r.destination === `${route.path}/index.html`), `vercel.json rewrites ${route.path}`);
}

// Runtime: a fake head with every tag index.html carries; moving between routes in any order
// (in-app link, back, forward) always ends on the current route's tags.
const index = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const tags = new Map();
for (const [, attr, key, value] of index.matchAll(/<meta\s+(name|property)="([^"]+)"\s+content="([^"]*)"/g)) tags.set(`meta[${attr}="${key}"]`, value);
const canonical = index.match(/<link\s+rel="canonical"\s+href="([^"]*)"/)[1];
tags.set('link[rel="canonical"]', canonical);
const doc = {
  title: '',
  querySelector: (selector) => (tags.has(selector) ? { setAttribute: (_, value) => tags.set(selector, value) } : null),
};
const expectHead = (route) => {
  const head = headFor(route);
  assert.equal(doc.title, head.title, `${route.path}: title`);
  assert.equal(tags.get('link[rel="canonical"]'), head.canonical, `${route.path}: canonical`);
  for (const [attr, key, content] of head.meta) {
    const selector = `meta[${attr}="${key}"]`;
    assert.ok(tags.has(selector), `index.html has ${selector}`);
    assert.equal(tags.get(selector), content, `${route.path}: ${key}`);
  }
};
for (const path of ['/beyond-work', '/', '/beyond-work', '/beyond-work', '/']) {
  applyHead(doc, routeFor(path));
  expectHead(routeFor(path));
}

console.log(`route head checks: ok (${ROUTES.length} routes)`);
