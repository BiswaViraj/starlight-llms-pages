import type { Element, Parents } from "hast";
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
import { headOf, parse, type Tag, tagsIn } from "./markup.ts";
import { OWN, takeMarks } from "./own-marks.ts";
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
  readonly ownMarks: readonly number[];
};

const CONTENT = classed("sl-markdown-content");

const metaIn = (html: string): ((name: string) => string) => {
  const head = headOf(html);
  return (name) => {
    const meta = first(({ properties }) => properties.name === name || properties.property === name, head);
    return (meta && attribute(meta, "content")?.replace(/\s+/g, " ").trim()) ?? "";
  };
};

const mainIn = (html: string, tags: readonly Tag[]): Element => {
  const start = tags.find(({ name, isEnd }) => name === "main" && !isEnd);
  const end = tags.findLast(({ name, isEnd }) => name === "main" && isEnd);
  const main = start && first(tagged("main"), parse(html.slice(start.start, end?.start)));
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
  const tags = [...tagsIn(html)];
  const main = mainIn(html, tags);
  const metaOf = metaIn(html);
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
  tidy(main, (href) => (href.startsWith("#") ? `${OWN}${href}` : linkTo(href)));
  const summary = description || firstSentence(main, attribute(main, "lang") ?? "en");
  const body = convert(main, handlers);
  const parts = [`# ${asLine(title)}`, description && `> ${asLine(description)}`, body];
  return {
    title,
    summary,
    ...takeMarks(`${parts.filter(Boolean).join("\n\n")}\n`),
    isEmpty: body === "",
    sidebars: sidebarsWithPage(html, tags),
    foundSelectors,
  };
};
