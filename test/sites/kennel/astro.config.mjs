import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightLlmsPages from "starlight-llms-pages";
import openApi, { openAPISidebarGroups } from "starlight-openapi";

export const kennel = (options) =>
  defineConfig({
    site: "https://kennel.example",
    integrations: [
      starlight({
        title: "Kennel",
        description: "Kennel keeps the records of an animal shelter.",
        plugins: [
          openApi([{ base: "api", schema: "./kennel.yaml", sidebar: { label: "API reference" } }]),
          starlightLlmsPages(options),
        ],
        sidebar: [{ label: "Guides", items: ["guides/first-animal", "guides/upgrade"] }, ...openAPISidebarGroups],
      }),
    ],
  });

export default kennel();
