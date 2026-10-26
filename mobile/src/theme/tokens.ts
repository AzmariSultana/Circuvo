/**
 * Design tokens for the mobile app. Brand ramps mirror `web/lib/tokens.ts`;
 * the surfaces are the mobile "field ledger" direction from MOBILE_APP_PLAN.md §10.
 */

export const brand = {
  green: {
    50: "#E2FDF2",
    100: "#B8FAE0",
    300: "#36EAAD",
    500: "#00B87A",
    600: "#009361",
    700: "#00734D",
    900: "#003222",
  },
  blue: {
    50: "#EFF6FF",
    300: "#7FA6F5",
    500: "#2563EB",
    700: "#1E3A8A",
  },
} as const;

export type ColorScheme = "light" | "dark";
export type RoleAccent = "user" | "collector";

export interface Palette {
  bg: string;
  surface: string;
  surfaceSunken: string;
  ink: string;
  inkMuted: string;
  inkFaint: string;
  rule: string;
  ruleStrong: string;
  onAccent: string;
  scrim: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
}

export interface Accent {
  /** Filled buttons and selected states. */
  fill: string;
  /** Accent-coloured text and icons on `bg`/`surface`. */
  text: string;
  /** Tinted backgrounds behind accent content. */
  soft: string;
}

export const palettes: Record<ColorScheme, Palette> = {
  light: {
    bg: "#F5F4EE",
    surface: "#FFFFFF",
    surfaceSunken: "#ECEAE1",
    ink: "#0E2A20",
    inkMuted: "#4E5F57",
    inkFaint: "#7C8A83",
    rule: "#E1DED3",
    ruleStrong: "#C9C5B6",
    onAccent: "#FFFFFF",
    scrim: "rgba(8, 20, 15, 0.55)",
    success: "#256641",
    successSoft: "#E9F6EE",
    warning: "#8A5209",
    warningSoft: "#FCEEDA",
    danger: "#8F241C",
    dangerSoft: "#FBEAE8",
    info: "#1E4E7D",
    infoSoft: "#E8F1FA",
  },
  dark: {
    bg: "#0B1512",
    surface: "#12201B",
    surfaceSunken: "#0E1A16",
    ink: "#E8F0EC",
    inkMuted: "#A6B8AF",
    inkFaint: "#7D9087",
    rule: "#22332C",
    ruleStrong: "#33473F",
    onAccent: "#04140E",
    scrim: "rgba(0, 0, 0, 0.65)",
    success: "#7FD3A1",
    successSoft: "#15301F",
    warning: "#F2B66B",
    warningSoft: "#33240F",
    danger: "#F29A92",
    dangerSoft: "#3A1714",
    info: "#94C2F0",
    infoSoft: "#122A40",
  },
};

export const accents: Record<RoleAccent, Record<ColorScheme, Accent>> = {
  user: {
    light: { fill: brand.green[700], text: brand.green[700], soft: brand.green[50] },
    dark: { fill: brand.green[300], text: brand.green[300], soft: "#0F3326" },
  },
  collector: {
    light: { fill: brand.blue[500], text: brand.blue[700], soft: brand.blue[50] },
    dark: { fill: brand.blue[300], text: brand.blue[300], soft: "#14244A" },
  },
};

/** 4dp grid. */
export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const fonts = {
  heading: "PlusJakartaSans_700Bold",
  headingSemi: "PlusJakartaSans_600SemiBold",
  body: "Inter_400Regular",
  bodyMedium: "Inter_500Medium",
  bodySemi: "Inter_600SemiBold",
  mono: "IBMPlexMono_500Medium",
  monoBold: "IBMPlexMono_600SemiBold",
} as const;

/**
 * Latin brand families have no Bengali glyphs. In Bangla, text switches to Noto Sans
 * Bengali (the web app's Bangla font) at the matching weight; figures stay monospaced.
 */
export const bengaliFonts: Record<string, string> = {
  [fonts.heading]: "NotoSansBengali_700Bold",
  [fonts.headingSemi]: "NotoSansBengali_600SemiBold",
  [fonts.body]: "NotoSansBengali_400Regular",
  [fonts.bodyMedium]: "NotoSansBengali_500Medium",
  [fonts.bodySemi]: "NotoSansBengali_600SemiBold",
};

export const typeScale = {
  display: { fontFamily: fonts.heading, fontSize: 34, lineHeight: 40, letterSpacing: -0.8 },
  h1: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 32, letterSpacing: -0.5 },
  h2: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
  h3: { fontFamily: fonts.headingSemi, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  smallStrong: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.bodySemi, fontSize: 12, lineHeight: 16, letterSpacing: 0.8, textTransform: "uppercase" },
  figure: { fontFamily: fonts.monoBold, fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
  data: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20 },
} as const;

export type TypeVariant = keyof typeof typeScale;

export const iconSize = { sm: 16, md: 20, lg: 24, xl: 32 } as const;
export const iconStroke = 1.75;

/** Minimum touch target (Android 48dp ≥ iOS 44pt). */
export const hitTarget = 48;

export const motion = {
  press: 100,
  enter: 220,
} as const;
