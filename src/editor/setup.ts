import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { HighlightStyle, bracketMatching, foldGutter, foldKeymap, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { highlightSelectionMatches, search, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, crosshairCursor, drawSelection, dropCursor, highlightActiveLine, highlightActiveLineGutter, highlightSpecialChars, keymap, lineNumbers, rectangularSelection } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { renderStatus } from "../panes";
import { refreshPreviews } from "../preview/markdown";
import { persist } from "../session";
import { panes, prefs, tabs } from "../state";
import { renderTabs, renderTop } from "../ui/topbar";
import { changeGutter } from "./gutters";

export const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.self, t.modifier], color: "var(--syn-keyword)" },
  { tag: [t.string, t.special(t.string), t.monospace], color: "var(--syn-string)" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "var(--syn-number)" },
  { tag: [t.comment, t.quote], color: "var(--syn-comment)" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.link, t.url], color: "var(--syn-function)" },
  { tag: [t.typeName, t.className, t.namespace], color: "var(--syn-type)" },
  { tag: [t.propertyName, t.definition(t.propertyName)], color: "var(--syn-property)" },
  { tag: t.tagName, color: "var(--syn-tag)" },
  { tag: t.attributeName, color: "var(--syn-attribute)" },
  { tag: [t.punctuation, t.operator, t.bracket], color: "var(--syn-punctuation)" },
  { tag: t.heading, color: "var(--syn-heading)", fontWeight: "bold" },
  { tag: [t.escape, t.regexp], color: "var(--syn-escape)" },
  { tag: t.strong, fontWeight: "bold" },
  { tag: t.emphasis, fontStyle: "italic" },
]);

export const langC = new Compartment(), wrapC = new Compartment(), indentC = new Compartment(), blameC = new Compartment();

export function detectIndent(text: string): string {
  let tabsN = 0, spaces = 0;
  const steps: Record<number, number> = {};
  let prev = 0;
  for (const line of text.slice(0, 20_000).split("\n")) {
    if (line.startsWith("\t")) tabsN++;
    const n = line.length - line.trimStart().length;
    if (line.startsWith("  ")) { spaces++; const d = n - prev; if (d > 1 && d <= 8) steps[d] = (steps[d] ?? 0) + 1; }
    if (line.trim()) prev = n;
  }
  if (tabsN > spaces) return "\t";
  const best = Object.entries(steps).sort((a, b) => b[1] - a[1])[0];
  return best ? " ".repeat(+best[0]) : prefs.indent;
}

export function newState(id: number, text: string, indent: string): EditorState {
  const find = () => tabs.find(x => x.id === id);
  return EditorState.create({
    doc: text,
    extensions: [
      blameC.of([]), lineNumbers(), changeGutter(find), foldGutter(), highlightSpecialChars(), history(), drawSelection(), dropCursor(),
      EditorState.allowMultipleSelections.of(true), indentOnInput(), bracketMatching(), closeBrackets(),
      rectangularSelection(), crosshairCursor(), highlightActiveLine(), highlightActiveLineGutter(), highlightSelectionMatches(),
      search({ top: true }), syntaxHighlighting(highlight),
      keymap.of([...closeBracketsKeymap, ...searchKeymap, ...historyKeymap, ...foldKeymap, indentWithTab, ...defaultKeymap]),
      langC.of([]), wrapC.of(prefs.wrap ? EditorView.lineWrapping : []),
      indentC.of([indentUnit.of(indent), EditorState.tabSize.of(4)]),
      EditorView.updateListener.of(u => {
        const tab = find();
        if (!tab) return;
        tab.state = u.state;
        if (u.docChanged) {
          const dirty = !u.state.doc.eq(tab.saved);
          if (tab.preview) { tab.preview = false; renderTabs(); }
          if (dirty !== tab.dirty) { tab.dirty = dirty; renderTabs(); renderTop(); }
          persist();
          refreshPreviews(tab);
        }
        if (u.selectionSet || u.docChanged) for (const p of panes) if (p.tab === tab) renderStatus(p);
      }),
    ],
  });
}
