# ddrscott.site (Astro)

Astro static source for **ddrscott.github.io**. Articles do **not** live here — the canonical source is `~/life/content/`, filtered by `publish: [ddrscott]`.

See [README.md](README.md) for full setup. This file is project-specific guidance for Claude.

## How content flows

```
~/life/content/{YYYY}/YYYY-MM-DD-{slug}.md   ← canonical source (FUSE-mounted R2)
~/life/content/images/{YYYY}/…                ← canonical images
        │
        │ src/content/loaders/life-content.ts
        │   filter: publish.includes('ddrscott') && type=='blog'
        │   strip leading H1 + leading <img> matching data.image
        ▼
src/ (Astro routes, layouts)  +  public/images/ (rclone synced)
        │
        │ make build → astro build → pagefind index
        ▼
dist/   ← static output, exactly what ships
        │
        │ make deploy → rsync into ../ddrscott.github.io + commit
        │ make publish → deploy + git push
        ▼
https://ddrscott.github.io
```

## When the user says "edit a post"

Find the file in `~/life/content/{year}/{YYYY-MM-DD}-{slug}.md` where the slug matches the path segment after `/blog/{year}/` in the URL.

Example: `/blog/2024/sql-bowling/` → `~/life/content/2024/2024-10-09-sql-bowling.md`.

Edit it there. Run `make build` here to see the change locally. R2 FUSE-mount writes sync automatically — no extra step.

## When the user says "create a new post"

In `~/life/content/{current-year}/{YYYY-MM-DD}-{slug}.md`:

```yaml
---
title: ...
date: YYYY-MM-DD
type: blog
status: settled
publish: [ddrscott]
tags: [foo, bar]          # array, lowercase
description: ...          # used by OG meta + home grid card
image: /images/YYYY/foo.png  # optional, must exist in ~/life/content/images/
---
```

Then `make build` here. Don't write the H1 / featured `<img>` as the first body content — the layout renders them and the loader strips duplicates, but cleaner sources are still preferable.

## When the user says "publish a post" or "tag it ddrscott"

Flip `publish: [private]` → `publish: [ddrscott]` in the source file. Run `make build` (preview) or `make deploy` (prod). Posts can be cross-published — `publish: [ddrscott, askscottpierce]` ships to both destinations once those exist.

## When the user wants a featured image

1. Save image at `~/life/content/images/{year}/{slug}.{png,jpg}` (use rclone for direct R2 upload, or write through the FUSE mount).
2. Add `image: /images/{year}/{slug}.png` to the post frontmatter.
3. `make build` — `make sync-images` runs first and copies all images from R2 into `public/images/`.

The Astro layout renders the featured image once. If the markdown body also has a leading `<img>` matching `data.image`, the loader strips it (`stripDuplicateHeader` in `src/content/loaders/life-content.ts`).

## Build commands

```sh
make install      # pnpm install --ignore-workspace
make sync-images  # rclone copy r2:life-content/ddrscott/images → public/images/
make dev          # astro dev (HMR, content from ~/life live)
make build        # sync-images + astro build + pagefind index
make verify       # build + verify-urls against scripts/baseline-sitemap.xml
make preview      # build + local static server
make deploy       # verify + rsync into ../ddrscott.github.io + commit (no push)
make publish      # deploy + git push --follow-tags
make index        # rebuild pagefind index against existing dist/
make clean        # nuke dist/, .astro/, public/images/, public/pagefind/
```

## URL preservation

`scripts/baseline-sitemap.xml` is the frozen snapshot of the pre-migration MkDocs sitemap (55 URLs). `make verify` refuses to ship if any of those URLs go missing from the new build. **Never edit this file** — it's the contract.

If a future migration intentionally retires URLs, the rollback tag `pre-astro-migration` on `ddrscott.github.io` master is the way back.

## Categories and tags

- Tags live entirely in frontmatter (`tags: [foo, bar]` — array, lowercase).
- **Vim** and **SQL** are the curated header categories from the legacy MkDocs nav. Membership is driven by `tags: [vim]` / `tags: [sql]` in the source files — there is no override map in code.
- New header category: add an `<a href="/tags/{tag}/">` link in `src/layouts/Base.astro` and the existing `[tag].astro` route handles the rest.

## Search

Pagefind, run as a post-build step. `dist/pagefind/` ships as static assets. `/search/` wires up the default Pagefind UI. For a fast index-only rebuild against an existing `dist/`: `make index`.

## Disqus / analytics / OG meta

Preserved from the MkDocs era:
- Disqus shortname `ddrscottgithubio`; `data-disqus-identifier` is set to the article path so existing comment threads attach.
- Plausible at `plausible.dataturd.com` for `ddrscott.github.io`.
- OG/Twitter meta in `src/layouts/Base.astro` — Twitter creator `@_ddrscott_`.

## Style references

`DESIGN.md` describes the visual system (blue-grey `#607d8b`, orange `#ff9800`). `src/styles/global.css` is the Astro implementation. Keep new components consistent with those tokens.

## Frontmatter parse failures

The loader logs warnings and skips files whose YAML frontmatter is malformed (typically Jinja `{% include %}` in unquoted YAML, or unquoted colons in string values). Those files don't ship. If a skipped file should publish, fix the YAML in the source — don't work around it in the loader.

## Don't

- Don't add posts inside this repo. `~/life/content/` is the source of truth.
- Don't commit `public/images/`, `public/pagefind/`, `dist/`, or `.astro/` — all gitignored.
- Don't skip `make verify` before deploy.
- Don't force-push `master` on `ddrscott.github.io` unless rolling back to `pre-astro-migration`.
- Don't edit `scripts/baseline-sitemap.xml`.
- Don't run `astro dev` and `astro preview` simultaneously on port 4321 — they fight.
