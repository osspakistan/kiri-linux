export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;

export type Child = Node | string | null | false | undefined;

export function h(tag: string, props: Record<string, any> = {}, ...kids: Child[]): any {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k in el) (el as any)[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...(kids.filter(Boolean) as (Node | string)[]));
  return el;
}

export const base = (p: string) => p.replace(/\/+$/, "").split("/").pop() || p;

export const dirname = (p: string) => p.slice(0, p.lastIndexOf("/")) || "/";

export const human = (n: number) => n < 1024 ? `${n} B` : n < 1 << 20 ? `${(n / 1024).toFixed(1)} KB` : n < 1 << 30 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`;

export const debounce = (ms: number, f: () => void) => { let id = 0; return () => { clearTimeout(id); id = window.setTimeout(f, ms); }; };

export function toast(message: unknown) {
  const el = h("div", { className: "toast glass" }, String(message));
  document.body.append(el);
  setTimeout(() => el.remove(), 5000);
}
