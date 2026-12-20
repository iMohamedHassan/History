import dotenv from 'dotenv';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApiRouter } from './server/routes';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const apiBasePath = process.env.MADA_API_BASE_PATH || '/api/learning/v1';

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Mount versioned MadaAcademy-ready REST API
  app.use(apiBasePath, buildApiRouter());

  // Basic security headers (never emit X-Frame-Options because AI Studio renders in an iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, isProd ? '.' : 'dist');
  const distIndex = path.resolve(distDir, 'index.html');

  if (!isProd || !fs.existsSync(distIndex)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(distIndex);
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`MadaAcademy History server listening on http://localhost:${port} (API: ${apiBasePath})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
