export interface ColorRamp {
  50: string;
  100: string;
  200: string;
  300: string;
  400: string;
  500: string;
  600: string;
  700: string;
  800: string;
  900: string;
}

export interface AccentRamp {
  50: string;
  500: string;
  700: string;
  900: string;
}

export interface CategoryRamp {
  50: string;
  500: string;
  700: string;
}

export const colors = {
  primary: {
    50: "#E8F5EF",
    100: "#D1EBE0",
    200: "#A5D9C3",
    300: "#52C7A0",
    400: "#2BA67E",
    500: "#168568",
    600: "#147D64",
    700: "#116954",
    800: "#0D5747",
    900: "#073B2E",
  } satisfies ColorRamp,

  neutral: {
    0: "#FFFFFF",
    50: "#F8FAF9",
    100: "#F1F5F3",
    200: "#E5EBE8",
    300: "#CBD5D0",
    400: "#94A39E",
    500: "#64748B",
    600: "#475569",
    700: "#2D3B42",
    800: "#1E2B32",
    900: "#18252B",
  },

  semantic: {
    success: { 50: "#E8F5EF", 500: "#168568", 700: "#0D5747" } satisfies CategoryRamp,
    warning: { 50: "#FDF6E7", 500: "#D99724", 700: "#9A670E" } satisfies CategoryRamp,
    error: { 50: "#FDECEC", 500: "#D64545", 700: "#9E2A2A" } satisfies CategoryRamp,
    info: { 50: "#EBF3FA", 500: "#3478C0", 700: "#1E5288" } satisfies CategoryRamp,
  },

  role: {
    user: { 50: "#E8F5EF", 500: "#147D64", 700: "#0D5747", 900: "#073B2E" } satisfies AccentRamp,
    collector: { 50: "#E8F5EF", 500: "#147D64", 700: "#0D5747", 900: "#073B2E" } satisfies AccentRamp,
    dealer: { 50: "#E8F5EF", 500: "#147D64", 700: "#0D5747", 900: "#073B2E" } satisfies AccentRamp,
    admin: { 50: "#E8F5EF", 500: "#147D64", 700: "#0D5747", 900: "#073B2E" } satisfies AccentRamp,
    government: { 50: "#E8F5EF", 500: "#147D64", 700: "#0D5747", 900: "#073B2E" } satisfies AccentRamp,
  },

  categoryOnly: {
    slate: { 50: "#E9EBEE", 500: "#5B6472", 700: "#3F4653" } satisfies CategoryRamp,
    violet: { 50: "#F1E9F7", 500: "#7C4FA6", 700: "#6B3F94" } satisfies CategoryRamp,
  },
} as const;

export const wasteCategoryColors = {
  plastic: { bg: colors.semantic.info[50], text: colors.semantic.info[700] },
  paper: { bg: colors.semantic.warning[50], text: colors.semantic.warning[700] },
  organic: { bg: colors.primary[50], text: colors.primary[700] },
  glass: { bg: "#CCFBF1", text: "#0F766E" },
  metal: { bg: colors.categoryOnly.slate[50], text: colors.categoryOnly.slate[700] },
  eWaste: { bg: colors.categoryOnly.violet[50], text: colors.categoryOnly.violet[700] },
} as const;

export const fontFamily = {
  heading: ["Space Grotesk", "Segoe UI", "sans-serif"],
  body: ["Inter", "system-ui", "-apple-system", "sans-serif"],
  data: ["IBM Plex Mono", "SFMono-Regular", "ui-monospace", "monospace"],
} as const;

interface TypeStyle {
  fontSize: string;
  lineHeight: string;
  fontWeight: number;
  letterSpacing?: string;
  textTransform?: "uppercase";
}

