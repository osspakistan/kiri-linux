import { invoke } from "@tauri-apps/api/core";
import { languageFor, setLanguage } from "../editor/language";
import { openPath, remember } from "../files";
import { $, base, dirname, h, toast } from "../lib/dom";
import { persist } from "../session";
import { app, cur, openDirs, prefs, tabs } from "../state";
import { type Entry, type Repo } from "../types";
import { pick, prompt_ } from "./overlay";
import { renderAll } from "./render";
import { renderTop } from "./topbar";

export const listing = new Map<string, Entry[]>();

export const listDir = (path: string) => invoke<Entry[]>("list_dir", { path });

export async function openFolder(path: string) {
  app.folder = path; prefs.sidebar = true; listing.clear(); openDirs.clear();
  remember(path);
  await refreshFolder(); persist();
}

export async function refreshFolder() {
  if (app.folder) {
    for (const dir of [app.folder, ...openDirs]) {
      try { listing.set(dir, await listDir(dir)); } catch (err) { listing.delete(dir); openDirs.delete(dir); if (dir === app.folder) toast(err); }
    }
  }
  const where = app.folder ?? (cur()?.path ? dirname(cur()!.path!) : null);
  app.repo = where ? await invoke<Repo | null>("git_status", { dir: where }) : null;
  renderTree(); renderTop();
}

export function renderTree() {
  $("#side").hidden = !app.folder || !prefs.sidebar;
  if (!app.folder) return;
  $("#folder").textContent = base(app.folder);
  const rows: Node[] = [];
  const walk = (dir: string, depth: number) => {
    for (const en of listing.get(dir) ?? []) {
      const mark = app.repo ? (en.dir ? (Object.keys(app.repo.status).some(p => p.startsWith(`${en.path}/`)) ? "○" : "") : app.repo.status[en.path] ?? "") : "";
      const tab = tabs.find(x => x.path === en.path);
      rows.push(h("div", {
        className: `row${cur() === tab && tab ? " on" : ""}${mark ? ` git-${mark === "U" || mark === "A" ? "new" : mark === "!" ? "conflict" : "mod"}` : ""}`,
        style: `padding-left:${8 + depth * 16}px`, title: en.path,
        onclick: async (ev: MouseEvent) => {
          if (!en.dir) return openPath(en.path, { preview: !ev.altKey, side: ev.altKey });
          if (openDirs.has(en.path)) openDirs.delete(en.path);
          else { openDirs.add(en.path); try { listing.set(en.path, await listDir(en.path)); } catch (err) { openDirs.delete(en.path); toast(err); } }
          renderTree(); persist();
        },
        ondblclick: () => { if (!en.dir) openPath(en.path); },
        oncontextmenu: (ev: MouseEvent) => { ev.preventDefault(); ev.stopPropagation(); rowMenu(en); },
      }, h("b", {}, en.dir ? (openDirs.has(en.path) ? "⌄" : "›") : "·"), h("span", { className: "name" }, en.name), mark ? h("span", { className: "g" }, mark) : null));
      if (en.dir && openDirs.has(en.path)) walk(en.path, depth + 1);
    }
  };
  walk(app.folder, 0);
  $("#tree").replaceChildren(...rows);
}

export function rowMenu(en: Entry) {
  const dir = en.dir ? en.path : dirname(en.path);
  const actions: [string, () => void][] = [
    ["New file…", () => prompt_("Name of the new file", "", async name => {
      try { await invoke("create_file", { path: `${dir}/${name}` }); await refreshFolder(); openPath(`${dir}/${name}`); } catch (err) { toast(err); }
    })],
    ["Rename…", () => prompt_("New name", en.name, async name => {
      const to = `${dirname(en.path)}/${name}`;
      try { await invoke("rename_file", { from: en.path, to }); } catch (err) { return toast(err); }
      tabs.forEach(x => { if (x.path === en.path) { x.path = to; x.title = name; setLanguage(x, languageFor(name)); } });
      refreshFolder(); renderAll(); persist();
    })],
    ["Copy path", () => navigator.clipboard.writeText(en.path)],
  ];
  if (!en.dir) actions.unshift(["Open to the side", () => openPath(en.path, { side: true })]);
  pick(en.name, actions.map(([l], i) => [l, String(i)]), i => actions[+i][1]());
}
