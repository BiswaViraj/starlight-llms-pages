import type { Element, ElementContent } from "hast";
import type { List, RootContent } from "mdast";
import {
  asItIs,
  boldLine,
  flowOf,
  type Handlers,
  list,
  madeOf,
  named,
  oneLine,
  paragraph,
  plain,
  raw,
  wordsOf,
} from "./convert.ts";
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

const asideParts = (node: Element) =>
  ["starlight-aside__title", "starlight-aside__content"].map((name) => first(classed(name), node));

const linkCardParts = (node: Element) => [first(tagged("a"), node), first(classed("description"), node)];

const cardParts = (node: Element) => [
  elementsIn(node).find((child) => isElement(child, "p") && hasClass(child, "title")),
  elementsIn(node).find((child) => hasClass(child, "body")),
];

export const starlightHandlers = (usualTitles: readonly string[]): Handlers => ({
  "starlight-aside": madeOf(asideParts, (state, node) => {
    const [title, body] = asideParts(node);
    const content = flowOf(state, body);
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
  }),
  "starlight-tabs"(state, node) {
    const bar = elementsIn(node).find((child) => hasClass(child, "tablist-wrapper"));
    const names = bar ? every(({ properties }) => properties.role === "tab", bar).map(lineOf) : [];
    const panels = elementsIn(node).filter((child) => child.properties.role === "tabpanel");
    const known = new Set<ElementContent | undefined>([bar, ...panels]);
    const tabs = panels.map((panel, index) => ({ name: names[index] ?? "", content: flowOf(state, panel) }));
    const others = flowOf(state, { ...node, children: node.children.filter((child) => !known.has(child)) });
    return [...(tabs.length > 0 ? [named(tabs)] : []), ...others];
  },
  "starlight-file-tree": (state, node) => (state.all(node) as RootContent[]).map(closeUp),
  "sl-link-card": madeOf(linkCardParts, (state, node) => {
    const [link, about] = linkCardParts(node);
    return paragraph(
      ...(link ? wordsOf(state, { ...node, children: [link] }) : []),
      ...(about ? [plain(": "), ...wordsOf(state, about)] : []),
    );
  }),
  "starlight-card": madeOf(cardParts, (state, node) => {
    const [title, body] = cardParts(node);
    return [...(title ? [paragraph({ type: "strong", children: wordsOf(state, title) })] : []), ...flowOf(state, body)];
  }),
  "starlight-tagline": (state, node) => paragraph(...wordsOf(state, node)),
  "starlight-actions": madeOf(
    elementsIn,
    (state, node): List =>
      list(elementsIn(node).map((link) => [paragraph(...wordsOf(state, { ...node, children: [link] }))])),
  ),
  details(state, node, parent) {
    const summary = elementsIn(node).find((child) => isElement(child, "summary"));
    if (!summary) return asItIs(state, node, parent);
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