const typeScale = {
  overline: { fontSize: "0.75rem", lineHeight: "16px", fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase" } satisfies TypeStyle,
  display: { fontSize: "2.5rem", lineHeight: "48px", fontWeight: 700 } satisfies TypeStyle,
  h1: { fontSize: "2rem", lineHeight: "40px", fontWeight: 700 } satisfies TypeStyle,
  h2: { fontSize: "1.5rem", lineHeight: "32px", fontWeight: 600 } satisfies TypeStyle,
  h3: { fontSize: "1.25rem", lineHeight: "28px", fontWeight: 600 } satisfies TypeStyle,
  h4: { fontSize: "1.125rem", lineHeight: "26px", fontWeight: 600 } satisfies TypeStyle,

  bodyLg: { fontSize: "1.125rem", lineHeight: "28px", fontWeight: 400 } satisfies TypeStyle,
  body: { fontSize: "1rem", lineHeight: "24px", fontWeight: 400 } satisfies TypeStyle,
  bodySm: { fontSize: "0.875rem", lineHeight: "20px", fontWeight: 400 } satisfies TypeStyle,
  label: { fontSize: "0.8125rem", lineHeight: "18px", fontWeight: 500 } satisfies TypeStyle,
  caption: { fontSize: "0.75rem", lineHeight: "16px", fontWeight: 500 } satisfies TypeStyle,

  dataXl: { fontSize: "1.75rem", lineHeight: "32px", fontWeight: 600 } satisfies TypeStyle,
  dataLg: { fontSize: "1.25rem", lineHeight: "26px", fontWeight: 600 } satisfies TypeStyle,
  dataBase: { fontSize: "0.9375rem", lineHeight: "22px", fontWeight: 500 } satisfies TypeStyle,
  dataSm: { fontSize: "0.8125rem", lineHeight: "18px", fontWeight: 500 } satisfies TypeStyle,
} as const;

export const spacing = {
  px: "1px",
  0: "0px",
  0.5: "2px",
  1: "4px",
  1.5: "6px",
  2: "8px",
  2.5: "10px",
  3: "12px",
  3.5: "14px",
  4: "16px",
  5: "20px",
  6: "24px",
  7: "28px",
  8: "32px",
  9: "36px",
  10: "40px",
  11: "44px",
  12: "48px",
  14: "56px",
  16: "64px",
  20: "80px",
  24: "96px",
  28: "112px",
  32: "128px",
  36: "144px",
  40: "160px",
  44: "176px",
  48: "192px",
  52: "208px",
  56: "224px",
  60: "240px",
  64: "256px",
  72: "288px",
  80: "320px",
  96: "384px",
} as const;

export const borderRadius = {
  none: "0px",
  sm: "4px",
  md: "8px",
  lg: "12px",
  xl: "16px",
  "2xl": "24px",
  "3xl": "28px",
  full: "9999px",
} as const;

export const boxShadow = {
  none: "none",
  sm: "0 1px 2px rgba(22,21,18,0.06)",
  md: "0 4px 12px rgba(22,21,18,0.08)",
  lg: "0 12px 32px rgba(22,21,18,0.12)",
  focus: "0 0 0 3px rgba(47,107,79,0.35)",
} as const;

export const screens = {
  sm: "640px",
  md: "768px",
  lg: "1024px",
  xl: "1280px",
  "2xl": "1536px",
} as const;

export const contentMaxWidth = "1280px";

export const formMaxWidth = "672px";

export const layout = {
  sidebarWidth: "264px",
  navRailWidth: "72px",
} as const;

export const mapHeight = {
  DEFAULT: "320px",
  lg: "448px",
} as const;

export const iconSize = {
  sm: "16px",
  md: "20px",
  lg: "24px",
  xl: "32px",
} as const;

export const iconStrokeWidth = 1.75;

export const tokens = {
  colors,
  wasteCategoryColors,
  fontFamily,
  typeScale,
  spacing,
  borderRadius,
  boxShadow,
  screens,
  contentMaxWidth,
  formMaxWidth,
  layout,
  mapHeight,
  iconSize,
  iconStrokeWidth,
} as const;

export type Tokens = typeof tokens;
export default tokens;
