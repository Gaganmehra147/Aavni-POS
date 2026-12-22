import type { Request } from 'express';
import { queryAll, queryOne } from '../db';

const DEFAULT_BASE_URL = 'https://aavni.international';
const DEFAULT_DESCRIPTION =
  'Shop handcrafted luxury bridal lehengas, partywear gowns, velvet mirrorwork suits, designer anarkalis, kaftaans, co-ord sets & Banarasi silk sarees at AAVNI ETHNICWEAR Jabalpur. Worldwide express delivery to India, Canada, USA, UK & UAE.';

export function resolveSiteBaseUrl(req?: Request): string {
  const envUrl = (process.env.APP_BASE_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && !envUrl.includes('localhost')) {
    return envUrl;
  }
  const host = req?.get('host');
  if (host && !host.includes('localhost') && !host.includes('127.0.0.1')) {
    const proto = (req?.headers['x-forwarded-proto'] as string) || req?.protocol || 'https';
    return `${proto.split(',')[0].trim()}://${host}`;
  }
  return envUrl || DEFAULT_BASE_URL;
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value: string): string {
  return escapeHtml(value);
}

function toAbsoluteUrl(baseUrl: string, maybeRelative?: string | null): string {
  if (!maybeRelative || !maybeRelative.trim()) {
    return `${baseUrl}/banners/hero-lehenga.jpg`;
  }
  const clean = maybeRelative.trim();
  if (/^https?:\/\//i.test(clean)) return clean;
  return `${baseUrl}${clean.startsWith('/') ? '' : '/'}${clean}`;
}

export function generateRobotsTxt(baseUrl: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /shop',
    'Allow: /product/',
    'Allow: /policies',
    'Allow: /track-order',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /api/',
    'Disallow: /account',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    ''
  ].join('\n');
}

export async function generateSitemapXml(baseUrl: string): Promise<string> {
  const products = await queryAll<any>(
    `SELECT design_code, name, image_url, created_at
     FROM products
     WHERE is_active = 1 AND show_online = 1
     ORDER BY id DESC`
  );

  const categories = await queryAll<any>('SELECT name FROM categories ORDER BY id ASC');
  const today = new Date().toISOString().slice(0, 10);

  const urls: string[] = [];

  const pushUrl = (loc: string, changefreq: string, priority: string, lastmod = today, imageUrl?: string, imageTitle?: string) => {
    const imgBlock = imageUrl
      ? `\n    <image:image>\n      <image:loc>${escapeXml(imageUrl)}</image:loc>${
          imageTitle ? `\n      <image:title>${escapeXml(imageTitle)}</image:title>` : ''
        }\n    </image:image>`
      : '';
    urls.push(
      `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>${imgBlock}\n  </url>`
    );
  };

  pushUrl(`${baseUrl}/`, 'daily', '1.0', today, `${baseUrl}/banners/hero-lehenga.jpg`, 'AAVNI ETHNICWEAR Bridal & Partywear Couture');
  pushUrl(`${baseUrl}/shop`, 'daily', '0.9', today);
  pushUrl(`${baseUrl}/policies`, 'monthly', '0.5', today);
  pushUrl(`${baseUrl}/track-order`, 'monthly', '0.4', today);

  for (const c of categories) {
    if (!c?.name) continue;
    pushUrl(`${baseUrl}/shop?category=${encodeURIComponent(c.name)}`, 'weekly', '0.8', today);
  }

  for (const p of products) {
    if (!p?.design_code) continue;
    const lastmod = p.created_at ? String(p.created_at).slice(0, 10) : today;
    const img = p.image_url ? toAbsoluteUrl(baseUrl, p.image_url) : undefined;
    pushUrl(
      `${baseUrl}/product/${encodeURIComponent(p.design_code)}`,
      'weekly',
      '0.9',
      lastmod,
      img,
      p.name
    );
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...urls,
    '</urlset>'
  ].join('\n');
}

