import { copyOf, hrefOf, isExcluded, languageOf, linkFrom, listOf, type Place } from "./addresses.ts";
import { type Introduction, makeLlmsTxt } from "./llms-txt.ts";
import { attribute, first } from "./markdown/html.ts";
import { headOf } from "./markup.ts";
import { type Page, type ReadingRules, readPage } from "./page.ts";
import { problem } from "./problem.ts";

export type Site = {
  readonly place: Place;
  readonly introduction: Introduction;
  readonly rules: ReadingRules;
};

export type Source = {
  readonly paths: ReadonlySet<string>;
  readonly html: (path: string) => Promise<string | undefined>;
};

const REPORT = "https://github.com/BiswaViraj/starlight-llms-pages/issues";

export const isStarlightPage = (path: string, html: string, place: Place): boolean => {
  const list = hrefOf(listOf(languageOf(path, place)), place);
  return first((node) => attribute(node, "href") === list, headOf(html)) !== undefined;
};

export const hasCopy = (path: string, html: string, place: Place): boolean => {
  const own = hrefOf(copyOf(path), place);
  const link = first(
    (node) => attribute(node, "type") === "text/markdown" && attribute(node, "href") === own,
    headOf(html),
  );
  return link !== undefined && !isExcluded(path, place);
};

export const readFrom = async (site: Site, source: Source, path: string): Promise<Page | undefined> => {
  const html = await source.html(path);
  if (html === undefined) return undefined;
  try {
    return readPage(html, site.rules, (href) => linkFrom(path, href, site.place, (other) => source.paths.has(other)));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const failure = problem(
      `\`${path}\` could not be turned into Markdown: ${reason}`,
      `This is a bug in starlight-llms-pages. Report it with the page: ${REPORT}`,
    );
    if (error instanceof Error && error.stack) failure.stack = error.stack;
    throw failure;
  }
};

export type File = { readonly name: string; readonly text: string };

export async function* readAll(
  site: Site,
  source: Source,
  onPage: (path: string, page: Page) => void = () => {},
): AsyncGenerator<File> {
  const list = makeLlmsTxt(site.introduction, site.place);
  for (const path of source.paths) {
    const page = await readFrom(site, source, path);
    if (!page) continue;
    onPage(path, page);
    list.add(path, page);
    yield { name: copyOf(path), text: page.markdown };
  }
  for (const language of site.place.languages) yield { name: listOf(language), text: list.write(language) };
}
