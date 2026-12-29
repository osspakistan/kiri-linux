import { indentUnit } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { convertFileSrc } from "@tauri-apps/api/core";
import { commands } from "./commands/index";
import { apply } from "./editor/language";
import { indentC, wrapC } from "./editor/setup";
import { emptyFile, makeTab } from "./files";
import { $, h, human } from "./lib/dom";
import { previewView } from "./preview/markdown";
import { tableView } from "./preview/table";
import { webView } from "./preview/web";
import { persist } from "./session";
import { app, cur, panes, prefs, tabs } from "./state";
import { type Pane, type Tab } from "./types";
import { pick } from "./ui/overlay";
import { renderAll } from "./ui/render";
import { renderTree } from "./ui/sidebar";
import { modesFor, renderTabs, renderTop } from "./ui/topbar";
import { imageView } from "./viewers/image";
import { largeView } from "./viewers/large";

export function addPane() {
  const body = h("div", { className: "body" }), foot = h("footer", { className: "glass" });
  const el = h("section", { className: "panel" }, body, foot);
  const pane: Pane = { el, body, foot, view: null, tab: null, stop: null };
  el.addEventListener("focusin", () => focusPane(pane));
  // (A mirror pane never takes the keyboard.)
  el.addEventListener("mousedown", () => focusPane(pane));
  panes.push(pane);
  $("#views").append(el);
  sizePanes();
}

export function focusPane(pane: Pane) {
  const i = panes.indexOf(pane);
  if (i < 0 || i === app.active || pane.mirror) return;
  app.active = i; renderTabs(); renderTop(); renderTree();
  panes.forEach((p, n) => p.el.classList.toggle("split-on", panes.length > 1 && n === app.active));
}

export function clearPane(pane: Pane) {
  if (pane.view && pane.tab) pane.tab.scroll = pane.view.scrollDOM.scrollTop;
  pane.view?.destroy(); pane.view = null;
  pane.stop?.(); pane.stop = null;
  pane.body.replaceChildren();
}

/** Puts the saved share of the width on the left side. */
export function sizePanes() {
  panes[0].el.style.flexGrow = panes.length > 1 ? String(prefs.split) : "1";
  if (panes[1]) panes[1].el.style.flexGrow = String(1 - prefs.split);
}

export function removePane(i: number) {
  clearPane(panes[i]); panes[i].el.remove(); panes.splice(i, 1); app.active = 0;
  panes.forEach(p => { p.mirror = false; p.url = undefined; });
  sizePanes();
}

export function toggleSplit() {
  if (panes.length > 1) { const keep = cur(); removePane(panes[1].mirror ? 1 : 1 - app.active); panes[0].tab = keep; }
  else {
    const other = tabs.find(x => x !== cur());
    addPane(); app.active = 1;
    if (other) panes[1].tab = other;
    else { const tab = makeTab(null, emptyFile()); tabs.push(tab); panes[1].tab = tab; }
  }
  renderAll(); persist();
}

export function show(tab: Tab) {
  const other = panes.findIndex((p, i) => i !== app.active && p.tab === tab);
  if (other >= 0) app.active = other;
  else panes[app.active].tab = tab;
  renderAll();
  panes[app.active].view?.focus();
  persist();
}

export function renderPane(pane: Pane) {
  // A web page keeps running while other things are drawn.
  if (pane.url && pane.body.querySelector("iframe")?.dataset.url === pane.url) return;
  clearPane(pane);
  if (pane.url) { pane.foot.hidden = true; pane.el.classList.remove("split-on"); return webView(pane); }
  if (pane.mirror) {
    const source = panes[0].tab;
    pane.shows = source && modesFor(source).length ? source : undefined;
    pane.el.classList.remove("split-on");
    pane.foot.hidden = true;
    if (!pane.shows) pane.body.append(h("div", { className: "center" }, "This file has no preview."));
    else if (modesFor(pane.shows)[1][0] === "preview") previewView(pane, pane.shows);
    else tableView(pane, pane.shows);
    return;
  }
  const tab = pane.tab;
  pane.shows = tab ?? undefined;
  pane.el.classList.toggle("split-on", panes.length > 1 && panes.indexOf(pane) === app.active);
  pane.foot.hidden = !tab;
  if (!tab) return;
  if (tab.kind === "large") largeView(pane, tab);
  else if (tab.kind === "image") imageView(pane, convertFileSrc(tab.path!));
  else if (tab.kind === "binary") {
    pane.body.append(h("div", { className: "center" }, "This is not a text file."));
    pane.foot.replaceChildren(h("button", {}, "Binary"), h("button", {}, human(tab.size)));
  }
  else if (tab.mode === "preview") previewView(pane, tab);
  else if (tab.mode === "table") tableView(pane, tab);
  else {
    pane.view = new EditorView({ state: tab.state!, parent: pane.body });
    // The state may be older than the preference.
    pane.view.dispatch({ effects: wrapC.reconfigure(prefs.wrap ? EditorView.lineWrapping : []) });
    const view = pane.view;
    requestAnimationFrame(() => (view.scrollDOM.scrollTop = tab.scroll));
  }
  renderStatus(pane);
}

export function renderStatus(pane: Pane) {
  const tab = pane.tab;
  if (!tab) return;
  const item = (label: string, onclick?: () => void) => h("button", { onclick: onclick ?? (() => {}) }, label);
  let items: Node[];
  if (tab.kind !== "text") return; // viewers write their own
  else if (tab.mode !== "text") items = [item(tab.mode === "table" ? "Table" : "Preview")];
  else {
    const s = tab.state!, sel = s.selection.main, line = s.doc.lineAt(sel.head);
    const extra = s.selection.ranges.length > 1 ? ` · ${s.selection.ranges.length} carets` : sel.empty ? "" : ` (${sel.to - sel.from} selected)`;
    items = [
      item(tab.lang, () => commands.language()),
      item(`Ln ${line.number}, Col ${sel.head - line.from + 1}${extra}`, () => commands.goto()),
      item(tab.indent === "\t" ? "Tabs" : `Spaces: ${tab.indent.length}`, () => pick("Indentation", [["Tabs", "\t"], ["2 spaces", "  "], ["4 spaces", "    "], ["8 spaces", "        "]], v => {
        tab.indent = v; prefs.indent = v; apply(tab, { effects: indentC.reconfigure([indentUnit.of(v), EditorState.tabSize.of(4)]) }); renderStatus(pane);
      })),
      item(tab.encoding, () => pick("Encoding for the next save", ["UTF-8", "UTF-8 BOM", "UTF-16LE", "UTF-16BE", "Latin-1"].map(x => [x, x]), v => setFormat(tab, "encoding", v))),
      item(tab.eol, () => pick("Line endings", ["LF", "CRLF", "CR"].map(x => [x, x]), v => setFormat(tab, "eol", v))),
    ];
  }
  pane.foot.replaceChildren(...items);
}

export function setFormat(tab: Tab, key: "encoding" | "eol", value: string) {
  tab[key] = value; tab.dirty = true; renderAll(false); persist();
}
