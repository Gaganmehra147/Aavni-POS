import { useEffect } from 'react';

export interface PageSeoOptions {
  title: string;
  description?: string;
  canonicalPath?: string;
  ogImage?: string;
  noIndex?: boolean;
  productSchema?: Record<string, any> | null;
  enabled?: boolean;
}

const DEFAULT_BASE = 'https://aavni.international';

function upsertMeta(selector: string, attrs: Record<string, string>, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function usePageSeo({
  title,
  description,
  canonicalPath,
  ogImage,
  noIndex = false,
  productSchema = null,
  enabled = true,
}: PageSeoOptions) {
  useEffect(() => {
    if (!enabled) return;
    if (title) {
      document.title = title;
      upsertMeta('meta[property="og:title"]', { property: 'og:title' }, title);
      upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, title);
    }

    if (description) {
      upsertMeta('meta[name="description"]', { name: 'description' }, description);
      upsertMeta('meta[property="og:description"]', { property: 'og:description' }, description);
      upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, description);
    }

    upsertMeta(
      'meta[name="robots"]',
      { name: 'robots' },
      noIndex ? 'noindex, nofollow' : 'index, follow'
    );

    const origin =
      typeof window !== 'undefined' && !window.location.hostname.includes('localhost')
        ? window.location.origin
        : DEFAULT_BASE;

    if (canonicalPath !== undefined) {
      const canonicalUrl = `${origin}${canonicalPath.startsWith('/') ? '' : '/'}${canonicalPath}`;
      let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = canonicalUrl;
      upsertMeta('meta[property="og:url"]', { property: 'og:url' }, canonicalUrl);
    }

    if (ogImage) {
      const absImg = /^https?:\/\//i.test(ogImage)
        ? ogImage
        : `${origin}${ogImage.startsWith('/') ? '' : '/'}${ogImage}`;
      upsertMeta('meta[property="og:image"]', { property: 'og:image' }, absImg);
      upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image' }, absImg);
    }

    const existingSchema = document.getElementById('aavni-product-schema');
    if (productSchema) {
      const script = existingSchema || document.createElement('script');
      script.id = 'aavni-product-schema';
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(productSchema);
      if (!existingSchema) document.head.appendChild(script);
    } else if (existingSchema) {
      existingSchema.remove();
    }
  }, [enabled, title, description, canonicalPath, ogImage, noIndex, productSchema]);
}
