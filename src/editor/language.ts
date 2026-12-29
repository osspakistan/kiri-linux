import { LanguageDescription } from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { renderStatus } from "../panes";
import { panes } from "../state";
import { type Tab } from "../types";
import { langC } from "./setup";

/** Runs a change on a tab's state, on screen or not. */
export function apply(tab: Tab, spec: any) {
  const pane = panes.find(p => p.tab === tab && p.view);
  if (pane) pane.view!.dispatch(spec);
  else if (tab.state) tab.state = tab.state.update(spec).state;
}

export async function setLanguage(tab: Tab, desc: LanguageDescription | null) {
  tab.lang = desc?.name ?? "Plain Text";
  const support = desc ? await desc.load() : [];
  apply(tab, { effects: langC.reconfigure(support) });
  panes.forEach(p => p.tab === tab && renderStatus(p));
}

export const languageFor = (name: string) => LanguageDescription.matchFilename(languages, name);
