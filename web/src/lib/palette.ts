import type { Locale } from './i18n'

/** Accent colours for a business page. Each one is readable with white text in light mode and dark text in dark mode. */
export const PALETTE: { id: string; light: string; dark: string; name: Record<Locale, string> }[] = [
  { id: 'petrol', light: '#17566b', dark: '#7cc7df', name: { en: 'Petrol', pt: 'Petróleo' } },
  { id: 'green', light: '#0b6b5a', dark: '#5fd0b6', name: { en: 'Green', pt: 'Verde' } },
  { id: 'blue', light: '#1a5fa8', dark: '#86bdf5', name: { en: 'Blue', pt: 'Azul' } },
  { id: 'navy', light: '#2b3f73', dark: '#a9b9ee', name: { en: 'Navy', pt: 'Azul-escuro' } },
  { id: 'plum', light: '#7a3069', dark: '#e5a3d3', name: { en: 'Plum', pt: 'Ameixa' } },
  { id: 'rose', light: '#a83256', dark: '#f5a3b9', name: { en: 'Rose', pt: 'Rosa' } },
  { id: 'brick', light: '#9c3f22', dark: '#f2a88f', name: { en: 'Brick', pt: 'Tijolo' } },
  { id: 'ochre', light: '#7d5a10', dark: '#e3bd66', name: { en: 'Ochre', pt: 'Ocre' } },
  { id: 'ink', light: '#2f3437', dark: '#cfd6d9', name: { en: 'Black', pt: 'Preto' } },
]
export const colour = (id: string) => PALETTE.find((c) => c.id === id) ?? PALETTE[0]
