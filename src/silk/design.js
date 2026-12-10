// What is printed on the silk: the hero eyebrow's own words, set as a woven label.
// "Arihant Jain" in the site's display face, "Senior Backend Engineer · Platform" in the
// label mono. Nothing else: the figures stay crisp DOM text in the hero copy.

export const NAME = 'Arihant Jain';
export const TITLE = 'Senior Backend Engineer · Platform';

// Layout in banner (design) pixels. Portrait on desktop, landscape on phones. Font sizes and
// baselines are deterministic (no text measuring), so the curtain can place its progress UI
// before the fonts arrive; only widths are measured at paint time.
export function designMetrics(w, h) {
  const portrait = h > w * 0.9;
  if (portrait) {
    const pad = Math.round(Math.max(24, w * 0.085));
    const nameSize = Math.round(Math.min(92, w * 0.215));
    const lead = Math.round(nameSize * 0.92);
    const lastBase = h - pad - 16;
    return {
      portrait,
      pad,
      nameSize,
      nameLines: ['Arihant', 'Jain'],
      nameBases: [lastBase - lead, lastBase],
      lastBase,
      descent: Math.round(nameSize * 0.24),
      titleGap: 22,
    };
  }
  const pad = Math.round(Math.max(16, Math.min(24, h * 0.15)));
  const nameSize = Math.round(Math.max(30, Math.min(46, h * 0.36, w * 0.13)));
  const lastBase = h - pad - 4;
  return {
    portrait,
    pad,
    nameSize,
    nameLines: [NAME],
    nameBases: [lastBase],
    lastBase,
    descent: Math.round(nameSize * 0.24),
    titleGap: 14,
  };
}

const TITLE_SIZE = 13;
const TITLE_LEAD = 19;

function titleLines(ctx, maxWidth) {
  const one = TITLE.toUpperCase();
  if (ctx.measureText(one).width <= maxWidth) return [one];
  const [first, ...rest] = TITLE.split(' · ');
  return [`${first} ·`.toUpperCase(), rest.join(' · ').toUpperCase()];
}

// Paints the label into `canvas` (alpha = coverage; colour comes from the shader) and
// returns the text group's box in design pixels, used to centre it on the curtain.
export function paintDesign(canvas, w, h, dpr, fonts) {
  const m = designMetrics(w, h);
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';

  // Name, tracked tight like the site's h1 (-0.03em). Shrinks to fit narrow banners.
  let nameSize = m.nameSize;
  const setName = () => {
    ctx.font = `700 ${nameSize}px ${fonts.display}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(-0.03 * nameSize).toFixed(2)}px`;
  };
  setName();
  const widest = () => Math.max(...m.nameLines.map((line) => ctx.measureText(line).width));
  while (widest() > w - m.pad * 2 && nameSize > 24) {
    nameSize -= 2;
    setName();
  }
  const nameWidth = widest();
  m.nameLines.forEach((line, i) => ctx.fillText(line, m.pad, m.nameBases[i]));

  // Title in the label mono, uppercase and tracked like a woven selvedge mark.
  ctx.font = `500 ${TITLE_SIZE}px ${fonts.mono}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.8px';
  const lines = titleLines(ctx, w - m.pad * 2);
  const firstNameTop = m.nameBases[0] - nameSize * 0.74;
  const titleLast = Math.round(firstNameTop - m.titleGap);
  lines.forEach((line, i) => ctx.fillText(line, m.pad, titleLast - (lines.length - 1 - i) * TITLE_LEAD));
  const titleWidth = Math.max(...lines.map((line) => ctx.measureText(line).width));
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  // A short woven rule above the title, the site's kicker mark in thread.
  const titleTop = titleLast - (lines.length - 1) * TITLE_LEAD - 10;
  const ruleY = titleTop - (m.portrait ? 14 : 0);
  if (m.portrait) ctx.fillRect(m.pad, ruleY, 28, 1.5);

  return {
    left: m.pad,
    top: m.portrait ? ruleY : titleTop,
    right: m.pad + Math.max(nameWidth, titleWidth),
    bottom: m.lastBase + m.descent,
    lastBase: m.lastBase,
    nameSize,
  };
}
