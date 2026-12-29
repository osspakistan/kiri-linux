import { Chunk } from "@codemirror/merge";
import { RangeSet, type Extension } from "@codemirror/state";
import { GutterMarker, gutter } from "@codemirror/view";
import { h } from "../lib/dom";
import { type Tab } from "../types";

export class Mark extends GutterMarker {
  constructor(readonly cls: string) { super(); }
  toDOM() { return h("div", { className: this.cls }); }
}

/** Bars for the lines that differ from the last commit. */
export function changeGutter(tab: () => Tab | undefined): Extension {
  return gutter({
    class: "cm-changes",
    markers(view) {
      const head = tab()?.head;
      const doc = view.state.doc;
      if (!head || doc.length > 2_000_000) return RangeSet.empty;
      const marks: any[] = [];
      for (const c of Chunk.build(head, doc)) {
        const added = c.fromA === c.toA, removed = c.fromB === c.toB;
        const cls = removed ? "chg-del" : added ? "chg-add" : "chg-mod";
        let pos = Math.min(c.fromB, doc.length);
        const end = removed ? pos : Math.min(c.toB - 1, doc.length);
        for (;;) {
          const line = doc.lineAt(pos);
          marks.push(new Mark(cls).range(line.from));
          if (line.to >= end) break;
          pos = line.to + 1;
        }
      }
      return RangeSet.of(marks, true);
    },
  });
}

export function blameGutter(lines: string[]): Extension {
  class Who extends GutterMarker {
    constructor(readonly text: string) { super(); }
    toDOM() { return h("div", { className: "who", title: this.text }, this.text); }
  }
  return gutter({ class: "cm-blame", lineMarker: (view, line) => new Who(lines[view.state.doc.lineAt(line.from).number - 1] ?? "not committed") });
}
