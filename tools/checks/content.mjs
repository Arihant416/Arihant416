// Plain-Node regression checks (no dependencies): `npm run check`.
import assert from 'node:assert/strict';
import { workExperience } from '../../src/data/experience.js';

// The routing ranges the opening's chart draws from match the copy beside them.
const routing = workExperience
  .flatMap((employer) => employer.roles)
  .flatMap((role) => role.built ?? [])
  .find((item) => item.name === 'health-aware routing');
assert.ok(routing, 'the health-aware routing item exists');
const pct = ([low, high]) => `${low}–${high}%`;
assert.equal(routing.stat.value, pct(routing.range.after), 'stat.value matches range.after');
assert.ok(routing.stat.label.includes(pct(routing.range.before)), 'stat.label mentions range.before');

console.log('content checks: ok');
