# A2Z Retail — a2zpos.io

Gatsby 5 marketing site for **A2Z POS**, built against a headless WordPress
backend. All content (products, blog posts, menus, contact details, per-page SEO)
comes from a custom `a2z/v1` REST namespace in the companion WordPress theme —
there is no content in this repo beyond images and copy baked into the page
components.

- **Frontend:** this repo (Gatsby 5, React 18, TypeScript, Tailwind 3)
- **Backend:** `a2z-website-wordpress` (WordPress theme exposing `/wp-json/a2z/v1/*`)
- **Production:** https://a2zpos.io (Netlify)

## Quick start

```shell
npm install
npm run develop      # http://localhost:8000  (GraphiQL at /___graphql)
npm run build        # static output in public/
npm run serve        # serve the built site
npm run clean        # clear .cache + public
```

`npm run develop` reads `.env.development`, `npm run build` reads
`.env.production`. Both must point `GATSBY_API_BASE_URL` at a reachable
WordPress install or the build has no content to render.

## Environment

| Variable | Purpose |
| --- | --- |
| `GATSBY_API_BASE_URL` | WordPress origin serving `/wp-json/a2z/v1/*`. **Required.** |
| `GATSBY_SITE_URL` | Absolute site URL used for canonicals, OG tags and JSON-LD. |
| `GATSBY_DEFAULT_TITLE` / `GATSBY_DEFAULT_DESCRIPTION` | Fallback meta for pages with no SEO of their own. |
| `SSR` | `false` (default) = fully static blog. `true` = client-rendered blog. See below. |

Netlify builds do **not** read `.env.production` — they use
`[build.environment]` in `netlify.toml`. Any change to `GATSBY_API_BASE_URL`
must be made in both places or local and production builds will hit different
backends.

## How content reaches the page

Two passes, deliberately:

1. **Build time.** `gatsby-node.js` → `onPreBootstrap` fetches `menus`,
   `theme-options`, `page-seo` and `pages-seo` and writes them into
   `src/data/*.json`. Components import those JSON files directly, so the
   static HTML already contains real menus, contact details and meta tags.
   `createPages` then fetches `software` / `hardware` / `service` and the blog,
   and passes each record into the page via `pageContext`.
2. **Runtime.** `MenusProvider`, `ThemeOptionsProvider` and `templates/product.tsx`
   re-fetch the same endpoints in a `useEffect` and swap in fresh data, falling
   back to the build-time snapshot if the request fails. A content edit in
   WordPress therefore shows up for visitors without a rebuild, while crawlers
   and first paint still get fully populated HTML.

The committed `src/data/*.json` files are the last good snapshot. They are
overwritten on every build; if a fetch fails the old file is left in place
rather than being emptied.

### WordPress endpoints consumed

`software`, `hardware`, `service` (list + `/{slug}`), `posts` (list + `/{slug}`),
`blog-settings`, `menus`, `theme-options`, `page-seo`, `pages-seo`, `sitemap`,
plus `a2z-contact/v1/submit` and `a2z-subscribe/v1/subscribe` for the two forms.
All typed in `src/services/api.ts`.

### Build resilience

The WordPress host is slow (1–5 s per request) and rate-limits bursts with 429.
`fetchWithRetry` in `gatsby-node.js` retries transient failures (network error,
timeout, 429, 5xx) five times with backoff, honouring `Retry-After`, and blog
post detail requests are spaced 500 ms apart. A post that still fails is a
`panicOnBuild` — **the build fails rather than quietly shipping a site that
404s a published URL**. A genuine 404 (unpublished mid-build) is skipped.

## The `SSR` flag

| | `SSR=false` (default) | `SSR=true` |
| --- | --- | --- |
| Blog pages | One static page per post, plus `/blog/page/N` | One list shell + a `matchPath` catch-all |
| New/edited posts | Need a rebuild | Appear immediately |
| Per-post SEO | Full (title, description, BlogPosting JSON-LD) | Baseline only |

