import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useColorScheme } from "react-native";

import { accents, palettes, type Accent, type ColorScheme, type Palette, type RoleAccent } from "./tokens";

export interface Theme {
  scheme: ColorScheme;
  colors: Palette;
  accent: Accent;
  role: RoleAccent;
}

const ThemeContext = createContext<Theme | null>(null);

function buildTheme(scheme: ColorScheme, role: RoleAccent): Theme {
  return { scheme, colors: palettes[scheme], accent: accents[role][scheme], role };
}

/** Root provider: follows the system colour scheme. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme: ColorScheme = useColorScheme() === "dark" ? "dark" : "light";
  const theme = useMemo(() => buildTheme(scheme, "user"), [scheme]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

/** Re-scopes the accent for a subtree, e.g. every collector screen. */
export function RoleAccentProvider({ role, children }: { role: RoleAccent; children: ReactNode }) {
  const parent = useTheme();
  const theme = useMemo(() => buildTheme(parent.scheme, role), [parent.scheme, role]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme() must be used inside <ThemeProvider>");
  return theme;
}
