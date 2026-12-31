import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const [starlight = "latest", astro = "latest"] = process.argv.slice(2);
const root = fileURLToPath(new URL("..", import.meta.url));
const folder = await mkdtemp(join(tmpdir(), "kennel-"));
const run = (command: string, cwd = folder): string =>
  execFileSync(command, { cwd, encoding: "utf8", shell: true, stdio: ["ignore", "pipe", "inherit"] });
const blockOf = (text: string, start: RegExp): string => {
  const [, , block] = text.match(new RegExp(`^(\`{3,4})\\w+\\n(${start.source}[\\s\\S]*?)^\\1$`, "m")) ?? [];
  assert.ok(block, `The README has no example that starts with ${start.source}.`);
  return block;
};

try {
  const readme = await readFile(join(root, "README.md"), "utf8");
  run("node --run build", root);
  const file = run(`npm pack --silent --ignore-scripts --pack-destination "${folder}"`, root).trim();
  await cp(join(root, "test/sites/kennel/src"), join(folder, "src"), { recursive: true });
  await mkdir(join(folder, "public"), { recursive: true });
  await writeFile(join(folder, "package.json"), JSON.stringify({ name: "kennel", private: true, type: "module" }));
  await writeFile(join(folder, "astro.config.mjs"), blockOf(readme, /\/\/ astro\.config\.mjs/));
  run(`npm install --no-audit --no-fund @astrojs/starlight@${starlight} astro@${astro} ./${file}`);
  run("npx astro build");
  const copy = await readFile(join(folder, "dist/guides/upgrade.md"), "utf8");
  assert.equal(copy, blockOf(readme, /# Upgrade to version 2/));
  console.log(run("npm ls --depth 0"));
} finally {
  await rm(folder, { recursive: true, force: true });
}
