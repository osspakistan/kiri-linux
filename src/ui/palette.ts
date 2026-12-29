import { EditorView } from "@codemirror/view";
import { invoke } from "@tauri-apps/api/core";
import { commands, menu } from "../commands/index";
import { openPath } from "../files";
import { base, dirname, toast } from "../lib/dom";
import { show } from "../panes";
import { app, panes, tabs } from "../state";
import { fuzzy, list, type Item } from "./overlay";
import { openFolder } from "./sidebar";

export function goTo(line: number, col = 1) {
  const view = panes[app.active]?.view;
  if (!view) return app.largeGoto?.(line);
  const l = view.state.doc.line(Math.max(1, Math.min(line, view.state.doc.lines)));
  view.dispatch({ selection: { anchor: Math.min(l.from + col - 1, l.to) }, effects: EditorView.scrollIntoView(l.from, { y: "center" }) });
  view.focus();
}

export function palette(initial = "") {
  let files: string[] = [];
  const refresh = list("Files and commands  ( > commands, : line )", q => {
    if (q.startsWith(":")) return [{ label: `Go to line ${q.slice(1)}`, run: () => { const [l, c] = q.slice(1).split(":").map(Number); goTo(l || 1, c || 1); } }];
    const only = q.startsWith(">");
    const query = only ? q.slice(1).trim() : q;
    const all: (Item & { score: number })[] = [];
    const add = (match: string, item: Item, bonus: number) => { const s = fuzzy(query, match); if (s >= 0) all.push({ ...item, score: (query ? s : 0) + bonus }); };
    if (!only) {
      tabs.forEach(x => add(x.title, { label: x.title, hint: "open", run: () => show(x) }, 3));
      app.recent.forEach(p => add(base(p), { label: base(p), hint: dirname(p), run: () => openAny(p) }, 2));
      files.forEach(p => add(p.slice(app.folder!.length + 1), { label: p.slice(app.folder!.length + 1), run: () => openPath(p) }, 1));
    }
    for (const [id, label, key] of menu) add(label, { label, hint: key, run: () => commands[id]() }, 0);
    return all.sort((a, b) => b.score - a.score).slice(0, 80);
  }, initial);
  if (app.folder) invoke<string[]>("walk_files", { root: app.folder }).then(f => { files = f; refresh(); }).catch(toast);
}

export async function openAny(path: string) {
  try { await invoke("list_dir", { path }); await openFolder(path); } catch { await openPath(path); }
}

export function searchFolder() {
  if (!app.folder) return toast("Open a folder first.");
  let opts = { case: false, regex: false };
  list("Search in the folder, then press Enter on a result", async q => {
    if (q.length < 2) return [];
    try {
      const hits = await invoke<{ path: string; line: number; text: string }[]>("search_folder", { root: app.folder, query: q, ...opts });
      return hits.slice(0, 300).map(x => ({ label: x.text.trim(), hint: `${x.path.slice(app.folder!.length + 1)}:${x.line}`, run: () => openPath(x.path, { line: x.line }) }));
    } catch (err) { return [{ label: String(err), run: () => {} }]; }
  });
}