Under `SSR=true`, `onPostBuild` appends an SPA fallback for `/blog/*` to both
`public/_redirects` (Netlify) and `public/.htaccess` (Apache/Hostinger). Real
files always win, so only unbuilt slugs fall through.

The no-op `adapter` in `gatsby-config.js` exists solely to stop Gatsby
auto-installing `gatsby-adapter-netlify`, which strips `matchPath` pages and
would 404 that catch-all. Leave it unless `SSR` is permanently `false`.

## SEO

- `src/components/Seo.tsx` — rendered from each page's exported `Head`. Handles
  canonical/OG URLs (always trailing-slash, matching what Netlify serves),
  Twitter cards, `noindex`, WebSite + SoftwareApplication + BreadcrumbList
  JSON-LD, and the Google verification tag / gtag snippet pasted into
  WordPress (A2Z Settings → SEO Settings), which it parses out of the raw HTML.
- `src/lib/pageSeo.ts` — `getPageSeo(key)` for static pages (from
  `page-seo.json`), `getWpPageSeo(slug)` for WordPress-backed legal pages (from
  `pages-seo.json`). Both return `{}` for unknown keys so callers can fall back
  to in-file defaults.
- `gatsby-config.js` — sitemap with priority tiers (home 1.0 > posts 0.9 >
  product/commercial 0.8 > about/legal 0.7) and real WordPress `lastmod` dates
  for posts.
- `netlify.toml` — 301s for old-site URLs Google still crawls. Unrelated dead
  URLs are deliberately left as 404s; redirecting them to `/` is itself read as
  a soft 404.
- `gatsby-ssr.js` — site-wide analytics `<script>` tags (Ahrefs), injected into
  every page's `<head>` in production builds only.

## Deployment

**Netlify (primary).** `netlify.toml` builds **only** when triggered by a
Netlify Build Hook — the `ignore` script skips builds from git pushes, because
content lives in WordPress and a code push is rarely what needs rebuilding.
Push code, then fire the hook (or hit *Trigger deploy*) to publish.

**Manual / Hostinger.** `powershell scripts/zip-build.ps1` zips `public/` with
forward-slash paths (`Compress-Archive` writes backslashes, which break on Linux
hosts) to `a2z-retail-build.zip` for upload. `hostinger-htaccess-addon.txt` and
`hostinger-robots.txt` hold the Apache-side extras.

Build output (`public/`, `public_html/`, `*.zip`) is not tracked.

## Layout of `src`

```
components/        Header, Footer, Layout, Seo, DemoModal, Breadcrumb,
                   AnimateOnScroll, AnimatedCounter, SwiperComponents,
                   SoftwarePageLayout, LegalPageLayout, ClientOnly,
                   MenusProvider, ThemeOptionsProvider
components/blog/   BlogListView, BlogPostView (shared by static + dynamic modes)
data/              Build-time JSON written by gatsby-node — do not hand-edit
lib/pageSeo.ts     Build-time SEO lookups
pages/             Static routes (home, packages, contact, about/*, legal, sitemap, 404)
services/api.ts    Every REST call + its TypeScript types
templates/         product, blog-post, blog-list (+ -dynamic variants)
styles/global.css  Tailwind layers, design tokens, shared component classes
```

`Layout` is applied globally through `wrapPageElement` in both `gatsby-browser.js`
and `gatsby-ssr.js`, so pages render their content only — no page imports it.

## Conventions

- Import with the `@/` alias (`gatsby-plugin-alias-imports` → `src`).
- Page metadata goes in an exported `Head` using `<Seo />`, never in the component body.
- Tailwind 3 with CSS-variable design tokens in `src/styles/global.css`; brand
  gradients and text styles are shared component classes there
  (`.btn-primary-gradient`, `.body-text`, `.watermark-fade`) rather than
  repeated utility strings.
- Swiper is nulled out in the `build-html` / `develop-html` webpack stages
  (`onCreateWebpackConfig`); anything else browser-only belongs inside
  `ClientOnly`.
- `npm run format` runs Prettier over the repo.
