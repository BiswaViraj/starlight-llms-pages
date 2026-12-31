import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightLlmsPages from "starlight-llms-pages";
import project from "starlight-llms-pages/package.json" with { type: "json" };

const site = "https://biswaviraj.github.io";
const base = "/starlight-llms-pages";
const repository = "https://github.com/BiswaViraj/starlight-llms-pages";
const share = {
  "og:image": `${site}${base}/share.png`,
  "og:image:width": "1200",
  "og:image:height": "630",
  "og:image:alt": "A docs page, and beside it the same page as Markdown",
};

export default defineConfig({
  site,
  base,
  integrations: [
    starlight({
      title: project.name,
      description: project.description,
      favicon: "/favicon.svg",
      social: [{ icon: "github", label: "GitHub", href: repository }],
      head: Object.entries(share).map(([property, content]) => ({ tag: "meta", attrs: { property, content } })),
      customCss: ["./src/page.css"],
      pagefind: false,
      markdown: { processedDirs: ["../test/sites/kennel/src/content/docs/"] },
      plugins: [starlightLlmsPages({ excludeElements: [".web-page"] })],
    }),
  ],
});
