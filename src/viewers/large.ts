import { invoke } from "@tauri-apps/api/core";
import { h, human } from "../lib/dom";
import { app, prefs } from "../state";
import { type Pane, type Tab } from "../types";
import { virtual } from "./virtual";

export function largeView(pane: Pane, tab: Tab) {
  const path = tab.path!;
  let lines = 0, matches: number[] | null = null, only = false, at = -1, info = "Counting lines…";
  const q = h("input", { placeholder: "Search the whole file (regex with .* button)" });
  let regex = false, matchCase = false;
  const toggle = (label: string, set: () => boolean) => h("button", { onclick: (ev: Event) => (ev.target as HTMLElement).classList.toggle("on", set()) }, label);
  const count = h("span");
  const bar = h("div", { className: "bigfind" }, q, toggle(".*", () => (regex = !regex)), toggle("Aa", () => (matchCase = !matchCase)),
    toggle("Only matches", () => { only = !only; v.go(0); return only; }), h("button", { onclick: () => step(1) }, "↓"), h("button", { onclick: () => step(-1) }, "↑"), count);
  pane.body.append(bar);
  const shown = () => (only && matches ? matches.length : lines);
  const v = virtual(pane.body, shown, async (from, n) => {
    const ids = only && matches ? matches.slice(from, from + n) : Array.from({ length: n }, (_, i) => from + i);
    if (!ids.length) return [];
    const texts = only && matches ? await Promise.all(ids.map(i => invoke<string[]>("big_lines", { path, from: i, count: 1 }).then(x => x[0] ?? "")))
      : await invoke<string[]>("big_lines", { path, from, count: n });
    const hit = new Set(matches ?? []);
    return ids.map((id, i) => h("div", { className: `row-line${hit.has(id) ? " hit" : ""}${matches?.[at] === id ? " at" : ""}${prefs.wrap ? " wrap" : ""}` },
      h("span", { className: "num" }, String(id + 1)), h("span", {}, texts[i] ?? "")));
  });
  function step(d: number) {
    if (!matches?.length) return;
    at = (at + d + matches.length) % matches.length;
    v.go(only ? at : matches[at]);
    count.textContent = `${at + 1} of ${matches.length} lines`;
  }
  async function run() {
    if (!q.value) { matches = null; count.textContent = ""; return v.paint(); }
    count.textContent = "Searching…";
    try {
      const f = await invoke<{ count: number; lines: number[] }>("big_search", { path, query: q.value, case: matchCase, regex });
      matches = f.lines; at = -1;
      count.textContent = `${f.count} matches`;
      step(1); v.paint();
    } catch (err) { count.textContent = String(err); }
  }
  q.addEventListener("keydown", (ev: KeyboardEvent) => { if (ev.key === "Enter") run(); });
  let busy = false;
  async function follow() {
    if (busy) return;
    busy = true;
    try {
      const end = lines > 0 && v.atEnd();
      const n = await invoke<number>("big_refresh", { path });
      const changed = n !== lines;
      lines = n;
      info = `${lines.toLocaleString()} lines`;
      if (changed) { await v.paint(); if (end) { v.end(); await v.paint(); } }
    } catch (err) { info = String(err); }
    busy = false;
    pane.foot.replaceChildren(...["Large file", info, "Read-only · following", human(tab.size)].map(x => h("button", {}, x)));
  }
  const timer = setInterval(follow, 1000);
  follow();
  app.largeFind = () => q.focus();
  app.largeGoto = line => { only = false; v.go(line - 1); };
  pane.stop = () => { clearInterval(timer); v.stop(); };
}
