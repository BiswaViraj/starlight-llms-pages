import type { Element, ElementContent, Parents } from "hast";
import { decode } from "../addresses.ts";
import { parse } from "../markup.ts";
import {
  attribute,
  classed,
  classesOf,
  element,
  elementsIn,
  every,
  first,
  hasClass,
  holdsMoreThan,
  isElement,
  lineOf,
  removeFrom,
  type Test,
  tagged,
  text,
  textOf,
} from "./html.ts";

const UNSEEN = new Set(["link", "meta", "noscript", "script", "starlight-tabs-restore", "style", "template"]);

const IN_A_WORD = new Set("a b del em i ins mark s strong sub sup u".split(" "));

const PARTS: Record<string, string> = {
  card: "starlight-card",
  "starlight-aside": "starlight-aside",
  "sl-link-card": "sl-link-card",
  "sl-openapi-examples-generated": "sl-openapi-note",
  "sl-openapi-keys": "sl-openapi-keys",
  "sl-openapi-operation-method": "sl-openapi-operation-method",
  "sl-openapi-overview-navigation-links": "sl-openapi-overview-navigation-links",
  "sl-openapi-request-body-required": "sl-openapi-note",
  "sl-openapi-snippets": "sl-openapi-snippets",
  "sl-openapi-tags": "sl-openapi-tags",
  "sl-openapi-type": "sl-openapi-type",
};

const URLS = "sl-openapi-operation-description-popover";

const partOf = (node: Element): string | undefined => {
  if (node.properties.id === URLS) return "sl-openapi-urls";
  if (isElement(node, "details")) {
    const summary = elementsIn(node).find(tagged("summary"));
    return summary && first(classed("sl-openapi-type"), summary) ? "sl-openapi-object" : undefined;
  }
  return classesOf(node)
    .map((name) => PARTS[name])
    .find(Boolean);
};

const nameParts = (main: Element): void => {
  for (const node of every(() => true, main)) node.tagName = partOf(node) ?? node.tagName;
  const hero = first(classed("hero"), main);
  for (const name of ["tagline", "actions"]) {
    const part = hero && first(classed(name), hero);
    if (part) part.tagName = `starlight-${name}`;
  }
};

const LOST = "[formula]";

const isTex: Test = ({ tagName, properties }) =>
  tagName === "annotation" && properties.encoding === "application/x-tex";

const isFormula: Test = (node) =>
  hasClass(node, "katex-display") ||
  hasClass(node, "katex") ||
  node.tagName === "mjx-container" ||
  (node.tagName === "math" && first(isTex, node) !== undefined);

const isBlockFormula: Test = (node) =>
  hasClass(node, "katex-display") ||
  every(tagged("math"), node).some((math) => math.properties.display === "block") ||
  node.properties.display === "block";

const markFormulas = (main: Element): void => {
  for (const formula of every(isFormula, main)) {
    const tex = first(isTex, formula);
    const isBlock = isBlockFormula(formula);
    formula.tagName = tex ? "page-math" : "lost-math";
    formula.properties = { isBlock };
    formula.children = [text(tex ? textOf(tex) : LOST)];
  }
};

const isLeftOut = (node: Element): boolean =>
  UNSEEN.has(node.tagName) ||
  hasClass(node, "sl-anchor-link") ||
  node.properties.id === "footnote-label" ||
  (node.properties.ariaHidden === "true" && !hasClass(node, "starlight-aside__title")) ||
  (node.tagName === "button" && !lineOf(node));

const placeUrlsAfterMethod = (main: Element): void => {
  const urls = first(({ properties }) => properties.id === URLS, main);
  const header = first(classed("sl-openapi-operation-description-header"), main);
  if (!urls || !header) return;
  removeFrom(main, (node) => node === urls);
  header.children.push(urls);
};

