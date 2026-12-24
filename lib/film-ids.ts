/** Built-in film ids (looks in lib/film.ts and lib/film-sims.ts). Shared by server code that cannot import canvas code. */
const NAMES: Record<string, string> = {
  provia: 'Provia',
  velvia: 'Velvia',
  astia: 'Astia',
  'classic-chrome': 'Classic Chrome',
  'reala-ace': 'Reala Ace',
  'pro-neg': 'Pro Neg. Std',
  'classic-neg': 'Classic Neg.',
  'nostalgic-neg': 'Nostalgic Neg.',
  eterna: 'Eterna',
  'bleach-bypass': 'Eterna Bleach Bypass',
  acros: 'Acros',
  sepia: 'Sepia',
  hangat: 'Hangat 200',
  retro: 'Retro 70',
  'sekali-pakai': 'Sekali Pakai',
  senja: 'Senja',
  klasik: 'Klasik',
};
export const BUILTIN_FILM_IDS = Object.keys(NAMES);
export const filmName = (id: string) => NAMES[id] ?? 'Preset Winds';
