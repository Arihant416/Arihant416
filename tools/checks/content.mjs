// Plain-Node regression checks (no dependencies): `npm run check`.
import assert from 'node:assert/strict';
import { hashTarget } from '../../src/lib/hashTarget.js';
import { workExperience } from '../../src/data/experience.js';

// 1. Fragments: a malformed escape must not throw (it used to blank the page).
assert.equal(hashTarget('#%'), '');
assert.equal(hashTarget('#%E0%A4%A'), '');
assert.equal(hashTarget(''), '');
assert.equal(hashTarget('#'), '');
assert.equal(hashTarget(undefined), '');
assert.equal(hashTarget('#health-aware-routing'), 'health-aware-routing');
assert.equal(hashTarget('#experience'), 'experience');
assert.equal(hashTarget('#caf%C3%A9'), 'café');

// 2. The routing ranges the chart and map draw from match the copy beside them.
const routing = workExperience
  .flatMap((employer) => employer.roles)
  .flatMap((role) => role.built ?? [])
  .find((item) => item.name === 'health-aware routing');
assert.ok(routing, 'the health-aware routing item exists');
const pct = ([low, high]) => `${low}–${high}%`;
assert.equal(routing.stat.value, pct(routing.range.after), 'stat.value matches range.after');
assert.ok(routing.stat.label.includes(pct(routing.range.before)), 'stat.label mentions range.before');

console.log('content checks: ok');
