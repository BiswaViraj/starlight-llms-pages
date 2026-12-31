import type { Element, ElementContent, Nodes, Parents } from "hast";

type Tagged<Name extends string> = Element & { tagName: Name };
type Classed = Element & { properties: { className: (string | number)[] } };

export const isElement = <const Name extends string>(
  node: Nodes | undefined,
  tagName?: Name,
): node is string extends Name ? Element : Tagged<Name> =>
  node?.type === "element" && (tagName === undefined || node.tagName === tagName);

export const classesOf = ({ properties }: Element): string[] =>
  Array.isArray(properties.className) ? properties.className.map(String) : [];

export const hasClass = (node: Nodes | undefined, name: string): node is Classed =>
  isElement(node) && classesOf(node).includes(name);

export const textOf = (node: Nodes): string => {
  if (node.type === "text") return node.value;
  if (isElement(node, "br")) return "\n";
  return "children" in node ? node.children.map(textOf).join("") : "";
};

export const lineOf = (node: Nodes | undefined): string => (node ? textOf(node).replace(/\s+/g, " ").trim() : "");

export const attribute = (node: Element, name: string): string | undefined => {
  const value = node.properties[name];
  return typeof value === "string" ? value : undefined;
};

export const element = (
  tagName: string,
  children: ElementContent[],
  properties: Element["properties"] = {},
): Element => ({
  type: "element",
  tagName,
  properties,
  children,
});

export const text = (value: string): ElementContent => ({ type: "text", value });

export const elementsIn = (node: Parents): Element[] =>
  node.children.flatMap((child) => (child.type === "element" ? [child] : []));

export type Test = (element: Element) => boolean;

export const tagged =
  (...names: string[]): Test =>
  ({ tagName }) =>
    names.includes(tagName);

export const classed =
  (name: string): Test =>
  (node) =>
    hasClass(node, name);

export const every = (test: Test, node: Parents, found: Element[] = []): Element[] => {
  for (const child of node.children) {
    if (child.type !== "element") continue;
    if (test(child)) found.push(child);
    every(test, child, found);
  }
  return found;
};

export const first = (test: Test, node: Parents): Element | undefined => {
  for (const child of node.children) {
    if (child.type !== "element") continue;
    const found = test(child) ? child : first(test, child);
    if (found) return found;
  }
  return undefined;
};

export const contains = (node: Nodes, wanted: Element): boolean =>
  node === wanted || ("children" in node && node.children.some((child) => contains(child, wanted)));

const isMedia = tagged("audio", "iframe", "img", "input", "video");

const isShown: Test = (node) => isMedia(node) || (node.tagName === "svg" && Boolean(node.properties.ariaLabel));

export const holdsMoreThan = (node: Parents, parts: readonly (Element | undefined)[]): boolean =>
  node.children.some((child) => {
    if (child.type === "text") return child.value.trim() !== "";
    return isElement(child) && !parts.includes(child) && (isShown(child) || holdsMoreThan(child, parts));
  });

export const removeFrom = (node: Parents, isUnwanted: Test): void => {
  node.children = (node.children as ElementContent[]).filter((child) => !(isElement(child) && isUnwanted(child)));
  for (const child of elementsIn(node)) removeFrom(child, isUnwanted);
};
