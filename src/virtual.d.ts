/// <reference types="@astrojs/starlight" />

declare module "virtual:starlight-llms-pages/place" {
  export const place: import("./addresses.ts").Place;
}

declare module "virtual:starlight-llms-pages/routes" {
  export const routes: {
    load: () => Promise<{ getStaticPaths?: (options: object) => unknown }>;
    pattern: string;
    params: string[];
  }[];
}
