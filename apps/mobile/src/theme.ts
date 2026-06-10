/**
 * Design tokens — warm neutral palette inspired by premium consumer apps.
 * Light mode only for v1; structure supports dark palette later.
 */
export const palette = {
  light: {
    background: "#F5F5F3",
    surface: "#FFFFFF",
    surfaceMuted: "#EEEDEB",
    card: "#FFFFFF",
    primary: "#1C1C1E",
    primaryPressed: "#000000",
    accent: "#0F766E",
    accentMuted: "#CCFBF1",
    warning: "#B45309",
    error: "#DC2626",
    text: "#1C1C1E",
    textSecondary: "#6B6B6F",
    textTertiary: "#9B9B9F",
    border: "#E4E4E2",
    borderStrong: "#D4D4D2",
    inputBackground: "#FFFFFF",
    badgeBackground: "#F0F0EE",
    tabBar: "#FFFFFF",
  },
};

export const colors = palette.light;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  card: 16,
  lg: 20,
  pill: 999,
} as const;

export const typography = {
  display: {
    fontSize: 32,
    fontWeight: "700" as const,
    color: colors.text,
    letterSpacing: -0.5,
  },
  title: {
    fontSize: 28,
    fontWeight: "700" as const,
    color: colors.text,
    letterSpacing: -0.3,
  },
  heading: {
    fontSize: 20,
    fontWeight: "600" as const,
    color: colors.text,
    letterSpacing: -0.2,
  },
  body: {
    fontSize: 16,
    color: colors.text,
    lineHeight: 24,
  },
  secondary: {
    fontSize: 15,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  small: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  caption: {
    fontSize: 11,
    color: colors.textTertiary,
    letterSpacing: 0.2,
  },
};

export const shadow = {
  card: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  elevated: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
  },
};
