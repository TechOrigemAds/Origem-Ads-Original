export const landingTheme = {
  fonts: {
    display: '"Manrope", sans-serif',
    body: '"Inter", sans-serif',
  },
  colors: {
    surfaceLowest: '#0E0E0E',
    surface: '#131313',
    surfaceLow: '#1C1B1B',
    surfaceHigh: '#2A2A2A',
    onSurface: '#E5E2E1',
    onSurfaceVariant: '#D5C4AB',
    primaryLight: '#FFDCA1',
    primary: '#FFB800',
    onPrimary: '#271900',
    outlineVariant: '#514532',
    spotlight: '#3A3939',

    bg: '#0E0E0E',
    headerBg: 'rgba(14, 14, 14, 0.88)',
    card: '#131313',
    cardBorder: 'rgba(81, 69, 50, 0.66)',
    cardInner: '#0E0E0E',

    textPrimary: '#E5E2E1',
    textSecondary: '#D5C4AB',
    textMuted: 'rgba(213, 196, 171, 0.72)',

    amber: '#FFB800',
    amberHover: '#FFDCA1',
    amberSoft: 'rgba(255, 184, 0, 0.12)',
    amberGlow: 'rgba(255, 184, 0, 0.18)',
    amberBorderSoft: 'rgba(81, 69, 50, 0.90)',

    red: '#EF4444',
    redSoft: 'rgba(239, 68, 68, 0.10)',

    green: '#22C55E',
    greenSoft: 'rgba(34, 197, 94, 0.10)',
  },
  shadows: {
    header: '0 10px 36px rgba(0, 0, 0, 0.34)',
    cta: '0 10px 28px rgba(0, 0, 0, 0.24)',
    heroGlow: '0 24px 50px rgba(0, 0, 0, 0.30)',
  },
  radii: {
    xl: '0.75rem',
    '2xl': '1rem',
    full: '9999px',
  },
} as const;

export type LandingTheme = typeof landingTheme;
