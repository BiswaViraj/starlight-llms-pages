import type { Element } from "hast";
import type { Code } from "mdast";
import { asItIs, type Handlers } from "./convert.ts";
import {
  attribute,
  classed,
  classesOf,
  every,
  first,
  hasClass,
  holdsMoreThan,
  lineOf,
  tagged,
  textOf,
} from "./html.ts";

const languageOf = (pre: Element): string | undefined => {
  const named = attribute(pre, "dataLanguage") ?? (hasClass(pre, "mermaid") ? "mermaid" : undefined);
  const inside = first(tagged("code"), pre);
  const marked = inside && classesOf(inside).find((name) => name.startsWith("language-"));
  const language = named ?? marked?.slice("language-".length);
  return language === "plaintext" ? undefined : language;
};

const titleOf = (frame: Element, pre: Element): string | undefined => {
  const caption = first(tagged("figcaption"), frame);
  const title = caption && hasClass(caption, "header") ? first(classed("title"), caption) : caption;
  return lineOf(title) || attribute(pre, "ariaLabel");
};

const signOf = (line: Element): string => {
  if (hasClass(line, "ins")) return "+ ";
  if (hasClass(line, "del")) return "- ";
  return "  ";
};

export const codeIn = (frame: Element, pre: Element): Code => {
  const language = languageOf(pre);
  const title = titleOf(frame, pre);
  const titleMeta = title ? `title=${JSON.stringify(title)}` : undefined;
  const lines = every(classed("ec-line"), pre).map((line) => ({
    sign: signOf(line),
    value: textOf(line).replace(/\n$/, ""),
  }));
  if (lines.some(({ sign }) => sign !== "  "))
    return {
      type: "code",
      lang: "diff",
      meta: [language && `lang="${language}"`, titleMeta].filter(Boolean).join(" ") || null,
      value: lines.map(({ sign, value }) => `${sign}${value}`.trimEnd()).join("\n"),
    };
  return {
    type: "code",
    lang: language ?? (title ? "text" : null),
    meta: titleMeta ?? null,
    value: lines.length > 0 ? lines.map(({ value }) => value).join("\n") : textOf(pre).replace(/\n$/, ""),
  };
};

export const codeHandlers: Handlers = {
  pre: (_, node) => codeIn(node, node),
  figure(state, node, parent) {
    const [pre, ...others] = every(tagged("pre"), node);
    const isOnlyCode = others.length === 0 && !holdsMoreThan(node, [pre, first(tagged("figcaption"), node)]);
    return pre && isOnlyCode ? codeIn(node, pre) : asItIs(state, node, parent);
  },
};
