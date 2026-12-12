// The text page a visitor gets without JavaScript (and what any reader that doesn't run scripts
// reads): written into each route's HTML inside <noscript> at build time (vite.config.mjs), so
// it never shows, and never runs, when the app does. The Pour Drop intro is untouched.
// Every word comes from src/data, the same modules the app renders; nothing is retyped here
// but section names. tools/checks/fallback.mjs builds both routes from index.html and checks
// them.
import { workExperience, projects } from './data/experience.js';
import { testimonials } from './data/testimonials.js';
import { SKILL_GROUPS } from './components/skillGroups.js';
import { byline, facts, headline, lede, status } from './data/hero.js';
import { CONTACT_DEK, CONTACT_TITLE, EMAIL, OFF_THE_CLOCK, PLACE, RESUME, SOCIALS } from './data/contact.js';
import { favorites, filmNotes, nowNotes, watchArchive } from './data/beyondWork.js';

const esc = (value) => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Data marks key figures as **text** (Experience renders them bold).
const rich = (value) => esc(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const out = (href, label) => `<a href="${esc(href)}" rel="noopener noreferrer">${esc(label)}</a>`;
const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const roles = workExperience.flatMap((employer) => employer.roles);
const pieces = roles.find((role) => role.systemCards)?.built ?? [];
const piece = (name) => pieces.find((item) => item.name === name);

// Same order and names as Selected work (Systems.jsx: the lead plate, then the rows).
const work = ['shared egress framework', 'session library', 'deployment pipeline', 'shared-utilities']
  .map(piece).filter(Boolean).map((item) => {
    const figure = item.figure ?? item.stat;
    // As Systems.jsx: a code name stays in code, lower case.
    const title = item.name === 'deployment pipeline' ? esc('Multi-region deployments')
      : item.name === 'shared-utilities' ? `<code>${esc(item.name)}</code>` : esc(sentence(item.name));
    return `<li><h3>${title}</h3><p>${esc(item.line)}</p>${figure ? `<p><strong>${esc(figure.value)}</strong> ${esc(figure.label)}</p>` : ''}</li>`;
  }).join('');

const role = (r) => {
  const lines = [
    // The timeline's own items; a { placement: 'map' } outcome belongs to the map, as on the page.
    ...(r.systemCards ? [] : (r.built ?? []).map((item) => `${sentence(item.text)}`)),
    ...(r.outcomes ?? []).filter((item) => typeof item === 'string'),
  ];
  const promoted = r.promotedFrom ? `, promoted from ${esc(r.promotedFrom)}` : '';
  return `<li><h4>${esc(r.title)}</h4><p class="nojs-meta">${esc(r.date)} · ${esc(r.org ?? r.location)}${promoted}</p>`
    + `<p>${esc(r.summary)}</p>${lines.length ? `<ul>${lines.map((line) => `<li>${rich(line)}</li>`).join('')}</ul>` : ''}</li>`;
};

const elsewhere = [...SOCIALS, { label: 'Resume', href: RESUME }]
  .map(({ label, href }) => `<li>${out(href, label)}</li>`).join('');

const home = () => `
<p class="nojs-note">A text version of the page. Turn on JavaScript for the full one.</p>
<header><p class="nojs-name">Arihant Jain</p><p>${esc(byline)}</p></header>
<main>
<p><a href="#contact">${esc(status)}</a></p>
<h1>${esc(headline)}</h1>
<p class="nojs-lede">${esc(lede)}</p>
<dl class="nojs-facts">${facts.map(({ value, label }) => `<div><dt>${esc(value)}</dt><dd>${esc(label)}</dd></div>`).join('')}</dl>
<h2>Selected work</h2>
<ul class="nojs-list">${work}</ul>
<h2>Experience</h2>
<ol class="nojs-list">${workExperience.map((e) => `<li><h3>${esc(e.company)}</h3><p class="nojs-meta">${esc(e.date)}</p><ol class="nojs-list">${e.roles.map(role).join('')}</ol></li>`).join('')}</ol>
<h2>Projects</h2>
<ul class="nojs-list">${projects.map((p) => `<li><h3>${out(p.url, p.name)}</h3><p>${esc(p.problem)}</p><p>${esc(p.solution)}</p>${p.tested ? `<p>${esc(p.tested)}</p>` : ''}</li>`).join('')}</ul>
<h2>Skills</h2>
<dl class="nojs-skills">${SKILL_GROUPS.map((g) => `<div><dt>${esc(g.label)}</dt><dd>${g.tools.map(esc).join(', ')}</dd></div>`).join('')}</dl>
<h2>Recommendations</h2>
<ul class="nojs-list">${testimonials.map((t) => `<li><blockquote><p>“${esc(t.quote)}”</p></blockquote><p class="nojs-meta">${out(t.linkedin, t.name)} · ${esc(t.relation)}</p></li>`).join('')}</ul>
<h2 id="contact">${esc(CONTACT_TITLE)}</h2>
<p>${esc(CONTACT_DEK)}</p>
<p><a href="mailto:${esc(EMAIL)}">${esc(EMAIL)}</a> · ${esc(PLACE)}</p>
<ul class="nojs-links">${elsewhere}</ul>
<p>${esc(OFF_THE_CLOCK)} <a href="/beyond-work">Beyond work</a></p>
</main>`;

const beyondWork = () => `
<p class="nojs-note">A text version of the page. Turn on JavaScript for the full one.</p>
<header><p class="nojs-name"><a href="/">Arihant Jain</a></p></header>
<main>
<h1>Beyond work</h1>
<ul class="nojs-list">${favorites.map((f) => `<li><h2>${esc(f.title)}</h2><p class="nojs-meta">${esc(f.signal)}</p><p>${esc(f.note)}</p></li>`).join('')}</ul>
<h2>The wider shelf</h2>
<p>${watchArchive.map(({ title }) => esc(title)).join(' · ')}</p>
<h2>Films I go back to</h2>
<ul class="nojs-list">${filmNotes.map((f) => `<li><h3>${esc(f.title)}</h3><p class="nojs-meta">${esc(f.films)}</p><p>${esc(f.note)}</p></li>`).join('')}</ul>
<h2>Right now</h2>
<ul class="nojs-list">${nowNotes.map((n) => `<li><h3>${esc(n.label)}: ${esc(n.title)}</h3><p>${esc(n.note)}</p></li>`).join('')}</ul>
<p><a href="/">Back to the portfolio</a></p>
</main>`;

const notFound = () => `
<header><p class="nojs-name"><a href="/">Arihant Jain</a></p></header>
<main>
<h1>This page isn't here.</h1>
<p>The link may be old, or the address mistyped.</p>
<ul class="nojs-links"><li><a href="/">Portfolio</a></li><li><a href="/beyond-work">Beyond work</a></li></ul>
</main>`;

const BODIES = { '/': home, '/beyond-work': beyondWork, '/404': notFound };

export const fallbackBody = (path) => `<div class="nojs">${(BODIES[path] ?? home)()}\n</div>`;

// Night by default, as the app; day when the system asks for it (no script sets data-theme).
// Selectors are .nojs-scoped so nothing here touches the app.
export const FALLBACK_STYLE = `<style>
@media (prefers-color-scheme: light) { html:not([data-theme]) { --bg: #f8f7f4; --text: #181819; --dim: #3b3b3c; --muted: #565657; --line: #dddcd7; --accent: #2b4cc0; } }
html:not([data-theme]) body { background: var(--bg); color: var(--text); }
.nojs { box-sizing: border-box; width: min(100%, 76rem); margin: 0 auto; padding: clamp(1.5rem, 5vw, 4rem) clamp(1.25rem, 5vw, 3rem) 4rem; font: 1rem/1.6 var(--font-sans); color: var(--dim); }
.nojs h1, .nojs h2, .nojs h3, .nojs h4 { font-family: var(--font-serif); color: var(--text); font-weight: 500; line-height: 1.2; margin: 2.5rem 0 .5rem; }
.nojs h1 { font-size: clamp(1.75rem, 1.336rem + 1.768vw, 2.75rem); max-width: 24ch; margin-top: 1rem; }
.nojs h2 { font-size: 1.5rem; border-top: 1px solid var(--line); padding-top: 2rem; margin-top: 3.5rem; }
.nojs h3 { font-size: 1.15rem; margin-top: 1.5rem; }
.nojs h4 { font-size: 1rem; font-family: var(--font-sans); font-weight: 600; margin-top: 1.25rem; }
.nojs p, .nojs blockquote { margin: .35rem 0; max-width: 68ch; }
.nojs a { color: var(--accent); }
.nojs strong, .nojs dt { color: var(--text); font-weight: 600; }
.nojs-name { font-family: 'Space Grotesk', var(--font-sans); font-weight: 500; font-size: 1.25rem; color: var(--text); margin: 0; }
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
.nojs code { font-family: 'Geist Mono', ui-monospace, monospace; font-size: .92em; }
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
