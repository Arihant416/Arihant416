// The Projects console (src/components/quotaSim.js): press sequences, each with the
// decisions, usage and history it must end on. Plain Node, no dependencies.
import assert from 'node:assert/strict';
import { BATCH, HISTORY, LIMIT, decide, describe, initial, retry } from '../../src/components/quotaSim.js';

const press = { send: (s) => decide(s, 1), batch: (s) => decide(s, BATCH), retry, reset: () => initial };
const run = (keys) => keys.reduce((s, k) => press[k](s), initial);
const results = (s) => s.log.map((e) => e.result).reverse();

assert.equal(LIMIT, 3);
assert.equal(BATCH, 2);

const sequences = [
  ['three sends fill the limit', ['send', 'send', 'send'],
    { usage: 3, results: ['ALLOW', 'ALLOW', 'ALLOW'], tone: 'ok' }],
  ['a fourth send is denied and charges nothing', ['send', 'send', 'send', 'send'],
    { usage: 3, results: ['ALLOW', 'ALLOW', 'ALLOW', 'DENY'], tone: 'bad' }],
  ['retry before any send is a message, not a decision', ['retry'],
    { usage: 0, results: [], tone: 'idle', text: /Nothing to retry yet/ }],
  ['a retry replays the saved ALLOW and charges once', ['send', 'retry', 'retry'],
    { usage: 1, results: ['ALLOW', 'REPLAY ALLOW', 'REPLAY ALLOW'], tone: 'neutral' }],
  ['a retry after a deny replays the DENY', ['send', 'send', 'send', 'send', 'retry'],
    { usage: 3, results: ['ALLOW', 'ALLOW', 'DENY', 'REPLAY DENY'], tone: 'neutral' }],
  ['batch fits exactly', ['send', 'batch'],
    { usage: 3, results: ['ALLOW', 'ALLOW'], tone: 'ok' }],
  ['batch rejected whole with one unit left', ['batch', 'batch'],
    { usage: 2, results: ['ALLOW', 'DENY'], tone: 'bad', text: /all-or-nothing/ }],
  ['retrying either batch costs nothing', ['batch', 'retry', 'batch', 'retry'],
    { usage: 2, results: ['ALLOW', 'REPLAY ALLOW', 'DENY', 'REPLAY DENY'], tone: 'neutral' }],
  ['a rejected batch leaves room for a single', ['batch', 'batch', 'send'],
    { usage: 3, results: ['ALLOW', 'DENY', 'ALLOW'], tone: 'ok' }],
  ['reset clears usage and history', ['send', 'batch', 'retry', 'reset'],
    { usage: 0, results: [], tone: 'idle', text: /^Ready/ }],
];

for (const [name, keys, want] of sequences) {
  const s = run(keys);
  const got = results(s);
  assert.equal(s.usage, want.usage, `${name}: usage`);
  assert.deepEqual(got, want.results.slice(-HISTORY), `${name}: history`);
  const { tone, text } = describe(s);
  assert.equal(tone, want.tone, `${name}: status tone`);
  if (want.text) assert.match(text, want.text, `${name}: status text`);
  // The status line stays short enough for two lines in a phone's console (~46 code chars a line).
  assert.ok(text.length <= 84, `${name}: status line is ${text.length} chars`);
}

// The history never holds more than HISTORY rows, however long you press.
assert.equal(run(Array(12).fill('send')).log.length, HISTORY);

console.log(`quota checks: ok (${sequences.length} sequences)`);
