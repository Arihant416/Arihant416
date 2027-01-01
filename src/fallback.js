// The text page a visitor gets without JavaScript (and what any reader that doesn't run scripts
// reads): written into each route's HTML inside <noscript> at build time (vite.config.mjs), so
// it never shows, and never runs, when the app does.
// Every word comes from src/data, the same modules the app renders; nothing is retyped here
// but section names. tools/checks/fallback.mjs builds both routes from index.html and checks
// them.
import { workExperience, projects } from './data/experience.js';
import { testimonials } from './data/testimonials.js';
import { toolsLine } from './data/skills.js';
import { pieceId, roleId } from './components/pieces.js';
import { byline, headline, lede, status } from './data/hero.js';
import { CONTACT_DEK, CONTACT_TITLE, OFF_THE_CLOCK, PLACE, RESUME, SOCIALS } from './data/contact.js';
import { favorites, filmNotes, nowNotes, watchArchive } from './data/beyondWork.js';

const esc = (value) => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Data marks key figures as **text** (Experience renders them bold).
const rich = (value) => esc(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const out = (href, label) => `<a href="${esc(href)}" rel="noopener noreferrer">${esc(label)}</a>`;
const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);
// As components/text.jsx (not imported: it pulls in React): an outcome is a string or { text, more }.
const outcomeText = (outcome) => (typeof outcome === 'string' ? outcome : outcome.text);

const role = (r) => {
  const lines = [
    // Everything the role shows, its "More from this role" included, in the page's order.
    // A built piece keeps the app's anchor (#shared-egress-framework and the rest).
    // A piece's detail (its "How" in the app) follows its point in the same item.
    ...(r.built ?? []).filter((item) => item.point).map((item) => ({ id: pieceId(item.name), text: item.point, detail: item.detail })),
    ...(r.outcomes ?? []).filter((item) => !item.more).map(outcomeText),
    ...(r.built ?? []).filter((item) => !item.point).map((item) => sentence(item.text)),
    ...(r.outcomes ?? []).filter((item) => item.more).map(outcomeText),
  ].map((line) => (typeof line === 'string' ? { text: line } : line));
  const promoted = r.promotedFrom ? `, promoted from ${esc(r.promotedFrom)}` : '';
  // Old anchors (role.aliases) sit in the title, so old links land here without JavaScript too.
  const aliases = (r.aliases ?? []).map((alias) => `<span id="${esc(alias)}"></span>`).join('');
  return `<li id="${roleId(r.title)}"><h4>${aliases}${esc(r.title)}</h4><p class="nojs-meta">${esc(r.date)} · ${esc(r.org ?? r.location)}${promoted}</p>`
    + `<p>${esc(r.summary)}</p>${lines.length ? `<ul>${lines.map(({ id, text, detail }) => `<li${id ? ` id="${id}"` : ''}>${rich(text)}${detail ? ` ${rich(detail)}` : ''}</li>`).join('')}</ul>` : ''}</li>`;
};

const elsewhere = [...SOCIALS, { label: 'Resume', href: RESUME }]
  .map(({ label, href }) => `<li>${out(href, label)}</li>`).join('');

// Both routes end on the same footer, as in the app (site/Footer.jsx).
const foot = `<footer>
<h2 id="contact">${esc(CONTACT_TITLE)}</h2>
<p>${esc(CONTACT_DEK)}</p>
<ul class="nojs-links">${elsewhere}</ul>
<p class="nojs-meta">${esc(PLACE.city)}, ${esc(PLACE.country)}. &copy; Arihant Jain</p>
</footer>`;

const home = () => `
<p class="nojs-note">A text version of the page. Turn on JavaScript for the full one.</p>
<header><p class="nojs-name">Arihant Jain</p><p>${esc(byline)}</p></header>
<main>
<p><a href="#contact">${esc(status)}</a></p>
<h1>${esc(headline)}</h1>
<p class="nojs-lede">${esc(lede)}</p>
<h2 id="experience">Experience</h2>
<ol class="nojs-list">${workExperience.map((e) => `<li><h3>${esc(e.company)}</h3><p class="nojs-meta">${esc(e.date)}</p><ol class="nojs-list">${e.roles.map(role).join('')}</ol></li>`).join('')}</ol>
<h2 id="projects">Projects</h2>
<ul class="nojs-list">${projects.map((p) => `<li><h3>${out(p.url, p.name)}</h3><p>${esc(p.problem)}</p><p>${esc(p.solution)}</p>${p.tested ? `<p>${esc(p.tested)}</p>` : ''}</li>`).join('')}</ul>
<h2 id="skills">What I work with</h2><p>${esc(toolsLine)}</p>
<h2 id="recommendations">Recommendations</h2>
<ul class="nojs-list">${testimonials.map((t) => `<li><blockquote><p>“${esc(t.quote)}”</p></blockquote><p class="nojs-meta">${out(t.linkedin, t.name)} · ${esc(t.relation)}</p></li>`).join('')}</ul>
<p>Off the clock: ${esc(OFF_THE_CLOCK)} <a href="/beyond-work">Beyond work</a></p>
</main>
${foot}`;

