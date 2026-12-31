import { select } from "hast-util-select";
import type { StarlightLlmsPagesOptions } from "./index.ts";
import { problem } from "./problem.ts";

const NAMES = ["details", "exclude", "excludeElements"];

const isListOfText = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string" && item.trim() !== "");

const isSelector = (text: string): boolean => {
  try {
    select(text, { type: "root", children: [] });
    return true;
  } catch {
    return false;
  }
};

export const checkOptions = (options: StarlightLlmsPagesOptions): Required<StarlightLlmsPagesOptions> => {
  const unknown = Object.keys(options).find((name) => !NAMES.includes(name));
  if (unknown)
    throw problem(`Unknown option \`${unknown}\`.`, "The options are `details`, `exclude` and `excludeElements`.");
  const { details = "", exclude = [], excludeElements = [] } = options;
  if (typeof details !== "string") throw problem("`details` must be text.");
  if (!isListOfText(exclude)) throw problem('`exclude` must be a list of pages, such as `["changelog"]`.');
  if (!isListOfText(excludeElements))
    throw problem('`excludeElements` must be a list of CSS selectors, such as `[".feedback"]`.');
  const wrong = excludeElements.find((text) => !isSelector(text));
  if (wrong) throw problem(`\`excludeElements\`: \`${wrong}\` is not a CSS selector.`);
  return { details: details.trim(), exclude, excludeElements };
};
