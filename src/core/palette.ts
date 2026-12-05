/**
 * Master palette, based on gulaal tones. Each colour has a symbol for colourblind mode
 * and an English/Hindi name. Levels use a subset, referenced by key.
 */
export interface PaletteColor {
  key: string;
  hex: string;
  symbol: 'dot' | 'ring' | 'cross' | 'triangle' | 'square' | 'diamond' | 'star' | 'bar' | 'slash' | 'plus' | 'chevron' | 'wave' | 'hex' | 'half' | 'arrow';
  name: { en: string; hi: string };
}

export const MASTER_PALETTE: Record<string, PaletteColor> = {
  M: { key: 'M', hex: '#e0218a', symbol: 'dot', name: { en: 'Magenta', hi: 'गुलाबी' } },
  P: { key: 'P', hex: '#ff8fc8', symbol: 'ring', name: { en: 'Pink', hi: 'हल्का गुलाबी' } },
  S: { key: 'S', hex: '#ff9933', symbol: 'triangle', name: { en: 'Saffron', hi: 'केसरिया' } },
  Y: { key: 'Y', hex: '#f7c531', symbol: 'star', name: { en: 'Turmeric', hi: 'हल्दी' } },
  G: { key: 'G', hex: '#3fa34d', symbol: 'diamond', name: { en: 'Leaf green', hi: 'हरा' } },
  I: { key: 'I', hex: '#3f3d99', symbol: 'square', name: { en: 'Indigo', hi: 'नील' } },
  B: { key: 'B', hex: '#4fb8e8', symbol: 'wave', name: { en: 'Sky blue', hi: 'आसमानी' } },
  R: { key: 'R', hex: '#d62839', symbol: 'cross', name: { en: 'Red', hi: 'लाल' } },
  K: { key: 'K', hex: '#8a5a3b', symbol: 'bar', name: { en: 'Brown', hi: 'भूरा' } },
  D: { key: 'D', hex: '#33313b', symbol: 'plus', name: { en: 'Charcoal', hi: 'काला' } },
  F: { key: 'F', hex: '#f2dcb3', symbol: 'chevron', name: { en: 'Cream', hi: 'मलाई' } },
  W: { key: 'W', hex: '#cfd9e6', symbol: 'slash', name: { en: 'Silver', hi: 'चाँदी' } },
  // Mixed colours: never in the queue, only made by two pichkaris side by side.
  O: { key: 'O', hex: '#f26b1d', symbol: 'hex', name: { en: 'Orange', hi: 'नारंगी' } },
  V: { key: 'V', hex: '#8e44ad', symbol: 'half', name: { en: 'Violet', hi: 'बैंगनी' } },
  L: { key: 'L', hex: '#9ccc3c', symbol: 'arrow', name: { en: 'Lime', hi: 'धानी' } },
};

/** Which two queue colours make each mixed colour. */
export const MIX_RULES: Record<string, [string, string]> = {
  O: ['R', 'Y'],
  V: ['M', 'B'],
  L: ['B', 'Y'],
};
