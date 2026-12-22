export type GlassThemeName = 'light' | 'dark'

export type GlassTokens = {
  /** Page color the glass refracts where nothing is drawn beneath it. */
  surface: string
  track: string
  accent: string
  accentDeep: string
  frostCenter: string
  frostEdge: string
  text: string
  textMuted: string
  well: string
}

export const glassTokens: Record<GlassThemeName, GlassTokens> = {
  light: {
    surface: '#f0eee7',
    track: '#d6d2c7',
    accent: '#176b55',
    accentDeep: '#104e3d',
    frostCenter: '#f8f6f0',
    frostEdge: '#e5e2d9',
    text: '#1e2420',
    textMuted: '#5e645f',
    well: 'rgba(30, 36, 32, 0.055)',
  },
  dark: {
    surface: '#1e2420',
    track: '#3d4640',
    accent: '#7bb49d',
    accentDeep: '#17251e',
    frostCenter: '#262d28',
    frostEdge: '#222924',
    text: '#f0eee7',
    textMuted: '#b3bab2',
    well: 'rgba(240, 238, 231, 0.06)',
  },
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h.slice(0, 6), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
