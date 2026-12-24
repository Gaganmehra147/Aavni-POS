import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { queryAll, queryOne, run, withTransaction } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import { buildProductSeoMetadata } from '../services/seoService';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = fs.existsSync(path.resolve(__dirname, '../package.json'))
  ? path.resolve(__dirname, '..')
  : path.resolve(__dirname, '../..');
const uploadDir = path.join(projectRoot, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `aavni_${Date.now()}_${Math.floor(Math.random() * 1000)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  }
});

const router = Router();

// Upload product photo
router.post(
  '/upload-image',
  requireAuth,
  requireRole('admin', 'manager'),
  upload.single('image'),
  (req: Request, res: Response) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }
    res.json({ url: `/uploads/${req.file.filename}` });
  }
);

// Get categories
router.get('/categories', requireAuth, async (req: Request, res: Response) => {
  try {
    const unstitched = await queryOne<{ id: number }>(
      "SELECT id FROM categories WHERE LOWER(name) IN ('unstitched suit', 'unstitched suits')"
    );
    if (!unstitched) {
      await run('INSERT INTO categories (name, description) VALUES (?, ?)', [
        'Unstitched Suit',
        'Unstitched suit pieces, fabric sets, and dress materials'
      ]);
    }

    const categories = await queryAll('SELECT * FROM categories ORDER BY name ASC');
    res.json({ categories });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Add category
router.post('/categories', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  try {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ error: 'Category name is required' });

    const info = await run('INSERT INTO categories (name, description) VALUES (?, ?)', [name.trim(), description || null]);
    res.status(201).json({ id: info.lastInsertRowid, name: name.trim() });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Get all products with variants
router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const { search, category, low_stock } = req.query;

    let query = `
      SELECT p.*, c.name as category_name, s.name as supplier_name,
        COALESCE(SUM(v.stock_quantity), 0) as total_stock,
        COUNT(v.id) as variant_count
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      LEFT JOIN product_variants v ON p.id = v.product_id
      WHERE p.is_active = 1
    `;

    const params: any[] = [];

    if (category) {
      query += ` AND p.category_id = ?`;
      params.push(category);
    }

    if (search) {
      query += ` AND (p.name LIKE ? OR p.design_code LIKE ? OR p.brand LIKE ? OR p.hsn_code LIKE ?)`;
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }

    query += ` GROUP BY p.id ORDER BY p.id DESC`;

    const products = await queryAll(query, params);

    // Fetch variants for each product
    const allVariants = await queryAll(`
      SELECT * FROM product_variants 
      WHERE is_active = 1
      ORDER BY id ASC
    `);

    const variantMap: Record<number, any[]> = {};
    for (const v of allVariants) {
      if (!variantMap[v.product_id]) variantMap[v.product_id] = [];
      variantMap[v.product_id].push(v);
    }

    const result = products.map((prod) => {
      let gallery: string[] = [];
      if (typeof prod.gallery_images === 'string' && prod.gallery_images.trim()) {
        try {
          const parsed = JSON.parse(prod.gallery_images);
          if (Array.isArray(parsed)) gallery = parsed;
        } catch {
          // ignore
        }
      }
      return {
        ...prod,
        gallery_images: gallery,
        variants: variantMap[prod.id] || []
      };
    });

    if (low_stock === 'true') {
      const filtered = result.filter((p) =>
        p.variants.some((v: any) => v.stock_quantity <= v.reorder_threshold)
      );
      return res.json({ products: filtered });
    }

    res.json({ products: result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Search variants directly (for high-speed POS barcode / name search)
router.get('/variants/search', requireAuth, async (req: Request, res: Response) => {
  try {
    const q = ((req.query.q as string) || '').trim();
    if (!q) return res.json({ variants: [] });

    const variants = await queryAll(`
      SELECT v.*, 
        p.name as product_name, p.brand, p.design_code, p.fabric, p.hsn_code, p.gst_rate,
        c.name as category_name
      FROM product_variants v
      JOIN products p ON v.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE v.is_active = 1 AND p.is_active = 1
        AND (
          v.barcode = ? 
          OR v.sku = ? 
          OR v.barcode LIKE ? 
          OR v.sku LIKE ? 
          OR p.design_code LIKE ? 
          OR p.name LIKE ?
          OR v.size LIKE ?
          OR v.color LIKE ?
        )
      LIMIT 25
    `, [q, q, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`]);

    res.json({ variants });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Lookup product & variants by Design/Style Code (for POS quick billing)
