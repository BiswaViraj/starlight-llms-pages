import type { Element, ElementContent } from "hast";
import { defaultHandlers } from "hast-util-to-mdast";
import { type Handlers, raw } from "./convert.ts";
import { element, isElement, text, textOf } from "./html.ts";

const IN_A_LINE = new Set(
  "a abbr b bdi bdo button cite code data del dfn em i img input ins kbd label lost-math mark page-math q s samp small span strong sub sup svg time u var wbr".split(
    " ",
  ),
);

const NEW_LINE = "cell-line";

const isBlank = (node: ElementContent): boolean => node.type === "text" && node.value.trim() === "";

const linesOf = (nodes: ElementContent[]): ElementContent[][] => {
  const lines: ElementContent[][] = [[]];
  const add = (more: ElementContent[][]) => lines.push(...more, []);
  for (const node of nodes) {
    if (isElement(node, "br")) lines.push([]);
    else if (isElement(node, "pre"))
      add(
        textOf(node)
          .trimEnd()
          .split("\n")
          .map((line) => [element("code", [text(line)])]),
      );
    else if (isElement(node) && !IN_A_LINE.has(node.tagName)) add(linesOf(node.children));
    else lines.at(-1)?.push(node);
  }
  return lines.filter((line) => !line.every(isBlank));
};

const inOneLine = (cell: Element): Element => ({
  ...cell,
  children: linesOf(cell.children).flatMap((line, index) => (index > 0 ? [element(NEW_LINE, []), ...line] : line)),
});

export const tableHandlers: Handlers = {
  td: (state, node) => defaultHandlers.td(state, inOneLine(node)),
  th: (state, node) => defaultHandlers.th(state, inOneLine(node)),
  [NEW_LINE]: () => raw("<br>"),
};
