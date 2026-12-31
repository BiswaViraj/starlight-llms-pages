import type { Element, ElementContent } from "hast";
import type { State } from "hast-util-to-mdast";
import type { List, PhrasingContent } from "mdast";
import { codeIn } from "./code.ts";
import {
  codeWord,
  type Flow,
  flowOf,
  type Handlers,
  list,
  madeOf,
  named,
  oneLine,
  paragraph,
  plain,
  wordsOf,
} from "./convert.ts";
import {
  attribute,
  classed,
  elementsIn,
  every,
  first,
  hasClass,
  holdsMoreThan,
  isElement,
  lineOf,
  tagged,
} from "./html.ts";

type Facts = { types: string[]; tags: string[]; labelled: PhrasingContent[][] };

const isBlank = (node: ElementContent): boolean => node.type === "text" && node.value.trim() === "";

const isFact = (node: ElementContent): node is Element =>
  hasClass(node, "sl-openapi-type") || hasClass(node, "sl-openapi-tag") || hasClass(node, "sl-openapi-tags");

const isFactLine = (node: ElementContent): node is Element & { tagName: "div" } =>
  isElement(node, "div") && node.children.length > 0 && node.children.every((child) => isFact(child) || isBlank(child));

const isObject = (node: ElementContent) => isElement(node, "sl-openapi-object");

const isAbout = (node: ElementContent) => hasClass(node, "sl-openapi-markdown");

const labelledTags = (tags: Element): { label: string; values: string[] } => ({
  label: lineOf({ ...tags, children: tags.children.filter((child) => child.type === "text") }),
  values: elementsIn(tags).map(lineOf),
});

const shortExample = (node: ElementContent): PhrasingContent[] | undefined => {
  if (!hasClass(node, "sl-openapi-examples") || first(tagged("starlight-openapi-content-picker", "p"), node))
    return undefined;
  const pre = first(tagged("pre"), node);
  const heading = first(classed("sl-openapi-examples-heading"), node);
  if (holdsMoreThan(node, [heading, pre])) return undefined;
  const { value } = pre ? codeIn(node, pre) : { value: "" };
  if (!value || value.includes("\n")) return undefined;
  return [plain(`${lineOf(heading)}: `), codeWord(value)];
};

const splitFacts = (children: ElementContent[]): { facts: Facts; rest: ElementContent[] } => {
  const facts: Facts = { types: [], tags: [], labelled: [] };
  const rest: ElementContent[] = [];
  const take = (node: Element): void => {
    if (hasClass(node, "sl-openapi-type")) facts.types.push(lineOf(node));
    else if (hasClass(node, "sl-openapi-tag")) facts.tags.push(lineOf(node));
    else {
      const { label, values } = labelledTags(node);
      if (label) facts.labelled.push([plain(`${label} ${values.join(", ")}`)]);
      else facts.tags.push(...values);
    }
  };
  for (const child of children) {
    const example = shortExample(child);
    if (example) facts.labelled.push(example);
    else if (isFact(child)) take(child);
    else if (isFactLine(child)) for (const fact of elementsIn(child)) take(fact);
    else if (!isBlank(child)) rest.push(child);
  }
  return { facts, rest };
};

const typeOf = (type: string): PhrasingContent => (/[<>|]/.test(type) ? codeWord(type) : plain(type));

const lineOfFacts = ({ types, tags, labelled }: Facts): PhrasingContent[] => {
  const parts = [...types.map(typeOf), ...tags.map(plain)];
  const words = parts.flatMap((part, index) => (index > 0 ? [plain(", "), part] : [part]));
  return [...words, ...labelled.flatMap((label) => [plain(". "), ...label])];
};

const splitObject = (object: Element | undefined) =>
  splitFacts((object?.children ?? []).filter((child) => !isElement(child, "summary")));

const keyItem = (state: State, key: Element): Flow => {
  const names = elementsIn(first(classed("sl-openapi-key-name"), key) ?? key);
  const description = first(classed("sl-openapi-key-description"), key);
  if (holdsMoreThan(key, [...names, description])) return flowOf(state, key);
  const [name, ...flags] = names.map(lineOf);
  const { facts, rest } = splitFacts(description?.children ?? []);
  const object = rest.find(isObject) as Element | undefined;
  const inside = splitObject(object);
  const objectType = facts.types.length === 0 && object ? [lineOf(first(tagged("summary"), object))] : [];
  const line = lineOfFacts({
    types: [...facts.types, ...objectType],
    tags: [...flags, ...facts.tags, ...inside.facts.tags],
    labelled: [...facts.labelled, ...inside.facts.labelled],
  });
  const flow = (children: ElementContent[]) => flowOf(state, { ...key, children });
  const about = flow(rest.filter(isAbout));
  const [opening] = about;
  const sentence = opening?.type === "paragraph" ? [plain(line.length > 0 ? ". " : ""), ...opening.children] : [];
  return [
    paragraph(codeWord(name ?? ""), plain(" "), ...line, ...sentence),
    ...(sentence.length > 0 ? about.slice(1) : about),
    ...flow(inside.rest),
    ...flow(rest.filter((child) => child !== object && !isAbout(child))),
  ];
};

