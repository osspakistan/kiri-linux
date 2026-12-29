import { h } from "../lib/dom";
import { type Pane } from "../types";

export function imageView(pane: Pane, src: string) {
  let zoom = 1;
  const img = h("img", { src, draggable: false });
  const box = h("div", { className: "image" }, img);
  const info = (extra = "") => pane.foot.replaceChildren(h("button", {}, "Image"), h("button", {}, `${img.naturalWidth} × ${img.naturalHeight}`), h("button", {}, `${Math.round(zoom * 100)} %`), extra);
  img.addEventListener("load", () => info());
  box.addEventListener("wheel", (ev: WheelEvent) => {
    if (!ev.ctrlKey) return;
    ev.preventDefault();
    zoom = Math.min(16, Math.max(0.05, zoom * Math.exp(-ev.deltaY / 300)));
    img.style.maxWidth = img.style.maxHeight = "none"; img.style.width = `${img.naturalWidth * zoom}px`; info();
  }, { passive: false });
  box.addEventListener("dblclick", () => { zoom = 1; img.removeAttribute("style"); info(); });
  pane.body.append(box);
}
