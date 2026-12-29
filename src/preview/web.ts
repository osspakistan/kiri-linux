import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { h, toast } from "../lib/dom";
import { addPane, toggleSplit } from "../panes";
import { app, panes } from "../state";
import { type Pane, type Tab } from "../types";
import { renderAll } from "../ui/render";

/** A saved HTML file, run as a page. It has its own origin, so it reaches neither Kiri nor your files. */
export function htmlView(pane: Pane, tab: Tab) {
  if (!tab.path) return void pane.body.append(h("div", { className: "center" }, "Save the file to preview it."));
  const frame = h("iframe", { sandbox: "allow-scripts allow-forms allow-modals" });
  pane.body.append(frame);
  invoke("preview_allow", { path: tab.path }).then(() => (frame.src = `preview://localhost${tab.path!.split("/").map(encodeURIComponent).join("/")}`)).catch(toast);
}

export function webView(pane: Pane) {
  const address = h("input", { value: pane.url!, spellcheck: false });
  const frame = h("iframe", { sandbox: "allow-scripts allow-forms allow-modals allow-same-origin", src: pane.url! });
  frame.dataset.url = pane.url!;
  address.addEventListener("keydown", (ev: KeyboardEvent) => { if (ev.key === "Enter") previewAddress(address.value); });
  pane.body.append(h("div", { className: "bigfind" }, address,
    h("button", { title: "Reload", onclick: () => (frame.src = pane.url!) }, "↻"),
    h("button", { title: "Close", onclick: () => toggleSplit() }, "✕")), frame);
}

/** Only addresses on this computer: it is a preview, not a browser. */
export function previewAddress(text: string) {
  const url = /^https?:/.test(text) ? text : `http://${/^\d+$/.test(text) ? `localhost:${text}` : text}`;
  if (!/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?(\/|$)/.test(url)) return void openUrl(url);
  if (panes.length < 2) addPane();
  else if (app.active === 1) { panes[0].tab = panes[1].tab; }
  app.active = 0;
  Object.assign(panes[1], { mirror: true, url: url.replace("0.0.0.0", "localhost"), tab: null });
  renderAll();
}

export function reloadFrames() {
  panes.forEach(p => { const f = p.body.querySelector("iframe"); if (f?.src) f.src = f.src; });
}
