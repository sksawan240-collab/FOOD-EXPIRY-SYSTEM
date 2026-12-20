import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { env } from './server/config/env';
import { initDatabase } from './server/db/store';
import { startExpiryReminderScheduler } from './server/jobs/expiryReminder';
import { apiRateLimiter } from './server/middleware/auth';
import authRoutes from './server/routes/authRoutes';
import productRoutes from './server/routes/productRoutes';
import inventoryRoutes from './server/routes/inventoryRoutes';
import adminRoutes from './server/routes/adminRoutes';
import notificationRoutes from './server/routes/notificationRoutes';
import publicRoutes from './server/routes/publicRoutes';

async function bootstrap() {
  await initDatabase();
  await startExpiryReminderScheduler();

  const app = express();
  app.set('trust proxy', 1);

  // Scoped CORS policy (never wildcard on authenticated routes)
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        try {
          const originHost = new URL(origin).host;
          const appHost = env.appUrl ? new URL(env.appUrl).host : '';
          const allowed = new Set<string>([
            appHost,
            `localhost:${env.port}`,
            `127.0.0.1:${env.port}`,
            ...env.allowedOrigins.map((o) => {
              try { return new URL(o).host; } catch { return o; }
            }),
          ].filter(Boolean));
          if (allowed.has(originHost) || originHost.endsWith('.run.app')) {
            return callback(null, true);
          }
          return callback(null, false);
        } catch {
          return callback(null, false);
        }
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '5mb' }));
  app.use('/api', apiRateLimiter);

  // Ensure uploads dir exists and serve only static safe image uploads
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir, { index: false, dotfiles: 'ignore' }));

  // REST API endpoints
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/public', publicRoutes);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timezone: env.timezone });
  });

  // Unknown API route handler
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (env.nodeEnv === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(env.port, 'localhost', () => {
    console.log(`FreshGuard server listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start FreshGuard server:', err);
  process.exit(1);
});