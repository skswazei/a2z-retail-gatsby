# CLAUDE.md

Guidance for Claude Code working in this repository. Read `README.md` first for
the architecture; this file covers the things that are easy to get wrong.

## What this is

Gatsby 5 static site for a2zpos.io, fed entirely by a headless WordPress backend
(`a2z-website-wordpress`, exposing `/wp-json/a2z/v1/*`). TypeScript, React 18,
Tailwind 3. No GraphQL is used for WordPress data — it is fetched with `fetch`
in `gatsby-node.js` and passed through `pageContext` / `src/data/*.json`.

## Hard rules

- **Never hand-edit `src/data/*.json`.** `gatsby-node.js` `onPreBootstrap`
  overwrites `menus.json`, `theme-options.json`, `page-seo.json` and
  `pages-seo.json` from WordPress on every build. To change that content, change
  it in WordPress. The committed files are the last good snapshot and the
  fallback when the API is unreachable.
- **`GATSBY_API_BASE_URL` lives in two places**: `.env.development` /
  `.env.production` for local builds, and `[build.environment]` in
  `netlify.toml` for Netlify. Change both together — they silently drifted once
  and local and production builds were reading different backends.
- **Don't remove the no-op `adapter` in `gatsby-config.js`** while `SSR=true` is
  still a supported mode. It blocks Gatsby's auto-install of
  `gatsby-adapter-netlify`, which strips `matchPath` pages and 404s the blog
  catch-all.
- **Don't soften the build-time fetch failures.** A failed blog post request is
  deliberately `panicOnBuild`: failing the build beats deploying a site that
  404s a URL Google has already indexed. Only a real 404 is skipped.
- **Canonical and OG URLs must keep the trailing slash** (`withTrailingSlash` in
  `Seo.tsx`). Netlify serves `/hardware/pos/` and 301s the slashless form; a
  canonical pointing at a redirect stalls indexing.
- Build output (`public/`, `public_html/`, `*.zip`) is gitignored. Don't commit it.

## Adding to the site

**A new static page** — add `src/pages/<route>.tsx`, export a `Head` that
renders `<Seo />` with `pathname`, `breadcrumbs` and (if it has a WordPress SEO
entry) `getPageSeo("<key>")`. Don't import `Layout`; `wrapPageElement` applies
it globally.

**A new product/blog route** — these come from WordPress. Add the endpoint to
`src/services/api.ts` with its types, fetch it in `gatsby-node.js`
`createPages` via `fetchJson`/`fetchProducts` (so it inherits the retry logic),
and render it from a template in `src/templates/`.

**Site-wide `<head>` tags** (analytics, verification) — `gatsby-ssr.js`
`onRenderBody` → `setHeadComponents`, guarded by
`process.env.NODE_ENV === "production"` so `gatsby develop` isn't counted.
Per-page meta belongs in `Seo.tsx` instead.

**New WordPress-driven settings** — if the static HTML should contain them,
write them to `src/data/` in `onPreBootstrap` and seed the provider's initial
state from that JSON (see `ThemeOptionsProvider`), rather than starting empty
and filling in from `useEffect`, which flashes and hides the value from crawlers.

## Conventions

- Imports use the `@/` alias for `src`.
- Page metadata only ever in an exported `Head`, never in the component body.
- Styling: Tailwind utilities plus the shared component classes in
  `src/styles/global.css`. In active use: `.btn-primary-gradient`, `.body-text`,
  `.watermark-fade`. Also defined but currently unused (Tailwind purges them
  until something references them): `.section-heading`, `.section-label`,
  `.section-subheading`, `.gradient-text`. Colors come from the CSS variables
  in that file; the brand gradient is `#4B36BF → #568EF5`.
- Browser-only code goes inside `ClientOnly`, or is nulled for the html stages in
  `onCreateWebpackConfig` (as Swiper is).
- There is no component library and no `src/components/ui/` — a dead shadcn/ui
  scaffold was removed along with `clsx`, `tailwind-merge` and `@radix-ui`
  (never installed). Write plain components; don't reintroduce shadcn to get one
  button.
- Tailwind stays on v3. `@tailwindcss/postcss` (the v4 adapter) was removed
  because `tailwind.config.js` and `postcss.config.js` are v3.

## Checks

There is no test suite (`npm test` is a placeholder). Verify changes with:

```shell
npm run build      # the real check — it fetches WordPress and fails loudly
npm run serve
```

`npm run develop` is enough for styling work, but only `build` exercises the
page creation, SEO and sitemap paths.
