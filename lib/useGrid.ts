import { useWindowDimensions } from 'react-native';

export const GRID_SIDE = 16;
export const GRID_GAP = 12;

/** How many posters fit next to each other, and how wide each one is. */
export function useGrid() {
  const space = useWindowDimensions().width - 2 * GRID_SIDE;
  const columns = Math.max(2, Math.floor((space + GRID_GAP) / (105 + GRID_GAP)));
  return { columns, card: Math.floor((space - (columns - 1) * GRID_GAP) / columns) };
}
