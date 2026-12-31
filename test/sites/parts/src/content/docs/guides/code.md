---
title: "Code & `config` [beta]"
description: Code with titles, diffs and marks.
---

Inline `const a = 1` and `List<T>`.

```js title="astro.config.mjs" ins={2} del={3} {1}
const a = 1;
const b = 2;
const c = 3;
```

```diff lang="js"
  keep();
- old();
+ new();
```

```ts
type A<T> = { readonly a: T };

const text = "a & b < c";
```

```bash title="Install it"
npm i thing
```

````md
```js
x
```
````

    indented code

```mermaid
graph TD; A-->B;
```
