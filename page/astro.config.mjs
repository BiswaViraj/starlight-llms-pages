import starlight from "@astrojs/starlight";
import { defineConfig, fontProviders } from "astro/config";
import starlightLlmsPages from "starlight-llms-pages";
import project from "starlight-llms-pages/package.json" with { type: "json" };
import { codeBoxes } from "./src/code-boxes.mjs";

const { origin: site, pathname } = new URL(project.homepage);
const repository = project.repository.url.replace(/^git\+|\.git$/g, "");

const share = {
  "og:type": "website",
  "og:image": `${project.homepage}share.png`,
  "og:image:width": "1200",
  "og:image:height": "630",
  "og:image:alt": "The words “llms.txt and Markdown copies for Starlight docs”, beside a docs page as Markdown",
};

const facts = {
  "@context": "https://schema.org",
  "@type": "SoftwareSourceCode",
  name: project.name,
  description: project.description,
  url: project.homepage,
  codeRepository: repository,
  programmingLanguage: "TypeScript",
  runtimePlatform: "Node.js",
  version: project.version,
  license: `https://spdx.org/licenses/${project.license}.html`,
  author: { "@type": "Person", name: project.author, url: new URL(".", repository).href.replace(/\/$/, "") },
  image: share["og:image"],
  sameAs: `https://www.npmjs.com/package/${project.name}`,
};

const local = (name, cssVariable, file, generic) => ({
  provider: fontProviders.local(),
  name,
  cssVariable,
  fallbacks: [generic],
  options: { variants: [{ src: [`./src/fonts/${file}`], weight: "100 900", style: "normal" }] },
});

export default defineConfig({
  site,
  base: pathname,
  build: { inlineStylesheets: "always" },
  fonts: [
    local("Geist", "--geist", "geist-latin-wght-normal.woff2", "sans-serif"),
    local("Geist Mono", "--geist-mono", "geist-mono-latin-wght-normal.woff2", "monospace"),
  ],
  integrations: [
    starlight({
      title: project.name,
      description: project.description,
      favicon: "/favicon.svg",
      head: [
        {
          tag: "meta",
          attrs: { name: "google-site-verification", content: "5rgF5VKm_AcStj_b-OXNygV_qjxAqG7E0OOiXZja_ig" },
        },
        ...Object.entries(share).map(([property, content]) => ({ tag: "meta", attrs: { property, content } })),
        { tag: "script", attrs: { type: "application/ld+json" }, content: JSON.stringify(facts) },
      ],
      customCss: ["./src/page.css"],
      components: {
        ContentPanel: "./src/frame/Slot.astro",
        Footer: "./src/frame/Nothing.astro",
        Head: "./src/frame/Head.astro",
        Header: "./src/frame/Header.astro",
        Hero: "./src/frame/Hero.astro",
        MarkdownContent: "./src/frame/MarkdownContent.astro",
        PageFrame: "./src/frame/PageFrame.astro",
        TwoColumnContent: "./src/frame/Slot.astro",
      },
      disable404Route: true,
      pagefind: false,
      markdown: { headingLinks: false, processedDirs: ["../test/sites/kennel/src/content/docs/"] },
      expressiveCode: codeBoxes,
      plugins: [starlightLlmsPages({ excludeElements: [".of", ".bar span"] })],
    }),
  ],
});