export async function injectSeoTagsIntoHtml(req: Request, baseHtml: string): Promise<string> {
  const baseUrl = resolveSiteBaseUrl(req);
  const rawPath = (req.path || '/').trim();
  const lowerPath = rawPath.toLowerCase();

  let title = 'AAVNI ETHNICWEAR — Luxury Bridal & Partywear Couture | Jabalpur & Worldwide';
  let description = DEFAULT_DESCRIPTION;
  let canonical = `${baseUrl}${rawPath === '/' ? '/' : rawPath}`;
  let robots = 'index, follow';
  let ogType = 'website';
  let ogImage = `${baseUrl}/banners/hero-lehenga.jpg`;
  let extraJsonLd = '';

  if (lowerPath === '/admin' || lowerPath.startsWith('/admin/') || req.query.view === 'admin') {
    title = 'Admin & POS Portal — AAVNI ETHNICWEAR';
    description = 'Private Staff POS Billing, Inventory & 360° CRM Portal for Aavni Ethnicwear.';
    robots = 'noindex, nofollow';
    canonical = `${baseUrl}/admin`;
  } else if (lowerPath.startsWith('/product/') || typeof req.query.item === 'string') {
    const rawCode =
      typeof req.query.item === 'string'
        ? req.query.item
        : rawPath.slice('/product/'.length).replace(/\/+$/, '');
    const decodedCode = decodeURIComponent(rawCode || '').trim();

    if (decodedCode) {
      const product = await queryOne<any>(
        `SELECT p.*, c.name as category_name,
                MIN(pv.selling_price) as min_price,
                MAX(pv.mrp) as max_mrp,
                SUM(COALESCE(pv.stock_quantity, 0)) as total_stock
         FROM products p
         LEFT JOIN categories c ON p.category_id = c.id
         LEFT JOIN product_variants pv ON pv.product_id = p.id AND pv.is_active = 1
         WHERE p.is_active = 1 AND p.show_online = 1 AND (LOWER(p.design_code) = LOWER(?) OR CAST(p.id AS TEXT) = ?)
         GROUP BY p.id
         LIMIT 1`,
        [decodedCode, decodedCode]
      );

      if (product) {
        const priceInr = Number(product.online_price) > 0 ? Number(product.online_price) : Number(product.min_price) || 4999;
        const inStock = Number(product.total_stock) > 0;
        const imgUrl = toAbsoluteUrl(baseUrl, product.image_url);
        const descSnippet =
          (product.description && String(product.description).trim()) ||
          `Buy ${product.name} (${product.design_code}) crafted in ${product.fabric || 'luxury ethnic fabric'} at AAVNI ETHNICWEAR Jabalpur. Express delivery across India, Canada, USA, UK & UAE.`;

        title = `${product.name} | ${product.category_name || 'Designer Couture'} — AAVNI ETHNICWEAR`;
        description = descSnippet.slice(0, 158);
        canonical = `${baseUrl}/product/${encodeURIComponent(product.design_code)}`;
        ogType = 'product';
        ogImage = imgUrl;

        const productJsonLd = {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          sku: product.design_code,
          image: [imgUrl],
          description: descSnippet,
          brand: {
            '@type': 'Brand',
            name: 'AAVNI ETHNICWEAR'
          },
          category: product.category_name || 'Women Ethnicwear',
          offers: {
            '@type': 'Offer',
            url: canonical,
            priceCurrency: 'INR',
            price: priceInr,
            availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder',
            seller: {
              '@type': 'Organization',
              name: 'AAVNI ETHNICWEAR'
            }
          }
        };
        extraJsonLd = `<script id="aavni-product-schema" type="application/ld+json">${JSON.stringify(productJsonLd)}</script>`;
      }
    }
  } else if (lowerPath === '/shop' || lowerPath.startsWith('/shop/')) {
    const cat = typeof req.query.category === 'string' ? req.query.category : '';
    const occ = typeof req.query.occasion === 'string' ? req.query.occasion : '';
    const label = [occ, cat].filter(Boolean).join(' • ');
    title = label
      ? `${label} Collection — Shop Luxury Couture | AAVNI ETHNICWEAR`
      : 'Shop Bridal Lehengas, Partywear, Sarees, Kaftaan & Co-ord Sets | AAVNI ETHNICWEAR';
    description =
      'Explore handcrafted Indian bridal lehengas, partywear gowns, velvet mirrorwork suits, kaftaans, co-ord sets & Banarasi sarees with worldwide delivery to Canada, USA, UK, UAE & India.';
    canonical = `${baseUrl}/shop`;
  } else if (lowerPath === '/policies') {
    title = 'Showroom Location, Worldwide Shipping & Exchange Policies | AAVNI ETHNICWEAR';
    description =
      'Visit AAVNI ETHNICWEAR at 1673 Sadashiv Niwas, Near Khatushyam Mandir, Gorakhpur Road, Jabalpur or shop online with DHL/Shiprocket delivery across India, Canada, USA, UK & UAE.';
    canonical = `${baseUrl}/policies`;
  } else if (lowerPath === '/track-order') {
    title = 'Track Your Order | AAVNI ETHNICWEAR';
    robots = 'noindex, follow';
    canonical = `${baseUrl}/track-order`;
  } else if (lowerPath === '/account' || lowerPath.startsWith('/account/')) {
    title = 'My Account & Measurements | AAVNI ETHNICWEAR';
    robots = 'noindex, nofollow';
    canonical = `${baseUrl}/account`;
  }

  let html = baseHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${escapeHtml(robots)}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${escapeHtml(ogType)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escapeHtml(ogImage)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`
  );

  if (extraJsonLd) {
    html = html.replace('</head>', `  ${extraJsonLd}\n  </head>`);
  }

  return html;
}
