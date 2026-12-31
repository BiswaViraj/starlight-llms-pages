import type { Element, Nodes, Parents } from "hast";
import { fromParse5 } from "hast-util-from-parse5";
import { select, selectAll } from "hast-util-select";
import { parse } from "parse5";

const UNSEEN = [
  "script, style, template, select, starlight-tabs-restore, .sl-anchor-link, .sr-only, .katex",
  "[aria-hidden='true']",
  ".sl-openapi-key details > summary",
];

const textOf = (node: Nodes): string =>
  node.type === "text" ? node.value : "children" in node ? node.children.map(textOf).join("") : "";

const labelOf = (node: Element): string | undefined => {
  const { tagName, properties } = node;
  if (tagName === "img") return String(properties.alt ?? "");
  if (tagName === "input" && properties.type === "text") return String(properties.value);
  const isIconLink = tagName === "a" && !select("img", node) && !/\S/.test(textOf(node));
  return (properties.role === "img" || isIconLink) && properties.ariaLabel ? String(properties.ariaLabel) : undefined;
};

const seen = (node: Nodes, unseen: Set<Nodes>): string => {
  if (node.type === "text") return node.value;
  if (!("children" in node) || unseen.has(node)) return "";
  const label = node.type === "element" ? labelOf(node) : undefined;
  if (label !== undefined) return ` ${label} `;
  return node.children.map((child) => seen(child, unseen)).join(" ");
};

const count = (text: string): Map<string, number> => {
  const words = new Map<string, number>();
  for (const word of text.match(/[\p{L}\p{N}]+/gu) ?? []) words.set(word, (words.get(word) ?? 0) + 1);
  return words;
};

const plain = (markdown: string): string =>
  markdown.replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)));

const holds = (node: Parents, wanted: Element): boolean =>
  node.children.some((child) => child === wanted || ("children" in child && holds(child, wanted)));

export const lostWords = (html: string, markdown: string, leftOut: string[] = []): string[] => {
  const main = select("main", fromParse5(parse(html, { scriptingEnabled: false })));
  if (!main) throw new Error("The page has no main part.");
  const outside = (selector: string, around: string): Element[] => {
    const holders = selectAll(around, main);
    return selectAll(selector, main).filter((node) => !holders.some((holder) => holds(holder, node)));
  };
  const drawings = outside("svg", "[role='img'][aria-label]");
  const footers = outside("footer", ".sl-markdown-content");
  const unseen = new Set<Nodes>([...selectAll([...UNSEEN, ...leftOut].join(", "), main), ...drawings, ...footers]);
  const written = count(plain(markdown));
  const lost = [...count(seen(main, unseen))].filter(([word, times]) => (written.get(word) ?? 0) < times);
  const drawn = drawings.flatMap((drawing) => [...count(seen(drawing, new Set(selectAll("style", drawing))))]);
  return [...lost, ...drawn.filter(([word]) => !written.has(word))].map(([word]) => word);
};
