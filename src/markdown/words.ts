import type { Element } from "hast";
import type { PhrasingContent } from "mdast";
import { OWN } from "../own-marks.ts";
import { flowOf, type Handlers, paragraph, plain, raw } from "./convert.ts";
import { attribute, every, first, isElement, lineOf, removeFrom, tagged, textOf } from "./html.ts";

const footnoteName = (address: string | undefined): string =>
  `${OWN}${(address ?? "").replace(OWN, "").replace(/^#?user-content-fn-/, "")}`;

const wrapped = (tagName: string, children: PhrasingContent[]): PhrasingContent[] => [
  raw(`<${tagName}>`),
  ...children,
  raw(`</${tagName}>`),
];

const mathOf = (tex: string, isBlock: boolean, isInTable: boolean): string => {
  if (isInTable) return `$${tex.replaceAll("\\|", "\\Vert ").replaceAll("|", "\\vert ")}$`;
  return isBlock ? `$$\n${tex}\n$$` : `$${tex}$`;
};

const drawnLines = (node: Element): string[] => {
  const rows = node.children.filter((child) => isElement(child, "tspan"));
  const isRows =
    rows.length > 1 && rows.every((row) => row.properties.x !== undefined || row.properties.dy !== undefined);
  return isRows ? rows.map(lineOf) : [lineOf(node)];
};

export const wordsInDrawing = (svg: Element): string[] => {
  const words = every(tagged("title", "desc", "text", "foreignObject"), svg).map((node) =>
    node.tagName === "text" ? drawnLines(node).join(" ") : lineOf(node),
  );
  return [...new Set(words.filter(Boolean))];
};

export const wordHandlers: Handlers = {
  "page-math"(state, node) {
    return raw(mathOf(textOf(node).trim(), node.properties.isBlock === true, state.inTable));
  },
  "lost-math": (_, node) => raw(textOf(node)),
  svg(state, node) {
    const label = attribute(node, "ariaLabel");
    const words = label ? [label] : wordsInDrawing(node);
    if (words.length === 0) return undefined;
    const isPicture = words.length > 1 && !state.inTable;
    return isPicture ? paragraph(plain(words.join(", "))) : plain(words.join(", "));
  },
  sub: (state, node) => wrapped("sub", state.all(node) as PhrasingContent[]),
  sup(state, node) {
    const reference = first(({ properties }) => properties.dataFootnoteRef !== undefined, node);
    if (!reference) return wrapped("sup", state.all(node) as PhrasingContent[]);
    return {
      type: "footnoteReference",
      identifier: footnoteName(attribute(reference, "href")),
      label: footnoteName(attribute(reference, "href")),
    };
  },
  section(state, node) {
    if (node.properties.dataFootnotes === undefined) return state.toFlow(state.all(node));
    removeFrom(node, (child) => child.properties.dataFootnoteBackref !== undefined);
    return every(({ tagName, properties }) => tagName === "li" && properties.id !== undefined, node).map((note) => ({
      type: "footnoteDefinition",
      identifier: footnoteName(attribute(note, "id")),
      label: footnoteName(attribute(note, "id")),
      children: flowOf(state, note),
    }));
  },
};
