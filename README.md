# Digove

Source for [www.digove.com](https://www.digove.com): free, browser-based security automation tools. Every tool runs fully in the visitor's browser, so log data never leaves their machine.

The Wazuh 4.x tools in `site/wazuh-4/` were copied from [DKDaily/CyberIO](https://github.com/DKDaily/CyberIO), which stays unchanged.

## Layout

```
site/                 Everything Cloudflare Pages serves (output directory)
  index.html          Home page: one card per tool collection
  assets/             Shared CSS and images for the home and section pages
  _headers            Security and cache headers (Cloudflare Pages format)
  404.html            Not-found page
  wazuh-4/            Wazuh 4.x tools (copied from the CyberIO hub)
    index.html        Hub that opens each tool in an iframe
    tools/            One folder per tool
  wazuh-5/            Wazuh 5.x tools (coming soon)
jobs/
  jobs.json           Every job on /jobs. How to add or close one: jobs/README.md
scripts/
  build_jobs.mjs      Builds /jobs, the job pages and preview images from jobs.json
  check_links.py      Fails if a page links to a local file that doesn't exist
.github/workflows/    Runs the link check on every pull request
```

## Run locally

```
npm ci
npx wrangler dev
```

This builds the Jobs section and serves the site the way Cloudflare does. The tools have no build step, so for those any static server on `site/` also works.

Check links before pushing:

```
python3 scripts/check_links.py
```

## Deploy

Hosted on Cloudflare Workers (static assets only), connected to this repository through Workers Builds. `wrangler.jsonc` tells Cloudflare to serve the `site/` folder; there is no server code.

- Every push to `main` deploys to www.digove.com
- Build command: none. Deploy command: `npx wrangler deploy`, which first runs `npm run build` (set in `wrangler.jsonc`)
- Other branches get preview builds
- `site/_headers` and `site/404.html` are honoured by Workers static assets

## Adding a tool

- **To an existing collection:** add a folder under `site/wazuh-4/tools/`, then add a menu entry in `site/wazuh-4/index.html`.
- **A new collection (a new home page card):** add `site/<name>/index.html` and a card in `site/index.html`.

Keep tools client-side where possible. A tool that needs a server will run as a separate service (planned: Google Cloud Run at `api.digove.com`).