const childrenWith =
  (name: string) =>
  (node: Element): Element[] =>
    elementsIn(node).filter((child) => hasClass(child, name));

const keysIn = childrenWith("sl-openapi-key");

const snippetsIn = childrenWith("sl-openapi-snippet");

const isBadge = classed("sl-openapi-operation-method-badge");

const isPath = classed("sl-openapi-operation-method-path");

const methodParts = (node: Element) => every((child) => isBadge(child) || isPath(child), node);

const urlsIn = (node: Element) => every(classed("sl-openapi-operation-url"), node);

const contentParts = (node: Element) =>
  elementsIn(node).filter(
    (child) => child.properties.role === "tabpanel" || hasClass(child, "sl-openapi-content-picker-select"),
  );

const overviewParts = (row: Element) =>
  ["sl-openapi-operation-method-badge", "sl-openapi-overview-navigation-link-content"].map((name) =>
    first(classed(name), row),
  );

const urlsOf = (node: Element): PhrasingContent[] =>
  urlsIn(node).flatMap((row, index) => {
    const about = lineOf(row);
    const url = attribute(first(tagged("input"), row) ?? row, "value") ?? "";
    return [...(index > 0 ? [plain(", ")] : []), codeWord(url), ...(about ? [plain(` (${about})`)] : [])];
  });

const samplesOf = (picker: Element): Map<string, string> => {
  const options = every(tagged("option"), picker);
  const groups = every(tagged("optgroup"), picker);
  const names = options.map(lineOf);
  return new Map(
    options.map((option) => {
      const name = lineOf(option);
      const group = groups.find((group) => elementsIn(group).includes(option));
      const isShared = names.filter((other) => other === name).length > 1;
      return [String(option.properties.value), isShared && group ? `${attribute(group, "label")} ${name}` : name];
    }),
  );
};

export const openApiHandlers = (page: Element): Handlers => {
  const picker = first(tagged("sl-openapi-snippet-picker"), page);
  const samples = picker ? samplesOf(picker) : new Map<string, string>();
  const onlySample = lineOf(first(classed("sl-openapi-snippet-picker-value"), page));
  return {
    "sl-openapi-operation-method": madeOf(methodParts, (_, node) =>
      paragraph(
        { type: "strong", children: [oneLine(first(isBadge, node))] },
        plain(" "),
        ...every(isPath, node).map((path) => codeWord(lineOf(path))),
      ),
    ),
    "sl-openapi-snippets": madeOf(snippetsIn, (state, node) =>
      named(
        snippetsIn(node).map((sample) => ({
          name: samples.get(String(sample.properties.dataOpenapiSnippetId)) ?? onlySample,
          content: flowOf(state, sample),
        })),
      ),
    ),
    "sl-openapi-urls": madeOf(urlsIn, (_, node) => paragraph(plain("URL: "), ...urlsOf(node))),
    "sl-openapi-overview-navigation-links": (state, node) =>
      list(
        elementsIn(node).map((row) => {
          const [method, content] = overviewParts(row);
          if (holdsMoreThan(row, [method, content])) return flowOf(state, row);
          return [paragraph(oneLine(method), plain(" "), ...(content ? wordsOf(state, content) : []))];
        }),
      ),
    "sl-openapi-keys": madeOf(keysIn, (state, node): List => list(keysIn(node).map((key) => keyItem(state, key)))),
    "sl-openapi-object"(state, node) {
      const { facts, rest } = splitObject(node);
      const types = [lineOf(first(tagged("summary"), node))];
      return [
        paragraph(...lineOfFacts({ ...facts, types }), plain(":")),
        ...flowOf(state, { ...node, children: rest }),
      ];
    },
    "sl-openapi-type": (_, node) => typeOf(lineOf(node)),
    "sl-openapi-tags": (_, node) => paragraph(...lineOfFacts(splitFacts([node]).facts)),
    "starlight-openapi-content-picker": madeOf(contentParts, (state, node) => {
      const picker = elementsIn(node).find((child) => hasClass(child, "sl-openapi-content-picker-select"));
      const panels = elementsIn(node).filter((child) => child.properties.role === "tabpanel");
      const nameOf = (panel: Element) => String(panel.properties.dataOpenapiContentType);
      if (!picker) return flowOf(state, node);
      const [panel, ...others] = panels;
      if (panel && others.length === 0) return [paragraph(codeWord(nameOf(panel))), ...flowOf(state, panel)];
      return named(panels.map((panel) => ({ name: nameOf(panel), content: flowOf(state, panel) })));
    }),
    "sl-openapi-note": (_, node) => plain(` (${lineOf(node)})`),
  };
};