const drawingIn = (address: string): Element | undefined => {
  const [, encoding, data] = /^data:image\/svg\+xml(?:;charset=[^;,]+)?(;base64)?,(.*)$/s.exec(address) ?? [];
  if (data === undefined) return undefined;
  const source = encoding ? Buffer.from(data, "base64").toString("utf8") : decode(data);
  return first(tagged("svg"), parse(source));
};

const isLabelledPicture: Test = ({ tagName, properties }) =>
  tagName !== "svg" && properties.role === "img" && Boolean(properties.ariaLabel);

const describeImages = (main: Element): void => {
  for (const image of every(tagged("img"), main)) {
    const address = attribute(image, "src") ?? "";
    if (!address.startsWith("data:")) continue;
    const drawing = drawingIn(address);
    const label = attribute(image, "alt");
    if (!label && drawing) Object.assign(image, drawing);
    else Object.assign(image, element("span", [text(label ?? "")]));
  }
  removeFrom(main, (node) => node.tagName === "img" && !attribute(node, "alt"));
  for (const image of every(isLabelledPicture, main)) {
    image.children = [text(attribute(image, "ariaLabel") ?? "")];
    if (image.tagName === "figure") image.tagName = "p";
  }
};

const completeLinks = (main: Element, linkTo: (href: string) => string): void => {
  for (const node of every(tagged("a", "audio", "iframe", "img", "source", "video"), main)) {
    const name = node.tagName === "a" ? "href" : "src";
    const address = attribute(node, name);
    if (address) node.properties[name] = linkTo(address);
    const label = attribute(node, "ariaLabel") ?? attribute(node, "title");
    if (node.tagName === "a" && label && !holdsMoreThan(node, [])) node.children = [text(label)];
  }
};

const dropColours = (main: Element): void => {
  for (const pre of every(tagged("pre"), main)) {
    const lines = every(classed("ec-line"), pre);
    for (const node of lines.length > 0 ? lines : every(tagged("code"), pre)) node.children = [text(textOf(node))];
  }
};

const EMPHASIS = new Set(["b", "del", "em", "i", "s", "strong"]);

const moveSpacesOut = (node: Parents): void => {
  node.children = (node.children as ElementContent[]).flatMap((child) => {
    if (!isElement(child) || !EMPHASIS.has(child.tagName)) return [child];
    const [start, end] = [child.children.at(0), child.children.at(-1)];
    const before = start?.type === "text" && /^\s/.test(start.value);
    const after = end?.type === "text" && /\s$/.test(end.value);
    if (before) start.value = start.value.trimStart();
    if (after) end.value = end.value.trimEnd();
    return [...(before ? [text(" ")] : []), child, ...(after ? [text(" ")] : [])];
  });
  for (const child of elementsIn(node)) if (!["pre", "code"].includes(child.tagName)) moveSpacesOut(child);
};

const keepWordsApart = (node: Parents): void => {
  node.children = (node.children as ElementContent[]).flatMap((child, index, all) => {
    const next = all[index + 1];
    if (isElement(next, "sl-openapi-note")) return child.type === "text" ? [text(child.value.trimEnd())] : [child];
    if (!isElement(child) || !isElement(next)) return [child];
    if (IN_A_WORD.has(child.tagName) && IN_A_WORD.has(next.tagName)) return [child];
    if (/^\s*[.,;:!?)\]}]/.test(textOf(next))) return [child];
    return [child, text(" ")];
  });
  for (const child of elementsIn(node)) if (!["pre", "code", "svg"].includes(child.tagName)) keepWordsApart(child);
};

export const tidy = (main: Element, linkTo: (href: string) => string): void => {
  markFormulas(main);
  placeUrlsAfterMethod(main);
  nameParts(main);
  removeFrom(main, isLeftOut);
  dropColours(main);
  for (const tree of every(tagged("starlight-file-tree"), main)) removeFrom(tree, (node) => hasClass(node, "sr-only"));
  for (const picker of every(tagged("sl-openapi-snippet-picker"), main)) picker.children = [];
  describeImages(main);
  completeLinks(main, linkTo);
  moveSpacesOut(main);
  keepWordsApart(main);
};
