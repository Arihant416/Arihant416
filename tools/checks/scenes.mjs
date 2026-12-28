// The scenes, counted. On the work and project pages a block stands for something: these checks
// hold what is standing there against the figures in src/data, so neither can drift alone.
// They also run every scene for a while and look for a block that has gone missing.
import assert from 'node:assert/strict';
import { EX, M, N, ST, away, put, turn, UP, rot } from '../../src/stage/cast.js';
import { PINK, S, career } from '../../src/stage/scenes.js';
import { scenes as beyond } from '../../src/stage/beyond.js';
import { workExperience, projects } from '../../src/data/experience.js';
import { tools } from '../../src/data/skills.js';
import { watchArchive, favorites } from '../../src/data/beyondWork.js';
import { lede } from '../../src/data/hero.js';

const senior = workExperience[0].roles[0], story = Object.fromEntries(senior.built.map((b) => [b.name, b.point]));
const here = (b) => b && b.h[0] > 0.01;
const count = (list, fn) => list.filter((b) => here(b) && fn(b)).length;

for (const tall of [false, true]) {
  const shape = tall ? 'tall' : 'wide', make = (id) => S[id].make(tall);

  // home: 40 pink dominoes for the 40+ APIs he owns
  assert.ok(lede.includes('own 40+ '), 'the lede says 40+');
  assert.equal(count(make('home'), (b) => b.c === PINK), 40, `${shape}: 40 pink dominoes`);

  // faster: a column is 0.05 s
  assert.ok(story['faster identity checks'].includes('**2.2s to 1.45s**'));
  const walls = make('faster').filter(here), front = new Set(walls.filter((b) => b.p[2] > 0).map((b) => b.p[0].toFixed(2))), back = new Set(walls.filter((b) => b.p[2] < 0).map((b) => b.p[0].toFixed(2)));
  assert.equal((back.size * S.faster.tick).toFixed(2), '2.20', `${shape}: the wall before is 2.2 s long`);
  assert.equal((front.size * S.faster.tick).toFixed(2), '1.45', `${shape}: the wall after is 1.45 s long`);

  // steadier: two trays of 100, 60-70 and 90-95 standing
  assert.ok(story['shared egress framework'].includes('60–70% to **90–95%**'));
  const trays = make('steady').slice(0, 200);
  [[60, 70], [90, 95]].forEach(([lo, hi], t) => {
    const tray = trays.slice(t * 100, t * 100 + 100), up = tray.filter((b) => b.c !== '#FFFFFF');
    assert.equal(up.filter((b) => b.c === '#3A1FA0').length, lo, `${shape}: tray ${t + 1} has ${lo} dark blocks standing`);
    assert.equal(up.length, hi, `${shape}: tray ${t + 1} has ${hi} standing in all`);
  });

  // moved: one block an API
  assert.ok(story['migration in stages'].includes('**240+ APIs**'));
  const crates = make('moved');
  assert.equal(count(crates.slice(0, N), () => true), 240, `${shape}: 240 blocks in the crates`);
  assert.equal(new Set(crates.slice(0, N).map((b) => `${Math.sign(b.p[0])}${Math.sign(b.p[2])}`)).size, 4, `${shape}: in four crates`);

  // shared: 200 APIs round a core of three tiers
  assert.ok(story['shared-utilities'].includes('**200+ APIs**'));
  const rings = make('shared');
  assert.equal(count(rings, (b) => Math.hypot(b.p[0], b.p[2]) > 3), 200, `${shape}: 200 round the core`);
  assert.equal(S.shared.tiers.length, 3, 'three tiers');

  // the recorded test: a block is five requests
  const run = make('exact'), five = 5, [metric] = projects[0].metrics.filter((m) => m.label === 'granted / denied');
  assert.equal(`${count(run.slice(0, 200), (b) => b.p[0] < 0) * five} / ${count(run.slice(0, 200), (b) => b.p[0] > 0) * five}`, metric.value, `${shape}: granted and denied`);
  assert.equal(200 * five, Number(projects[0].metrics[0].value.replace(',', '')), 'a thousand requests in all');

  // InTimeTec: three modules, then six more
  const outcome = workExperience[1].roles[0].outcomes[0];
  assert.ok(/three Angular modules.*six more/.test(outcome));
  assert.equal(count(make('before').slice(0, N), () => true) / 24, 9, `${shape}: nine screens of 24 tiles`);
  assert.equal(count(S.before.make(tall).slice(0, N), (b) => ['#2443C6', PINK].includes(b.c)) / 24, 3, `${shape}: three of them first`);

  // what he works with: a big key a tool
  assert.equal(S.keys.make(tall).length - N - 1, tools.length, `${shape}: a key for each tool`);
  assert.equal(count(S.keys.make(tall).slice(0, N), () => true), 240, `${shape}: 240 small keys`);

  // the calendar: a column a month, a step up a promotion
  const at = new Date(2026, 11, 28), months = career(at);
  assert.equal(months.length, 70, 'March 2021 to December 2026 is 70 months');
  assert.deepEqual([...new Set(months.map((m) => `${m.firm}${m.high}`))], ['itt1', 'itt2', 'per2', 'per3'], 'two employers, a promotion at each');
  const date = (r) => r.date.split(' – ')[0];
  assert.deepEqual([date(workExperience[1]), date(workExperience[1].roles[0]), date(workExperience[0]), date(senior)], ['Mar 2021', 'Aug 2021', 'Oct 2022', 'Apr 2024'], 'the calendar starts each stretch when experience.js does');

  // the shelf: a board a title
  assert.equal(beyond.shelf.titles, watchArchive.length, 'a board for each title');
  assert.equal(favorites.length - 3, 4, 'four posters on the turntable');
}
// ten more years of months still fit on the page
const far = career(new Date(2036, 0, 1));
assert.ok(far.length > 170);

