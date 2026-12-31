/** Shown behind the credits button, one paragraph each. */
export const CREDITS: string[] = ['danke fischi mei gudda'];

/** What changed for players, the newest version first. Older ones than the last five are not kept. */
export const CHANGES: { version: number; news: string[] }[] = [
  {
    version: 58,
    news: [
      'Labyrinths: pigeons walk around planters, however long the way is. Hold a planter to see their way. If you leave no way in, they fly, and they are not amused.',
      'Pigeons are faster and soil more, and fat ones are braver. Droppings bother guests, so ignoring them costs money. In return, flocks are smaller.',
      'Sprinklers work less often, and happy guests pay a little less.',
    ],
  },
  { version: 56, news: ['Credits, and this changelog.'] },
  {
    version: 55,
    news: [
      'New from the courtyard on: a cake counter, where guests pay more and drop more crumbs, and bins that take crumbs away.',
      'New from the roof terrace on: happy hour. Double pay and double pigeons for 20 seconds.',
    ],
  },
  { version: 54, news: ['No more limit on guests. Instead, everybody drops crumbs, and crumbs attract pigeons in every level.'] },
  { version: 53, news: ['The version number is shown in the menu and above the picture.'] },
];
