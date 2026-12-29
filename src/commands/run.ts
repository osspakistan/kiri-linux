import { save } from "../files";
import { base, dirname, toast } from "../lib/dom";
import { cur } from "../state";
import { runInTerminal } from "../terminal";
import { commands } from "./index";

/** What runs a file, by its extension. */
export function runner(path: string): string | null {
  const q = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
  const file = q(path), out = q(`/tmp/kiri-run-${base(path).replace(/\W/g, "_")}`);
  const ext = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  const table: Record<string, string> = {
    py: `python3 ${file}`, js: `node ${file}`, mjs: `node ${file}`, cjs: `node ${file}`, ts: `node ${file}`,
    sh: `bash ${file}`, bash: `bash ${file}`, zsh: `zsh ${file}`, rb: `ruby ${file}`, php: `php ${file}`, lua: `lua ${file}`,
    go: `go run ${file}`, swift: `swift ${file}`, java: `java ${file}`,
    rs: `rustc ${file} -o ${out} && ${out}`, c: `gcc ${file} -o ${out} && ${out}`, cpp: `g++ ${file} -o ${out} && ${out}`,
  };
  return table[ext] ?? null;
}

export async function runFile() {
  const tab = cur();
  if (!tab?.state) return;
  if (/\.(html?|md|markdown|svg|csv|tsv)$/i.test(tab.title)) {
    if (tab.dirty && !(await save(tab))) return;
    return commands.previewSide();
  }
  if ((tab.dirty || !tab.path) && !(await save(tab))) return;
  const command = runner(tab.path!);
  if (!command) return toast(`Kiri does not know how to run ${tab.title}. Use the terminal.`);
  runInTerminal(command, dirname(tab.path!));
}