const beyondWork = () => `
<p class="nojs-note">A text version of the page. Turn on JavaScript for the full one.</p>
<header><p class="nojs-name"><a href="/">Arihant Jain</a></p></header>
<main>
<h1>Beyond work</h1>
<ul class="nojs-list">${favorites.map((f) => `<li><h2>${esc(f.title)}</h2><p class="nojs-meta">${esc(f.signal)}</p><p>${esc(f.note)}</p></li>`).join('')}</ul>
<h2 id="watchlist">The wider shelf</h2>
<p>${watchArchive.map(({ title }) => esc(title)).join(' · ')}</p>
<h2>Films I go back to</h2>
<ul class="nojs-list">${filmNotes.map((f) => `<li><h3>${esc(f.title)}</h3><p class="nojs-meta">${esc(f.films)}</p><p>${esc(f.note)}</p></li>`).join('')}</ul>
<h2 id="off-screen">Right now</h2>
<ul class="nojs-list">${nowNotes.map((n) => `<li><h3>${esc(n.label)}: ${esc(n.title)}</h3><p>${esc(n.note)}</p></li>`).join('')}</ul>
<p><a href="/">Back to the portfolio</a></p>
</main>
${foot}`;

const notFound = () => `
<header><p class="nojs-name"><a href="/">Arihant Jain</a></p></header>
<main>
<h1>This page isn't here.</h1>
<p>The link may be old, or the address mistyped.</p>
<ul class="nojs-links"><li><a href="/">Portfolio</a></li><li><a href="/beyond-work">Beyond work</a></li></ul>
</main>`;

const BODIES = { '/': home, '/beyond-work': beyondWork, '/404': notFound };

export const fallbackBody = (path) => `<div class="nojs">${(BODIES[path] ?? home)()}\n</div>`;

// Day by default (index.css); night when the system asks for it (no script sets data-theme).
// Selectors are .nojs-scoped so nothing here touches the app.
export const FALLBACK_STYLE = `<style>
@media (prefers-color-scheme: dark) { html:not([data-theme]) { --bg: #07131f; --rule: #22394d; --text: #e9eff4; --dim: #c0cdd8; --muted: #93a7b8; --accent: #f2c668; } }
html:not([data-theme]) body { background: var(--bg); color: var(--text); }
.nojs { box-sizing: border-box; width: min(100%, 76rem); margin: 0 auto; padding: clamp(1.5rem, 5vw, 4rem) clamp(1.25rem, 5vw, 3rem) 4rem; font: 1rem/1.6 var(--font-sans); color: var(--dim); }
.nojs h1, .nojs h2, .nojs h3, .nojs h4 { font-family: var(--font-wide); font-stretch: 125%; color: var(--text); font-weight: 500; line-height: 1.2; margin: 2.5rem 0 .5rem; }
.nojs h1 { font-size: clamp(1.75rem, 1.336rem + 1.768vw, 2.75rem); max-width: 24ch; margin-top: 1rem; }
.nojs h2 { font-size: 1.5rem; border-top: 1px solid var(--rule); padding-top: 2rem; margin-top: 3.5rem; }
.nojs h3 { font-size: 1.15rem; margin-top: 1.5rem; }
.nojs h4 { font-size: 1rem; font-family: var(--font-sans); font-stretch: 100%; font-weight: 600; margin-top: 1.25rem; }
.nojs p, .nojs blockquote { margin: .35rem 0; max-width: 68ch; }
.nojs a { color: var(--accent); }
.nojs strong, .nojs dt { color: var(--text); font-weight: 600; }
.nojs-name { font-family: var(--font-wide); font-stretch: 125%; font-weight: 520; font-size: 1.5rem; color: var(--text); margin: 0; }
.nojs-name a { color: inherit; text-decoration: none; }
.nojs-note, .nojs-meta { font-size: .875rem; color: var(--muted); }
.nojs-lede { font-size: 1.125rem; }
.nojs-list, .nojs-links { list-style: none; padding: 0; margin: 0; }
.nojs-list ul { padding-left: 1.1rem; max-width: 68ch; }
.nojs-links { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin: .5rem 0; }
.nojs-facts, .nojs-skills { display: grid; gap: 1rem 2rem; margin: 1.5rem 0 0; }
.nojs-facts { grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); }
.nojs-facts dt { font-size: 1.5rem; }
.nojs dd { margin: 0; }
.nojs blockquote { margin-left: 0; }
</style>`;

// index.html's body holds <noscript id="nojs">; only that one is replaced, so writing a second
// route from the built home page swaps its text page and adds the style once.
const BODY = /<noscript id="nojs">[\s\S]*?<\/noscript>/;
const STYLE = `<noscript>${FALLBACK_STYLE}</noscript>`;

// One route's text page written into an HTML document: the body's <noscript> holds the page,
// and a <noscript> style goes at the end of <head>.
export function withFallback(html, path) {
  if (!BODY.test(html)) throw new Error('fallback: <noscript id="nojs"> not found in index.html');
  const out = html.replace(BODY, () => `<noscript id="nojs">${fallbackBody(path)}</noscript>`);
  return out.includes(STYLE) ? out : out.replace('</head>', () => `\t${STYLE}\n\t</head>`);
}
