import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSite, serveSite } from "./sites.ts";

const addresses = {
  base: "/docs",
  trailingSlash: "always",
  redirects: { "/guides/first-animal": "/guides/upgrade" },
} as const;

test("astro dev serves what the build writes", async () => {
  const { address, stop } = await serveSite("kennel", addresses);
  const served = new Map<string, string>();
  const read = async (file: string): Promise<string> => {
    const text = await (await fetch(`${address}/docs${file}`)).text();
    served.set(file, text);
    return text;
  };
  try {
    const list = await read("/llms.txt");
    for (const [, file = ""] of list.matchAll(/\]\(https:\/\/kennel\.example\/docs([^)]*)/g)) await read(file);
  } finally {
    await stop();
  }
  const { copies } = await buildSite("kennel", addresses);
  assert.deepEqual(served, copies);
});
