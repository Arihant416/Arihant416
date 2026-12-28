// Beyond work's pages, on the same four papers (see pages.js for the fields).
import { FOOTER, PAPER } from './pages.js';

const { stone, lavender, lime, bark } = PAPER;
const page = (id, scene, [day, night], rest) => ({ id, scene, day, night, wipe: 'up', way: 'swirl', ...rest });

export const BEYOND = [
  page('top', 'cinema', bark, { dark: 1, wide: [0.4, 0.13, 1, 1.04], tallRoom: (q) => [0, q[1], 1, q[3] + 0.015] }),
  page('rotation', 'table', lavender, { wipe: 'iris', iris: (s, tall) => [0, tall ? 4.8 : 4.2, -3.4], way: 'swirl', wide: [0.4, 0.16, 0.962, 0.985], clear: 'left' }),
  page('watchlist', 'shelf', stone, { wipe: 'slant', way: 'burst', wide: [0.045, 0.235, 0.955, 0.9], clear: 'below', tallRoom: (q) => [0.02, q[1] + 0.005, 0.98, q[3]] }),
  page('films', 'reel', lime, { wipe: 'left', way: 'tumble', wide: [0, 0.19, 1, 0.68], clear: 'below', tallRoom: (q) => [0, q[1], 1, q[3]] }),
  page('off-screen', 'train', stone, { wipe: 'steps', way: 'swirl', wide: [0.37, 0.19, 0.965, 1], clear: 'left' }),
  page('music', 'band', bark, { dark: 1, wipe: 'bars', way: 'hop', wide: [0.4, 0.26, 0.962, 0.99], clear: 'left' }),
  page('now', 'book', lavender, { wipe: 'open', way: 'swirl', wide: [0.24, 0.095, 0.97, 0.71], clear: 'below' }),
  FOOTER,
];
