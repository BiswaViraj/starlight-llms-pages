import { unified } from "@astrojs/markdown-remark";
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import starlightLlmsPages from "starlight-llms-pages";
import openApi, { openAPISidebarGroups } from "starlight-openapi";

export default defineConfig({
  site: "https://parts.example",

  markdown: { processor: unified({ remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex] }) },
  integrations: [
    starlight({
      title: { en: "Parts", fr: "Pièces" },
      components: { Head: "./src/components/Head.astro", SkipLink: "./src/components/SkipLink.astro" },
      defaultLocale: "root",
      locales: { root: { label: "English", lang: "en" }, fr: { label: "Français", lang: "fr" } },
      plugins: [
        openApi([{ base: "api", schema: "./api.yaml", sidebar: { label: "API reference" } }]),
        starlightLlmsPages({
          details: "The API is also described in an [OpenAPI file](https://parts.example/api.json).",
          exclude: ["old/**"],
          excludeElements: [".feedback"],
          llmsFullTxt: true,
        }),
      ],
      sidebar: [
        { slug: "guides/asides" },
        {
          label: "Guides",
          translations: { fr: "Guides pratiques" },
          badge: "New",
          items: ["guides/tabs", { label: "Deeper", items: ["guides/code", "guides/tables"] }, "guides/own"],
        },
        { label: "Status", link: "https://status.parts.example" },
        ...openAPISidebarGroups,
      ],
    }),
  ],
});
