import { useEffect } from 'react';

export interface PageSeoOptions {
  title: string;
  description?: string;
  keywords?: string;
  canonicalPath?: string;
  ogImage?: string;
  noIndex?: boolean;
  productSchema?: Record<string, any> | null;
  enabled?: boolean;
}

export function buildProductSeoFields(input: {
  name: string;
  design_code?: string | null;
  category_name?: string | null;
  fabric?: string | null;
  occasion?: string | null;
  pattern_print?: string | null;
  description?: string | null;
  price_inr?: number | null;
}) {
  const name = String(input.name || 'Designer Ethnicwear').trim();
  const code = String(input.design_code || '').trim();
  const cat = String(input.category_name || 'Designer Ethnicwear').trim();
  const fabric = String(input.fabric || '').trim();
  const occasion = String(input.occasion || '').trim();
  const work = String(input.pattern_print || '').trim();
  const price = Number(input.price_inr) > 0 ? `₹${Math.round(Number(input.price_inr)).toLocaleString('en-IN')}` : '';

  const titleParts = [name];
  if (cat && !name.toLowerCase().includes(cat.toLowerCase())) titleParts.push(cat);
  const seoTitle = `${titleParts.join(' | ')} — AAVNI`.slice(0, 70);

  const craftDesc = [fabric, work ? `${work} work` : '', occasion ? `for ${occasion}` : '']
    .filter(Boolean)
    .join(', ');
  const customDesc = input.description && String(input.description).trim();
  const rawDesc =
    customDesc ||
    `Buy ${name}${code ? ` (${code})` : ''}${craftDesc ? ` in ${craftDesc}` : ''}${
      price ? ` at ${price}` : ''
    } from AAVNI ETHNICWEAR Jabalpur. Custom fit & express shipping to India, Canada, USA, UK & UAE.`;
  const seoDescription = rawDesc.slice(0, 158);

  const kwSet = new Set(
    [
      name.toLowerCase(),
      cat.toLowerCase(),
      occasion ? `${occasion.toLowerCase()} wear` : '',
      fabric ? `${fabric.toLowerCase()} ${cat.toLowerCase()}` : '',
      work ? `${work.toLowerCase()} dress` : '',
      `${name.toLowerCase()} online`,
      `${cat.toLowerCase()} jabalpur`,
      'aavni ethnicwear',
      'indian bridal partywear canada usa uk uae',
    ].filter((x) => x && x.length > 2)
  );
  return { seoTitle, seoDescription, seoKeywords: Array.from(kwSet).join(', ') };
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
  keywords,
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

    if (keywords) {
      upsertMeta('meta[name="keywords"]', { name: 'keywords' }, keywords);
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
  }, [enabled, title, description, keywords, canonicalPath, ogImage, noIndex, productSchema]);
}
