import type { Report } from './game';

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** The morning letter: heading first, then one entry per paragraph. */
export function reportLines(r: Report): string[] {
  const verdict =
    r.dirtyTiles === 0
      ? 'The balcony is spotless. We have no remarks, which is unusual.'
      : r.dirtyTiles <= 4
        ? 'The condition of the balcony is acceptable. We will continue to observe.'
        : 'The condition of the balcony has been noted.';
  return [
    `Building management: incident report no. ${r.round}`,
    `${count(r.pigeons, 'pigeon', 'pigeons')} reported, ${r.scared} turned away. ${count(r.dirtyTiles, 'tile', 'tiles')} soiled.`,
    `Furniture income ${r.earned}, allowance ${r.allowance}.${r.lost > 0 ? ` Income lost to droppings: ${r.lost}.` : ''}`,
    verdict,
  ];
}
