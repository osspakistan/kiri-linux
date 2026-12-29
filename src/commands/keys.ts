import { $ } from "../lib/dom";
import { show } from "../panes";
import { tabs } from "../state";
import { terminalHasFocus } from "../terminal";
import { hide } from "../ui/overlay";
import { commands, menu } from "./index";

export function onKey(ev: KeyboardEvent) {
  if (ev.key === "Escape" && !$("#over").hidden) { ev.preventDefault(); ev.stopPropagation(); return hide(); }
  const parts = [ev.ctrlKey && "Ctrl", ev.altKey && "Alt", ev.shiftKey && "Shift"].filter(Boolean) as string[];
  if (ev.key === "F5") { ev.preventDefault(); return commands.run(); }
  // In the terminal the keys belong to the shell.
  if (terminalHasFocus() && !(ev.ctrlKey && (ev.key === "`" || ev.key === "Tab"))) return;
  if (!ev.ctrlKey && !ev.altKey) return;
  const key = ev.key.length === 1 ? ev.key.toUpperCase() : ev.key;
  const combo = [...parts, key].join("+");
  const alias: Record<string, string> = { "Ctrl+P": "palette", "Ctrl+T": "new", "Ctrl+H": "find", "Ctrl+Shift+?": "shortcuts", "Ctrl+Shift++": "zoomIn", "Ctrl++": "zoomIn" };
  let id = alias[combo] ?? menu.find(m => m[2] === combo)?.[0];
  const n = combo.match(/^Ctrl\+([1-9])$/);
  if (n && tabs[+n[1] - 1]) { ev.preventDefault(); return show(tabs[+n[1] - 1]); }
  if (!id) return;
  ev.preventDefault(); ev.stopPropagation();
  if (!$("#over").hidden) hide();
  commands[id]();
}
