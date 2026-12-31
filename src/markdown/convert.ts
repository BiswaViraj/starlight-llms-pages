import type { Element } from "hast";
import type { Handle, State } from "hast-util-to-mdast";
import type { Html, List, ListItem, Paragraph, PhrasingContent, RootContent, Text } from "mdast";
import { holdsMoreThan, lineOf } from "./html.ts";

export type Flow = ListItem["children"];
export type Handlers = Record<string, Handle>;

export const plain = (value: string): Text => ({ type: "text", value });

export const raw = (value: string): Html => ({ type: "html", value });

export const paragraph = (...children: PhrasingContent[]): Paragraph => ({ type: "paragraph", children });

export const boldLine = (value: string): Paragraph => paragraph({ type: "strong", children: [plain(value)] });

export const codeWord = (value: string): PhrasingContent => ({ type: "inlineCode", value });

export const flowOf = (state: State, node: Element | undefined): Flow =>
  node ? (state.toFlow(state.all(node)) as Flow) : [];

export const wordsOf = (state: State, node: Element): PhrasingContent[] => {
  const nodes = state.all(node) as RootContent[];
  return nodes.flatMap((child) => (child.type === "paragraph" ? child.children : [child as PhrasingContent]));
};

export const asItIs: Handle = (state, node) => state.toFlow(state.all(node));

export const madeOf =
  (partsOf: (node: Element) => (Element | undefined)[], write: Handle): Handle =>
  (state, node, parent) =>
    (holdsMoreThan(node, partsOf(node)) ? asItIs : write)(state, node, parent);

const isShort = (children: Flow): boolean =>
  children.every(({ type }, index) => (index === 0 ? type === "paragraph" : type === "list"));

export const list = (items: Flow[], isLoose = false): List => ({
  type: "list",
  spread: isLoose,
  children: items.map((children) => ({ type: "listItem", spread: isLoose || !isShort(children), children })),
});

export const named = (parts: { name: string; content: Flow }[]): List =>
  list(
    parts.map(({ name, content }) => [boldLine(name), ...content]),
    true,
  );

export const oneLine = (node: Element | undefined): Text => plain(lineOf(node));
