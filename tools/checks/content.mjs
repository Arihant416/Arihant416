// Plain-Node regression checks (no dependencies): `npm run check`.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { workExperience } from '../../src/data/experience.js';
import { tools, toolsLine } from '../../src/data/skills.js';
import { testimonials } from '../../src/data/testimonials.js';
import { RESUME } from '../../src/data/contact.js';

assert.equal(RESUME, 'https://arihant416.github.io/resume/index.pdf');
assert.equal(testimonials[0].name, 'Shantanu Sharma', 'Shantanu leads the recommendations');

const roles = workExperience.flatMap((employer) => employer.roles);
const built = roles.flatMap((role) => role.built ?? []);

// Experience: the shared pieces at Perfios lead its role, one tight line each, with the figure
// each moved in bold.
const dataText = JSON.stringify(workExperience);
const pieces = built.filter((item) => item.point);
assert.equal(pieces.length, 4, 'four shared pieces lead the Perfios role');
assert.ok(pieces.every((item) => item.how?.trim()), 'every story has a disclosure label');
assert.equal(new Set(pieces.map((item) => item.how)).size, pieces.length, 'distinct disclosure labels');
assert.equal(new Set(pieces.map((item) => item.name)).size, pieces.length, 'piece names are distinct');
for (const item of pieces) {
  assert.ok(item.point.length <= 150, `${item.name}: one tight line (${item.point.length} chars)`);
  assert.ok(/\*\*.+?\*\*/.test(item.point), `${item.name}: its figure is marked bold`);
  const words = (item.detail ?? '').split(/\s+/).filter(Boolean).length;
  assert.ok(words >= 30 && words <= 70, `${item.name}: a detail of 30–70 words (${words})`);
}

// Skills: one line of eight tools (brief v3, Dec 19).
assert.equal(tools.length, 8, 'eight tools in one line');
assert.ok(readFileSync('README.md', 'utf8').includes(`\n${toolsLine}\n`), 'the README lists the same tools');
const known = JSON.parse(readFileSync('index.html', 'utf8').match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).knowsAbout;
for (const { name } of tools) assert.ok(known.includes(name), `index.html's structured data knows about ${name}`);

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
  // Retired by brief v3 (Dec 19).
  /7M\+/, /5M\+/, /99\.9/, /vendor spend/i, /full lifecycle/i, /3× throughput/, /12[-–]13 a week/,
  /took \*\*40%/, /RabbitMQ/, /Node\.js/, /MySQL/, /Prometheus/, /Grafana/, /vendor-biller/,
  /pull requests/i, /200\+ APIs migrated/,
  // No verification source named in public copy (Arihant, Dec 19).
  /PAN verification source/i, /PAN Profile/i,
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

console.log(`content checks: ok (${tools.length} tools, ${pieces.length} pieces, ${testimonials.length} quotes, ${files.length} files scanned)`);
