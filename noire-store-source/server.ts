import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { eq } from 'drizzle-orm';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { db } from './src/db/index.ts';
import { runMigrations } from './src/db/migrate.ts';
import { categories, products } from './src/db/schema.ts';
import { ensureSeedData } from './src/db/seed.ts';
import { attachAuthContext } from './src/server/middleware/auth.ts';
import { adminRouter } from './src/server/routes/admin.ts';
import { customerRouter } from './src/server/routes/customer.ts';
import { publicRouter } from './src/server/routes/public.ts';
import { requireSpaMutationHeader } from './src/server/security.ts';
import { releaseExpiredReservations } from './src/server/services/inventory.ts';

dotenv.config();

async function startServer() {
  runMigrations();
  ensureSeedData();
  releaseExpiredReservations();

  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  app.use(attachAuthContext);

  // Serve validated uploaded images safely
  const uploadDir = path.resolve(process.env.UPLOAD_DIR || './data/uploads');
  fs.mkdirSync(uploadDir, { recursive: true });
  app.use('/uploads', express.static(uploadDir, { maxAge: '7d', index: false }));

  // Enforce custom SPA header on all API state mutations
  app.use('/api', requireSpaMutationHeader);
  app.use('/api/store', publicRouter);
  app.use('/api/customer', customerRouter);
  app.use('/api/admin', adminRouter);

  const resolveOrigin = (req: express.Request): string => {
    const envUrl = process.env.APP_URL?.trim();
    if (envUrl && /^https?:\/\//i.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
      return envUrl.replace(/\/+$/, '');
    }
    const proto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
    const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
    return `${proto}://${host}`;
  };

  app.get('/robots.txt', (req, res) => {
    const origin = resolveOrigin(req);
    res.type('text/plain; charset=utf-8').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /checkout',
        'Disallow: /payment/',
        'Disallow: /account',
        'Disallow: /favorites',
        'Disallow: /track',
        'Disallow: /api/',
        `Sitemap: ${origin}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = resolveOrigin(req);
    const activeCats = db
      .select({ slug: categories.slug, updatedAt: categories.updatedAt })
      .from(categories)
      .where(eq(categories.isActive, true))
      .all();
    const activeProds = db
      .select({ slug: products.slug, updatedAt: products.updatedAt })
      .from(products)
      .where(eq(products.isActive, true))
      .all();

    const staticPages = [
      { path: '/', priority: '1.0', freq: 'daily' },
      { path: '/shop', priority: '0.9', freq: 'daily' },
      { path: '/about', priority: '0.7', freq: 'monthly' },
      { path: '/guide/size', priority: '0.6', freq: 'monthly' },
      { path: '/guide/care', priority: '0.6', freq: 'monthly' },
      { path: '/guide/shipping-returns', priority: '0.6', freq: 'monthly' },
    ];

    const escapeXml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const urlEntries = [
      ...staticPages.map(
        (p) =>
          `  <url>\n    <loc>${escapeXml(origin + p.path)}</loc>\n    <changefreq>${p.freq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`
      ),
      ...activeCats.map(
        (c) =>
          `  <url>\n    <loc>${escapeXml(`${origin}/category/${c.slug}`)}</loc>\n    <lastmod>${c.updatedAt.slice(0, 10)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
      ),
      ...activeProds.map(
        (p) =>
          `  <url>\n    <loc>${escapeXml(`${origin}/product/${p.slug}`)}</loc>\n    <lastmod>${p.updatedAt.slice(0, 10)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.85</priority>\n  </url>`
      ),
    ];

    res
      .type('application/xml; charset=utf-8')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlEntries.join('\n')}\n</urlset>`
      );
  });

  // Periodic background cleanup of expired inventory reservations
  const cleanupTimer = setInterval(() => {
    try {
      releaseExpiredReservations();
    } catch {
      // Keep server loop resilient
    }
  }, 60 * 1000);
  cleanupTimer.unref();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve('dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NOIRÉ server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NOIRÉ server:', err);
  process.exit(1);
});
