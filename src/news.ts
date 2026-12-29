/** Shown behind the credits button, one paragraph each. */
export const CREDITS: string[] = ['danke fischi mei gudda'];

/** What changed for players, the newest version first. Older ones than the last five are not kept. */
export const CHANGES: { version: number; news: string[] }[] = [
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
  { version: 52, news: ['Many more pigeons between the flocks, from changing sides, and larger early flocks. Sprinklers are faster.'] },
];
