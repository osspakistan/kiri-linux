import { languages } from "@codemirror/language-data";
import { openSearchPanel } from "@codemirror/search";
import { Text } from "@codemirror/state";
import { invoke } from "@tauri-apps/api/core";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { blameGutter } from "../editor/gutters";
import { apply, setLanguage } from "../editor/language";
import { blameC } from "../editor/setup";
import { closeTab, newNote, openPath, save } from "../files";
import { dirname, toast } from "../lib/dom";
import { addPane, removePane, show, toggleSplit } from "../panes";
import { previewAddress } from "../preview/web";
import { persist } from "../session";
import { app, closedStack, cur, openDirs, panes, prefs, tabs } from "../state";
import { toggleTerminal } from "../terminal";
import { theme } from "../theme";
import { type Opened } from "../types";
import { ask, fuzzy, list, prompt_ } from "../ui/overlay";
import { palette, searchFolder } from "../ui/palette";
import { renderAll } from "../ui/render";
import { settings } from "../ui/settings";
import { listing, openFolder, refreshFolder, renderTree } from "../ui/sidebar";
import { modesFor, setMode } from "../ui/topbar";
import { runFile } from "./run";

export function zoom(step: number) {
  prefs.zoom = step ? Math.min(3, Math.max(0.6, +(prefs.zoom + step).toFixed(1))) : 1;
  theme(); renderAll(); persist();
}

export const pickFile = async () => { const p = await openDialog({ multiple: true }); for (const x of p ?? []) await openPath(x); };

export const pickFolder = async () => { const p = await openDialog({ directory: true }); if (p) openFolder(p); };

export const cycle = (d: number) => { const i = tabs.indexOf(cur()!); show(tabs[(i + d + tabs.length) % tabs.length]); };

export const commands: Record<string, () => void> = {
  new: newNote, open: pickFile, folder: pickFolder,
  terminal: () => toggleTerminal(app.folder ?? (cur()?.path ? dirname(cur()!.path!) : null)),
  run: () => void runFile(),
  address: () => prompt_("Port or address, e.g. 5173", "", previewAddress),
  save: () => void save(), saveAs: () => void save(cur(), true),
  revert: async () => {
    const tab = cur();
    if (!tab?.path || !tab.state || !(await ask(`Discard the changes to ${tab.title}?`, ["Discard", "Cancel"]))) return;
    const o = await invoke<Opened>("open_file", { path: tab.path });
    const doc = Text.of(o.text.split("\n"));
    tab.saved = doc; tab.mtime = o.mtime;
    apply(tab, { changes: { from: 0, to: tab.state.doc.length, insert: doc } });
  },
  close: () => void closeTab(), reopen: () => { const p = closedStack.pop(); if (p) openPath(p); },
  palette: () => palette(), find: () => { const v = panes[app.active].view; if (v) openSearchPanel(v); else app.largeFind?.(); },
  findFolder: searchFolder, goto: () => palette(":"),
  sidebar: () => { prefs.sidebar = !prefs.sidebar; renderTree(); persist(); },
  split: toggleSplit,
  previewSide: () => {
    const tab = cur();
    if (!tab || !modesFor(tab).length) return toast("This file has no preview.");
    if (panes.length > 1) removePane(1 - app.active);
    panes[0].tab = tab; tab.mode = "text";
    addPane(); panes[1].mirror = true;
    renderAll(); panes[0].view?.focus();
  },
  preview: () => { const tab = cur(), m = tab && modesFor(tab); if (m?.length) setMode(tab!, tab!.mode === "text" ? m[1][0] : "text"); },
  wrap: () => { prefs.wrap = !prefs.wrap; renderAll(); persist(); },
  blame: async () => {
    const tab = cur();
    if (!tab?.path || !tab.state) return;
    tab.blame = !tab.blame;
    const lines = tab.blame ? await invoke<string[] | null>("git_blame", { path: tab.path }) : null;
    if (tab.blame && !lines) { tab.blame = false; return toast("This file is not in a git repository, or has no commit."); }
    apply(tab, { effects: blameC.reconfigure(lines ? blameGutter(lines) : []) });
  },
  language: () => list("Language", q => languages.filter(l => fuzzy(q, `${l.name} ${l.extensions.join(" ")}`) >= 0)
    .map(l => ({ label: l.name, run: () => { const tab = cur(); if (tab) setLanguage(tab, l); } }))),
  settings, shortcuts: () => list("Keyboard shortcuts", q => menu.filter(m => m[2] && fuzzy(q, m[1]) >= 0).map(([id, label, hint]) => ({ label, hint, run: () => commands[id]() }))),
  zoomIn: () => zoom(0.1), zoomOut: () => zoom(-0.1), zoomReset: () => zoom(0),
  nextTab: () => cycle(1), prevTab: () => cycle(-1),
  closeFolder: () => { app.folder = null; listing.clear(); openDirs.clear(); refreshFolder(); persist(); },
};

export const menu: [string, string, string][] = [
  ["new", "New note", "Ctrl+N"], ["open", "Open file…", "Ctrl+O"], ["folder", "Open folder…", "Ctrl+Shift+O"], ["run", "Run this file", "F5"], ["terminal", "Terminal", "Ctrl+`"], ["address", "Preview a localhost address…", ""],
  ["save", "Save", "Ctrl+S"], ["saveAs", "Save as…", "Ctrl+Shift+S"], ["revert", "Revert to saved", ""], ["close", "Close tab", "Ctrl+W"], ["reopen", "Reopen closed tab", "Ctrl+Shift+T"],
  ["palette", "Command palette", "Ctrl+K"], ["find", "Find and replace", "Ctrl+F"], ["findFolder", "Search in folder", "Ctrl+Shift+F"], ["goto", "Go to line…", "Ctrl+L"],
  ["sidebar", "Toggle sidebar", "Ctrl+B"], ["split", "Split editor", "Ctrl+\\"], ["preview", "Preview / text", "Ctrl+Shift+P"], ["previewSide", "Preview to the side", "Ctrl+Alt+P"],
  ["wrap", "Wrap lines", "Alt+Z"], ["blame", "Git blame", "Ctrl+Shift+B"], ["language", "Language…", ""],
  ["zoomIn", "Zoom in", "Ctrl+="], ["zoomOut", "Zoom out", "Ctrl+-"], ["zoomReset", "Actual size", "Ctrl+0"],
  ["nextTab", "Next tab", "Ctrl+Tab"], ["prevTab", "Previous tab", "Ctrl+Shift+Tab"], ["closeFolder", "Close folder", ""],
  ["settings", "Settings", "Ctrl+,"], ["shortcuts", "Keyboard shortcuts", "Ctrl+?"],
];
