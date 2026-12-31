import type { Element } from "hast";
import { toMdast } from "hast-util-to-mdast";
import type { Nodes } from "mdast";
import { gfmToMarkdown } from "mdast-util-gfm";
import { type Handle, toMarkdown } from "mdast-util-to-markdown";
import { codeHandlers } from "./code.ts";
import type { Handlers } from "./convert.ts";
import { openApiHandlers } from "./openapi.ts";
import { starlightHandlers } from "./starlight.ts";
import { tableHandlers } from "./table.ts";
import { wordHandlers } from "./words.ts";

const writeText: Handle = (node: { value: string }, _, state, info) =>
  state
    .safe(node.value, info)
    .replace(/(?<=[\p{L}\p{N}])\\_(?=[\p{L}\p{N}])/gu, "_")
    .replace(/(?<=https?)\\:/g, ":")
    .replace(/(?<=www)\\\./g, ".")
    .replace(/\\@/g, "@");

export const handlersFor = (main: Element, usualTitles: readonly string[]): Handlers => ({
  ...codeHandlers,
  ...tableHandlers,
  ...wordHandlers,
  ...starlightHandlers(usualTitles),
  ...openApiHandlers(main),
});

export const markdownOf = (tree: Nodes): string =>
  toMarkdown(tree, {
    bullet: "-",
    emphasis: "_",
    rule: "-",
    extensions: [gfmToMarkdown({ tablePipeAlign: false })],
    handlers: { text: writeText },
  }).trim();

export const convert = (main: Element, handlers: Handlers): string =>
  markdownOf(toMdast({ type: "root", children: [main] }, { document: true, handlers }));

export const asLine = (text: string): string => (text.includes("`") ? text : text.replace(/<(?=[a-z/!])/gi, "\\<"));
