import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

import { initDatabase, queryOne } from './db';
import { seedDemoData } from './seed';

import authRoutes from './routes/auth';
import productRoutes from './routes/products';
import inventoryRoutes from './routes/inventory';
import posRoutes from './routes/pos';
import invoiceRoutes from './routes/invoices';
import returnRoutes from './routes/returns';
import purchaseRoutes from './routes/purchases';
import customerRoutes from './routes/customers';
import expenseRoutes from './routes/expenses';
import reportRoutes from './routes/reports';
import settingsRoutes from './routes/settings';
import storefrontRoutes from './routes/storefront';
import paymentRoutes, { standardPaymentRoutes } from './routes/payments';
import shippingRoutes from './routes/shipping';
import crmRoutes from './routes/crm';
import customerAuthRoutes from './routes/customerAuth';
import {
  generateRobotsTxt,
  generateSitemapXml,
  injectSeoTagsIntoHtml,
  resolveSiteBaseUrl
} from './services/seoService';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize Database schema and auto-seed demo data if empty
async function bootstrap() {
  await initDatabase();

  const prodCount = await queryOne<{ count: number }>('SELECT COUNT(*) as count FROM products');
  if (!prodCount || prodCount.count === 0) {
    try {
      await seedDemoData();
      console.log('🌸 Initial AAVNI ETHNICWEAR demo catalog seeded successfully');
    } catch (err: any) {
      console.error('Failed to auto-seed initial data:', err.message);
    }
  }
}

// Middleware
app.use(cors());
app.use(
  express.json({
    limit: '10mb',
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    }
  })
);
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static uploads directory
const uploadDir = path.resolve(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/pos', posRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/returns', returnRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/storefront', storefrontRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api', standardPaymentRoutes);
app.use('/api/shipping', shippingRoutes);
app.use('/api/crm', crmRoutes);
app.use('/api/customer', customerAuthRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    timestamp: new Date().toISOString(),
    store: 'AAVNI ETHNICWEAR',
    city: 'Jabalpur'
  });
});

// Dynamic SEO: robots.txt & sitemap.xml
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(generateRobotsTxt(resolveSiteBaseUrl(req)));
});

app.get('/sitemap.xml', async (req, res) => {
  try {
    const xml = await generateSitemapXml(resolveSiteBaseUrl(req));
    res.type('application/xml').send(xml);
  } catch (err: any) {
    res.status(500).type('text/plain').send('Failed to generate sitemap');
  }
});

// Serve frontend in production build (with per-route SEO meta & Product Schema injection)
const clientDist = path.resolve(__dirname, '../dist');
if (fs.existsSync(clientDist)) {
  const indexHtmlPath = path.join(clientDist, 'index.html');
  let cachedBaseHtml = fs.existsSync(indexHtmlPath) ? fs.readFileSync(indexHtmlPath, 'utf-8') : '';

  app.get('/', async (req, res, next) => {
    try {
      if (!cachedBaseHtml && fs.existsSync(indexHtmlPath)) {
        cachedBaseHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
      }
      if (!cachedBaseHtml) return next();
      const html = await injectSeoTagsIntoHtml(req, cachedBaseHtml);
      res.type('html').send(html);
    } catch {
      res.sendFile(indexHtmlPath);
    }
  });

  app.use(express.static(clientDist));

  app.use(async (req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      try {
        if (!cachedBaseHtml && fs.existsSync(indexHtmlPath)) {
          cachedBaseHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
        }
        if (cachedBaseHtml) {
          const html = await injectSeoTagsIntoHtml(req, cachedBaseHtml);
          return res.type('html').send(html);
        }
      } catch {
        // fallback to plain static file
      }
      return res.sendFile(indexHtmlPath);
    }
    next();
  });
}

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('API Error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

bootstrap().then(() => {
  app.listen(PORT, () => {
    console.log(`🌸 AAVNI ETHNICWEAR POS Server running at http://localhost:${PORT}`);
  });
}).catch((err) => {
  console.error('Failed to bootstrap server:', err);
});

export default app;
