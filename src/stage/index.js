// The stage as one lazy chunk: the page's words and papers paint first, then this arrives.
import { createStage } from './director.js';
import { createPainter } from './painter.js';
import { S } from './scenes.js';
import * as letters from './letters.js';

export async function openStage(canvas, options) {
  const painter = await createPainter(canvas, options);
  if (!painter) return null;
  painter.setLetters(letters);
  return createStage(canvas, painter, S, options);
}
export const scenes = S;
