export type Language = {
  readonly prefix: string;
  readonly isDefault: boolean;
  readonly lang: string;
  readonly label: string;
};

export type Place = {
  readonly origin: string;
  readonly base: string;
  readonly pagesEndWithSlash: boolean;
  readonly languages: readonly Language[];
  readonly excluded: readonly string[];
};

const NO_DOMAIN = "http://no-domain.invalid";

export const pathOf = (address: string): string =>
  `/${address
    .replaceAll("\\", "/")
    .replace(/(^|\/)index\.html$|\.html$/, "")
    .replace(/^\/+|\/+$/g, "")}`;

export const copyOf = (path: string): string => `${path === "/" ? "/index" : path}.md`;

export const languageOf = (path: string, { languages }: Place): Language => {
  const inFolder = languages.find(({ prefix }) => prefix && (path === `/${prefix}` || path.startsWith(`/${prefix}/`)));
  const found = inFolder ?? languages.find(({ prefix }) => !prefix) ?? languages.find(({ isDefault }) => isDefault);
  if (!found) throw new Error(`No language was found for ${path}.`);
  return found;
};

const inFolderOf = ({ isDefault, prefix }: Language, file: string): string =>
  `${isDefault ? "" : `/${prefix}`}/${file}`;

export const listOf = (language: Language): string => inFolderOf(language, "llms.txt");

export const fullOf = (language: Language): string => inFolderOf(language, "llms-full.txt");

const nameOf = (path: string): string => path.slice(1) || "index";

export const matchesPage = (pattern: string, path: string, place: Place): boolean => {
  const { prefix } = languageOf(path, place);
  const names = [nameOf(path), ...(prefix ? [nameOf(path.slice(prefix.length + 1) || "/")] : [])];
  const test = new RegExp(pattern);
  return names.some((name) => test.test(name));
};

export const isExcluded = (path: string, place: Place): boolean =>
  place.excluded.some((pattern) => matchesPage(pattern, path, place));

const encode = (path: string): string => encodeURI(path).replaceAll("#", "%23").replaceAll("?", "%3F");

export const decode = (path: string): string => {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
};

export const hrefOf = (file: string, { base }: Place): string => `${base}${encode(file)}`;

export const linkOf = (file: string, place: Place): string => `${place.origin}${hrefOf(file, place)}`;

export const withoutBase = (address: string, { base }: Place): string | undefined => {
  if (!base) return address;
  if (address === base) return "/";
  return address.startsWith(`${base}/`) ? address.slice(base.length) : undefined;
};

export const linkFrom = (from: string, href: string, place: Place, hasCopy: (path: string) => boolean): string => {
  const origin = place.origin || NO_DOMAIN;
  const page = `${origin}${hrefOf(from === "/" ? "/" : `${from}${place.pagesEndWithSlash ? "/" : ""}`, place)}`;
  if (href.startsWith("#") || !URL.canParse(href, page)) return href;
  const url = new URL(href, page);
  if (url.origin !== origin) return href.startsWith("//") ? url.href : href;
  const inside = withoutBase(url.pathname, place);
  const path = inside === undefined ? undefined : pathOf(decode(inside));
  const address = path !== undefined && hasCopy(path) ? hrefOf(copyOf(path), place) : url.pathname;
  return `${place.origin}${address}${url.search}${url.hash}`;
};
