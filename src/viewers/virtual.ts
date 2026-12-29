import { h } from "../lib/dom";
import { prefs } from "../state";

/** Draws only the rows on screen. Past the browser's height limit the scroll
 *  bar maps to rows in proportion. */
export function virtual(host: HTMLElement, count: () => number, draw: (from: number, n: number) => Promise<Node[]> | Node[]) {
  const ROW = 21 * prefs.zoom, MAX = 8_000_000;
  const spacer = h("div", { className: "spacer" }), rows = h("div", { className: "rows mono" });
  const box = h("div", { className: "virtual" }, spacer, rows);
  host.append(box);
  let ticket = 0, first = 0;
  const visible = () => Math.ceil(box.clientHeight / ROW) + 1;
  async function paint() {
    const total = count(), height = Math.min(total * ROW + 60, MAX), n = visible(), mine = ++ticket;
    spacer.style.height = `${height}px`;
    first = height < MAX ? Math.floor(box.scrollTop / ROW) : Math.floor((box.scrollTop / (height - box.clientHeight)) * Math.max(0, total - n + 3));
    const nodes = await draw(first, Math.max(0, Math.min(n, total - first)));
    if (mine !== ticket) return;
    rows.style.top = `${height < MAX ? first * ROW : box.scrollTop}px`;
    rows.replaceChildren(...nodes);
  }
  box.addEventListener("scroll", () => void paint());
  const observer = new ResizeObserver(() => void paint());
  observer.observe(box);
  return {
    box, paint,
    go(row: number) {
      const total = count(), height = Math.min(total * ROW + 60, MAX);
      box.scrollTop = height < MAX ? Math.max(0, row - 3) * ROW : (row / Math.max(1, total - visible() + 3)) * (height - box.clientHeight);
      void paint();
    },
    atEnd: () => box.scrollTop + box.clientHeight >= box.scrollHeight - 2 * ROW,
    end() { box.scrollTop = box.scrollHeight; },
    stop: () => observer.disconnect(),
  };
}
