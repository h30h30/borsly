import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function localVercelApiPlugin() {
  return {
    name: 'local-vercel-api-middleware',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) return next();
        try {
          const parsed = new URL(req.url, 'http://localhost');
          const routeName = parsed.pathname.replace(/^\/api\//, '').replace(/\/$/, '');
          if (!/^[a-zA-Z0-9_-]+$/.test(routeName)) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Not found' }));
            return;
          }

          const filePath = path.resolve(process.cwd(), 'api', `${routeName}.js`);
          const mod = await import(`${pathToFileURL(filePath).href}?t=${Date.now()}`);
          const handler = mod.default;

          // Build Vercel-compatible req.query & res.status().json()
          req.query = Object.fromEntries(parsed.searchParams.entries());
          const wrappedRes = {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
            setHeader(k, v) {
              this.headers[k] = v;
              res.setHeader(k, v);
            },
            status(code) {
              this.statusCode = code;
              res.statusCode = code;
              return this;
            },
            json(payload) {
              if (!res.headersSent) {
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.statusCode = this.statusCode;
              }
              res.end(JSON.stringify(payload));
            },
            send(body) {
              if (!res.headersSent) res.statusCode = this.statusCode;
              res.end(typeof body === 'string' ? body : JSON.stringify(body));
            },
          };

          await handler(req, wrappedRes);
        } catch (err) {
          console.error('[Local API Error]', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Local API handler error', detail: err.message }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Expose server-side env vars to local /api middleware without leaking to client bundle
  if (env.COINGECKO_API_KEY) process.env.COINGECKO_API_KEY = env.COINGECKO_API_KEY;
  if (env.COINGECKO_API_TIER) process.env.COINGECKO_API_TIER = env.COINGECKO_API_TIER;
  if (env.JUPITER_QUOTE_API) process.env.JUPITER_QUOTE_API = env.JUPITER_QUOTE_API;

  return {
    plugins: [react(), localVercelApiPlugin()],
    server: {
      port: 5173,
    },
  };
});
