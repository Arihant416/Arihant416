import { BARK, CLAY, COCOA, LAVENDER, LILAC, LIME, MOSS, STONE, VIOLET } from './tints.js';

// The pages of each route, in order: which scene stands on each, on what paper, and how the page
// comes in. Plain data (no React, no DOM), read by the site and by tools/checks.
//
// id      the section's anchor; `also`: old anchors that still land there
// day     its paper with the lights on; night: with the lights off (see PAPER)
// wipe    how the paper comes in (stage/wipes.js); way: how the blocks get there (stage/moves.js)
// wide    where the blocks may stand on a wide screen (left, top, right, bottom as shares)
// low     `wide` and `clear` on a phone on its side, where they differ
// lit     how much sunlight falls on the day paper (0.6 unless said; far less where the ink is white)
// clear   keep the blocks off the words: 'left' of them, or 'below' (they stand above the words)

// Four papers, one for each note (src/tints.js), and the deep step of the brown one for the pages
// that are dark even by day. By day: paper, ink, the colour of the display type, the shade in the
// corners, and the strip that runs ahead of the sheet. By night: paper, ink, display type, glow.
export const PAPER = {
  stone: [['#E4E5DA', BARK, VIOLET, '#A7AA8C', LAVENDER], ['#171912', '#E8E9DF', LILAC, STONE]],
  lavender: [['#D6CEE8', BARK, '#5A3221', '#9585C4', CLAY], ['#1C1634', '#E6DFFA', LILAC, LAVENDER]],
  lime: [['#DAD67F', BARK, BARK, '#A8A23A', MOSS], ['#1B1D0B', '#ECEDC9', LIME, LIME]],
  cocoa: [['#46281D', '#FBF3E7', '#FBF3E7', '#1D0E08', LIME], ['#1F120B', '#F5E6DA', '#EBCFBB', CLAY]],
  bark: [['#22130D', '#F6E9DD', '#F6E9DD', '#000000', LIME], ['#180D08', '#F6E9DD', '#EBCFBB', CLAY]],
};
const { stone, lavender, lime, cocoa, bark } = PAPER;

const page = (id, scene, [day, night], rest) => ({ id, scene, day, night, wipe: 'up', way: 'hop', ...rest });

// The footer: the last page of both routes.
export const END = page('end', 'clock', stone, { wipe: 'bars', way: 'tumble', wide: [0.045, 0.1, 0.955, 0.7], clear: 'below', low: { wide: [0.045, 0.16, 0.5, 0.95] } });

export const HOME = [
  page('top', 'name', lavender, { wide: [0.07, 0.2, 0.93, 0.74], lens: 1.15, name: [COCOA, LAVENDER], tallRoom: (q) => [0.07, 0.24, 0.96, Math.min(0.62, q[3])] }),
  page('intro', 'home', cocoa, { lit: 0.06, way: 'run', wipe: 'iris', iris: (s, tall) => { const r = s.f.path(tall).at(-1); return [r[0], 0.7, r[1]]; }, wide: [0.03, 0.12, 0.97, 0.62], clear: 'below', lens: 0.5 }),
  page('experience', 'months', stone, { also: ['role-senior-software-engineer', 'role-software-engineer-i', 'platform'], wipe: 'steps', way: 'hop', wide: [0.38, 0.27, 0.962, 1], clear: 'left' }),
  page('faster-identity-checks', 'faster', lavender, { wipe: 'bars', way: 'tumble', wide: [0.33, 0.36, 0.965, 0.97], clear: 'left' }),
  page('shared-egress-framework', 'steady', stone, { also: ['health-aware-routing'], wipe: 'slant', way: 'swirl', wide: [0.33, 0.27, 0.962, 0.985], clear: 'left' }),
  page('migration-in-stages', 'moved', lavender, { also: ['deployment-pipeline'], wipe: 'up', way: 'lift', wide: [0.42, 0.3, 0.962, 0.97], clear: 'left' }),
  page('shared-utilities', 'shared', lime, { also: ['session-library'], wipe: 'iris', iris: () => [0, 0, 0], way: 'swirl', wide: [0.4, 0.24, 1.04, 1.06], clear: 'left' }),
  page('intimetec', 'before', stone, { also: ['role-software-engineer'], wipe: 'left', way: 'tumble', wide: [0.5, 0.15, 0.975, 0.96], clear: 'left' }),
  page('projects', 'exact', bark, { wipe: 'close', way: 'burst', dark: 1, wide: [0.32, 0.36, 0.962, 0.985], clear: 'left' }),
  page('quota', 'gate', bark, { wipe: 'open', way: 'slide', dark: 1, wide: [0.4, 0.2, 0.962, 0.97], clear: 'left' }),
  page('skills', 'keys', stone, { wipe: 'bars', way: 'sink', wide: [0.13, 0.19, 0.962, 0.985] }),
  page('recommendations', 'people', lavender, { wipe: 'slant', way: 'swirl', wide: [0.045, 0.22, 0.4, 0.92] }),
  page('off-the-clock', 'off', lime, { wipe: 'iris', iris: () => [0, 3, 0], way: 'swirl', wide: [0.46, 0.15, 0.94, 0.93] }),
  page('contact', 'contact', cocoa, { lit: 0.06, wipe: 'up', way: 'unroll', wide: [0.36, 0.17, 0.962, 0.97], clear: 'left' }),
  END,
];

// How the paper is lit: sunlight where the blocks stand, the note's own shade in the corners. The deep
// papers (`lit` under 0.2, or `dark`) only glow a little, as every paper does by night.
// blocks.css draws all of it; tools/checks/pages.mjs reads it.
export const lighting = ({ day, night, lit = 0.6, dark }, by = 'day') => {
  if (by === 'night') return { lit: 0.13, glow: night[3], deep: 0.24, shade: '#000000' };
  if (dark) return { lit: 0.13, glow: CLAY, deep: 0.24, shade: day[3] };
  return lit < 0.2 ? { lit, glow: '#FFFFFF', deep: 0.3, shade: day[3] } : { lit, glow: '#FFFFFB', deep: 0.17, shade: day[3] };
};
const rest = (share) => `${Math.round(100 - share * 100)}%`;
export const shade = (pg) => {
  const { day, night } = pg, sun = lighting(pg), moon = lighting(pg, 'night');
  return { '--day-bg': day[0], '--day-ink': day[1], '--day-tone': day[2], '--rim': day[4], '--night-bg': night[0], '--night-ink': night[1], '--night-tone': night[2], '--lit': rest(sun.lit), '--glow': sun.glow, '--deep': rest(sun.deep), '--shade': sun.shade, '--moon': moon.glow };
};
