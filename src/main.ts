import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { commands } from "./commands/index";
import { onKey } from "./commands/keys";
import { checkDisk, newNote, openPath } from "./files";
import { $, toast } from "./lib/dom";
import { addPane, sizePanes } from "./panes";
import { previewAddress } from "./preview/web";
import { flush, persist, restore, sessionData, writing } from "./session";
import { app, openDirs, panes, prefs, tabs } from "./state";
import { initTerminal } from "./terminal";
import { dark, theme } from "./theme";
import { type Arg } from "./types";
import { hide } from "./ui/overlay";
import { renderAll } from "./ui/render";
import { listDir, openFolder, refreshFolder } from "./ui/sidebar";
import "./styles/index.css";

export async function handleArgs(args: Arg[]) {
  for (const a of args) {
    try { await invoke("list_dir", { path: a.path }); await openFolder(a.path); }
    catch { await openPath(a.path, { line: a.line, col: a.col }); }
  }
}

export async function start() {
  addPane();
  try { await restore(); } catch (err) { toast(`Could not restore the session: ${err}`); }
  theme();
  if (!tabs.length) newNote();
  else { panes.forEach(p => (p.tab ??= panes.length === 1 ? tabs[tabs.length - 1] : null)); renderAll(); panes[app.active].view?.focus(); }
  app.ready = true;
  initTerminal({ height: () => prefs.termHeight, setHeight: px => { prefs.termHeight = px; persist(); }, onLink: url => previewAddress(url), zoom: () => prefs.zoom });
  // Drag the gap between the two sides to change their widths.
  const views = $("#views");
  views.addEventListener("pointerdown", ev => {
    if (ev.target !== views || panes.length < 2) return;
    views.classList.add("dragging");
    const move = (e: PointerEvent) => { const r = views.getBoundingClientRect(); prefs.split = Math.min(0.8, Math.max(0.2, (e.clientX - r.left) / r.width)); sizePanes(); };
    addEventListener("pointermove", move);
    addEventListener("pointerup", () => { removeEventListener("pointermove", move); views.classList.remove("dragging"); persist(); }, { once: true });
  });
  // The sidebar follows what other programs do to the folder.
  let seen = "";
  setInterval(async () => {
    if (!app.folder || !prefs.sidebar || document.hidden) return;
    const dirs = [app.folder, ...openDirs];
    const next = JSON.stringify([await Promise.all(dirs.map(d => listDir(d).catch(() => []))), await invoke("git_status", { dir: app.folder })]);
    if (next !== seen) { seen = next; await refreshFolder(); }
  }, 2000);
  const launch = await invoke<{ args: Arg[] }>("launch_args");
  await handleArgs(launch.args);
  refreshFolder();

  addEventListener("keydown", onKey, true);
  dark.addEventListener("change", theme);
  $("#over").addEventListener("mousedown", ev => { if (ev.target === ev.currentTarget) hide(); });
  document.querySelectorAll<HTMLElement>("[data-do]").forEach(el => el.addEventListener("click", () => commands[el.dataset.do!]()));
  addEventListener("contextmenu", ev => { if (!(ev.target as HTMLElement).closest(".cm-content, input")) ev.preventDefault(); });
  addEventListener("focus", () => { checkDisk(); refreshFolder(); });
  addEventListener("blur", () => void flush());
  await listen<Arg[]>("open-args", ev => handleArgs(ev.payload));
  await getCurrentWebview().onDragDropEvent(ev => { if (ev.payload.type === "drop") handleArgs(ev.payload.paths.map(path => ({ path }))); });
  // No question at quit: the session keeps every note. If it cannot be written, stay open.
  await getCurrentWindow().onCloseRequested(async ev => {
    try { await writing; await invoke("save_session", { data: sessionData() }); }
    catch (err) { ev.preventDefault(); toast(`Kiri stays open, autosave failed: ${err}`); }
  });
}

start();
