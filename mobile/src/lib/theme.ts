/**
 * Cadiv mobile design tokens.
 * Mirrors the web design system (agents/design-system.md).
 */

export const colors = {
  // Base surfaces
  bg0: "#090909",
  bg1: "#101010",
  panel: "#141414",
  panel2: "#181818",
  panel3: "#111111",

  // Typography
  chalk: "#f3f3f3",
  chalkSoft: "#e0e0e0",
  steel: "#9a9a9a",
  steelLight: "#bbbbbb",
  steelDark: "#777777",
  muted: "#555555",

  // Lines & dividers
  line: "#1e1e1e",
  lineStrong: "#2a2a2a",
  lineFaint: "#151515",

  // Brand accents
  ember: "#ff4d1f",
  emberDim: "#ff4d1f50",
  cyan: "#6ee6ff",
  cyanDim: "#6ee6ff40",

  // Metric accent colors
  metricTime: "#f0a050",
  metricElevation: "#4ade80",
  metricPower: "#ff4d1f",
  metricHr: "#ff6b6b",
  metricSpeed: "#a78bfa",
  metricCadence: "#60a5fa",
  metricEnergy: "#f59e0b",

  // Semantic
  positive: "#4ade80",
  warning: "#f0a050",
  danger: "#ef4444",

  // Status colors
  fresh: "#6ee6ff",
  recovered: "#4ade80",
  trained: "#f0a050",
  tired: "#ff9b6b",
  fatigued: "#ff6b6b",
} as const;

export const fonts = {
  display: "ChakraPetch-SemiBold",
  displayBold: "ChakraPetch-Bold",
  body: "Manrope-Regular",
  bodyMedium: "Manrope-Medium",
  bodySemiBold: "Manrope-SemiBold",
  bodyBold: "Manrope-Bold",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  xxxxl: 64,
} as const;

export const radius = {
  sm: 2,
  md: 4,
  lg: 6,
  xl: 8,
} as const;
