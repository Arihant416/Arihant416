// The pages of each route, in order: which scene stands on each, on what paper, and how the page
// comes in. Plain data (no React, no DOM), read by the site and by tools/checks.
//
// id      the section's anchor; `also`: old anchors that still land there
// day     with the lights on: paper, ink, the colour of the display type, and of the shade in the
//         corners; night: paper and ink with the lights off
// wipe    how the paper comes in (stage/wipes.js); way: how the blocks get there (stage/moves.js)
// wide    where the blocks may stand on a wide screen (left, top, right, bottom as shares)
// lit     how much sunlight falls on the day paper (0.6 unless said; far less where the ink is white)
// clear   keep the blocks off the words: 'left' of them, or 'below' (they stand above the words)
// By day the papers are sunlit: ivory, and pale tints of it that each lean towards their own blocks.
// One ink for reading everywhere; the page's own colour is kept for the display type and for the
// corners the sun doesn't reach. By night the moon is up: deep, cool rooms, and the type lights up.
const INK = '#1B1A33';
const IVORY = [['#F7EEDF', INK, INK, '#E8935F'], ['#15162E', '#E6E5FA']];
const COBALT = [['#2443C6', '#F4F6FF'], ['#0B1550', '#E4EAFF']];
const STRAW = [['#F6EBCD', INK, '#2443C6', '#E8A13F'], ['#251C49', '#FFE6A8']];
const MIST = [['#D9EBFA', INK, '#2443C6', '#6C93F0'], ['#0C1D44', '#CFE0FF']];
const LILAC = [['#EBE3F8', INK, '#3F1FB0', '#A277EA'], ['#1D1148', '#DDD2FF']];
const BLUSH = [['#FDE0E1', INK, '#B8113F', '#EE6C84'], ['#3A0C27', '#FFCAD8']];
const SAGE = [['#DAF1E1', INK, '#0B5F4E', '#54B58F'], ['#06302C', '#B5EBDD']];
const PEACH = [['#FFE4D0', INK, '#2443C6', '#EE8457'], ['#331636', '#FFD3B0']];
const MIDNIGHT = [['#17153A', '#EDEBFF'], ['#0E0C27', '#EDEBFF']];
const CREAM = [['#F4EEE0', INK, INK, '#E8A05F'], ['#1A1926', '#EFEBE2']];
const FOG = [['#E4EAF7', INK, '#2443C6', '#7F8FEA'], ['#101A39', '#DFE6F8']];
const PERSIMMON = [['#FA8761', '#33101A', '#33101A', '#E0412F'], ['#47101F', '#FFB9AA']];

const page = (id, scene, [day, night], rest) => ({ id, scene, day, night, wipe: 'up', way: 'hop', ...rest });

export const HOME = [
  page('top', 'name', IVORY, { wide: [0.07, 0.2, 0.93, 0.74], lens: 1.15, name: ['#2443C6', '#8FA6FF'], tallRoom: (q) => [0.07, 0.24, 0.96, Math.min(0.62, q[3])] }),
  page('intro', 'home', COBALT, { lit: 0.06, way: 'run', wipe: 'iris', iris: (s, tall) => { const r = s.f.path(tall).at(-1); return [r[0], 0.7, r[1]]; }, wide: [0.03, 0.12, 0.97, 0.62], clear: 'below', lens: 0.5 }),
  page('experience', 'months', STRAW, { also: ['role-senior-software-engineer', 'role-software-engineer-i', 'platform'], wipe: 'steps', way: 'hop', wide: [0.38, 0.27, 0.962, 1], clear: 'left' }),
  page('faster-identity-checks', 'faster', MIST, { wipe: 'bars', way: 'tumble', wide: [0.33, 0.36, 0.965, 0.97], clear: 'left' }),
  page('shared-egress-framework', 'steady', LILAC, { also: ['health-aware-routing'], wipe: 'slant', way: 'swirl', wide: [0.33, 0.27, 0.962, 0.985], clear: 'left' }),
  page('migration-in-stages', 'moved', BLUSH, { also: ['deployment-pipeline'], wipe: 'up', way: 'lift', wide: [0.42, 0.3, 0.962, 0.97], clear: 'left' }),
  page('shared-utilities', 'shared', SAGE, { also: ['session-library'], wipe: 'iris', iris: () => [0, 0, 0], way: 'swirl', wide: [0.4, 0.24, 1.04, 1.06], clear: 'left' }),
  page('intimetec', 'before', PEACH, { also: ['role-software-engineer'], wipe: 'left', way: 'tumble', wide: [0.5, 0.15, 0.975, 0.96], clear: 'left' }),
  page('projects', 'exact', MIDNIGHT, { wipe: 'close', way: 'burst', dark: 1, wide: [0.32, 0.36, 0.962, 0.985], clear: 'left' }),
  page('quota', 'gate', MIDNIGHT, { wipe: 'open', way: 'slide', dark: 1, wide: [0.4, 0.2, 0.962, 0.97], clear: 'left' }),
  page('skills', 'keys', CREAM, { wipe: 'bars', way: 'sink', wide: [0.13, 0.19, 0.962, 0.985] }),
  page('recommendations', 'people', FOG, { wipe: 'slant', way: 'swirl', wide: [0.045, 0.22, 0.4, 0.92] }),
  page('off-the-clock', 'off', PERSIMMON, { wipe: 'iris', iris: () => [0, 3, 0], way: 'swirl', wide: [0.46, 0.15, 0.94, 0.93] }),
  page('contact', 'contact', COBALT, { lit: 0.06, wipe: 'up', way: 'unroll', wide: [0.36, 0.17, 0.962, 0.97], clear: 'left' }),
];

// How the paper is lit by day: sunlight where the blocks stand, the page's own shade in the corners.
// The bold papers (white ink) only glow a little. rim: the strip that runs ahead of the sheet as it
// comes in. blocks.css draws all of it; tools/checks/pages.mjs reads it.
export const lighting = ({ day, lit = 0.6, dark }) => {
  if (dark) return { lit: 0.14, glow: '#6F7CFF', deep: 0.22, shade: '#000000', rim: '#6F7CFF' };
  if (lit < 0.2) return { lit, glow: '#FFFFFF', deep: 0.18, shade: '#0A0F4A', rim: '#FFA9C0' };
  const own = day[3] ?? '#E8935F';
  return { lit, glow: '#FFFDF8', deep: 0.16, shade: own, rim: own };
};
const rest = (share) => `${Math.round(100 - share * 100)}%`;
// tone: the colour of the display type and of the words on the floor (the ink, unless said)
export const shade = (pg) => {
  const { day, night } = pg, light = lighting(pg);
  return { '--day-bg': day[0], '--day-ink': day[1], '--day-tone': day[2] ?? day[1], '--night-bg': night[0], '--night-ink': night[1], '--night-tone': night[2] ?? night[1], '--lit': rest(light.lit), '--glow': light.glow, '--deep': rest(light.deep), '--shade': light.shade, '--rim': light.rim };
};
