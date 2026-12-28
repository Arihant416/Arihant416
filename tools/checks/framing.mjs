// The camera of every page: while a scene plays, its blocks stay on the screen, clear of the bar.
// (The camera is worked out from the scene and the room its page gives it: stage/view.js.)
import assert from 'node:assert/strict';
import { HOME } from '../../src/pages.js';
import { BEYOND } from '../../src/pagesBeyond.js';
import { S } from '../../src/stage/scenes.js';
import { scenes as beyond } from '../../src/stage/beyond.js';
import { M, N, ST, away, put, rot } from '../../src/stage/cast.js';
import { boxOf, fit } from '../../src/stage/view.js';
import { camera, project } from '../../src/stage/painter.js';
import { isTall } from '../../src/lib/shape.js';

const all = { ...S, ...beyond };
// These run off the edge on purpose: the run round the name, the rings, the seats, the film strip
// and, on a phone, the shelf you swipe along. (The ball's panels are bent round it by the shader, so
// their numbers here are not where they are drawn.)
const BLEED = { name: 1, shared: 1, cinema: 1, reel: 1, off: 1, shelf: 'tall' };
// Blocks that fall in from above, and requests that arrive from the right: seconds until all are in.
const ENTRANCE = { moved: 2.6, exact: 1.8 };
const SCREENS = [[1280, 720], [1366, 657], [1536, 730], [1440, 900], [1920, 945], [2560, 1300], [3440, 1300], [1024, 768], [844, 390], [390, 844], [390, 664], [360, 640], [344, 752], [820, 1180], [720, 680]];
let seen = 0;

const PAGES = [...HOME, ...BEYOND], ACTS = PAGES.flatMap((pg) => (pg.then ? [pg, { ...pg, scene: pg.then }] : [pg])); // a page can have two scenes
for (const pg of ACTS) {
  for (const [w, h] of SCREENS) {
    const tall = isTall(w, h), f = all[pg.scene];
    let room = tall ? [0.05, 0.2, 0.95, 0.6] : pg.wide;
    if (tall && pg.tallRoom) room = pg.tallRoom(room);
    const list = f.make(tall), shot = fit(boxOf(f, tall, list), { ...f.cam, ...(tall ? f.camTall : {}) }, room, w / h), cam = camera(shot, w / h);
    assert.ok(shot.D > 4 && shot.D < 190, `${pg.id} at ${w}x${h}: the camera found its place (${shot.D.toFixed(1)})`);
    const mark = BLEED[pg.scene];
    if (mark === 1 || (mark === 'tall' && tall)) continue;
    const d0 = new Float32Array(M * ST);
    for (let i = 0; i < M; i++) put(d0, i, list[i] || away(0, 0, '#000000'));
    const x = { d: d0.slice(), d0, dt: 1 / 30, calm: false, tall, say() {}, replay() {} };
    const top = tall ? 0.05 : 0.055;
    for (let n = 0; n < 240; n++) {
      f.act?.(null, n / 30, x);
      if (n % 12 || n / 30 < (ENTRANCE[pg.scene] ?? 0)) continue;
      for (let i = 0; i < N; i++) {
        const k = i * ST, half = [x.d[k + 8], x.d[k + 9], x.d[k + 10]];
        if (half[0] < 0.01) continue;
        for (const s of [[1, 1, 1], [-1, 1, -1], [1, -1, -1], [-1, -1, 1]]) {
          const v = rot([x.d[k + 4], x.d[k + 5], x.d[k + 6], x.d[k + 7]], s.map((q, j) => q * half[j])), [X, Y] = project(cam, [x.d[k] + v[0], x.d[k + 1] + v[1], x.d[k + 2] + v[2]]);
          assert.ok(X > -0.02 && X < 1.02 && Y > top && Y < 1.02, `${pg.id} (${pg.scene}) at ${w}x${h}, ${(n / 30).toFixed(1)} s: block ${i} is at ${X.toFixed(2)}, ${Y.toFixed(2)}`);
          seen += 1;
        }
      }
    }
  }
}
console.log(`framing checks: ok (${ACTS.length} scenes on ${PAGES.length} pages, on ${SCREENS.length} screens, ${seen} corners)`);
