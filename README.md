# starlight-llms-pages

starlight-llms-pages is a plugin for [Starlight](https://starlight.astro.build), the docs theme of [Astro](https://astro.build), that writes an [`llms.txt`](https://llmstxt.org) and a Markdown copy of every page for LLMs to read. [Its own page](https://biswaviraj.github.io/starlight-llms-pages/) shows a page beside its copy.

The copies are made from the built pages, not from their source. Your own components, API pages and text filled from data come out as they are on the page.

## Install

```sh
npm install starlight-llms-pages
```

```js
// astro.config.mjs
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightLlmsPages from "starlight-llms-pages";

export default defineConfig({
  site: "https://kennel.example",
  integrations: [
    starlight({
      title: "Kennel",
      description: "Kennel keeps the records of an animal shelter.",
      plugins: [starlightLlmsPages()],
    }),
  ],
});
```

`llms.txt` opens with Starlight's `title` and `description`. Its links start with `site`.

Needs Starlight 0.43 or newer.

## What it writes

`llms.txt` has the groups of the sidebar, in the same order:

```md
# Kennel

> Kennel keeps the records of an animal shelter.

## Guides

- [Add the first animal](https://kennel.example/guides/first-animal.md): An animal needs a name and a species.
- [Upgrade to version 2](https://kennel.example/guides/upgrade.md): What to change before you update from version 1.

## API reference

- [Overview](https://kennel.example/api.md)
- [Get an animal](https://kennel.example/api/operations/getanimal.md): Returns one animal with its last visit.

## Other pages

- [Kennel](https://kennel.example/index.md): What Kennel is, and where to begin.
```

A page that has no `description` is listed with its first sentence. Pages that are not in the sidebar are under "Other pages".

The copy of `/guides/upgrade/` is `/guides/upgrade.md`:

````md
# Upgrade to version 2

> What to change before you update from version 1.

> [!CAUTION]
> **Back up first**
>
> The update rewrites the `visits` table. It **can’t be undone**.

## Update the package

- **npm**

  ```sh
  npm install kennel@2
  ```

- **pnpm**

  ```sh
  pnpm add kennel@2
  ```

## Change the config

The `database` option is now called `store`.

```diff lang="js" title="kennel.config.js"
  export default {
-   database: "./kennel.db",
+   store: "./kennel.db",
  };
```
````

The `<head>` of the web page points to both files:

```html
<link rel="alternate" type="text/markdown" href="/guides/upgrade.md" />
<link rel="describedby" href="/llms.txt" />
```

`astro dev` serves the same files.

| On the page | In the copy |
| --- | --- |
| Note, tip, caution, danger | `[!NOTE]`, `[!TIP]`, `[!WARNING]`, `[!CAUTION]`, with the title |
| Tabs | A list with the name of each tab |
| Lines marked `ins` or `del` | `+` and `-` in a `diff` block |
| [starlight-openapi](https://github.com/HiDeoo/starlight-openapi) pages | Method, path, parameters, schemas and code samples |
| KaTeX | Its TeX, such as `$E = mc^2$` |
| SVG | Its `aria-label`, or the words in it |

## Options

All of them are optional.

### `details`

Markdown to put in `llms.txt` before the list of pages.

```js
starlightLlmsPages({
  details: "The API is also described in an [OpenAPI file](https://kennel.example/api.json).",
});
```

### `exclude`

Pages to leave out, in every language. `*` stands for any name, `**` for any path.

```js
starlightLlmsPages({
  exclude: ["changelog", "v1/**"],
});
```

### `excludeElements`

CSS selectors of the parts to leave out of every page.

```js
starlightLlmsPages({
  excludeElements: [".feedback"],
});
```

### `llmsFullTxt`

Set it to `true` to also get `llms-full.txt`, with every page in one file. It is for pasting all your docs into a chat, or for a tool that asks for one file.

```js
starlightLlmsPages({
  llmsFullTxt: true,
});
```

The pages are in the order of `llms.txt`, each with the address of its copy under its title. `llms.txt` links to the file.

Leave it off when you have a lot of docs. All of them at once can be more than a model can read.

## Languages

`/llms.txt` lists the pages of the default language. Every other language has its own list, such as `/fr/llms.txt`, and the lists link to each other. With `llmsFullTxt`, every language has its own `llms-full.txt` too.

A page that is not translated yet is in these files with its original text, as Starlight shows it.

## Limits

- Pages rendered on request (`prerender: false`) get no copy.
- What the browser draws (`client:only`) is missing from the copy.
- The arrows of an SVG diagram are lost. Its words stay.
- A formula drawn by MathJax becomes `[formula]`, as its TeX is not in the built page. KaTeX keeps it.
- If your `Head` component leaves out the plugin's links, the files are still written, but your pages don't point to them.
- `llms-full.txt` can be bigger than your host allows. Cloudflare Pages takes files up to 25 MiB.
- The groups in `llms.txt` come from Starlight's own sidebar. If your `Sidebar` component draws another one, every page is under "Docs".

## Changes and bugs

The [changelog](https://github.com/BiswaViraj/starlight-llms-pages/blob/main/CHANGELOG.md) says what changed in each version. Until 1.0, the middle number goes up when an update can change your files or needs a change from you.

Report a bug in the [issues](https://github.com/BiswaViraj/starlight-llms-pages/issues), and a security hole [in private](https://github.com/BiswaViraj/starlight-llms-pages/security/advisories/new).

## License

[MIT](https://github.com/BiswaViraj/starlight-llms-pages/blob/main/LICENSE)
