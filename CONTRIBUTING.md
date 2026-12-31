# Contributing

You need Node 24 and pnpm.

```sh
pnpm install
pnpm check
pnpm test
```

`pnpm test` builds the sites in `test/sites` and compares what comes out with the README and the pages.

## The plugin's page

https://biswaviraj.github.io/starlight-llms-pages/ is made from the `page` folder. `pnpm build:page` builds it, and every push to `main` puts it online. Its examples come from the README and `test/sites/kennel`. `page/public/share.png` is a picture of `page/share.html`, 1200 by 630. The fonts are [Geist](https://github.com/vercel/geist-font), and their license is in `page/public/geist-license.txt`.

## Say what changed

When somebody who uses the plugin would notice your change, run `pnpm changeset`, pick how much it changes, and write one line about it in their words. Commit the file it makes with your change.

Until 1.0, pick `minor` when an update can change the files it writes or needs a change in a config, and `patch` for a fix.

## How a release is made

1. After a merge to `main`, a pull request called "Version Packages" is opened or updated. It raises the version and moves the new lines into `CHANGELOG.md`.
2. Merging that pull request publishes to npm and makes the release on GitHub.

GitHub starts no checks on a pull request that a workflow opened. Close it and open it again to run them.
