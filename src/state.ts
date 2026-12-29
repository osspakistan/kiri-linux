import { type Pane, type Tab } from "./types";
import type { Repo } from "./types";

/** The values that change and that more than one module reads. */
export const app = {
  untitled: 1,
  folder: null as string | null,
  recent: [] as string[],
  repo: null as Repo | null,
  active: 0,
  ready: false,
  largeFind: null as (() => void) | null,
  largeGoto: null as ((line: number) => void) | null,
};

export const prefs = { mode: "system", theme: "honey", wrap: false, zoom: 1, sidebar: true, indent: "    ", font: "", split: 0.5, termHeight: 260 };

export const tabs: Tab[] = [];

export const closedStack: string[] = [];

export const openDirs = new Set<string>();

export const panes: Pane[] = [];

export const cur = () => panes[app.active]?.tab ?? null;
