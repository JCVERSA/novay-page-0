import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import express from 'express';

const isProd = process.env.NODE_ENV === 'production';
const PORT = isProd ? Number(process.env.PORT) || 3000 : 3000;

const COMPRESSIBLE_MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon',
};

const MAX_COMPRESS_CACHE_BYTES = 512 * 1024;
const MAX_CACHE_ENTRIES = 48;

interface CachedAsset {
  raw: Buffer;
  gzip: Buffer;
  br: Buffer;
  etag: string;
  mime: string;
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

function resolveCacheControl(urlPath: string): string {
  if (urlPath === '/' || urlPath === '/index.html') {
    return 'no-cache, must-revalidate';
  }
  if (urlPath.startsWith('/assets/') && !urlPath.startsWith('/assets/aistudio/')) {
    return 'public, max-age=31536000, immutable';
  }
  return 'public, max-age=86400, stale-while-revalidate=604800';
}

function createCompressedAssetHandler(distDir: string): express.RequestHandler {
  const cache = new Map<string, CachedAsset>();
  const distPrefix = distDir.endsWith(path.sep) ? distDir : `${distDir}${path.sep}`;

  const getOrLoadAsset = (filePath: string, mime: string): CachedAsset | null => {
    try {
      const stat = fs.statSync(filePath);
      if (!stat.isFile() || stat.size > MAX_COMPRESS_CACHE_BYTES) return null;
      const etag = `W/"${stat.size.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}"`;
      const cached = cache.get(filePath);
      if (cached && cached.etag === etag) return cached;

      const raw = fs.readFileSync(filePath);
      const gzip = zlib.gzipSync(raw, { level: 6 });
      const br = zlib.brotliCompressSync(raw, {
        params: {
          [zlib.constants.BROTLI_PARAM_QUALITY]: 5,
          [zlib.constants.BROTLI_PARAM_MODE]:
            mime.startsWith('text/') || mime.includes('javascript') || mime.includes('svg')
              ? zlib.constants.BROTLI_MODE_TEXT
              : zlib.constants.BROTLI_MODE_GENERIC,
        },
      });

      if (cache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey) cache.delete(oldestKey);
      }
      const entry: CachedAsset = { raw, gzip, br, etag, mime };
      cache.set(filePath, entry);
      return entry;
    } catch {
      return null;
    }
  };

  const sendAsset = (
    req: express.Request,
    res: express.Response,
    filePath: string,
    urlPath: string
  ): boolean => {
    const ext = path.extname(filePath).toLowerCase();
    const mime = COMPRESSIBLE_MIME[ext];
    if (!mime) return false;

    const entry = getOrLoadAsset(filePath, mime);
    if (!entry) return false;

    const cacheControl = resolveCacheControl(urlPath);
    res.setHeader('Content-Type', entry.mime);
    res.setHeader('Cache-Control', cacheControl);
    res.setHeader('ETag', entry.etag);
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (req.headers['if-none-match'] === entry.etag) {
      res.status(304).end();
      return true;
    }

    const acceptEncoding = String(req.headers['accept-encoding'] || '').toLowerCase();
    let payload: Buffer = entry.raw;
    if (acceptEncoding.includes('br')) {
      payload = entry.br;
      res.setHeader('Content-Encoding', 'br');
    } else if (acceptEncoding.includes('gzip')) {
      payload = entry.gzip;
      res.setHeader('Content-Encoding', 'gzip');
    }

    res.setHeader('Content-Length', String(payload.length));
    if (req.method === 'HEAD') {
      res.status(200).end();
    } else {
      res.status(200).send(payload);
    }
    return true;
  };

  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }

    let reqPath = '/';
    try {
      reqPath = decodeURIComponent(req.path || '/');
    } catch {
      res.status(400).end();
      return;
    }

    const relativePath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
    const candidate = path.resolve(distDir, relativePath);
    if (candidate !== distDir && !candidate.startsWith(distPrefix)) {
      res.status(403).end();
      return;
    }

    if (sendAsset(req, res, candidate, reqPath)) {
      return;
    }

    // If extensionless route (SPA fallback), let express.static check files or handle fallback later
    next();
  };
}

async function startServer(): Promise<void> {
  const httpServer = http.createServer(app);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    const compressedHandler = createCompressedAssetHandler(distDir);
    const indexPath = path.join(distDir, 'index.html');

    app.use(compressedHandler);
    app.use(
      express.static(distDir, {
        index: 'index.html',
        etag: true,
        setHeaders: (res, filePath) => {
          const rel = '/' + path.relative(distDir, filePath).split(path.sep).join('/');
          res.setHeader('Cache-Control', resolveCacheControl(rel));
          res.setHeader('X-Content-Type-Options', 'nosniff');
        },
      })
    );
    app.get('*', (req, res) => {
      if (path.extname(req.path)) {
        res.status(404).end();
        return;
      }
      req.url = '/index.html';
      compressedHandler(req, res, () => {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.sendFile(indexPath);
      });
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`NoVaY server running on http://0.0.0.0:${PORT} (${isProd ? 'prod' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NoVaY server:', err);
  process.exit(1);
});
