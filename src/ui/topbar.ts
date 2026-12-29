import { getCurrentWindow } from "@tauri-apps/api/window";
import { closeTab } from "../files";
import { $, h } from "../lib/dom";
import { show } from "../panes";
import { persist } from "../session";
import { app, cur, panes, tabs } from "../state";
import { type Mode, type Tab } from "../types";
import { renderAll } from "./render";

export function renderTabs() {
  $("#tabs").replaceChildren(...tabs.map(tab => {
    const shown = panes.findIndex(p => p.tab === tab);
    return h("div", {
      className: `tab${shown === app.active ? " on" : shown >= 0 ? " beside" : ""}${tab.dirty ? " dirty" : ""}${tab.preview ? " temp" : ""}`,
      title: tab.path ?? tab.title, draggable: true,
      onclick: () => show(tab), ondblclick: () => { tab.preview = false; renderTabs(); },
      onauxclick: (ev: MouseEvent) => { if (ev.button === 1) closeTab(tab); },
      ondragstart: (ev: DragEvent) => ev.dataTransfer!.setData("text/plain", String(tab.id)),
      ondragover: (ev: DragEvent) => ev.preventDefault(),
      ondrop: (ev: DragEvent) => {
        ev.preventDefault();
        const from = tabs.findIndex(x => x.id === +ev.dataTransfer!.getData("text/plain"));
        if (from >= 0) { tabs.splice(tabs.indexOf(tab), 0, ...tabs.splice(from, 1)); renderTabs(); persist(); }
      },
    }, tab.title,
      h("span", { className: "x", onclick: (ev: Event) => { ev.stopPropagation(); closeTab(tab); } }, h("span", {}, "✕")));
  }));
  $("#tabs .on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

export function modesFor(tab: Tab): [Mode, string][] {
  if (tab.kind !== "text") return [];
  if (/\.(md|markdown|svg|html?)$/i.test(tab.title)) return [["text", "Text"], ["preview", "Preview"]];
  if (/\.(csv|tsv)$/i.test(tab.title)) return [["text", "Text"], ["table", "Table"]];
  return [];
}

export function setMode(tab: Tab, mode: Mode) { tab.mode = mode; renderAll(); persist(); }

export function renderTop() {
  const tab = cur();
  const modes = tab ? modesFor(tab) : [];
  $("#mode").hidden = !modes.length;
  $("#mode").replaceChildren(...modes.map(([m, label]) => h("button", { className: tab!.mode === m ? "on" : "", onclick: () => setMode(tab!, m) }, label)));
  const b = $("#save");
  b.className = `glass${tab?.dirty ? " dirty" : " icon"}`;
  b.textContent = tab?.dirty ? "⤓ Save" : "⤓";
  $("#split").classList.toggle("on", panes.length > 1);
  $("#branch").textContent = app.repo ? `git: ${app.repo.branch}${Object.keys(app.repo.status).length ? " ●" : ""}` : "";
  getCurrentWindow().setTitle(tab ? `${tab.title} – Kiri` : "Kiri");
}
