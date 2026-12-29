// One terminal under the editor. The shell runs in Rust; this draws it.
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import "@xterm/xterm/css/xterm.css";

interface Host { height: () => number; setHeight: (px: number) => void; onLink: (url: string) => void; zoom: () => number }
let host: Host;
let term: Terminal | null = null;
let fit: FitAddon;
let running: Promise<void> | null = null;

const box = () => document.getElementById("term")!;
const bar = () => document.getElementById("termbar")!;
export const terminalHasFocus = () => box().contains(document.activeElement);

function colors() {
  const v = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return { background: v("--surface"), foreground: v("--fg"), cursor: v("--focus"), selectionBackground: v("--selection"),
    black: v("--fg"), red: v("--syn-tag"), green: v("--syn-string"), yellow: v("--syn-number"), blue: v("--syn-function"),
    magenta: v("--syn-keyword"), cyan: v("--syn-type"), white: v("--fg-muted") };
}
export function themeTerminal(zoom: number) {
  if (!term) return;
  term.options.theme = colors();
  term.options.fontSize = 13 * zoom;
  term.options.fontFamily = getComputedStyle(document.documentElement).getPropertyValue("--code");
}

async function start(cwd: string | null) {
  term = new Terminal({ cursorBlink: true, scrollback: 5000 });
  fit = new FitAddon();
  term.loadAddon(fit);
  term.loadAddon(new WebLinksAddon((_, url) => host.onLink(url)));
  themeTerminal(host.zoom());
  term.open(box());
  fit.fit();
  term.attachCustomKeyEventHandler(ev => {
    if (ev.ctrlKey && ev.shiftKey && ev.code === "KeyC") { if (ev.type === "keydown") navigator.clipboard.writeText(term!.getSelection()); return false; }
    if (ev.ctrlKey && ev.shiftKey && ev.code === "KeyV") return false; // the web view pastes
    return !(ev.ctrlKey && ev.key === "`");
  });
  await invoke("term_open", { cwd, cols: term.cols, rows: term.rows });
  term.onData(data => void invoke("term_write", { data }));
  term.onResize(({ cols, rows }) => void invoke("term_resize", { cols, rows }));
}

function showBox(visible: boolean) {
  box().hidden = bar().hidden = !visible;
  box().style.height = `${host.height()}px`;
}

async function ensure(cwd: string | null) {
  showBox(true);
  running ??= start(cwd);
  await running;
  fit.fit();
}

export async function toggleTerminal(cwd: string | null) {
  if (!box().hidden && terminalHasFocus()) { showBox(false); document.querySelector<HTMLElement>(".cm-content")?.focus(); return; }
  await ensure(cwd);
  term!.focus();
}

export async function runInTerminal(command: string, cwd: string) {
  await ensure(cwd);
  // Ctrl+U clears what was typed on the line. The folder is the file's.
  await invoke("term_write", { data: `\x15cd '${cwd.replace(/'/g, `'\\''`)}' && ${command}\r` });
  term!.focus();
}

export function initTerminal(h: Host) {
  host = h;
  void listen<string>("term-data", ev => term?.write(ev.payload));
  void listen("term-exit", () => { term?.dispose(); term = null; running = null; box().replaceChildren(); showBox(false); });
  new ResizeObserver(() => { if (term && !box().hidden) fit.fit(); }).observe(box());
  bar().addEventListener("pointerdown", down => {
    const from = box().offsetHeight;
    const move = (e: PointerEvent) => { box().style.height = `${Math.min(innerHeight - 160, Math.max(80, from + down.clientY - e.clientY))}px`; };
    addEventListener("pointermove", move);
    addEventListener("pointerup", () => { removeEventListener("pointermove", move); host.setHeight(box().offsetHeight); }, { once: true });
  });
}
