import type { Root } from "hast";
import { fromParse5 } from "hast-util-from-parse5";
import { parseFragment } from "parse5";

export type Tag = { readonly name: string; readonly isEnd: boolean; readonly html: string; readonly start: number };

const TAG = `(?:"[^"]*"|'[^']*'|[^'">])*`;
const COMMENT = `<!--(?:-?>|[^]*?(?:--!?>|$))`;
const UNREAD = String.raw`<(iframe|noscript|script|style|template|textarea|title|xmp)\b${TAG}(?<!/)>[^]*?(?:</\1\b|$)`;
const PIECE = new RegExp(`${COMMENT}|${UNREAD}|<(/?)([a-z][^\\s/>]*)${TAG}>`, "gi");

export function* tagsIn(html: string): Generator<Tag> {
  for (const { 0: tag, 2: slash, 3: name, index } of html.matchAll(PIECE))
    if (name) yield { name: name.toLowerCase(), isEnd: slash === "/", html: tag, start: index };
}

export const parse = (html: string): Root => fromParse5(parseFragment(html, { scriptingEnabled: false })) as Root;

export const headOf = (html: string): Root => {
  const found: string[] = [];
  for (const { name, isEnd, html: tag } of tagsIn(html)) {
    if (name === "body" || (name === "head" && isEnd)) break;
    if (name === "meta" || name === "link") found.push(tag);
  }
  return parse(found.join(""));
};
