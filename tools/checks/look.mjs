// How the pages look and hang together: words that can be read on every ground by day and by night,
// addresses that were shared before, pictures that are there, and headings that claim only what the
// stories say.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { ALSO, BEYOND, HOME } from '../../src/anchors.js';
import * as tints from '../../src/tints.js';
import { pieceId, roleId } from '../../src/components/pieces.js';
import { workExperience } from '../../src/data/experience.js';
import { KEYWORDS, STORIES } from '../../src/data/figures.js';
import { byline } from '../../src/data/hero.js';
import { tools } from '../../src/data/skills.js';
import { dusk } from '../../src/sky/night.js';
import { NARROW } from '../../src/lib/narrow.js';

const read = (path) => readFileSync(path, 'utf8');
const base = read('src/index.css'), site = read('src/site.css'), index = read('index.html');
const { DUSK, HAZE, INK, IVORY, LAMP, NIGHT } = tints;

// --- colour ---------------------------------------------------------------------------------------
const tokens = (block) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map(([, name, value]) => [name, value.toUpperCase()]));
const block = (css, open) => { const at = css.indexOf(open); assert.ok(at >= 0, `${open} is in the stylesheet`); return css.slice(at, css.indexOf('}', at)); };
const day = tokens(block(base, "[data-theme='light'] {")), dark = tokens(block(base, "[data-theme='dark'] {")), night = tokens(block(site, ".night, [data-tone='night'] .bar {")), root = tokens(block(site, ':root {'));
for (const [when, set, want] of [
  ['day', day, { bg: HAZE, text: INK, accent: DUSK }], ['dark', dark, { bg: NIGHT, accent: LAMP }], ['night', night, { text: IVORY, accent: LAMP }], ['everywhere', root, { lamp: LAMP }],
]) for (const [name, value] of Object.entries(want)) assert.equal(set[name], value, `${when}: --${name} is a colour of src/tints.js`);
for (const [colour, times] of [[HAZE, 1], [NIGHT, 2]]) assert.equal(index.split(colour).length - 1, times, `index.html: the browser's own colour is the paper's, or the night's over a photograph (${colour})`);

const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
let weakest = [99, ''], pairs = 0;
const legible = (what, ink, ground, least = 4.5) => { const r = ratio(ink, ground); pairs += 1; if (r < weakest[0]) weakest = [r, what]; assert.ok(r >= least, `${what}: ${r.toFixed(2)}:1, under ${least}`); };
for (const [when, t] of [['day', day], ['dark', dark]]) {
  for (const ink of ['text', 'dim', 'muted', 'accent']) legible(`${when}: --${ink} on the paper`, t[ink], t.bg);
  legible(`${when}: a button`, t.bg, t.text);
  legible(`${when}: a button, pointed at`, t.bg, t.accent);
}
// The words on the night stand on a moving picture. What that is where words are, at its brightest: the sky
// over the city, with the lights on and off (night.js); the city behind the rain and the first light, as dark
// as the picture gets behind words (HUSH in shaders.js); the sea at sunrise; and the page without the picture.
const hex = (rgb) => `#${rgb.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
for (const off of [0, 1]) for (const ground of dusk(off).slice(0, 3).map(hex)) for (const ink of ['text', 'dim']) legible(`night: --${ink} over the city, ${ground}`, night[ink], ground);
for (const ground of ['#4B4434', '#6B4038', '#7A4A4E', '#0A1224', '#052634']) for (const ink of ['text', 'dim', 'muted']) legible(`night: --${ink} on ${ground}`, night[ink], ground);
for (const ground of ['#33302A', '#6B4038', '#052634']) legible(`night: a link on ${ground}`, night.accent, ground);
for (const colour of dusk(0).map(hex)) assert.ok(site.toUpperCase().includes(colour), `${colour} is in the sky before the picture is there (src/site.css)`);
// On the morning sea and on the sand, by day.
for (const [ground, inks] of [['#D9DEDC', [day.text, day.dim, day.muted, day.accent]], ['#A9B8C8', [INK, '#0C416C']]]) for (const ink of inks) legible(`day: ${ink} on ${ground}`, ink, ground);

// --- pictures ---------------------------------------------------------------------------------------
const drawn = ['sky/Sky.jsx', 'photo/Beach.jsx', 'site/wave.js'].map((f) => read(`src/${f}`)).join('\n'), types = ['avif', 'webp'];
const files = [
  ...[...drawn.matchAll(/at\('(photo)', (?:tall \? )?'([\w.-]+)'(?: : '([\w.-]+)')?\)/g)].flatMap(([, folder, a, b]) => [a, b].filter(Boolean).map((f) => `${folder}/${f}`)),
  ...[...drawn.matchAll(/at\((?:phone \? )?'([\w-]+\.\w+)'(?: : '([\w.-]+)')?\)/g)].flatMap(([, a, b]) => [a, b].filter(Boolean).map((f) => `photo/${f}`)),
  ...[...drawn.matchAll(/at\('photo', `([\w-]+)\.\$\{type\}`\)/g)].flatMap(([, name]) => types.map((type) => `photo/${name}.${type}`)),
  ...[...drawn.matchAll(/\}(photo\/[\w.-]+)`/g)].map(([, file]) => file),
];
assert.ok(new Set(files).size >= 18, `the pictures are found in the code (${new Set(files).size})`);
let bytes = 0;
for (const file of new Set(files)) { const path = `public/${file}`; assert.ok(existsSync(path), `${path} is there`); bytes = Math.max(bytes, statSync(path).size); }
assert.ok(bytes < 600e3, `no picture over 600 KB (${Math.round(bytes / 1e3)} KB)`);
for (const file of readdirSync('public/photo')) assert.ok(file === 'CREDITS.txt' || files.includes(`photo/${file}`), `public/photo/${file} is used`);
// A phone held upright is one and the same everywhere, or it gets one picture and the place of the other.
assert.ok(site.includes(`@media ${NARROW} {`) && index.includes(`matchMedia('${NARROW}')`), 'src/site.css and index.html ask what src/lib/narrow.js asks');
// Every font is used, and its source and licence are beside it.
const fonts = read('public/fonts/FONTS.txt');
for (const file of readdirSync('public/fonts').filter((name) => name.endsWith('.woff2'))) assert.ok(base.includes(`/fonts/${file}`) && fonts.includes(file), `public/fonts/${file} is used, and FONTS.txt says where it is from`);
for (const family of ['MonaSans', 'Newsreader']) assert.ok(existsSync(`public/fonts/OFL-${family}.txt`), `the licence of ${family} is there`);
// What index.html asks for before the app arrives is what the app then shows.
const early = [...index.matchAll(/\['([^']+)', '([^']+)', '([\w.-]+)'\]/g)];
assert.equal(early.length, 4, 'index.html: the city and the beach, wide and tall');
for (const [, set, sizes, map] of early) {
  const asked = (call) => `srcSet={\`${set.split(', ').map((part) => part.replace(/^\S+/, (file) => `\${at(${call}'${file}')}`)).join(', ')}\`} sizes="${sizes}"`;
  assert.ok((drawn.includes(asked('')) || drawn.includes(asked("'photo', "))) && drawn.includes(`'${map}'`), `index.html asks for the same pictures as the app: ${set}`);
}
// The pages credit no photograph in words (Arihant, Dec 31). The licence of the first asks for its author's name,
// so the copyright sign in the footer has to lead to the file that has them all.
const footer = read('src/site/Footer.jsx'), credits = read('public/photo/CREDITS.txt');
assert.ok(footer.includes('photo/CREDITS.txt') && /href=\{CREDITS\}[^>]*>&copy;</.test(footer), 'the copyright sign leads to CREDITS.txt');
for (const [name, licence] of [['Giacomo Ferroni', 'by-sa/2.0'], ['Didier Baertschiger'], ['Nattu Adnan']]) {
  assert.ok(credits.replace(/\s+/g, ' ').includes(name) && (!licence || credits.includes(licence)), `${name} is credited in CREDITS.txt`);
  assert.ok(!footer.includes(name), `${name} is not in the footer`);
}

