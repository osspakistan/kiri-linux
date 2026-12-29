import { Text } from "@codemirror/state";
import { invoke } from "@tauri-apps/api/core";
import { apply, languageFor, setLanguage } from "./editor/language";
import { newState } from "./editor/setup";
import { emptyFile, loadHead, makeTab } from "./files";
import { debounce, toast } from "./lib/dom";
import { addPane } from "./panes";
import { app, openDirs, panes, prefs, tabs } from "./state";
import { type Opened, type Tab } from "./types";

export function sessionData() {
  panes.forEach(p => { if (p.view && p.tab) p.tab.scroll = p.view.scrollDOM.scrollTop; });
  return JSON.stringify({
    prefs, recent: app.recent, folder: app.folder, openDirs: [...openDirs], untitled: app.untitled, active: app.active,
    shown: panes.filter(p => !p.mirror).map(p => p.tab?.id),
    tabs: tabs.map(x => ({
      id: x.id, path: x.path, title: x.title, mode: x.mode, encoding: x.encoding, eol: x.eol, mtime: x.mtime,
      dirty: x.dirty, preview: x.preview, scroll: x.scroll, cursor: x.state?.selection.main.head ?? 0,
      text: x.state && (x.dirty || !x.path) ? x.state.doc.toString() : undefined,
    })),
  });
}

export let writing = Promise.resolve();

export const flush = () => (writing = writing.then(() => invoke<void>("save_session", { data: sessionData() })).catch(err => toast(`Autosave failed: ${err}`)));

export const persistSoon = debounce(400, () => void flush());

export const persist = () => { if (app.ready) persistSoon(); };

export async function restore() {
  let s: any = null;
  try { s = JSON.parse((await invoke<string>("load_session")) || "null"); } catch (err) { toast(`Could not read the session: ${err}`); }
  if (!s) return;
  Object.assign(prefs, s.prefs);
  app.recent = s.recent ?? []; app.folder = s.folderHost ? null : s.folder ?? null; app.untitled = s.untitled ?? 1;
  (s.openDirs ?? []).forEach((d: string) => openDirs.add(d));
  const ids = new Map<number, Tab>();
  for (const saved of s.tabs ?? []) {
    let o: Opened | null = null;
    if (saved.host) continue; // from the version that had SSH
    if (saved.path) {
      try { o = await invoke<Opened>("open_file", { path: saved.path }); } catch { o = null; }
    }
    if (!o && saved.text === undefined) continue;
    o ??= { ...emptyFile(), text: saved.text, encoding: saved.encoding, eol: saved.eol };
    const tab = makeTab(saved.path, o);
    if (tab.state && saved.text !== undefined) {
      tab.state = newState(tab.id, saved.text, tab.indent);
      setLanguage(tab, languageFor(saved.title));
      tab.saved = saved.dirty && saved.path ? Text.of(o.text.split("\n")) : !saved.path ? Text.empty : tab.state.doc;
      tab.dirty = saved.dirty;
      // Keep the old time: a save then asks if the file changed in the meantime.
      tab.mtime = saved.mtime; tab.encoding = saved.encoding; tab.eol = saved.eol;
    }
    Object.assign(tab, { title: saved.title, mode: saved.mode === "hex" ? "text" : saved.mode, preview: saved.preview, scroll: saved.scroll });
    if (tab.state) apply(tab, { selection: { anchor: Math.min(saved.cursor, tab.state.doc.length) } });
    ids.set(saved.id, tab);
    tabs.push(tab);
    loadHead(tab);
  }
  if ((s.shown?.length ?? 0) > 1) addPane();
  panes.forEach((p, i) => (p.tab = ids.get(s.shown?.[i]) ?? null));
  app.active = Math.min(s.active ?? 0, panes.length - 1);
}
