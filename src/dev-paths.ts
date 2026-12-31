import { routes } from "virtual:starlight-llms-pages/routes";
import type { APIRoute } from "astro";

type StaticPath = { params: Record<string, string | undefined> };

const paginateFor =
  (params: string[]) =>
  (data: unknown[], options: { pageSize?: number; params?: StaticPath["params"] } = {}): StaticPath[] => {
    const count = Math.max(1, Math.ceil(data.length / (options.pageSize ?? 10)));
    return Array.from({ length: count }, (_, index) => ({
      params: { ...options.params, page: index === 0 && params.includes("...page") ? undefined : String(index + 1) },
    }));
  };

export const GET: APIRoute = async () => {
  const found = await Promise.all(
    routes.map(async ({ load, pattern, params }) => {
      const { getStaticPaths } = await load();
      if (!getStaticPaths) return [];
      const paths = await getStaticPaths({ paginate: paginateFor(params), routePattern: pattern });
      return (paths as (StaticPath | StaticPath[])[]).flat().map(({ params }) => params);
    }),
  );
  return Response.json(found);
};
