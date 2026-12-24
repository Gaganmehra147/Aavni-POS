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

export interface ProductSeoInput {
  name: string;
  design_code?: string | null;
  category_name?: string | null;
  fabric?: string | null;
  occasion?: string | null;
  pattern_print?: string | null;
  description?: string | null;
  price_inr?: number | null;
}

export function buildProductSeoMetadata(input: ProductSeoInput) {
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
      'indian bridal partywear canada usa uk uae'
    ].filter((x) => x && x.length > 2)
  );
  const seoKeywords = Array.from(kwSet).join(', ');

  return { seoTitle, seoDescription, seoKeywords };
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

  const curatedCollections = [
    '/shop?occasion=Bridal',
    '/shop?occasion=Party',
    '/shop?occasion=Casual',
    '/shop?occasion=Office',
    '/shop?pattern=Handwork',
    '/shop?fabric=Velvet&pattern=Mirror%20Work',
    '/shop?category=Kaftaan',
    '/shop?category=Co-ord%20Sets',
    '/shop?category=Sarees'
  ];
  for (const colPath of curatedCollections) {
    pushUrl(`${baseUrl}${colPath}`, 'weekly', '0.85', today);
  }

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
  let keywords =
    'Aavni Ethnicwear, bridal lehenga Jabalpur, luxury partywear dresses India, velvet mirror work suit, designer anarkali gown, kaftaan co-ord sets, Indian bridal wear Canada USA UK UAE, Gorakhpur Jabalpur boutique';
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
        const generated = buildProductSeoMetadata({
          name: product.name,
          design_code: product.design_code,
          category_name: product.category_name,
          fabric: product.fabric,
          occasion: product.occasion,
          pattern_print: product.pattern_print,
          description: product.description,
          price_inr: priceInr
        });

        title = (product.seo_title && String(product.seo_title).trim()) || generated.seoTitle;
        description =
          ((product.seo_description && String(product.seo_description).trim()) || generated.seoDescription).slice(0, 158);
        keywords = (product.seo_keywords && String(product.seo_keywords).trim()) || generated.seoKeywords;
        canonical = `${baseUrl}/product/${encodeURIComponent(product.design_code)}`;
        ogType = 'product';
        ogImage = imgUrl;

        const productJsonLd = {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          sku: product.design_code,
          image: [imgUrl],
          description,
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
    /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="keywords" content="${escapeHtml(keywords)}" />`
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

export async function generateGoogleMerchantFeedXml(baseUrl: string): Promise<string> {
  const products = await queryAll<any>(
    `SELECT p.*, c.name as category_name,
            MIN(pv.selling_price) as min_price,
            SUM(COALESCE(pv.stock_quantity, 0)) as total_stock
     FROM products p
     LEFT JOIN categories c ON p.category_id = c.id
     LEFT JOIN product_variants pv ON pv.product_id = p.id AND pv.is_active = 1
     WHERE p.is_active = 1 AND p.show_online = 1
     GROUP BY p.id
     ORDER BY p.id DESC`
  );

  const itemsXml = products
    .map((p) => {
      const priceInr = Number(p.online_price) > 0 ? Number(p.online_price) : Number(p.min_price) || 4999;
      const seo = buildProductSeoMetadata({
        name: p.name,
        design_code: p.design_code,
        category_name: p.category_name,
        fabric: p.fabric,
        occasion: p.occasion,
        pattern_print: p.pattern_print,
        description: p.description,
        price_inr: priceInr
      });
      const link = `${baseUrl}/product/${encodeURIComponent(p.design_code)}`;
      const img = toAbsoluteUrl(baseUrl, p.image_url);
      const avail = Number(p.total_stock) > 0 ? 'in_stock' : 'preorder';
      const title = (p.seo_title && String(p.seo_title).trim()) || p.name;
      const desc = (p.seo_description && String(p.seo_description).trim()) || seo.seoDescription;

      return [
        '    <item>',
        `      <g:id>${escapeXml(p.design_code)}</g:id>`,
        `      <g:title>${escapeXml(title)}</g:title>`,
        `      <g:description>${escapeXml(desc)}</g:description>`,
        `      <g:link>${escapeXml(link)}</g:link>`,
        `      <g:image_link>${escapeXml(img)}</g:image_link>`,
        '      <g:condition>new</g:condition>',
        `      <g:availability>${avail}</g:availability>`,
        `      <g:price>${priceInr.toFixed(2)} INR</g:price>`,
        '      <g:brand>AAVNI ETHNICWEAR</g:brand>',
        `      <g:product_type>${escapeXml(p.category_name || 'Women Ethnicwear')}</g:product_type>`,
        '    </item>'
      ].join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '  <channel>',
    '    <title>AAVNI ETHNICWEAR Product Catalog</title>',
    `    <link>${escapeXml(baseUrl)}</link>`,
    '    <description>Luxury Bridal Lehengas, Partywear, Sarees, Kaftaan &amp; Co-ord Sets by AAVNI ETHNICWEAR</description>',
    itemsXml,
    '  </channel>',
    '</rss>'
  ].join('\n');
}
