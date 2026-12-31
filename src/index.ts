import { fileURLToPath } from "node:url";
import type { StarlightPlugin } from "@astrojs/starlight/types";
import type {
  AstroConfig,
  AstroIntegration,
  AstroIntegrationLogger,
  IntegrationResolvedRoute,
  ViteUserConfig,
} from "astro";
import picomatch from "picomatch";
import { type Language, type Place, pathOf } from "./addresses.ts";
import { refuseOtherPlugin, refusePublicFile, wayOut, writeCopies } from "./built-site.ts";
import { hasManyPages, PATHS, serveCopies } from "./dev-server.ts";
import { languagesOf } from "./languages.ts";
import { checkOptions } from "./options.ts";
import { problem } from "./problem.ts";
import { listsOf, type Site } from "./site.ts";

export type StarlightLlmsPagesOptions = {
  /** Markdown to put in `llms.txt` before the list of pages. */
  details?: string;
  /** Pages to leave out, in every language, such as `["changelog", "v1/**"]`. */
  exclude?: string[];
  /** CSS selectors of the parts to leave out of every page, such as `[".feedback"]`. */
  excludeElements?: string[];
  /** Also write `llms-full.txt`: every page in one file. */
  llmsFullTxt?: boolean;
};

const NAME = "starlight-llms-pages";
const PLACE = `virtual:${NAME}/place`;
const ROUTES = `virtual:${NAME}/routes`;

type VitePlugin = NonNullable<ViteUserConfig["plugins"]>[number];

const ASIDES = ["aside.note", "aside.tip", "aside.caution", "aside.danger"] as const;

const toPattern = (page: string): { text: string; pattern: string } => ({
  text: page,
  pattern: picomatch.makeRe(page.replace(/^\/+|\/+$/g, "") || "index").source,
});

const makeModules = (contents: Record<string, () => string>): VitePlugin => ({
  name: NAME,
  resolveId: (id) => (id in contents ? `\0${id}` : undefined),
  load: (id) => (id.startsWith("\0") ? contents[id.slice(1)]?.() : undefined),
});

const foldersOf = ({ root, publicDir }: AstroConfig) => ({
  root: fileURLToPath(root),
  public: fileURLToPath(publicDir),
});

const refuseOtherRoutes = (routes: readonly IntegrationResolvedRoute[], names: readonly string[]): void => {
  const other = routes.find(({ pattern }) => names.includes(pattern));
  if (other?.origin === "project") throw problem(`\`${other.entrypoint}\` already exists.`, wayOut(other.pattern));
  if (other) refuseOtherPlugin(other.pattern);
};

type Plan = Omit<Site, "place"> & {
  readonly languages: readonly Language[];
  readonly exclude: readonly { text: string; pattern: string }[];
};

const placeOf = ({ site, base, trailingSlash, build }: AstroConfig, { languages, exclude }: Plan): Place => ({
  origin: site ? new URL(site).origin : "",
  base: base.replace(/^\/*/, "/").replace(/\/+$/, ""),
  pagesEndWithSlash: trailingSlash !== "never" && build.format !== "file",
  languages,
  excluded: exclude.map(({ pattern }) => pattern),
});

const makeIntegration = (plan: Plan, logger: AstroIntegrationLogger): AstroIntegration => {
  let config: AstroConfig;
  let routes: readonly IntegrationResolvedRoute[] = [];
  const lists = listsOf(plan.languages, plan.llmsFullTxt);
  const place = () => placeOf(config, plan);
  const site = (): Site => ({ ...plan, place: place() });
  const modules = makeModules({
    [PLACE]: () => `export const place = ${JSON.stringify(place())};`,
    [ROUTES]: () =>
      `export const routes = [${routes
        .filter(hasManyPages)
        .map((route) => routeCode(route, config))
        .join(",")}];`,
  });
  return {
    name: NAME,
    hooks: {
      "astro:config:setup"({ command, injectRoute, updateConfig }) {
        updateConfig({ vite: { plugins: [modules], ssr: { noExternal: [NAME] } } });
        if (command === "dev")
          injectRoute({ pattern: PATHS, entrypoint: new URL("./dev-paths.js", import.meta.url), prerender: true });
      },
      "astro:config:done"(done) {
        config = done.config;
        if (!config.site)
          logger.warn("`site` is not set in the Astro config, so the links in `llms.txt` have no domain.");
        for (const name of lists) refusePublicFile(name, foldersOf(config));
      },
      "astro:routes:resolved"(resolved) {
        routes = resolved.routes;
        refuseOtherRoutes(routes, lists);
      },
      "astro:server:setup"({ server }) {
        serveCopies(server, () => ({
          site: site(),
          routes,
          folders: foldersOf(config),
          endsWithSlash: config.trailingSlash === "always",
        }));
      },
      async "astro:build:done"({ dir, pages }) {
        const folders = { ...foldersOf(config), built: fileURLToPath(dir) };
        const rendered = new Set(pages.map(({ pathname }) => pathOf(pathname)));
        await writeCopies(site(), plan.exclude, folders, rendered, logger);
      },
    },
  };
};

const routeCode = ({ entrypoint, pattern, params }: IntegrationResolvedRoute, { root }: AstroConfig): string => {
  const file = JSON.stringify(fileURLToPath(new URL(entrypoint, root)).replaceAll("\\", "/"));
  return `{ load: () => import(${file}), pattern: ${JSON.stringify(pattern)}, params: ${JSON.stringify(params)} }`;
};

const misplaced = {
  "astro:config:setup"() {
    throw problem(`${NAME} is in \`integrations\`.`, "Move it into `plugins` of `starlight()`.");
  },
};

export default function starlightLlmsPages(userOptions: StarlightLlmsPagesOptions = {}): StarlightPlugin {
  const options = checkOptions(userOptions);
  const exclude = options.exclude.map(toPattern);
  return {
    name: NAME,
    hooks: {
      "config:setup"({ config, astroConfig, command, addIntegration, addRouteMiddleware, useTranslations, logger }) {
        if (command !== "build" && command !== "dev") return;
        if (config.prerender === false)
          throw problem(
            "Starlight has `prerender: false`, so there are no built pages to read.",
            `Remove it, or remove ${NAME}.`,
          );
        const languages = languagesOf(config, astroConfig.i18n);
        const introduction = {
          title: config.title,
          description: config.description?.trim() ?? "",
          details: options.details,
        };
        const rules = {
          siteDescription: introduction.description,
          excludeElements: options.excludeElements,
          usualAsideTitles: languages.flatMap(({ lang }) => ASIDES.map((key) => useTranslations(lang)(key))),
        };
        addRouteMiddleware({ entrypoint: `${NAME}/route-middleware`, order: "post" });
        addIntegration(
          makeIntegration({ languages, exclude, introduction, rules, llmsFullTxt: options.llmsFullTxt }, logger),
        );
      },
      ...misplaced,
    },
  };
}
