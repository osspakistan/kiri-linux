import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { openPath } from "../files";
import { debounce, dirname, h } from "../lib/dom";
import { type Pane, type Tab } from "../types";
import { htmlView } from "./web";

export const previewRefresh = new Map<Pane, () => void>();

export function refreshPreviews(tab: Tab) {
  for (const [pane, f] of previewRefresh) if (pane.shows === tab) f();
}

export function previewView(pane: Pane, tab: Tab) {
  if (/\.html?$/i.test(tab.title)) return htmlView(pane, tab);
  const box = h("div", { className: "md" });
  pane.body.append(box);
  const draw = async () => {
    const text = tab.state!.doc.toString();
    if (/\.svg$/i.test(tab.title)) {
      // As an <img>, an SVG runs no script and loads nothing.
      box.replaceChildren(h("img", { src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}` }));
      return;
    }
    const html = await invoke<string>("markdown", { text });
    const scroll = box.scrollTop;
    box.innerHTML = html;
    // Pictures beside the file load; the internet does not.
    box.querySelectorAll("img").forEach((img: HTMLImageElement) => {
      const src = img.getAttribute("src") ?? "";
      if (/^(https?:|\/\/|data:)/.test(src) || !tab.path) return;
      const path = `${dirname(tab.path)}/${decodeURI(src)}`;
      invoke("open_file", { path }).then(() => (img.src = convertFileSrc(path))).catch(() => {});
    });
    box.querySelectorAll("a").forEach((a: HTMLAnchorElement) => a.addEventListener("click", ev => {
      ev.preventDefault();
      const href = a.getAttribute("href") ?? "";
      if (/^https?:/.test(href)) openUrl(href);
      else if (href.startsWith("#")) box.querySelector(`[id="${CSS.escape(href.slice(1))}"]`)?.scrollIntoView();
      else if (tab.path) openPath(`${dirname(tab.path)}/${decodeURI(href.split("#")[0])}`);
    }));
    box.scrollTop = scroll;
  };
  const later = debounce(150, draw);
  previewRefresh.set(pane, later);
  pane.stop = () => previewRefresh.delete(pane);
  draw();
}
