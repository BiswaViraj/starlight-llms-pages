import { createHash } from "node:crypto";
import type { Element } from "hast";
import { fromHtml } from "hast-util-from-html";
import { attribute, classed, elementsIn, every, first, isElement, lineOf, tagged } from "./markdown/html.ts";

export type SidebarGroup = { readonly name: string | undefined; readonly links: readonly string[] };

const LIST_START = /<ul\b[^>]*\btop-level\b[^>]*>/g;

const endOfList = (html: string, start: number): number => {
  let depth = 0;
  for (const { 0: tag, index } of html.slice(start).matchAll(/<\/?ul\b/g)) {
    depth += tag === "<ul" ? 1 : -1;
    if (depth === 0) return start + index;
  }
  return html.length;
};

export const sidebarsWithPage = (html: string): string[] =>
  [...html.matchAll(LIST_START)]
    .map(({ index }) => html.slice(index, endOfList(html, index)))
    .filter((list) => list.includes('aria-current="page"'))
    .map((list) => list.replace(/ (aria-current|open)(="[^"]*")?/g, ""));

export const nameOfSidebar = (html: string): string => createHash("sha1").update(html).digest("base64");

const nameOf = (item: Element): string | undefined => {
  const summary = first(tagged("summary"), item);
  return summary && (lineOf(first(classed("large"), summary)) || lineOf(summary) || undefined);
};

export const readSidebar = (html: string): SidebarGroup[] =>
  elementsIn(fromHtml(html, { fragment: true })).flatMap((list) =>
    elementsIn(list)
      .filter((child) => isElement(child, "li"))
      .map((item) => ({
        name: nameOf(item),
        links: every(tagged("a"), item).map((link) => attribute(link, "href") ?? ""),
      })),
  );
