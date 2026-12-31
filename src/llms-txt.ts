import {
  copyOf,
  decode,
  type Language,
  languageOf,
  linkOf,
  listOf,
  type Place,
  pathOf,
  withoutBase,
} from "./addresses.ts";
import { asLine } from "./markdown/write.ts";
import type { Page } from "./page.ts";
import { nameOfSidebar, readSidebar } from "./sidebar.ts";

export type Introduction = {
  readonly title: string | Record<string, string>;
  readonly description: string;
  readonly details: string;
};

type Listed = { readonly path: string; readonly title: string; readonly summary: string | undefined };

export type LlmsTxt = {
  add: (path: string, page: Page) => void;
  write: (language: Language) => string;
};

const NO_GROUP = "Docs";
const REST = "Other pages";
const LANGUAGES = "Other languages";

const byPath = (a: Listed, b: Listed): number => a.path.localeCompare(b.path, "en");

export const makeLlmsTxt = (introduction: Introduction, place: Place): LlmsTxt => {
  const pages = new Map<string, Listed>();
  const read = new Set<string>();
  const groups = new Map<Language, Map<string, Set<string>>>();

  const pathIn = (href: string): string | undefined => {
    const inside = withoutBase(href.replace(/[?#].*$/, ""), place);
    return href.startsWith("/") && inside !== undefined ? pathOf(decode(inside)) : undefined;
  };

  const titleIn = ({ lang }: Language): string => {
    const { title } = introduction;
    if (typeof title === "string") return title;
    const fallback = place.languages.find(({ isDefault }) => isDefault);
    return title[lang] ?? title[fallback?.lang ?? ""] ?? Object.values(title)[0] ?? "";
  };

  const rowOf = ({ path, title, summary }: Listed): string => {
    const name = asLine(title).replace(/([[\]])/g, "\\$1");
    return `- [${name}](${linkOf(copyOf(path), place)})${summary ? `: ${asLine(summary)}` : ""}`;
  };

  const section = (name: string, rows: string[]): string[] =>
    rows.length > 0 ? [`## ${name}\n\n${rows.join("\n")}`] : [];

  return {
    add(path, { title, summary, sidebars }) {
      pages.set(path, { path, title, summary });
      const language = languageOf(path, place);
      const own = groups.get(language) ?? new Map<string, Set<string>>();
      groups.set(language, own);
      const unread = sidebars.filter((html) => {
        const name = nameOfSidebar(`${language.prefix} ${html}`);
        return !read.has(name) && read.add(name);
      });
      for (const { name = NO_GROUP, links } of unread.flatMap(readSidebar)) {
        const paths = own.get(name) ?? new Set();
        own.set(name, paths);
        for (const link of links) {
          const target = pathIn(link);
          if (target) paths.add(target);
        }
      }
    },
    write(language) {
      const left = new Set([...pages.values()].filter(({ path }) => languageOf(path, place) === language));
      const seen = new Set<Listed>();
      const sections = [...(groups.get(language) ?? [])].flatMap(([name, paths]) => {
        const listed = [...paths].flatMap((path) => pages.get(path) ?? []).filter((page) => !seen.has(page));
        for (const page of listed) {
          seen.add(page);
          left.delete(page);
        }
        return section(name, listed.map(rowOf));
      });
      const others = place.languages.filter((other) => other !== language);
      const parts = [
        `# ${asLine(titleIn(language))}`,
        introduction.description && `> ${asLine(introduction.description)}`,
        introduction.details,
        ...sections,
        ...section(sections.length > 0 ? REST : NO_GROUP, [...left].sort(byPath).map(rowOf)),
        ...section(
          LANGUAGES,
          others.map((other) => `- [${other.label}](${linkOf(listOf(other), place)})`),
        ),
      ];
      return `${parts.filter(Boolean).join("\n\n")}\n`;
    },
  };
};