// Every scene, for ten seconds, on both shapes of screen.
let ran = 0;
for (const [id, scene] of Object.entries({ ...S, ...beyond })) {
  for (const tall of [false, true]) {
    const list = scene.make(tall), d0 = new Float32Array(M * ST);
    assert.ok(list.length <= M && list.slice(0, N).filter(Boolean).length === N, `${id}: ${N} blocks and at most ${EX} spare parts (${list.length})`);
    for (let i = 0; i < M; i++) put(d0, i, list[i] || away(0, 0, '#000000'));
    const x = { d: d0.slice(), d0, dt: 1 / 60, calm: false, tall, say() {}, replay() {} };
    const sane = (when) => { for (let i = 0; i < M; i++) { const k = i * ST; for (let j = 0; j < ST; j++) assert.ok(Number.isFinite(x.d[k + j]), `${id} (${when}): block ${i} is somewhere`); assert.ok(Math.abs(x.d[k]) < 40 && Math.abs(x.d[k + 1]) < 40 && Math.abs(x.d[k + 2]) < 40, `${id} (${when}): block ${i} is on the set`); assert.ok(Math.abs(Math.hypot(...x.d.slice(k + 4, k + 8)) - 1) < 0.02, `${id} (${when}): block ${i} is turned, not bent`); } };
    sane('at rest');
    if (scene.act) {
      for (let t = 0; t < 10; t += 1 / 60) { const busy = scene.act(null, t, x); if (t < 0.02 || Math.abs((t * 4) % 1) < 0.02) sane(`${t.toFixed(1)} s`); if (!busy && !scene.idle && t > 6) break; }
      sane('10 s');
      // (the gate waits for a visitor; on a tall screen the shelf starts at its left end)
      if (!scene.idle && id !== 'gate' && !(id === 'shelf' && tall)) for (let i = 0; i < N * ST; i++) assert.ok(Math.abs(x.d[i] - d0[i]) < 0.02, `${id}: block ${Math.floor(i / ST)} comes back to rest`);
      const y = { ...x, d: d0.slice(), dt: 0, calm: true };
      scene.act(null, 99, y); // reduced motion draws this one picture
      for (const v of y.d) assert.ok(Number.isFinite(v), `${id}: a still picture`);
    }
    for (const t of Object.values(scene.tags?.(tall) || {})) assert.ok([...t.o, ...(t.u || []), ...(t.v || [])].every(Number.isFinite) && (t.h || t.width || t.o), `${id}: words have a place`);
    ran += 1;
  }
}

// The run on the landing page stops at the name: the last domino's top rests on the last letter.
for (const tall of [false, true]) {
  const last = S.name.make(tall)[N - 1], n = S.name.letters(tall).at(-1), top = rot(last.q, [last.h[0], last.h[1], 0]);
  assert.ok(Math.abs(last.p[0] + top[0] - n.right) < 0.45, `${tall ? 'tall' : 'wide'}: the last domino leans on the last letter`);
}
assert.deepEqual(turn(UP, 0), [0, 0, 0, 1]);

console.log(`scene checks: ok (${ran} runs of ${Object.keys({ ...S, ...beyond }).length} scenes)`);
