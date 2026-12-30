/** What texts about the mouse and the keyboard say to somebody without either. */
export const FOR_FINGERS: [mouse: string, finger: string][] = [
  [' A right-click picks it as well.', ''],
  [' R or the mouse wheel do it without picking this first.', ''],
  ['R or the mouse wheel turns it.', 'The Turn button turns it.'],
  ['hold the button and drag', 'slide your finger over it'],
  ['Press C or right-click to get ready, then click next to it to clap.', 'Tap Clap, then tap next to it.'],
  ['Pick Scrub and click it.', 'Pick Scrub and tap it.'],
];

export const forFingers = (text: string): string => FOR_FINGERS.reduce((result, [mouse, finger]) => result.replace(mouse, finger), text);
