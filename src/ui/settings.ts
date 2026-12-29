import { commands } from "../commands/index";
import { h } from "../lib/dom";
import { persist } from "../session";
import { prefs } from "../state";
import { theme } from "../theme";
import themes from "../themes.json";
import { overlay } from "./overlay";

export function settings() {
  const seg = (key: "mode" | "theme", options: [string, string][]) => h("div", { className: "seg glass" },
    ...options.map(([v, label]) => h("button", { className: prefs[key] === v ? "on" : "", onclick: () => { prefs[key] = v; theme(); persist(); settings(); } }, label)));
  const row = (title: string, note: string, control: Node) => h("div", { className: "set" }, h("div", {}, title, h("small", {}, note)), control);
  overlay(h("h3", {}, "Settings"),
    row("Appearance", "Follow the system, or always light or dark.", seg("mode", [["system", "System"], ["light", "Light"], ["dark", "Dark"]])),
    row("Color theme", "Six themes, each with light and dark.", seg("theme", themes.map(x => [x.id, x.name]))),
    row("Wrap lines", "Wrap long lines at the window edge.", h("button", { className: `sw${prefs.wrap ? " on" : ""}`, onclick: () => { commands.wrap(); settings(); } })),
    row("Editor font", "The name of an installed monospaced font. Empty for the default.", h("input", { className: "field", value: prefs.font, placeholder: "JetBrains Mono",
      onchange: (ev: Event) => { prefs.font = (ev.target as HTMLInputElement).value.trim(); theme(); persist(); } })),
    row("Text size", "Ctrl+= and Ctrl+- change it from anywhere.", h("div", {}, `${Math.round(prefs.zoom * 100)} %`)));
}
