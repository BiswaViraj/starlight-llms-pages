import { createHash } from "node:crypto";
import type { Element } from "hast";
import { attribute, classed, elementsIn, every, first, isElement, lineOf, tagged } from "./markdown/html.ts";
import { parse, type Tag } from "./markup.ts";

export type SidebarGroup = { readonly name: string | undefined; readonly links: readonly string[] };

const isSidebar = ({ name, isEnd, html }: Tag): boolean =>
  name === "ul" && !isEnd && html.includes("top-level") && first(classed("top-level"), parse(html)) !== undefined;

const endOfList = (tags: readonly Tag[], start: number): number => {
  let depth = 0;
  return tags.findIndex(({ name, isEnd }, index) => {
    if (index < start || name !== "ul") return false;
    depth += isEnd ? -1 : 1;
    return depth === 0;
  });
};

export const sidebarsWithPage = (html: string, tags: readonly Tag[]): string[] =>
  tags.flatMap((tag, index) => {
    if (!isSidebar(tag)) return [];
    const end = endOfList(tags, index);
    const holdsPage = tags.slice(index, end).some((inside) => inside.html.includes('aria-current="page"'));
    return holdsPage ? [html.slice(tag.start, tags[end]?.start)] : [];
  });

export const nameOfSidebar = (html: string): string =>
  createHash("sha1")
    .update(html.replace(/ (aria-current|open)(="[^"]*")?/g, ""))
    .digest("base64");

const nameOf = (item: Element): string | undefined => {
  const summary = first(tagged("summary"), item);
  return summary && (lineOf(first(classed("large"), summary)) || lineOf(summary) || undefined);
};

export const readSidebar = (html: string): SidebarGroup[] =>
  elementsIn(parse(html)).flatMap((list) =>
    elementsIn(list)
      .filter((child) => isElement(child, "li"))
      .map((item) => ({
        name: nameOf(item),
        links: every(tagged("a"), item).map((link) => attribute(link, "href") ?? ""),
      })),
  );
