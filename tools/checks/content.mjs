// Plain-Node regression checks (no dependencies): `npm run check`.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { workExperience } from '../../src/data/experience.js';
import { tools } from '../../src/data/skills.js';
import { testimonials } from '../../src/data/testimonials.js';
import { SKILL_GROUPS } from '../../src/components/skillGroups.js';
import { pieceId, roleId } from '../../src/components/pieces.js';

const roles = workExperience.flatMap((employer) => employer.roles);
const built = roles.flatMap((role) => role.built ?? []);

// Experience: the shared pieces at Perfios lead its role, one tight line each, with the figure
// each moved in bold.
const dataText = JSON.stringify(workExperience);
const pieces = built.filter((item) => item.point);
assert.equal(pieces.length, 4, 'four shared pieces lead the Perfios role');
for (const item of pieces) {
  assert.ok(item.point.length <= 150, `${item.name}: one tight line (${item.point.length} chars)`);
  assert.ok(/\*\*.+?\*\*/.test(item.point), `${item.name}: its figure is marked bold`);
}

// Skills: four rows; every tool (all 23) sits in exactly one row, so no skill is lost, and each
// row links to an id the page renders (a shared piece's line or a role).
assert.equal(SKILL_GROUPS.length, 4, 'four skill rows');
const grouped = SKILL_GROUPS.flatMap((group) => group.tools);
assert.deepEqual([...grouped].sort(), tools.map((tool) => tool.name).sort(), 'skill rows hold every tool, once each');
for (const group of SKILL_GROUPS) {
  for (const n of group.where.match(/\d[\d,.]*/g) ?? []) {
    assert.ok(dataText.includes(n), `skill row "${group.label}": link number ${n} is in the data`);
  }
}
const ids = new Set([
  ...pieces.map((item) => pieceId(item.name)),
  ...roles.map((role) => roleId(role.title)),
  'health-aware-routing',
]);
for (const group of SKILL_GROUPS) {
  assert.ok(ids.has(group.href.slice(1)), `skill group "${group.label}" links to a rendered id (${group.href})`);
}

// Recommendations: an excerpt, where present, is an exact substring of its verbatim quote.
for (const item of testimonials) {
  assert.ok(item.quote && item.name && item.relation && item.linkedin, `${item.name}: quote, name, relation, link`);
  if (item.excerpt) assert.ok(item.quote.includes(item.excerpt), `${item.name}: excerpt is a substring of the quote`);
}

// Never-publish list (portfolio rules): none of these may appear in what ships.
const BANNED = [
  /\b21%/, /12[-–]20 manual/i, /\bdrills?\b/i, /own(ed|s)? DR\b/, /P99 40s/i, /40s\s*(→|->)\s*6s/,
  /1M\+ daily/i, /\bKafka\b/, /PostgreSQL/i, /Kubernetes/i, /\bEKS\b/, /\b10K\b/, /10,000/, /scrap(ing|er)/i,
  /\bcrawl(er|ing)\b/i, /\bWAF\b/, /anti-bot/i, /\$\d+K/, /\bprox(y|ies)\b/i,
  // The fleet is "200+" everywhere (Arihant, Dec 12; Astra P1-02); employers' cities stay off
  // the page (New Delhi as where he is now, in the footer and byline, stays).
  /\b(?:260|245)\s*(?:\*\*)?\s*(?:APIs|containerized)/i, /\b(?:Mumbai|Jaipur)\b/,
];
const files = [];
const walk = (dir) => readdirSync(dir).forEach((name) => {
  const path = join(dir, name);
  if (statSync(path).isDirectory()) walk(path);
  else if (/\.(jsx?|css|html|md)$/.test(name)) files.push(path);
});
walk('src');
files.push('index.html', 'README.md', 'tools/og/index.html');
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const pattern of BANNED) assert.ok(!pattern.test(text), `${file} contains a never-publish term (${pattern})`);
}

console.log(`content checks: ok (${SKILL_GROUPS.length} skill groups, ${testimonials.length} quotes, ${files.length} files scanned)`);
