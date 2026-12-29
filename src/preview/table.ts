import { h } from "../lib/dom";
import { type Pane, type Tab } from "../types";
import { virtual } from "../viewers/virtual";

export function parseCsv(text: string, sep: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

export const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function tableView(pane: Pane, tab: Tab) {
  const text = tab.state!.doc.toString();
  const first = text.slice(0, text.indexOf("\n") >>> 0);
  const sep = [",", ";", "\t", "|"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const [head = [], ...data] = parseCsv(text, sep);
  let order = data.map((_, i) => i), col = -1, dir = 0;
  const filters = head.map(() => "");
  const template = `70px repeat(${head.length}, minmax(140px, 1fr))`;
  const update = () => {
    order = data.map((_, i) => i).filter(i => filters.every((f, c) => !f || (data[i][c] ?? "").toLowerCase().includes(f)));
    if (dir) order.sort((a, b) => {
      const x = data[a][col] ?? "", y = data[b][col] ?? "";
      if (!x || !y) return !x && !y ? 0 : !x ? 1 : -1;
      return dir * collator.compare(x, y);
    });
    titles.forEach((el, c) => (el.textContent = `${c === col && dir ? (dir > 0 ? "↑ " : "↓ ") : ""}${head[c]}`));
    v.go(0);
    pane.foot.replaceChildren(...["CSV", sep === "\t" ? "Tab" : sep, `${order.length} of ${data.length} rows`].map(x => h("button", {}, x)));
  };
  const titles = head.map((name, c) => h("button", { onclick: () => { dir = col !== c ? 1 : dir === 1 ? -1 : dir === -1 ? 0 : 1; col = c; update(); } }, name));
  const header = h("div", { className: "thead", style: `grid-template-columns:${template}` }, h("span"),
    ...head.map((_, c) => h("span", {}, titles[c], h("input", { placeholder: "filter", oninput: (ev: Event) => { filters[c] = (ev.target as HTMLInputElement).value.toLowerCase(); update(); } }))));
  pane.body.append(header);
  const v = virtual(pane.body, () => order.length, (from, n) => order.slice(from, from + n).map(i =>
    h("div", { className: "trow", style: `grid-template-columns:${template}` }, h("span", { className: "num" }, String(i + 2)),
      ...head.map((_, c) => h("span", { title: data[i][c] ?? "", onclick: () => navigator.clipboard.writeText(data[i][c] ?? "") }, (data[i][c] ?? "").split("\n")[0])))));
  v.box.addEventListener("scroll", () => (header.scrollLeft = v.box.scrollLeft));
  pane.stop = v.stop;
  update();
}
