// Beyond work's pages, after hours: darker rooms and brighter toys (see pages.js for the fields).
const page = (id, scene, day, night, rest) => ({ id, scene, day, night, wipe: 'up', way: 'swirl', ...rest });

const INK = '#1B1A33';

export const BEYOND = [
  page('top', 'cinema', ['#1C0F2E', '#FFEFE6'], ['#12081F', '#FFEFE6'], { dark: 1, wide: [0.4, 0.13, 1, 1.04], tallRoom: (q) => [0, q[1], 1, q[3] + 0.015] }),
  page('rotation', 'table', ['#FADEED', INK, '#5B1E8C', '#D56BB0'], ['#2E0A33', '#FBD3EE'], { wipe: 'iris', iris: (s, tall) => [0, tall ? 4.8 : 4.2, -3.4], way: 'swirl', wide: [0.4, 0.16, 0.962, 0.985], clear: 'left' }),
  page('watchlist', 'shelf', ['#F5EEE0', INK, '#3F1FB0', '#E8A05F'], ['#211A2C', '#F4EDDF'], { wipe: 'slant', way: 'burst', wide: [0.045, 0.235, 0.955, 0.9], clear: 'below', tallRoom: (q) => [0.02, q[1] + 0.005, 0.98, q[3]] }),
  page('films', 'reel', ['#F77F5E', '#33101A', '#33101A', '#DB3A2C'], ['#420D16', '#FFB8A4'], { wipe: 'left', way: 'tumble', wide: [0, 0.19, 1, 0.68], clear: 'below', tallRoom: (q) => [0, q[1], 1, q[3]] }),
  page('off-screen', 'train', ['#D3EEF9', INK, '#2443C6', '#5FA8EC'], ['#0B2539', '#CBEAF8'], { wipe: 'steps', way: 'swirl', wide: [0.37, 0.19, 0.965, 1], clear: 'left' }),
  page('music', 'band', ['#191243', '#EEE9FF'], ['#100B2E', '#EEE9FF'], { dark: 1, wipe: 'bars', way: 'hop', wide: [0.4, 0.26, 0.962, 0.99], clear: 'left' }),
  page('now', 'book', ['#E9F0D1', INK, '#2443C6', '#9CBE4C'], ['#1B2A12', '#DCEFBA'], { wipe: 'open', way: 'swirl', wide: [0.24, 0.095, 0.97, 0.71], clear: 'below' }),
];