// --- addresses --------------------------------------------------------------------------------------
const home = ['views/Home', 'site/Stories', 'site/Meter', 'site/Voices', 'site/Footer'].map((f) => read(`src/${f}.jsx`)).join('\n'), beyond = read('src/views/BeyondWork.jsx') + read('src/site/Footer.jsx');
for (const id of HOME) assert.ok(new RegExp(`id(="|\\s*=\\s*')${id}["']`).test(home), `#${id} is on the home page`);
for (const id of BEYOND) assert.ok(beyond.includes(`id="${id}"`), `/beyond-work#${id} is on the page`);
const all = [...HOME, ...Object.values(ALSO).flat()];
assert.equal(new Set(all).size, all.length, 'every address lands in one place');
for (const id of Object.keys(ALSO)) assert.ok(HOME.includes(id), `#${id} is a section`);
for (const id of workExperience.flatMap((e) => e.roles.flatMap((r) => [roleId(r.title), ...(r.aliases ?? []), ...(r.built ?? []).map((b) => pieceId(b.name))]))) assert.ok(all.includes(id), `#${id} still lands on a section`);

// --- words -------------------------------------------------------------------------------------------
// Every figure in a story's heading is in the story itself, as it stands there.
const stories = Object.fromEntries(workExperience.flatMap((e) => e.roles.flatMap((r) => r.built ?? [])).map((b) => [pieceId(b.name), b.point.replace(/\*\*/g, '')]));
assert.deepEqual(Object.keys(STORIES), Object.keys(stories), 'a heading for each story, in the same order');
const figures = (text) => text.match(/\d+(?:[.–]\d+)*(?:s|%|\+(?: APIs)?)?/g) ?? [];
for (const [id, { figure, sides = [], title }] of Object.entries(STORIES)) {
  const said = [figure ?? '', ...sides.map(([, , value]) => value), title].flatMap(figures).filter((f) => f !== '3.12');
  assert.ok(said.length, `${id}: its heading has a figure`);
  for (const one of said) assert.ok(stories[id].includes(one), `${id}: "${one}" is in the story`);
}
assert.ok(stories['migration-in-stages'].includes('Python 3.12') && stories['migration-in-stages'].includes('no production rollback'));
// The words beside his name: his own byline first, and neither a rank nor a tool (Arihant, Dec 31).
assert.equal(`senior ${KEYWORDS[0]}`.toLowerCase(), byline.split(' · ')[0].toLowerCase(), 'the first keyword is his byline, without the rank');
for (const word of KEYWORDS) { assert.ok(!/senior/i.test(word), `"${word}" names no rank`); for (const { name } of tools) assert.ok(!word.includes(name), `"${word}" names no tool`); }

console.log(`look checks: ok (${pairs} colour pairs, weakest ${weakest[0].toFixed(2)}:1, ${weakest[1]}; ${new Set(files).size} pictures; ${all.length} addresses)`);
