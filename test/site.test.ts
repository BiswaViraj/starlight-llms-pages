import assert from "node:assert/strict";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { test } from "node:test";
import type { AstroInlineConfig } from "astro";
import { type Built, buildSite, pageOf } from "./sites.ts";
import { lostWords } from "./words.ts";

const isList = (name: string): boolean => name.endsWith("llms.txt");

const linksIn = (markdown: string): string[] =>
  [...markdown.matchAll(/\]\((https:\/\/parts\.example[^)\s#]*)/g)].map(([, link]) => link ?? "");

const fileOf = (link: string, base: string): string =>
  decodeURIComponent(new URL(link, "https://parts.example").pathname).slice(base.length);

test("the site in the README comes out as the README shows it", async () => {
  const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");
  const shown = [...readme.matchAll(/^(`{3,4})(?:md|html)\n([\s\S]*?)^\1$/gm)].map(([, , text]) => text);
  const { pages, copies } = await buildSite("kennel");
  const links = (pages.get("/guides/upgrade/index.html") ?? "").match(
    /<link rel="(?:alternate" type="text\/markdown|describedby)"[^>]*>/g,
  );
  const lines = links?.map((link) => `${link.replace(/\s*\/?>$/, " />")}\n`).join("");
  assert.deepEqual([copies.get("/llms.txt"), copies.get("/guides/upgrade.md"), lines], shown);
});

const addresses: Record<string, AstroInlineConfig> = {
  "folders, as Astro has them": {},
  "folders under a base path, with a slash": { base: "/docs", trailingSlash: "always" },
  "files, without a slash": { build: { format: "file" }, trailingSlash: "never" },
  "files under a base path with a slash": { build: { format: "preserve" }, base: "/docs/" },
};

for (const [name, config] of Object.entries(addresses))
  test(`every copy is in a list, and every link to one works: ${name}`, async () => {
    const base = config.base?.replace(/\/$/, "") ?? "";
    const { pages, copies } = await buildSite("parts", config);
    const listed = [...copies]
      .flatMap(([file, text]) => (isList(file) ? linksIn(text) : []))
      .map((link) => fileOf(link, base));
    assert.deepEqual(
      [...copies.keys()].filter((file) => !isList(file) && !listed.includes(file)),
      [],
    );
    const fromPages = [...pages.values()].flatMap((page) =>
      [...page.matchAll(/<link rel="(?:alternate" type="text\/markdown|describedby)" href="([^"]*)"/g)].map(
        ([, href]) => href ?? "",
      ),
    );
    const linked = [...[...copies.values()].flatMap(linksIn), ...fromPages].map((link) => fileOf(link, base));
    assert.deepEqual(
      linked.filter((file) => /\.md$|llms\.txt$/.test(file) && !copies.has(file)),
      [],
    );
  });

test("no word of a page is lost, save what `excludeElements` names", async () => {
  const site: Built = await buildSite("parts");
  const lost = [...site.copies]
    .filter(([file]) => !isList(file))
    .map(([file, copy]) => [file, lostWords(pageOf(site, file), copy, [".feedback"])] as const);
  assert.deepEqual(
    lost.filter(([, words]) => words.length > 0),
    [],
  );
});

test("what stands around a page stays out of its copy", async () => {
  const { copies } = await buildSite("parts");
  assert.deepEqual(
    [...copies].filter(([, copy]) => copy.includes("Skip to content")).map(([file]) => file),
    [],
  );
});

test("a file of yours in public/ is never written over", async () => {
  const folder = new URL("./sites/kennel/public/guides/", import.meta.url);
  await mkdir(folder, { recursive: true });
  try {
    await writeFile(new URL("upgrade.md", folder), "Mine.\n");
    await assert.rejects(buildSite("kennel"), /`public\/guides\/upgrade\.md` already exists/);
  } finally {
    await rm(new URL("../", folder), { recursive: true });
  }
});
