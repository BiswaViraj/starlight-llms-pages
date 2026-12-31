import readme from "../../README.md?raw";

const blockThatStarts = (start: string): string => {
  const blocks = [...readme.matchAll(/^(`{3,4})\w+\n([\s\S]*?)\n\1$/gm)].map(([, , text = ""]) => text);
  const found = blocks.find((text) => text.startsWith(start));
  if (!found) throw new Error(`The README has no example that starts with ${start}.`);
  return found;
};

const CONFIG = "// astro.config.mjs\n";

export const command = blockThatStarts("npm install");
export const config = blockThatStarts(CONFIG).slice(CONFIG.length);
