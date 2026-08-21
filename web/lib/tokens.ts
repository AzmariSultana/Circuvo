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
    50: "#E2FDF2",
    100: "#B8FAE0",
    200: "#7BF4C7",
    300: "#36EAAD",
    400: "#00DA93",
    500: "#00B87A",
    600: "#009361",
    700: "#00734D",
    800: "#005439",
    900: "#003222",
  } satisfies ColorRamp,

  neutral: {
    0: "#FFFFFF",
    50: "#F8FAFC",
    100: "#F1F5F9",
    200: "#E2E8F0",
    300: "#CBD5E1",
    400: "#94A3B8",
    500: "#64748B",
    600: "#475569",
    700: "#334155",
    800: "#1E293B",
    900: "#0F172A",
  },

  semantic: {
    success: { 50: "#E9F6EE", 500: "#3F8F5F", 700: "#256641" } satisfies CategoryRamp,
    warning: { 50: "#FCEEDA", 500: "#C2760F", 700: "#8A5209" } satisfies CategoryRamp,
    error: { 50: "#FBEAE8", 500: "#C6392F", 700: "#8F241C" } satisfies CategoryRamp,
    info: { 50: "#E8F1FA", 500: "#2C6FB0", 700: "#1E4E7D" } satisfies CategoryRamp,
  },

  role: {
    user: { 50: "#E8F8F2", 500: "#00B87A", 700: "#064E3B", 900: "#073F32" } satisfies AccentRamp,
    business: { 50: "#E0F2FE", 500: "#0EA5E9", 700: "#0369A1", 900: "#082F49" } satisfies AccentRamp,
    collector: { 50: "#EFF6FF", 500: "#2563EB", 700: "#1E3A8A", 900: "#0F172A" } satisfies AccentRamp,
    recyclingCompany: { 50: "#CCFBF1", 500: "#14B8A6", 700: "#0F766E", 900: "#134E4A" } satisfies AccentRamp,
    admin: { 50: "#F3E8FF", 500: "#A855F7", 700: "#7E22CE", 900: "#3B0764" } satisfies AccentRamp,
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
  glass: { bg: colors.role.recyclingCompany[50], text: colors.role.recyclingCompany[700] },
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
  0: "0px",
  1: "4px",
  2: "8px",
  3: "12px",
  4: "16px",
  5: "20px",
  6: "24px",
  8: "32px",
  10: "40px",
  12: "48px",
  16: "64px",
  20: "80px",
  24: "96px",
} as const;

export const borderRadius = {
  none: "0px",
  sm: "4px",
  md: "8px",
  lg: "12px",
  xl: "16px",
  "2xl": "24px",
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
