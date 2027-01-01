// A phone held upright: it gets the tall pictures, and the name over the mast. The second half is for a small phone
// whose browser shows its bars: that window is too short for the first. src/site.css and index.html ask the same
// (tools/checks/look.mjs compares them).
export const NARROW = '(max-aspect-ratio: 3/5), (max-width: 480px) and (orientation: portrait)';
