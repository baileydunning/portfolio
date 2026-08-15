# baileydunning.com

Personal portfolio — software projects, video work, photography, and resume.

A Vite/React site in `web/`, served as static files by a [Harper](https://docs.harperdb.io) v5 component. Harper also holds a `Photography` table for blob-backed photo storage, which the site doesn't read from yet (galleries currently come from `web/src/data/projects.ts`).

## Layout

```
config.yaml        Harper component config (REST, schema, static file serving)
schema.graphql     Photography table
resources.js       custom Harper endpoints (empty for now)
deploy.sh          build + deploy to hosted Harper; also used by CI
web/               the Vite + React + Tailwind frontend
```

## Develop

```bash
npm install                 # harper CLI
npm --prefix web install

npm --prefix web run dev    # frontend on :8080, hot reload
npm run dev                 # full Harper component on :9926 (serves web/dist)
```

`npm run dev` serves the built site, so run `npm --prefix web run build` first if you want current changes.

## Build

```bash
npm --prefix web run build      # vite build -> web/dist
npm --prefix web run build:seo  # + prerender each route and emit sitemap.xml
```

The site is client-rendered, so `build:seo` loads every route in headless Chromium and writes real HTML per page. Without it, link previews in Slack, iMessage, and LinkedIn all show the homepage title. This is what `deploy.sh` runs.

## Deploy

Manual dispatch: **Actions → Deploy to Harper → Run workflow**. Requires the `HARPER_USERNAME`, `HARPER_PASSWORD`, and `TARGET_URL` repo secrets.

Locally, `./deploy.sh` runs the same recipe and prompts for the password. Either way it stages only the component files into a temp directory before deploying — Harper packages the whole working directory and ignores `.gitignore`, so deploying from the repo root would upload both `node_modules` trees.

Both verify afterwards that the public URL is serving the build that was just pushed, by checking for Vite's hashed entry bundle in the returned HTML.

## Notes

- Requires Node `^22.18.0 || >=24` (see `.nvmrc`).
- `config.yaml` replaces Harper's default component config entirely rather than merging with it, so every extension in use has to be declared there — including `jsResource`.
- Unknown paths fall back to `index.html` with a 200 so client-side routes survive a refresh; the 404 page sets `noindex` to keep those out of search results.
