// The pages of each route, in order: which scene stands on each, on what paper, and how the page
// comes in. Plain data (no React, no DOM), read by the site and by tools/checks.
//
// id      the section's anchor; `also`: old anchors that still land there
// day     paper and ink with the lights on; night: with the lights off
// wipe    how the paper comes in (stage/wipes.js); way: how the blocks get there (stage/moves.js)
// wide    where the blocks may stand on a wide screen (left, top, right, bottom as shares)
// lit     how much white the light adds to the day paper (0.16 unless said; less where the ink is white)
// clear   keep the blocks off the words: 'left' of them, or 'below' (they stand above the words)
const PEARL = [['#E9E7F2', '#17153A'], ['#15162E', '#E6E5FA']];
const COBALT = [['#2443C6', '#F4F6FF'], ['#0B1550', '#E4EAFF']];
const BUTTER = [['#FFDF8E', '#241B45'], ['#251C49', '#FFE6A8']];
const SKY = [['#C1D7FF', '#101F5C'], ['#0C1D44', '#CFE0FF']];
const LILAC = [['#D6C9FF', '#26105F'], ['#1D1148', '#DDD2FF']];
const ROSE = [['#FFC3D2', '#4F0C28'], ['#3A0C27', '#FFCAD8']];
const MINT = [['#A6DECF', '#083A33'], ['#06302C', '#B5EBDD']];
const APRICOT = [['#FFC79B', '#2B1E52'], ['#331636', '#FFD3B0']];
const MIDNIGHT = [['#17153A', '#EDEBFF'], ['#0E0C27', '#EDEBFF']];
const BONE = [['#EFEBE2', '#241B45'], ['#1A1926', '#EFEBE2']];
const ICE = [['#DFE6F8', '#14183A'], ['#101A39', '#DFE6F8']];
const CORAL = [['#FF9078', '#3B0D1C'], ['#47101F', '#FFB9AA']];

const page = (id, scene, [day, night], rest) => ({ id, scene, day, night, wipe: 'up', way: 'hop', ...rest });

export const HOME = [
  page('top', 'name', PEARL, { wide: [0.07, 0.2, 0.93, 0.74], lens: 1.15, name: ['#2443C6', '#8FA6FF'], tallRoom: (q) => [0.07, 0.24, 0.96, Math.min(0.62, q[3])] }),
  page('intro', 'home', COBALT, { lit: 0.06, way: 'run', wipe: 'iris', iris: (s, tall) => { const r = s.f.path(tall).at(-1); return [r[0], 0.7, r[1]]; }, wide: [0.03, 0.12, 0.97, 0.62], clear: 'below', lens: 0.5 }),
  page('experience', 'months', BUTTER, { also: ['role-senior-software-engineer', 'role-software-engineer-i', 'platform'], wipe: 'steps', way: 'hop', wide: [0.38, 0.27, 0.962, 1], clear: 'left' }),
  page('faster-identity-checks', 'faster', SKY, { wipe: 'bars', way: 'tumble', wide: [0.33, 0.36, 0.965, 0.97], clear: 'left' }),
  page('shared-egress-framework', 'steady', LILAC, { also: ['health-aware-routing'], wipe: 'slant', way: 'swirl', wide: [0.33, 0.27, 0.962, 0.985], clear: 'left' }),
  page('migration-in-stages', 'moved', ROSE, { also: ['deployment-pipeline'], wipe: 'up', way: 'lift', wide: [0.42, 0.3, 0.962, 0.97], clear: 'left' }),
  page('shared-utilities', 'shared', MINT, { also: ['session-library'], wipe: 'iris', iris: () => [0, 0, 0], way: 'swirl', wide: [0.4, 0.24, 1.04, 1.06], clear: 'left' }),
  page('intimetec', 'before', APRICOT, { also: ['role-software-engineer'], wipe: 'left', way: 'tumble', wide: [0.5, 0.15, 0.975, 0.96], clear: 'left' }),
  page('projects', 'exact', MIDNIGHT, { wipe: 'close', way: 'burst', dark: 1, wide: [0.32, 0.36, 0.962, 0.985], clear: 'left' }),
  page('quota', 'gate', MIDNIGHT, { wipe: 'open', way: 'slide', dark: 1, wide: [0.4, 0.2, 0.962, 0.97], clear: 'left' }),
  page('skills', 'keys', BONE, { wipe: 'bars', way: 'sink', wide: [0.13, 0.19, 0.962, 0.985] }),
  page('recommendations', 'people', ICE, { wipe: 'slant', way: 'swirl', wide: [0.045, 0.22, 0.4, 0.92] }),
  page('off-the-clock', 'off', CORAL, { wipe: 'iris', iris: () => [0, 3, 0], way: 'swirl', wide: [0.46, 0.15, 0.94, 0.93] }),
  page('contact', 'contact', COBALT, { lit: 0.06, wipe: 'up', way: 'unroll', wide: [0.36, 0.17, 0.962, 0.97], clear: 'left' }),
];

export const LIT = 0.16;
export const shade = ({ day, night, lit = LIT }) => ({ '--day-bg': day[0], '--day-ink': day[1], '--night-bg': night[0], '--night-ink': night[1], '--lit': `${Math.round(100 - lit * 100)}%` });
