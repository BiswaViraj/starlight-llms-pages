import { type Tag, tagsIn } from "./markup.ts";

const has = ({ html }: Tag, names: readonly string[]): boolean => {
  const bare = html.replace(/"[^"]*"|'[^']*'/g, "");
  return names.every((name) => new RegExp(`\\s${name}(?=[\\s=/>])`).test(bare));
};

export const isStarlightPage = (page: string): boolean => {
  for (const tag of tagsIn(page)) {
    if (tag.isEnd) continue;
    if (tag.name === "html" && !has(tag, ["lang", "dir", "data-theme"])) return false;
    if (tag.name === "main" && has(tag, ["lang", "dir"])) return true;
  }
  return false;
};
