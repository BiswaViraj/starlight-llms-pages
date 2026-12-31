import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import type { AstroIntegrationLogger } from "astro";
import { copyOf, listOf, matchesPage, type Place, pathOf } from "./addresses.ts";
import { problem } from "./problem.ts";
import { hasCopy, readAll, type Site } from "./site.ts";

export type Folders = { readonly root: string; readonly public: string; readonly built: string };

const shown = (path: string, root: string): string => relative(root, path).replaceAll("\\", "/") || ".";

export const refusePublicFile = (name: string, folders: Omit<Folders, "built">): void => {
  const file = join(folders.public, name);
  if (!existsSync(file)) return;
  const hint = name.endsWith("llms.txt")
    ? "Delete it. Text of your own goes in the `details` option."
    : "Delete it, or leave the page out with `exclude`.";
  throw problem(`\`${shown(file, folders.root)}\` already exists.`, hint);
};

export const refuseOtherPlugin = (name: string): never => {
  throw problem(`Another plugin already wrote \`${name.slice(1)}\`.`, "Use only one of them.");
};

const pagesIn = async (folder: string, place: Place): Promise<{ all: string[]; copied: Map<string, string> }> => {
  const files = (await readdir(folder, { recursive: true })).filter((file) => file.endsWith(".html"));
  const found = files.map((file) => ({ path: pathOf(file), file: join(folder, file) }));
  found.sort((a, b) => a.path.localeCompare(b.path, "en"));
  const copied = new Map<string, string>();
  for (const { path, file } of found) if (hasCopy(path, await readFile(file, "utf8"), place)) copied.set(path, file);
  return { all: found.map(({ path }) => path), copied };
};

const many = (count: number, one: string, more: string): string => `${count} ${count === 1 ? one : more}`;

const warnOfEmpty = (empty: string[], logger: AstroIntegrationLogger): void => {
  const reason = "What the browser draws (`client:only`) is not in the built page.";
  const names = empty.slice(0, 5).map((path) => `\`${path}\``);
  if (empty.length === 1)
    logger.warn(`No text was found on ${names[0]}, so its Markdown copy has only the title. ${reason}`);
  if (empty.length > 1) {
    const last = empty.length > 5 ? `${empty.length - 5} more` : names.pop();
    logger.warn(
      `No text was found on ${empty.length} pages, so their Markdown copies have only the title: ${names.join(", ")} and ${last}. ${reason}`,
    );
  }
};

export const writeCopies = async (
  site: Site,
  exclude: readonly { text: string; pattern: string }[],
  folders: Folders,
  logger: AstroIntegrationLogger,
): Promise<void> => {
  const { place, rules } = site;
  const { all, copied } = await pagesIn(folders.built, place);
  for (const name of [...place.languages.map(listOf), ...[...copied.keys()].map(copyOf)]) {
    refusePublicFile(name, folders);
    if (existsSync(join(folders.built, name))) refuseOtherPlugin(name);
  }

  const empty: string[] = [];
  const foundSelectors = new Set<string>();
  const html = (path: string) => readFile(copied.get(path) ?? "", "utf8");
  for await (const { name, text } of readAll(site, { paths: new Set(copied.keys()), html }, (path, page) => {
    if (page.isEmpty) empty.push(path);
    for (const selector of page.foundSelectors) foundSelectors.add(selector);
  })) {
    const file = join(folders.built, name);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, text);
  }

  for (const { text, pattern } of exclude)
    if (!all.some((path) => matchesPage(pattern, path, place)))
      logger.warn(`\`exclude\`: no page matches \`${text}\`.`);
  for (const selector of rules.excludeElements)
    if (!foundSelectors.has(selector)) logger.warn(`\`excludeElements\`: no page has \`${selector}\`.`);
  warnOfEmpty(empty, logger);
  const lists = place.languages.length > 1 ? `\`llms.txt\` in ${place.languages.length} languages` : "`llms.txt`";
  logger.info(
    `${lists} and ${many(copied.size, "Markdown file", "Markdown files")} created at \`${shown(folders.built, process.cwd())}\``,
  );
};
