import { prefs } from "./state";
import { themeTerminal } from "./terminal";
import themes from "./themes.json";

export const dark = matchMedia("(prefers-color-scheme: dark)");

export const isDark = () => prefs.mode === "dark" || (prefs.mode === "system" && dark.matches);

export function theme() {
  const tokens: Record<string, string[]> = (themes.find(x => x.id === prefs.theme) ?? themes[0]).tokens;
  const root = document.documentElement.style;
  for (const k in tokens) root.setProperty(`--${k}`, tokens[k][isDark() ? 1 : 0]);
  root.setProperty("color-scheme", isDark() ? "dark" : "light");
  root.setProperty("--zoom", String(prefs.zoom));
  root.setProperty("--code", `${prefs.font ? `"${prefs.font.replace(/["\\]/g, "")}", ` : ""}"SF Mono", "JetBrains Mono", "Ubuntu Sans Mono", "Ubuntu Mono", monospace`);
  themeTerminal(prefs.zoom);
}
