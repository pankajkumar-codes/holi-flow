/**
 * Master palette, based on gulaal tones. Each colour has a symbol for colourblind mode
 * and an English/Hindi name. Levels use a subset, referenced by key.
 */
export interface PaletteColor {
  key: string;
  hex: string;
  symbol: Symbol;
  name: { en: string; hi: string };
}

export type Symbol =
  | 'dot' | 'heart' | 'triangle' | 'star' | 'flower' | 'diamond' | 'drop' | 'square'
  | 'hex' | 'plus' | 'ring' | 'moon' | 'cross' | 'stripes' | 'chevron';

/** Hexes from the Designer's colour-blind-checked palette (team/design/style-guide.md). */
export const MASTER_PALETTE: Record<string, PaletteColor> = {
  M: { key: 'M', hex: '#e0218a', symbol: 'dot', name: { en: 'Magenta', hi: 'गुलाबी' } },
  P: { key: 'P', hex: '#ff6bcc', symbol: 'heart', name: { en: 'Pink', hi: 'हल्का गुलाबी' } },
  S: { key: 'S', hex: '#f1a305', symbol: 'triangle', name: { en: 'Saffron', hi: 'केसरिया' } },
  Y: { key: 'Y', hex: '#ffe111', symbol: 'star', name: { en: 'Turmeric', hi: 'हल्दी' } },
  G: { key: 'G', hex: '#30ab5f', symbol: 'flower', name: { en: 'Leaf green', hi: 'हरा' } },
  I: { key: 'I', hex: '#052884', symbol: 'diamond', name: { en: 'Indigo', hi: 'नील' } },
  B: { key: 'B', hex: '#5dc3ff', symbol: 'drop', name: { en: 'Sky blue', hi: 'आसमानी' } },
  R: { key: 'R', hex: '#b90d1b', symbol: 'square', name: { en: 'Red', hi: 'लाल' } },
  K: { key: 'K', hex: '#8e654f', symbol: 'hex', name: { en: 'Brown', hi: 'भूरा' } },
  D: { key: 'D', hex: '#33313b', symbol: 'plus', name: { en: 'Charcoal', hi: 'काला' } },
  F: { key: 'F', hex: '#fffad6', symbol: 'ring', name: { en: 'Cream', hi: 'मलाई' } },
  W: { key: 'W', hex: '#ddecf8', symbol: 'moon', name: { en: 'Silver', hi: 'चाँदी' } },
  // Mixed colours: delivered by two-colour (jodi) pichkaris.
  O: { key: 'O', hex: '#e06f1c', symbol: 'cross', name: { en: 'Orange', hi: 'नारंगी' } },
  V: { key: 'V', hex: '#8a45d9', symbol: 'stripes', name: { en: 'Violet', hi: 'बैंगनी' } },
  L: { key: 'L', hex: '#9dd67f', symbol: 'chevron', name: { en: 'Lime', hi: 'धानी' } },
};

/** Which two colours make each mixed colour. */
export const MIX_RULES: Record<string, [string, string]> = {
  O: ['R', 'Y'],
  V: ['R', 'I'],
  L: ['Y', 'G'],
};
