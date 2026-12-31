import { place } from "virtual:starlight-llms-pages/place";
import { defineRouteMiddleware } from "@astrojs/starlight/route-data";
import { copyOf, decode, hrefOf, isExcluded, languageOf, listOf, pathOf, withoutBase } from "./addresses.ts";

export const onRequest = defineRouteMiddleware(({ url, isPrerendered, locals: { starlightRoute } }) => {
  const { entry, head } = starlightRoute;
  const path = pathOf(decode(withoutBase(url.pathname, place) ?? url.pathname));
  const isNotFoundPage = entry.id === "404" || entry.id.endsWith("/404");
  if (isPrerendered && !isNotFoundPage && !isExcluded(path, place))
    head.push({
      tag: "link",
      attrs: { rel: "alternate", type: "text/markdown", href: hrefOf(copyOf(path), place) },
    });
  head.push({ tag: "link", attrs: { rel: "describedby", href: hrefOf(listOf(languageOf(path, place)), place) } });
});
