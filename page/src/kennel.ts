import type { Element, Nodes } from "hast";
import { fromParse5 } from "hast-util-from-parse5";
import { select, selectAll } from "hast-util-select";
import { parse } from "parse5";
import page from "../../test/sites/kennel/dist/guides/upgrade/index.html?raw";
import list from "../../test/sites/kennel/dist/llms.txt?raw";

export type Group = { name: string; pages: string[]; groups: Group[] };

const textOf = (node: Nodes | undefined): string => {
  if (node?.type === "text") return node.value;
  return node && "children" in node ? node.children.map(textOf).join("").trim() : "";
};

const groupsIn = (list: Element | undefined): Group[] =>
  selectAll(":scope > li > details", list).map((group) => {
    const inside = select(":scope > ul", group);
    return {
      name: textOf(select("summary", group)),
      pages: selectAll(":scope > li > a", inside).map(textOf),
      groups: groupsIn(inside),
    };
  });

const found = (text: RegExp): string => {
  const [, name] = list.match(text) ?? [];
  if (!name) throw new Error(`The test site's llms.txt has nothing like ${text}.`);
  return name;
};

export const listParts = list.trim().split(/\n\n(?=## )/);

export const sidebar = groupsIn(select("ul.top-level", fromParse5(parse(page))));

export const title = found(/^# (.*)/);

export const homePage = found(/^- \[(.*)\]\(https:\/\/[^/]+\/index\.md\)/m);
