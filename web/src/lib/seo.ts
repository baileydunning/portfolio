import { useEffect } from 'react';

export const SITE_URL = 'https://baileydunning.com';
export const SITE_NAME = 'Bailey Dunning';
export const OG_IMAGE = `${SITE_URL}/og-image.png`;

export interface SeoOptions {
  /** Page title, without the site name suffix. Omit on the home page. */
  title?: string;
  description: string;
  /** Route path, e.g. '/software'. Used for the canonical URL. */
  path: string;
  image?: string;
  /** Keep this page out of search results (404s, thin pages). */
  noindex?: boolean;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/**
 * Sets the document title and the meta tags search engines and link-preview
 * crawlers read, then keeps them in sync as the user navigates.
 *
 * This runs client-side, which is enough for Google (it executes JavaScript).
 * Crawlers that DON'T run JavaScript — Slack, iMessage, LinkedIn, Facebook —
 * only ever see the static HTML, which is why `npm run build:seo` prerenders
 * each route to its own file with these tags already baked in.
 */
export function useSeo({
  title,
  description,
  path,
  image = OG_IMAGE,
  noindex = false,
}: SeoOptions) {
  useEffect(() => {
    const fullTitle = title ? `${title} — ${SITE_NAME}` : `${SITE_NAME} — Software Engineer`;
    const url = `${SITE_URL}${path === '/' ? '' : path}`;

    document.title = fullTitle;

    upsertMeta('name', 'description', description);
    upsertLink('canonical', url);

    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', url);
    upsertMeta('property', 'og:image', image);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:site_name', SITE_NAME);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', fullTitle);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', image);

    // Only emit a robots tag when we actually want to suppress the page —
    // an always-present `robots` meta is one more thing to get wrong.
    const robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (noindex) {
      upsertMeta('name', 'robots', 'noindex, follow');
    } else if (robots) {
      robots.remove();
    }
  }, [title, description, path, image, noindex]);
}
