# starlight-llms-pages

## 0.2.0

### Minor Changes

- 326d2f3: Turn on `llmsFullTxt` to also get `llms-full.txt`, with every page in one file.

### Patch Changes

- 4648ed7: In `astro dev`, `llms.txt` opens when one of your pages redirects, and lists the same pages as the build.
- 8453d51: Pages get a copy and a line in `llms.txt` even when your own `Head` component leaves out their links.

## 0.1.0

### Minor Changes

- The first version: `llms.txt`, a Markdown copy of every page, and links to both in the `<head>`.
