import { EditorState, Text } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

export type Kind = "text" | "large" | "image" | "binary";

export type Mode = "text" | "preview" | "table";

export interface Opened { kind: Kind; text: string; encoding: string; eol: string; size: number; mtime: number }

export interface Entry { name: string; path: string; dir: boolean }

export interface Repo { root: string; branch: string; status: Record<string, string> }

export interface Arg { path: string; line?: number; col?: number }

export interface Tab {
  id: number; path: string | null; title: string; kind: Kind; mode: Mode;
  state: EditorState | null; saved: Text; dirty: boolean; encoding: string; eol: string; mtime: number;
  size: number; lang: string; indent: string; preview: boolean; scroll: number; blame: boolean;
  head: Text | null;
}

export interface Pane { el: HTMLElement; body: HTMLElement; foot: HTMLElement; view: EditorView | null; tab: Tab | null; stop: (() => void) | null; mirror?: boolean; shows?: Tab; url?: string }
