import type { Element, Parents } from "hast";
import { fromHtml } from "hast-util-from-html";
import { select, selectAll } from "hast-util-select";
import {
  attribute,
  classed,
  contains,
  elementsIn,
  every,
  first,
  isElement,
  lineOf,
  removeFrom,
  tagged,
} from "./markdown/html.ts";
import { tidy } from "./markdown/tidy.ts";
import { asLine, convert, handlersFor } from "./markdown/write.ts";
import { sidebarsWithPage } from "./sidebar.ts";

export type ReadingRules = {
  readonly siteDescription: string;
  readonly excludeElements: readonly string[];
  readonly usualAsideTitles: readonly string[];
};

export type Page = {
  readonly title: string;
  readonly summary: string | undefined;
  readonly markdown: string;
  readonly isEmpty: boolean;
  readonly sidebars: readonly string[];
  readonly foundSelectors: readonly string[];
};

const CONTENT = classed("sl-markdown-content");

const META = /<meta\b(?:"[^"]*"|'[^']*'|[^'">])*>/g;

const metaIn = (html: string): ((name: string) => string) => {
  const metas = fromHtml((html.match(META) ?? []).join(""), { fragment: true });
  return (name) => {
    const meta = first(({ properties }) => properties.name === name || properties.property === name, metas);
    return (meta && attribute(meta, "content")?.replace(/\s+/g, " ").trim()) ?? "";
  };
};

const mainIn = (html: string): Element => {
  const end = html.lastIndexOf("</main>");
  const start = html.search(/<main\b/);
  const main = start < end && first(tagged("main"), fromHtml(html.slice(start, end), { fragment: true }));
  if (!main) throw new Error("It has no `<main>`.");
  return main;
};

const removeAfter = (node: Parents, last: Element): void => {
  const index = node.children.findIndex((child) => contains(child, last));
  const holder = node.children[index];
  node.children.length = index + 1;
  if (isElement(holder) && holder !== last) removeAfter(holder, last);
};

const removeFrame = (main: Element, heading: Element | undefined, description: string): void => {
  const content = every(CONTENT, main).filter(
    (node, _, all) => !all.some((other) => other !== node && contains(other, node)),
  );
  const last = content.at(-1);
  if (last) removeAfter(main, last);
  const isLead = (node: Element) => node.tagName === "p" && lineOf(node) === description.replaceAll("`", "");
  const remove = (node: Parents): void => {
    node.children = node.children.filter(
      (child) =>
        !isElement(child) ||
        content.includes(child) ||
        !(child === heading || child.tagName === "footer" || child.tagName === "button" || isLead(child)),
    ) as typeof node.children;
    for (const child of elementsIn(node)) if (!content.includes(child)) remove(child);
  };
  remove(main);
  if (heading) removeFrom(main, (node) => node === heading);
};

const openingOf = (node: Element): Element | undefined => {
  for (const child of elementsIn(node)) {
    if (/^(h[1-6]|starlight-(aside|tabs|file-tree)|sl-openapi-snippets|figure|pre|table)$/.test(child.tagName)) {
      if (/^h[1-6]$/.test(child.tagName)) return child;
      continue;
    }
    const found = child.tagName === "p" && lineOf(child) ? child : openingOf(child);
    if (found) return found;
  }
  return undefined;
};

const firstSentence = (main: Element, language: string): string | undefined => {
  const opening = openingOf(first(CONTENT, main) ?? main);
  if (opening?.tagName !== "p") return undefined;
  const [sentence] = new Intl.Segmenter(language, { granularity: "sentence" }).segment(lineOf(opening));
  return sentence?.segment.trim();
};

export const readPage = (
  html: string,
  { siteDescription, excludeElements, usualAsideTitles }: ReadingRules,
  linkTo: (href: string) => string,
): Page => {
  const main = mainIn(html);
  const metaOf = metaIn(html.slice(0, html.indexOf("</head>")));
  const foundSelectors = excludeElements.filter((selector) => select(selector, main));
  for (const selector of foundSelectors) {
    const unwanted = new Set(selectAll(selector, main));
    removeFrom(main, (node) => unwanted.has(node));
  }
  const heading =
    first(({ tagName, properties }) => tagName === "h1" && properties.id === "_top", main) ?? first(tagged("h1"), main);
  const title = lineOf(heading) || metaOf("og:title");
  const ownDescription = metaOf("description");
  const description = ownDescription === siteDescription ? "" : ownDescription;
  removeFrame(main, heading, description);
  const handlers = handlersFor(main, usualAsideTitles);
  tidy(main, linkTo);
  const summary = description || firstSentence(main, attribute(main, "lang") ?? "en");
  const body = convert(main, handlers);
  const parts = [`# ${asLine(title)}`, description && `> ${asLine(description)}`, body];
  return {
    title,
    summary,
    markdown: `${parts.filter(Boolean).join("\n\n")}\n`,
    isEmpty: body === "",
    sidebars: sidebarsWithPage(html),
    foundSelectors,
  };
};
