import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import apiRoutes from './server/routes/apiRoutes.ts';
import { initDataStore } from './server/services/dataStore.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const APP_ROOT = path.dirname(fileURLToPath(import.meta.url));

function resolveDistDir(): string {
  const fromModule = path.resolve(APP_ROOT, 'dist');
  if (fs.existsSync(path.resolve(fromModule, 'index.html'))) {
    return fromModule;
  }
  return path.resolve(process.cwd(), 'dist');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Fast liveness check for Cloud Run before database initialization finishes
  app.get('/healthz', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  // Start datastore connection in the background so port 3000 binds immediately
  const dataStoreReady = initDataStore().catch((err) => {
    console.error('Data store initialization error:', err);
  });

  const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(express.json({ limit: '12mb' }));
  app.use(express.urlencoded({ extended: true, limit: '12mb' }));
  app.use(cookieParser());

  // Basic rate limiting on API routes
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down and try again.' },
  });

  // Scope CORS strictly to /api so static ES modules and stylesheets are never blocked
  const apiCors = cors((req, callback) => {
    const origin = req.headers.origin;
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim();
    let isSameOrigin = false;
    if (origin && host) {
      try {
        isSameOrigin = new URL(origin).host === host;
      } catch {
        isSameOrigin = false;
      }
    }
    const isAllowed =
      !origin ||
      isSameOrigin ||
      allowedOrigins.includes(origin) ||
      (process.env.APP_URL && origin === process.env.APP_URL) ||
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
      /^https:\/\/([a-z0-9-]+\.)+run\.app$/i.test(origin) ||
      /^https:\/\/([a-z0-9-]+\.)+ai\.studio$/i.test(origin);
    callback(null, { origin: Boolean(isAllowed), credentials: true });
  });

  // Wait for datastore init before serving API traffic
  app.use(
    '/api',
    apiCors,
    async (_req: Request, _res: Response, next: NextFunction) => {
      await dataStoreReady;
      next();
    },
    apiLimiter,
    apiRoutes
  );

  // Unknown API routes return JSON 404
  app.use('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Centralized error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server error:', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  const distDir = resolveDistDir();
  const distIndexPath = path.resolve(distDir, 'index.html');
  const hasDistBuild = fs.existsSync(distIndexPath);
  const isExplicitDev =
    process.env.NODE_ENV === 'development' ||
    process.env.DISABLE_HMR === 'true' ||
    (process.argv[1] || '').includes('tsx');
  const serveStaticProd =
    process.env.NODE_ENV === 'production' || (!isExplicitDev && hasDistBuild);

  if (!serveStaticProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (hasDistBuild) {
    // Serve hashed build assets with immutable caching; never cache index.html across deploys
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );

    // Avoid returning HTML for missing JS/CSS/media assets
    app.get('*', (req: Request, res: Response) => {
      if (
        req.path.startsWith('/assets/') ||
        /\.(js|mjs|css|map|png|jpg|jpeg|gif|svg|ico|webp|woff2?|json)$/i.test(req.path)
      ) {
        res.status(404).send('Not found');
        return;
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(distIndexPath);
    });
  } else {
    console.warn(`Production build directory not found at ${distDir}.`);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `CivicSetu server listening on http://localhost:${PORT} (mode: ${serveStaticProd ? 'production' : 'development'})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start CivicSetu server:', err);
  process.exit(1);
});