router.get('/by-design-code/:code', requireAuth, async (req: Request, res: Response) => {
  try {
    const rawCode = (req.params.code || '').trim();
    if (!rawCode) return res.status(400).json({ error: 'Style code is required' });

    // Try exact design_code first
    let product = await queryOne(`
      SELECT p.*, c.name as category_name, s.name as supplier_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.is_active = 1 AND LOWER(TRIM(p.design_code)) = LOWER(TRIM(?))
      LIMIT 1
    `, [rawCode]);

    // If not found, try without hyphens / spaces or partial match
    if (!product) {
      const sanitized = rawCode.replace(/[^a-zA-Z0-9]/g, '');
      product = await queryOne(`
        SELECT p.*, c.name as category_name, s.name as supplier_name
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        LEFT JOIN suppliers s ON p.supplier_id = s.id
        WHERE p.is_active = 1 AND (
          REPLACE(REPLACE(LOWER(p.design_code), '-', ''), ' ', '') = LOWER(?)
          OR LOWER(p.design_code) LIKE ?
          OR LOWER(p.name) LIKE ?
        )
        LIMIT 1
      `, [sanitized, `%${rawCode.toLowerCase()}%`, `%${rawCode.toLowerCase()}%`]);
    }

    if (!product) {
      return res.status(404).json({ error: `Style code "${rawCode}" not found` });
    }

    const variants = await queryAll(`
      SELECT v.*, 
        p.name as product_name, p.brand, p.design_code, p.fabric, p.hsn_code, p.gst_rate,
        c.name as category_name
      FROM product_variants v
      JOIN products p ON v.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE v.product_id = ? AND v.is_active = 1
      ORDER BY v.id ASC
    `, [product.id]);

    res.json({ product, variants });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Quick barcode / SKU / Style code lookup (for instant POS scanner hit)
router.get('/variants/by-barcode/:barcode', requireAuth, async (req: Request, res: Response) => {
  try {
    const barcode = req.params.barcode.trim();
    // 1. Try direct barcode or SKU match
    let variant = await queryOne(`
      SELECT v.*, 
        p.name as product_name, p.brand, p.design_code, p.fabric, p.hsn_code, p.gst_rate,
        c.name as category_name
      FROM product_variants v
      JOIN products p ON v.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE v.is_active = 1 AND p.is_active = 1 AND (v.barcode = ? OR v.sku = ?)
      LIMIT 1
    `, [barcode, barcode]);

    // 2. If not found, check if barcode entered is actually a style / design code!
    if (!variant) {
      const byDesign = await queryAll(`
        SELECT v.*, 
          p.name as product_name, p.brand, p.design_code, p.fabric, p.hsn_code, p.gst_rate,
          c.name as category_name
        FROM product_variants v
        JOIN products p ON v.product_id = p.id
        LEFT JOIN categories c ON p.category_id = c.id
        WHERE v.is_active = 1 AND p.is_active = 1 
          AND (
            LOWER(TRIM(p.design_code)) = LOWER(TRIM(?))
            OR REPLACE(REPLACE(LOWER(p.design_code), '-', ''), ' ', '') = LOWER(TRIM(?))
          )
        ORDER BY v.id ASC
      `, [barcode, barcode.replace(/[^a-zA-Z0-9]/g, '')]);

      if (byDesign && byDesign.length === 1) {
        variant = byDesign[0];
      } else if (byDesign && byDesign.length > 1) {
        // Multiple variants exist for this design code
        return res.json({ multipleVariants: true, variants: byDesign });
      }
    }

    if (!variant) {
      return res.status(404).json({ error: `No active product found with barcode, SKU or Style Code: ${barcode}` });
    }

    res.json({ variant });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create product with variants (Transactional)
router.post('/', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  const {
    name,
    category_id,
    brand,
    design_code,
    description,
    fabric,
    hsn_code,
    gst_rate,
    supplier_id,
    image_url,
    show_online,
    is_featured,
    online_price,
    gallery_images,
    video_url,
    alteration_note,
    occasion,
    pattern_print,
    sleeve_length,
    neck_style,
    badge_type,
    weight_kg,
    seo_title,
    seo_description,
    seo_keywords,
    variants
  } = req.body;

  if (!name || !design_code) {
    return res.status(400).json({ error: 'Product name and design code are required' });
  }

  if (!Array.isArray(variants) || variants.length === 0) {
    return res.status(400).json({ error: 'At least one variant (size/color) is required' });
  }

  // Check unique SKUs and Barcodes
  for (const v of variants) {
    if (!v.sku || !v.barcode || !v.size || !v.color) {
      return res.status(400).json({ error: 'Each variant must have SKU, Barcode, Size, and Color' });
    }
    const dupCheck = await queryOne('SELECT id FROM product_variants WHERE sku = ? OR barcode = ?', [v.sku, v.barcode]);
    if (dupCheck) {
      return res.status(400).json({ error: `Duplicate SKU or Barcode detected: ${v.sku} / ${v.barcode}` });
    }
  }

  try {
    const cleanGallery = Array.isArray(gallery_images)
      ? gallery_images.filter((u: any) => typeof u === 'string' && u.trim())
      : [];
    const primaryImg = (image_url && String(image_url).trim()) || cleanGallery[0] || null;

    const newId = await withTransaction(async (tx) => {
      const catRow = category_id
        ? ((await tx.execute({ sql: 'SELECT name FROM categories WHERE id = ?', args: [category_id] })).rows[0] as any)
        : null;
      const firstPrice = Number(online_price) || Number(variants[0]?.selling_price) || 0;
      const autoSeo = buildProductSeoMetadata({
        name,
        design_code,
        category_name: catRow?.name,
        fabric,
        occasion,
        pattern_print,
        description,
        price_inr: firstPrice
      });
      const finalSeoTitle = (seo_title && String(seo_title).trim()) || autoSeo.seoTitle;
      const finalSeoDesc = (seo_description && String(seo_description).trim()) || autoSeo.seoDescription;
      const finalSeoKw = (seo_keywords && String(seo_keywords).trim()) || autoSeo.seoKeywords;

      const prodInfo = await tx.execute({
        sql: `INSERT INTO products (
                name, category_id, brand, design_code, description, fabric, hsn_code, gst_rate, supplier_id,
                image_url, show_online, is_featured, online_price, gallery_images, video_url, alteration_note,
                occasion, pattern_print, sleeve_length, neck_style, badge_type, weight_kg,
                seo_title, seo_description, seo_keywords
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          name.trim(),
          category_id || null,
          brand || 'Aavni',
          design_code.trim(),
          description || null,
          fabric || null,
          hsn_code || '6204',
          Number(gst_rate) || 5.0,
          supplier_id || null,
          primaryImg,
          show_online ? 1 : 0,
          is_featured ? 1 : 0,
          online_price ? Number(online_price) : null,
          cleanGallery.length > 0 ? JSON.stringify(cleanGallery) : null,
          video_url ? String(video_url).trim() : null,
          alteration_note ? String(alteration_note).trim() : null,
          occasion ? String(occasion).trim() : null,
          pattern_print ? String(pattern_print).trim() : null,
          sleeve_length ? String(sleeve_length).trim() : null,
          neck_style ? String(neck_style).trim() : null,
          badge_type || 'NEW_ARRIVAL',
          Number(weight_kg) || 1.2,
          finalSeoTitle,
          finalSeoDesc,
          finalSeoKw
        ]
      });

      const productId = Number(prodInfo.lastInsertRowid);

      for (const v of variants) {
        const stock = Math.max(0, parseInt(v.stock_quantity, 10) || 0);
        const varInfo = await tx.execute({
          sql: `INSERT INTO product_variants (
                  product_id, sku, barcode, size, color, purchase_cost, selling_price, mrp, stock_quantity, reorder_threshold
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            productId,
            v.sku.trim().toUpperCase(),
            v.barcode.trim(),
            v.size.trim(),
            v.color.trim(),
            Number(v.purchase_cost) || 0,
            Number(v.selling_price) || 0,
            v.mrp ? Number(v.mrp) : Number(v.selling_price),
            stock,
            parseInt(v.reorder_threshold, 10) || 3
          ]
        });

        const variantId = Number(varInfo.lastInsertRowid);

        if (stock > 0) {
          await tx.execute({
            sql: `INSERT INTO stock_movements (
                    variant_id, movement_type, quantity_change, previous_stock, new_stock, reference_id, reason, user_id
                  ) VALUES (?, 'OPENING_STOCK', ?, 0, ?, 'INITIAL_CATALOG', 'Initial Opening Stock Entry', ?)`,
            args: [variantId, stock, stock, req.user!.id]
          });
        }
      }

      await tx.execute({
        sql: `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
              VALUES (?, 'CREATE_PRODUCT', 'product', ?, ?)`,
        args: [req.user!.id, String(productId), `Created product ${name} with ${variants.length} variants`]
      });

      return productId;
    });

    res.status(201).json({ message: 'Product created successfully', id: newId });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update product
router.put('/:id', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  const productId = parseInt(req.params.id, 10);
  const {
    name,
    category_id,
    brand,
    design_code,
    description,
    fabric,
    hsn_code,
    gst_rate,
    supplier_id,
    image_url,
    show_online,
    is_featured,
    online_price,
    gallery_images,
    video_url,
    alteration_note,
    occasion,
    pattern_print,
    sleeve_length,
    neck_style,
    badge_type,
    weight_kg,
    seo_title,
    seo_description,
    seo_keywords,
    variants
  } = req.body;

  try {
    const cleanGallery = Array.isArray(gallery_images)
      ? gallery_images.filter((u: any) => typeof u === 'string' && u.trim())
      : [];
    const primaryImg = (image_url && String(image_url).trim()) || cleanGallery[0] || null;

    await withTransaction(async (tx) => {
      const catRow = category_id
        ? ((await tx.execute({ sql: 'SELECT name FROM categories WHERE id = ?', args: [category_id] })).rows[0] as any)
        : null;
      const firstPrice = Number(online_price) || (Array.isArray(variants) ? Number(variants[0]?.selling_price) : 0) || 0;
      const autoSeo = buildProductSeoMetadata({
        name,
        design_code,
        category_name: catRow?.name,
        fabric,
        occasion,
        pattern_print,
        description,
        price_inr: firstPrice
      });
      const finalSeoTitle = (seo_title && String(seo_title).trim()) || autoSeo.seoTitle;
      const finalSeoDesc = (seo_description && String(seo_description).trim()) || autoSeo.seoDescription;
      const finalSeoKw = (seo_keywords && String(seo_keywords).trim()) || autoSeo.seoKeywords;

      await tx.execute({
        sql: `UPDATE products SET
                name = ?, category_id = ?, brand = ?, design_code = ?, description = ?,
                fabric = ?, hsn_code = ?, gst_rate = ?, supplier_id = ?, image_url = ?,
                show_online = ?, is_featured = ?, online_price = ?, gallery_images = ?,
                video_url = ?, alteration_note = ?,
                occasion = ?, pattern_print = ?, sleeve_length = ?, neck_style = ?, badge_type = ?, weight_kg = ?,
                seo_title = ?, seo_description = ?, seo_keywords = ?
              WHERE id = ?`,
        args: [
          name,
          category_id || null,
          brand,
          design_code,
          description || null,
          fabric || null,
          hsn_code,
          Number(gst_rate) || 5.0,
          supplier_id || null,
          primaryImg,
          show_online ? 1 : 0,
          is_featured ? 1 : 0,
          online_price ? Number(online_price) : null,
          cleanGallery.length > 0 ? JSON.stringify(cleanGallery) : null,
          video_url ? String(video_url).trim() : null,
          alteration_note ? String(alteration_note).trim() : null,
          occasion ? String(occasion).trim() : null,
          pattern_print ? String(pattern_print).trim() : null,
          sleeve_length ? String(sleeve_length).trim() : null,
          neck_style ? String(neck_style).trim() : null,
          badge_type || 'NEW_ARRIVAL',
          Number(weight_kg) || 1.2,
          finalSeoTitle,
          finalSeoDesc,
          finalSeoKw,
          productId
        ]
      });

      if (Array.isArray(variants)) {
        for (const v of variants) {
          if (v.id) {
            await tx.execute({
              sql: `UPDATE product_variants SET
                      size = ?, color = ?, purchase_cost = ?, selling_price = ?, mrp = ?, reorder_threshold = ?
                    WHERE id = ? AND product_id = ?`,
              args: [
                v.size,
                v.color,
                Number(v.purchase_cost) || 0,
                Number(v.selling_price) || 0,
                Number(v.mrp) || Number(v.selling_price),
                parseInt(v.reorder_threshold, 10) || 3,
                v.id,
                productId
              ]
            });
          } else {
            const dup = (await tx.execute({
              sql: 'SELECT id FROM product_variants WHERE sku = ? OR barcode = ?',
              args: [v.sku, v.barcode]
            })).rows[0];
            if (dup) throw new Error(`SKU/Barcode already exists: ${v.sku}/${v.barcode}`);

            const stock = Math.max(0, parseInt(v.stock_quantity, 10) || 0);
            const varInfo = await tx.execute({
              sql: `INSERT INTO product_variants (
                      product_id, sku, barcode, size, color, purchase_cost, selling_price, mrp, stock_quantity, reorder_threshold
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              args: [
                productId,
                v.sku.trim().toUpperCase(),
                v.barcode.trim(),
                v.size.trim(),
                v.color.trim(),
                Number(v.purchase_cost) || 0,
                Number(v.selling_price) || 0,
                Number(v.mrp) || Number(v.selling_price),
                stock,
                parseInt(v.reorder_threshold, 10) || 3
              ]
            });

            if (stock > 0) {
              await tx.execute({
                sql: `INSERT INTO stock_movements (
                        variant_id, movement_type, quantity_change, previous_stock, new_stock, reference_id, reason, user_id
                      ) VALUES (?, 'OPENING_STOCK', ?, 0, ?, 'NEW_VARIANT_ADD', 'New Variant Stock', ?)`,
                args: [Number(varInfo.lastInsertRowid), stock, stock, req.user!.id]
              });
            }
          }
        }
      }

      await tx.execute({
        sql: `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
              VALUES (?, 'UPDATE_PRODUCT', 'product', ?, ?)`,
        args: [req.user!.id, String(productId), `Updated product ${name}`]
      });
    });

    res.json({ message: 'Product updated successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Bulk Auto-Generate SEO Metadata for Every Product Piece
router.post('/bulk-auto-seo', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  try {
    const overwrite = Boolean(req.body?.overwrite);
    const rows = await queryAll<any>(
      `SELECT p.*, c.name as category_name, MIN(pv.selling_price) as min_price
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       LEFT JOIN product_variants pv ON pv.product_id = p.id AND pv.is_active = 1
       WHERE p.is_active = 1
       GROUP BY p.id`
    );

    let updated = 0;
    await withTransaction(async (tx) => {
      for (const p of rows) {
        const priceInr = Number(p.online_price) > 0 ? Number(p.online_price) : Number(p.min_price) || 0;
        const auto = buildProductSeoMetadata({
          name: p.name,
          design_code: p.design_code,
          category_name: p.category_name,
          fabric: p.fabric,
          occasion: p.occasion,
          pattern_print: p.pattern_print,
          description: p.description,
          price_inr: priceInr
        });

        const nextTitle = overwrite ? auto.seoTitle : (p.seo_title || auto.seoTitle);
        const nextDesc = overwrite ? auto.seoDescription : (p.seo_description || auto.seoDescription);
        const nextKw = overwrite ? auto.seoKeywords : (p.seo_keywords || auto.seoKeywords);
        const nextProdDesc = p.description && String(p.description).trim() ? p.description : auto.seoDescription;

        await tx.execute({
          sql: `UPDATE products SET seo_title = ?, seo_description = ?, seo_keywords = ?, description = ? WHERE id = ?`,
          args: [nextTitle, nextDesc, nextKw, nextProdDesc, p.id]
        });
        updated++;
      }
    });

    res.json({ updated, message: `Auto-SEO generated for ${updated} products!` });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Quick Toggle Online Storefront Visibility
router.patch('/:id/online-toggle', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid product ID' });

    const prod = await queryOne<{ show_online: number }>('SELECT show_online FROM products WHERE id = ?', [id]);
    if (!prod) return res.status(404).json({ error: 'Product not found' });

    const nextVal = prod.show_online ? 0 : 1;
    await run('UPDATE products SET show_online = ? WHERE id = ?', [nextVal, id]);
    res.json({ show_online: nextVal, message: nextVal ? 'Published to Online Store' : 'Removed from Online Store' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Delete / Soft-archive product
router.delete('/:id', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid product ID' });

    const prod = await queryOne('SELECT name FROM products WHERE id = ?', [id]);
    if (!prod) return res.status(404).json({ error: 'Product not found' });

    await run('UPDATE products SET is_active = 0 WHERE id = ?', [id]);
    await run('UPDATE product_variants SET is_active = 0 WHERE product_id = ?', [id]);

    await run(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
       VALUES (?, 'ARCHIVE_PRODUCT', 'product', ?, ?)`,
      [req.user!.id, String(id), `Deleted/Archived product ${prod.name}`]
    );

    res.json({ message: 'Product deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Bulk Delete products
router.post('/bulk-delete', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'ids must be a non-empty array' });
    }

    await withTransaction(async (tx) => {
      for (const rawId of ids) {
        const id = parseInt(rawId, 10);
        if (!isNaN(id)) {
          await tx.execute({
            sql: 'UPDATE products SET is_active = 0 WHERE id = ?',
            args: [id]
          });
          await tx.execute({
            sql: 'UPDATE product_variants SET is_active = 0 WHERE product_id = ?',
            args: [id]
          });
        }
      }

      await tx.execute({
        sql: `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
              VALUES (?, 'BULK_DELETE_PRODUCTS', 'product', ?, ?)`,
        args: [req.user!.id, ids.join(','), `Bulk deleted ${ids.length} products`]
      });
    });

    res.json({ message: `Successfully deleted ${ids.length} products` });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
