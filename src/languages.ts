import type { StarlightUserConfig } from "@astrojs/starlight/types";
import type { AstroConfig } from "astro";
import type { Language } from "./addresses.ts";

type AstroLanguages = NonNullable<AstroConfig["i18n"]>;

const nameIn = (lang: string): string => {
  const name = new Intl.DisplayNames(lang, { type: "language" }).of(lang) ?? lang;
  return name.charAt(0).toLocaleUpperCase(lang) + name.slice(1);
};

const fromAstro = ({ locales, defaultLocale, routing }: AstroLanguages): Language[] =>
  locales.map((locale) => {
    const [path, lang] = typeof locale === "string" ? [locale, locale] : [locale.path, locale.codes[0]];
    const isDefault = path === defaultLocale;
    const hasFolder = !isDefault || (typeof routing === "object" && routing.prefixDefaultLocale);
    return { prefix: hasFolder ? path : "", isDefault, lang, label: nameIn(lang) };
  });

export const languagesOf = (
  { locales = {}, defaultLocale = "root" }: StarlightUserConfig,
  astro: AstroLanguages | undefined,
): Language[] => {
  const all = Object.entries(locales);
  const own = all.flatMap(([key, locale]) =>
    locale
      ? [
          {
            prefix: key === "root" ? "" : key,
            isDefault: key === defaultLocale || all.length === 1,
            lang: locale.lang ?? key,
            label: locale.label,
          },
        ]
      : [],
  );
  if (own.length > 0) return own;
  if (astro) return fromAstro(astro);
  return [{ prefix: "", isDefault: true, lang: "en", label: "English" }];
};
