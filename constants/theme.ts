import { Platform, type ViewStyle } from 'react-native';

export const colors = {
  bg: '#0A112E',
  card: '#18235A',
  cardAlt: '#26346F',
  border: 'rgba(160,185,255,0.24)',
  text: '#FFFFFF',
  muted: '#B6C2EA',
  accent: '#FFD400',
  onAccent: '#111111',
  danger: '#FF7378',
  success: '#3DDC84',
  youtube: '#FF0000',
};

/** A gradient, over a plain color for where gradients aren't supported. */
const fill = (gradient: string, backgroundColor: string) =>
  ({
    backgroundColor,
    ...Platform.select({ web: { backgroundImage: gradient }, default: { experimental_backgroundImage: gradient } }),
  }) as ViewStyle;

/** Behind every page: light in two corners, dark in between. Painted once, by `Backdrop`. */
export const pageFill = fill('linear-gradient(145deg, #1F46A8 0%, #0C1538 28%, #0A112E 74%, #35249A 100%)', colors.bg);
/** Cards, rows and panels. */
export const cardFill = fill('linear-gradient(120deg, #2346A0 0%, #18235A 28%, #161F50 72%, #35278A 100%)', colors.card);

export const radius = { sm: 6, md: 10, lg: 16 };
