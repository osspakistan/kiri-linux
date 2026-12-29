import { $, h, type Child } from "../lib/dom";
import { app, panes } from "../state";

export let overlayClose: (() => void) | null = null;

export function hide() { $("#over").hidden = true; const f = overlayClose; overlayClose = null; f?.(); panes[app.active]?.view?.focus(); }

export function overlay(...kids: Child[]): HTMLElement {
  overlayClose?.(); overlayClose = null;
  const dialog = h("div", { className: "dialog" }, ...kids);
  $("#over").replaceChildren(dialog); $("#over").hidden = false;
  return dialog;
}

export function ask(message: string, answers: string[]): Promise<string | false> {
  return new Promise(resolve => {
    const done = (a: string | false) => { overlayClose = null; hide(); resolve(a === "Cancel" ? false : a); };
    const d = overlay(h("h3", {}, message), h("div", { className: "buttons" }, ...answers.map(a => h("button", { onclick: () => done(a) }, a))));
    overlayClose = () => resolve(false);
    d.querySelector("button")!.focus();
  });
}

export interface Item { label: string; hint?: string; run: () => void }

/** A field over a list: the palette, pickers and searches. */
export function list(placeholder: string, source: (query: string) => Item[] | Promise<Item[]>, initial = "") {
  const input = h("input", { placeholder, value: initial }), rows = h("div", { className: "list" });
  overlay(input, rows);
  let items: Item[] = [], at = 0, ticket = 0;
  const paint = () => {
    rows.replaceChildren(...items.map((it, i) => h("div", { className: `row${i === at ? " on" : ""}`, onclick: () => choose(i) },
      h("span", { className: "name" }, it.label), h("kbd", {}, it.hint ?? ""))));
    rows.children[at]?.scrollIntoView({ block: "nearest" });
  };
  const choose = (i: number) => { const it = items[i]; if (it) { hide(); it.run(); } };
  const update = async () => { const mine = ++ticket; const next = await source(input.value); if (mine === ticket) { items = next; at = 0; paint(); } };
  input.addEventListener("input", update);
  input.addEventListener("keydown", (ev: KeyboardEvent) => {
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); at = (at + (ev.key === "ArrowDown" ? 1 : -1) + items.length) % (items.length || 1); paint(); }
    else if (ev.key === "Enter") { ev.preventDefault(); choose(at); } // or the key also reaches the editor
  });
  input.focus();
  update();
  return () => { if (input.isConnected) update(); };
}

export const pick = (title: string, options: string[][], chosen: (value: string) => void) =>
  list(title, q => options.filter(o => fuzzy(q, o[0]) >= 0).map(([label, value]) => ({ label, run: () => chosen(value) })));

export function prompt_(title: string, value: string, done: (v: string) => void) {
  const input = h("input", { value, placeholder: title });
  overlay(h("h3", {}, title), input);
  input.addEventListener("keydown", (ev: KeyboardEvent) => { if (ev.key === "Enter" && input.value) { ev.preventDefault(); hide(); done(input.value); } });
  input.focus(); input.select();
}

/** The letters of the query in order; higher is better, -1 is no match. */
export function fuzzy(query: string, text: string): number {
  const q = query.toLowerCase(), s = text.toLowerCase();
  let at = -1, score = 0;
  for (const c of q) {
    const next = s.indexOf(c, at + 1);
    if (next < 0) return -1;
    score += next === at + 1 ? 5 : 1;
    if (next === 0 || "/_-. ".includes(s[next - 1])) score += 3;
    at = next;
  }
  return score * 100 - s.length;
}
