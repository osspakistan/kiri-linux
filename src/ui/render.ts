import { removePane, renderPane, renderStatus } from "../panes";
import { panes } from "../state";
import { renderTree } from "./sidebar";
import { modesFor, renderTabs, renderTop } from "./topbar";

export function renderAll(rebuild = true) {
  const left = panes[0].tab;
  if (rebuild && panes[1]?.mirror && !panes[1].url && (!left || left.mode !== "text" || !modesFor(left).length)) removePane(1);
  renderTabs();
  if (rebuild) panes.forEach(renderPane);
  else panes.forEach(renderStatus);
  renderTree();
  renderTop();
}
