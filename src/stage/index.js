// The stage as one lazy chunk: the page's words and papers paint first, then this arrives.
import { createStage } from './director.js';
import { breath, createPainter } from './painter.js';
import { S } from './scenes.js';
import * as letters from './letters.js';

export async function openStage(canvas, options) {
  const painter = await createPainter(canvas, options);
  if (!painter) return null;
  await breath();
  painter.setLetters(letters);
  await breath();
  // Without a graphics chip the processor would have to draw it all: those machines get the still
  // pictures from the start, not after a slow second or two.
  return createStage(canvas, painter, S, painter.noChip ? { ...options, calm: true, low: true, still: true } : options);
}
export const scenes = S;
