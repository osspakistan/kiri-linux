import { Text } from "@codemirror/state";
import { invoke } from "@tauri-apps/api/core";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import { apply, languageFor, setLanguage } from "./editor/language";
import { detectIndent, newState } from "./editor/setup";
import { $, base, toast } from "./lib/dom";
import { addPane, removePane, show } from "./panes";
import { reloadFrames } from "./preview/web";
import { persist } from "./session";
import { app, closedStack, cur, panes, tabs } from "./state";
import { type Mode, type Opened, type Tab } from "./types";
import { ask } from "./ui/overlay";
import { goTo } from "./ui/palette";
import { renderAll } from "./ui/render";
import { refreshFolder } from "./ui/sidebar";
import { renderTop } from "./ui/topbar";

export let nextId = 1;

export function makeTab(path: string | null, o: Opened): Tab {
  const id = nextId++;
  const title = path ? base(path) : `Untitled ${app.untitled++}`;
  const indent = detectIndent(o.text);
  const state = o.kind === "text" ? newState(id, o.text, indent) : null;
  const mode: Mode = /\.svg$/i.test(title) ? "preview" : "text";
  const tab: Tab = { id, path, title, kind: o.kind, mode, state, saved: state?.doc ?? Text.empty, dirty: false,
    encoding: o.encoding || "UTF-8", eol: o.eol, mtime: o.mtime, size: o.size, lang: "Plain Text", indent,
    preview: false, scroll: 0, blame: false, head: null };
  if (state) setLanguage(tab, languageFor(title));
  return tab;
}

export const emptyFile = (): Opened => ({ kind: "text", text: "", encoding: "UTF-8", eol: "LF", size: 0, mtime: 0 });

export function newNote() { const tab = makeTab(null, emptyFile()); tabs.push(tab); show(tab); }

export async function openPath(path: string, opts: { line?: number; col?: number; preview?: boolean; side?: boolean } = {}) {
  let tab = tabs.find(x => x.path === path);
  if (!tab) {
    try { tab = makeTab(path, await invoke<Opened>("open_file", { path })); }
    catch (err) { toast(err); return; }
    tab.preview = !!opts.preview;
    const old = opts.preview ? tabs.findIndex(x => x.preview && !x.dirty) : -1;
    if (old >= 0) {
      panes.forEach(p => { if (p.tab === tabs[old]) p.tab = null; });
      tabs[old] = tab;
    } else {
      // A fresh untouched note gives its place to the first file.
      const blank = tabs.findIndex(x => !x.path && !x.dirty && x.state?.doc.length === 0);
      if (blank >= 0 && !opts.side) { panes.forEach(p => { if (p.tab === tabs[blank]) p.tab = null; }); tabs.splice(blank, 1); }
      tabs.push(tab);
    }
    loadHead(tab);
    if (!opts.preview) remember(path);
  } else if (!opts.preview) tab.preview = false;
  if (opts.side) {
    if (panes.length < 2) addPane();
    if (panes[1].mirror) { panes[1].mirror = false; panes[1].url = undefined; }
    app.active = 1 - app.active;
  }
  show(tab);
  if (opts.line && tab.state) goTo(opts.line, opts.col);
}

export function remember(path: string) { app.recent = [path, ...app.recent.filter(p => p !== path)].slice(0, 10); persist(); }

export async function loadHead(tab: Tab) {
  if (!tab.path || tab.kind !== "text") return;
  const head = await invoke<string | null>("git_head", { path: tab.path });
  tab.head = head === null ? null : Text.of(head.split("\n"));
  apply(tab, {});
}

export async function save(tab = cur(), as = false): Promise<boolean> {
  if (!tab) return false;
  if (!tab.state) return false;
  let path = tab.path;
  if (as || !path) {
    const picked = await saveDialog({ defaultPath: path ?? (app.folder ? `${app.folder}/untitled.txt` : "untitled.txt") });
    if (!picked) return false;
    path = picked;
  } else if (tab.mtime && (await invoke<number>("file_mtime", { path })) !== tab.mtime) {
    if (!(await ask(`${tab.title} changed on disk. Overwrite it?`, ["Overwrite", "Cancel"]))) return false;
  }
  const doc = tab.state.doc;
  const args = { path, text: doc.toString(), encoding: tab.encoding, eol: tab.eol };
  try {
    tab.mtime = await invoke<number>("save_file", args);
  } catch (err) { toast(err); return false; }
  const renamed = path !== tab.path;
  tab.path = path; tab.title = base(path); tab.saved = doc; tab.dirty = !tab.state.doc.eq(doc); tab.preview = false;
  if (renamed) { setLanguage(tab, languageFor(tab.title)); remember(path); }
  loadHead(tab);
  refreshFolder();
  persist(); renderAll(false);
  reloadFrames();
  const b = $("#save");
  b.className = "glass saved"; b.textContent = "✓ Saved";
  setTimeout(renderTop, 1500);
  return true;
}

export async function closeTab(tab = cur()) {
  if (!tab) return;
  const worthKeeping = tab.dirty && (tab.path || tab.state!.doc.toString().trim());
  if (worthKeeping) {
    const answer = await ask(`Save the changes to ${tab.title}?`, ["Save", "Discard", "Cancel"]);
    if (answer === "Cancel" || !answer) return;
    if (answer === "Save" && !(await save(tab))) return;
  }
  if (tab.path) closedStack.push(tab.path);
  const i = tabs.indexOf(tab);
  tabs.splice(i, 1);
  if (panes[1]?.mirror && panes[0].tab === tab) removePane(1);
  for (let p = panes.length - 1; p >= 0; p--) {
    if (panes[p].tab !== tab) continue;
    if (panes.length > 1) removePane(p);
    else panes[p].tab = null;
  }
  if (!tabs.length) return newNote();
  if (!panes[app.active].tab) show(tabs[Math.max(0, i - 1)]);
  else renderAll();
  persist();
}

/** Files that another program changed load again, unless the tab has changes. */
export async function checkDisk() {
  for (const tab of tabs) {
    if (!tab.path || tab.kind !== "text" || tab.dirty || !tab.mtime) continue;
    const m = await invoke<number>("file_mtime", { path: tab.path });
    if (!m || m === tab.mtime) continue;
    const o = await invoke<Opened>("open_file", { path: tab.path });
    if (o.kind !== "text") continue;
    const doc = Text.of(o.text.split("\n"));
    tab.saved = doc; tab.mtime = m;
    apply(tab, { changes: { from: 0, to: tab.state!.doc.length, insert: doc } });
    loadHead(tab);
  }
}
