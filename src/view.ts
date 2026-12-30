/** Which part of the picture is on the screen. `scale` is points on the screen per dot, x and y are the dot in the upper left corner. */
export type View = { scale: number; x: number; y: number };
export type Size = { width: number; height: number };

/** Nobody needs dots larger than this to hit a tile with a finger. */
const LARGEST = 3;

/** The whole picture, as large as it fits, in the middle. */
export function fit(picture: Size, screen: Size): View {
  return settle({ scale: Math.min(screen.width / picture.width, screen.height / picture.height), x: 0, y: 0 }, picture, screen);
}

/** Never smaller than the whole picture, and never past its edge while there is something to see. */
export function settle(view: View, picture: Size, screen: Size): View {
  const whole = Math.min(screen.width / picture.width, screen.height / picture.height);
  const scale = Math.max(whole, Math.min(Math.max(whole, LARGEST), view.scale));
  const along = (at: number, dots: number, points: number): number => {
    const spare = dots - points / scale;
    return spare <= 0 ? spare / 2 : Math.max(0, Math.min(spare, at));
  };
  return { scale, x: along(view.x, picture.width, screen.width), y: along(view.y, picture.height, screen.height) };
}

/** Zooms by a factor so that the dot that was under one point of the screen ends up under another. */
export function pinch(view: View, factor: number, from: { x: number; y: number }, to: { x: number; y: number }, picture: Size, screen: Size): View {
  const { scale } = settle({ ...view, scale: view.scale * factor }, picture, screen);
  return settle({ scale, x: view.x + from.x / view.scale - to.x / scale, y: view.y + from.y / view.scale - to.y / scale }, picture, screen);
}
