export const ZOOM_SECONDS = 3;

/**
 * Largest size at which every pixel of the picture covers a whole number of
 * pixels of the screen. Windows often enlarges pages by 125 or 150 percent, and
 * ratio is that factor. Only a very narrow window gets an uneven size.
 */
export const sharpScale = (room: number, ratio: number): number => (Math.floor(room * ratio) || room * ratio) / ratio;

export interface Camera {
  scale: number;
  x: number;
  y: number;
}

/**
 * Camera for the move from one level to the next, for progress p from 0 to 1.
 * At 0 the core tile of the new level fills the width of the picture, at 1 the
 * whole level is shown. A point is drawn at point * scale + offset.
 */
export function zoomCamera(p: number, width: number, height: number, tile: number, core: { x: number; y: number }): Camera {
  const eased = p * p * (3 - 2 * p);
  // Shrinking by the same factor each moment looks steady, unlike shrinking by the same amount.
  const scale = (width / tile) ** (1 - eased);
  // The core slides from the middle of the picture to its own place.
  const centreX = width / 2 + (core.x - width / 2) * eased;
  const centreY = height / 2 + (core.y - height / 2) * eased;
  return { scale, x: centreX - core.x * scale, y: centreY - core.y * scale };
}
