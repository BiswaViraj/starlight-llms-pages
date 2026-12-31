import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { type AstroInlineConfig, build, dev } from "astro";

const rootOf = (name: string): string => fileURLToPath(new URL(`./sites/${name}/`, import.meta.url));

export type Built = { readonly pages: Map<string, string>; readonly copies: Map<string, string> };

export const buildSite = async (name: string, addresses: AstroInlineConfig = {}): Promise<Built> => {
  const root = rootOf(name);
  const outDir = join(root, "dist");
  await build({ root, outDir, logLevel: "error", ...addresses });
  const pages = new Map<string, string>();
  const copies = new Map<string, string>();
  for (const file of await readdir(outDir, { recursive: true })) {
    const kept = file.endsWith(".html") ? pages : /\.md$|llms(-full)?\.txt$/.test(file) ? copies : undefined;
    kept?.set(`/${file.replaceAll("\\", "/")}`, await readFile(join(outDir, file), "utf8"));
  }
  return { pages, copies };
};

export const serveSite = async (
  name: string,
  addresses: AstroInlineConfig = {},
): Promise<{ address: string; stop: () => Promise<void> }> => {
  const { address, stop } = await dev({
    root: rootOf(name),
    ...addresses,
    logLevel: "error",
    server: { host: "127.0.0.1", port: 0 },
  });
  return { address: `http://127.0.0.1:${address.port}`, stop };
};

export const pageOf = ({ pages }: Built, copy: string): string => {
  const path = copy === "/index.md" ? "" : copy.slice(0, -".md".length);
  const page = pages.get(`${path}/index.html`) ?? pages.get(`${path}.html`);
  if (page === undefined) throw new Error(`${copy} is the copy of no page.`);
  return page;
};
