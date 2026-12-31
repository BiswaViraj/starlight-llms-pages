import type { Element } from "hast";
import type { List, RootContent } from "mdast";
import { boldLine, flowOf, type Handlers, list, named, oneLine, paragraph, plain, raw, wordsOf } from "./convert.ts";
import {
  attribute,
  classed,
  classesOf,
  elementsIn,
  every,
  first,
  hasClass,
  isElement,
  lineOf,
  tagged,
} from "./html.ts";

const ALERTS: Record<string, string> = { note: "NOTE", tip: "TIP", caution: "WARNING", danger: "CAUTION" };

const kindOf = (aside: Element): string => {
  const name = classesOf(aside).find((name) => name.startsWith("starlight-aside--")) ?? "";
  return ALERTS[name.slice("starlight-aside--".length)] ?? "NOTE";
};

const closeUp = (node: RootContent): RootContent => {
  if (node.type === "list" || node.type === "listItem") node.spread = false;
  if ("children" in node) for (const child of node.children) closeUp(child);
  return node;
};

export const starlightHandlers = (usualTitles: readonly string[]): Handlers => ({
  "starlight-aside"(state, node) {
    const title = first(classed("starlight-aside__title"), node);
    const content = flowOf(state, first(classed("starlight-aside__content"), node));
    const mark = [raw(`[!${kindOf(node)}]`), plain("\n")];
    if (title && !usualTitles.includes(lineOf(title)))
      return {
        type: "blockquote",
        children: [paragraph(...mark, { type: "strong", children: wordsOf(state, title) }), ...content],
      };
    const [opening, ...rest] = content;
    if (opening?.type !== "paragraph")
      return { type: "blockquote", children: [paragraph(...mark.slice(0, 1)), ...content] };
    return { type: "blockquote", children: [paragraph(...mark, ...opening.children), ...rest] };
  },
  "starlight-tabs"(state, node) {
    const names = every(({ properties }) => properties.role === "tab", node).map(lineOf);
    const panels = elementsIn(node).filter((child) => child.properties.role === "tabpanel");
    return named(panels.map((panel, index) => ({ name: names[index] ?? "", content: flowOf(state, panel) })));
  },
  "starlight-file-tree": (state, node) => (state.all(node) as RootContent[]).map(closeUp),
  "sl-link-card"(state, node) {
    const link = first(tagged("a"), node);
    const about = first(classed("description"), node);
    return paragraph(
      ...(link ? wordsOf(state, { ...node, children: [link] }) : []),
      ...(about ? [plain(": "), ...wordsOf(state, about)] : []),
    );
  },
  "starlight-card"(state, node) {
    const title = elementsIn(node).find((child) => hasClass(child, "title"));
    const body = elementsIn(node).find((child) => hasClass(child, "body"));
    if (!title || !body) return state.toFlow(state.all(node));
    return [paragraph({ type: "strong", children: wordsOf(state, title) }), ...flowOf(state, body)];
  },
  "starlight-tagline": (state, node) => paragraph(...wordsOf(state, node)),
  "starlight-actions": (state, node): List =>
    list(elementsIn(node).map((link) => [paragraph(...wordsOf(state, { ...node, children: [link] }))])),
  details(state, node) {
    const summary = elementsIn(node).find((child) => isElement(child, "summary"));
    if (!summary) return state.toFlow(state.all(node));
    if (first(classed("tree-entry"), summary)) return state.all(node);
    const content = { ...node, children: node.children.filter((child) => child !== summary) };
    return [boldLine(lineOf(summary)), ...flowOf(state, content)];
  },
  button: (_, node) => paragraph(oneLine(node)),
  video: (_, node) => {
    const address = attribute(node, "src") ?? attribute(first(tagged("source"), node) ?? node, "src") ?? "";
    const name = attribute(node, "title") ?? attribute(node, "ariaLabel") ?? address.split("/").at(-1) ?? address;
    return address ? { type: "link", url: address, children: [plain(name)] } : undefined;
  },
});
