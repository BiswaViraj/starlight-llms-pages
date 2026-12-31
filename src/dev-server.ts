import { request as requestHttp } from "node:http";
import { request as requestHttps } from "node:https";
import { text as wholeText } from "node:stream/consumers";
import type { HookParameters, IntegrationResolvedRoute } from "astro";
import { copyOf, decode, isExcluded, type Place, pathOf, withoutBase } from "./addresses.ts";
import { type Folders, refusePublicFile } from "./built-site.ts";
import { hasCopy, isStarlightPage, listsOf, readAll, readFrom, type Site, type Source } from "./site.ts";

export const PATHS = "/_starlight-llms-pages/paths.json";

type Server = HookParameters<"astro:server:setup">["server"];
type Params = Record<string, string | undefined>;

export type DevSite = {
  readonly site: Site;
  readonly routes: readonly IntegrationResolvedRoute[];
  readonly folders: Omit<Folders, "built">;
  readonly endsWithSlash: boolean;
};

const ask = (server: Server, address: string): Promise<string | undefined> => {
  const [home] = server.resolvedUrls?.local ?? [];
  if (!home) throw new Error("The dev server has no address yet.");
  const url = new URL(address, home);
  const isSecure = url.protocol === "https:";
  const headers = { accept: "text/html,application/json" };
  return new Promise((resolve, reject) => {
    const request = isSecure
      ? requestHttps(url, { headers, rejectUnauthorized: false })
      : requestHttp(url, { headers });
    request.on("error", reject);
    request.on("response", (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("error", reject);
      response.on("end", () => {
        const { statusCode = 0 } = response;
        if (statusCode >= 300 && statusCode < 400) resolve(undefined);
        else if (statusCode === 200) resolve(Buffer.concat(chunks).toString("utf8"));
        else reject(new Error(`${url.pathname} answered with status ${statusCode}.`));
      });
    });
    request.end();
  });
};

export const isListed = ({ type, isPrerendered }: IntegrationResolvedRoute): boolean =>
  type === "page" && isPrerendered;

export const hasManyPages = (route: IntegrationResolvedRoute): boolean => isListed(route) && route.params.length > 0;

const makeSource = (server: Server, read: () => DevSite): (() => Promise<Source>) => {
  const isStarlight = new Map<string, boolean>();

  const answerOf = (path: string): Promise<string | undefined> => {
    const { site, endsWithSlash } = read();
    const address = path === "/" ? "/" : `${encodeURI(path)}${endsWithSlash ? "/" : ""}`;
    return ask(server, `${site.place.base}${address}`);
  };

  const html = async (path: string): Promise<string | undefined> => {
    const text = await answerOf(path);
    return text !== undefined && hasCopy(path, text, read().site.place) ? text : undefined;
  };

  const holdsStarlightPages = async (paths: readonly string[], place: Place): Promise<boolean> => {
    for (const path of paths) {
      const text = await answerOf(path);
      if (text !== undefined) return isStarlightPage(path, text, place);
    }
    return false;
  };

  return async () => {
    const { site, routes } = read();
    const { place } = site;
    const found = await ask(server, `${place.base}${PATHS}`);
    if (found === undefined) throw new Error(`${PATHS} answered with a redirect.`);
    const params = JSON.parse(found) as Params[][];
    const many = routes.filter(hasManyPages).map((route, index) => ({
      route,
      paths: (params[index] ?? []).map((values) => pathOf(decode(route.generate(values)))),
    }));
    const single = routes
      .filter((route) => isListed(route) && !hasManyPages(route))
      .map((route) => ({ route, paths: [pathOf(route.pattern)] }));
    const paths = new Set<string>();
    for (const { route, paths: found } of [...single, ...many]) {
      const own = found.filter((path) => !isExcluded(path, place) && !path.endsWith("/404") && !paths.has(path));
      if (own.length === 0) continue;
      if (!isStarlight.has(route.entrypoint)) isStarlight.set(route.entrypoint, await holdsStarlightPages(own, place));
      if (isStarlight.get(route.entrypoint)) for (const path of own) paths.add(path);
    }
    return { paths: new Set([...paths].sort((a, b) => a.localeCompare(b, "en"))), html };
  };
};

export const serveCopies = (server: Server, read: () => DevSite): void => {
  const sourceOf = makeSource(server, read);

  const answer = async (name: string): Promise<string | undefined> => {
    const { site, folders } = read();
    const isList = listsOf(site.place.languages, site.llmsFullTxt).includes(name);
    if (!isList && !name.endsWith(".md")) return undefined;
    const source = await sourceOf();
    const path = isList ? undefined : [...source.paths].find((path) => copyOf(path) === name);
    if (!isList && !path) return undefined;
    refusePublicFile(name, folders);
    if (path) return (await readFrom(site, source, path))?.markdown;
    const made = new Map<string, string>();
    const readCopy = async (file: string): Promise<string> => {
      const copy = made.get(file);
      if (copy === undefined) throw new Error(`${file} was not made.`);
      return copy;
    };
    for await (const { name: file, text } of readAll(site, source, readCopy)) {
      if (file === name) return typeof text === "string" ? text : wholeText(text);
      if (typeof text === "string") made.set(file, text);
    }
    return undefined;
  };

  server.middlewares.use((request, response, next) => {
    const { pathname } = new URL(request.originalUrl ?? request.url ?? "/", "http://localhost");
    const name = withoutBase(decode(pathname), read().site.place);
    if (request.method !== "GET" || !name) return next();
    answer(name).then((text) => {
      if (text === undefined) return next();
      response.setHeader("Content-Type", `text/${name.endsWith(".md") ? "markdown" : "plain"}; charset=utf-8`);
      response.end(text);
    }, next);
  });
};
