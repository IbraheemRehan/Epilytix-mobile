export const colors = {
  primary: '#FFFFFF', // Strict White
  secondary: '#A1A1AA', // Gray for secondary elements
  accent: '#FFFFFF', // White accent
  accentLight: 'rgba(255, 255, 255, 0.1)', // Light white for highlights
  background: '#000000', // Deep black background
  surface: '#0A0A0A', // Dark gray surface
  surfaceHighlight: '#1A1A1A', // Hover/highlight state for surfaces
  text: {
    primary: '#FFFFFF',
    secondary: '#A1A1AA', // Gray-400 for subtitles
    inverse: '#000000', // Black text on white background
  },
  border: 'rgba(255, 255, 255, 0.15)', // Subtle white borders
  error: '#FFFFFF', 
  success: '#FFFFFF', 
  warning: '#FFFFFF', 
};

export const spacing = {
  xs: 6,
  sm: 12,
  md: 20,
  lg: 28,
  xl: 36,
  xxl: 52,
};

export const typography = {
  h1: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.text.primary,
    letterSpacing: -0.5,
  },
  h2: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text.primary,
    letterSpacing: -0.3,
  },
  h3: {
    fontSize: 22,
    fontWeight: '600',
    color: colors.text.primary,
    letterSpacing: -0.2,
  },
  body: {
    fontSize: 16,
    color: colors.text.primary,
    lineHeight: 24,
  },
  bodySmall: {
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  caption: {
    fontSize: 13,
    color: colors.text.secondary,
    letterSpacing: 0.2,
  },
} as const;

export const shadows = {
  small: {
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  medium: {
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 6,
  },
  large: {
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 10,
  },
};

export const theme = {
  colors,
  spacing,
  typography,
  shadows,
  borderRadius: {
    sm: 8,
    md: 16,
    lg: 24,
    full: 9999,
  }
};

export type Theme = typeof theme;
