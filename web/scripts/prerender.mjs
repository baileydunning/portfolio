/**
 * Post-build prerender.
 *
 * The site is a client-rendered SPA, so `vite build` produces one HTML shell
 * with an empty <div id="root">. Google runs JavaScript and copes, but the
 * crawlers behind link previews — Slack, iMessage, LinkedIn, Facebook — do not.
 * They read the raw HTML, so every shared link would show the same homepage
 * title and description no matter which page was shared.
 *
 * This loads each route in a real browser after the build, waits for React to
 * render (including the per-route tags from src/lib/seo.ts), and writes the
 * resulting HTML to dist/<route>/index.html. The bundle script tag survives, so
 * the app still boots and takes over on load — the prerendered markup is purely
 * what a non-JS reader gets.
 *
 * Also emits dist/sitemap.xml from the same route list, so the sitemap can't
 * drift away from the pages that actually exist.
 *
 * Run:  npm run build:seo     (vite build && node scripts/prerender.mjs)
 */
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const SITE_URL = 'https://baileydunning.com';
const PORT = 4183;
const ORIGIN = `http://localhost:${PORT}`;

/** Photo gallery ids, read from the same source of truth the app uses. */
async function galleryRoutes() {
  const src = await readFile(join(ROOT, 'src/data/projects.ts'), 'utf8');
  // Drop commented-out entries so retired projects don't get prerendered
  // or sitemapped back into existence.
  const active = src.replace(/\/\*[\s\S]*?\*\//g, '');
  const ids = [...active.matchAll(/id: '([^']+)',\s*\n\s*type: 'photo'/g)].map((m) => m[1]);
  return ids.map((id) => `/photography/${id}`);
}

const STATIC_ROUTES = ['/', '/resume', '/software', '/video', '/photography'];

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`preview server never became ready at ${url}`);
}

function buildSitemap(routes) {
  const urls = routes
    .map((route) => {
      const loc = `${SITE_URL}${route === '/' ? '/' : route}`;
      const priority = route === '/' ? '1.0' : '0.8';
      return `  <url>\n    <loc>${loc}</loc>\n    <priority>${priority}</priority>\n  </url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

const routes = [...STATIC_ROUTES, ...(await galleryRoutes())];
console.log(`Prerendering ${routes.length} routes ...`);

const server = spawn(
  'npx',
  ['vite', 'preview', '--port', String(PORT), '--strictPort'],
  { cwd: ROOT, stdio: 'ignore' },
);

let browser;
try {
  await waitForServer(ORIGIN);
  browser = await chromium.launch();
  const page = await browser.newPage();

  // Block everything off-origin: Google Fonts, Cloudinary photos, and the
  // project preview iframes. None of it changes the HTML we capture, and the
  // embedded game demo in particular would keep the page busy for a long time.
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    return url.origin === ORIGIN ? route.continue() : route.abort();
  });

  for (const route of routes) {
    await page.goto(`${ORIGIN}${route}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    // React has mounted once #root has children; the short settle lets the
    // useSeo effect commit its tags before we snapshot the head.
    await page.waitForFunction(
      () => (document.querySelector('#root')?.childElementCount ?? 0) > 0,
      null,
      { timeout: 15_000 },
    );
    await page.waitForTimeout(200);

    const html = '<!doctype html>\n' + (await page.content()).replace(/^<!DOCTYPE html>/i, '');
    const outFile =
      route === '/' ? join(DIST, 'index.html') : join(DIST, route, 'index.html');
    await mkdir(dirname(outFile), { recursive: true });
    await writeFile(outFile, html, 'utf8');
    console.log(`  ${route} -> ${outFile.replace(DIST, 'dist')}`);
  }

  await writeFile(join(DIST, 'sitemap.xml'), buildSitemap(routes), 'utf8');
  console.log(`  sitemap.xml (${routes.length} urls)`);
} finally {
  await browser?.close();
  server.kill();
}

console.log('Prerender complete.');
