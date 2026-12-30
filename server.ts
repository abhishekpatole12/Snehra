import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import { eq, and } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import publicRoutes from './src/server/publicRoutes.ts';
import adminRoutes from './src/server/adminRoutes.ts';
import { ensureSeedData } from './src/db/seed.ts';
import { db } from './src/db/index.ts';
import { categories, products } from './src/db/schema.ts';

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env['PORT'] ?? 3000);
  const isProd = process.env['NODE_ENV'] === 'production';

  app.set('trust proxy', 1);

  // Security headers compatible with embedded preview iframe & Firebase Auth popup
  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginOpenerPolicy: false,
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    })
  );

  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true, limit: '4mb' }));

  // Serve uploaded media safely with nosniff headers
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  app.use(
    '/uploads',
    express.static(uploadsDir, {
      dotfiles: 'deny',
      index: false,
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'snehra', timestamp: new Date().toISOString() });
  });

  // robots.txt — strictly disallow private admin portal from indexing
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /admin/\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  // Dynamic XML Sitemap from PostgreSQL
  app.get('/sitemap.xml', async (req, res) => {
    try {
      const baseUrl = (process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
      const [cats, prods] = await Promise.all([
        db.select({ slug: categories.slug }).from(categories).where(eq(categories.isActive, true)),
        db
          .select({ slug: products.slug, updatedAt: products.updatedAt })
          .from(products)
          .where(and(eq(products.status, 'PUBLISHED'), eq(products.approvalStatus, 'APPROVED'))),
      ]);

      const staticPaths = [
        '/',
        '/about',
        '/collections',
        '/new-arrivals',
        '/featured',
        '/offers',
        '/customise',
        '/rates',
        '/stores',
        '/appointments',
        '/contact',
        '/faq',
        '/legal/privacy-policy',
        '/legal/terms-and-conditions',
        '/legal/cookie-policy',
        '/legal/return-and-refund-policy',
        '/legal/shipping-policy',
        '/legal/cancellation-policy',
        '/legal/grievance-redressal',
      ];

      const urls = [
        ...staticPaths.map((p) => `<url><loc>${baseUrl}${p}</loc></url>`),
        ...cats.map((c) => `<url><loc>${baseUrl}/collections/${c.slug}</loc></url>`),
        ...prods.map(
          (p) =>
            `<url><loc>${baseUrl}/product/${p.slug}</loc><lastmod>${p.updatedAt.toISOString().slice(0, 10)}</lastmod></url>`
        ),
      ];

      res
        .type('application/xml')
        .send(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
        );
    } catch (error) {
      console.error('Sitemap error:', error);
      res.status(500).type('text/plain').send('Error generating sitemap');
    }
  });

  // Trigger idempotent database seed lazily in background (never blocks startup or runs SELECT 1 probe)
  ensureSeedData();

  // API routers
  app.use('/api/public', publicRoutes);
  app.use('/api/admin', adminRoutes);

  // Prevent unknown /api routes from falling through to SPA HTML
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`SNEHRA server listening on http://0.0.0.0:${port}`);
  });

  // Graceful shutdown
  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
