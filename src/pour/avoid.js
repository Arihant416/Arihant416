// Where the tide may rest: the page measured as bands of printed text, in document
// coordinates. Only text that inverts under the ink counts (everything inside a .plate is
// a solid figure the ink passes behind). Measured once per layout change, never per frame.

const PAD = 2; // px of air kept above and below each line box

// Not printed text: anything on a plate, visually hidden text, and the body of a closed
// <details> (Chrome still reports line boxes for it under content-visibility: hidden).
const skip = (el) => !el || Boolean(el.closest('.plate, .sr-only, .skip-link, [hidden]'))
  || Boolean(el.closest('details:not([open])') && !el.closest('summary'));

// Sorted, merged [top, bottom] intervals (document px) that the waterline must not rest on.
export function measureBands(roots) {
  const sy = window.scrollY;
  const raw = [];
  const range = document.createRange();
  for (const root of roots) {
    if (!root) continue;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => (node.nodeValue.trim() && !skip(node.parentElement)
        ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (r.width > 0 && r.height > 0) raw.push([r.top + sy - PAD, r.bottom + sy + PAD]);
      }
    }
    // Hairlines count too: a waterline lying on a rule reads as a double line.
    for (const el of root.querySelectorAll('.tide-rule')) {
      if (skip(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0) raw.push([r.top + sy - 4, r.top + sy + 4]);
    }
  }
  raw.sort((a, b) => a[0] - b[0]);
  const bands = [];
  for (const [top, bottom] of raw) {
    const last = bands[bands.length - 1];
    if (last && top <= last[1]) last[1] = Math.max(last[1], bottom);
    else bands.push([top, bottom]);
  }
  return bands;
}
