import crypto from 'node:crypto';
import http from 'node:http';

function hashToken(value) {
  return crypto.createHash('sha256').update(String(value)).digest();
}

function isAuthorizedBearer(authHeader, expectedToken) {
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  const provided = authHeader.slice('Bearer '.length).trim();
  if (!provided || !expectedToken) {
    return false;
  }
  return crypto.timingSafeEqual(hashToken(provided), hashToken(expectedToken));
}

/**
 * Create an isolated internal HTTP server exposing Prometheus /metrics with bearer-token auth.
 */
export function createMetricsServer({
  registry,
  authToken,
  host = '127.0.0.1',
  port = 9101,
  logger,
}) {
  if (!authToken) {
    throw new Error('authToken is required to start the internal metrics server.');
  }

  const server = http.createServer(async (req, res) => {
    const pathname = (req.url || '/').split('?')[0];

    if (req.method !== 'GET' || pathname !== '/metrics') {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: { code: 'NOT_FOUND', message: 'Not found.' },
        })
      );
      return;
    }

    if (!isAuthorizedBearer(req.headers.authorization, authToken)) {
      res.writeHead(401, {
        'Content-Type': 'application/json',
        'WWW-Authenticate': 'Bearer',
      });
      res.end(
        JSON.stringify({
          error: {
            code: 'UNAUTHENTICATED',
            message: 'Valid metrics bearer token required.',
          },
        })
      );
      return;
    }

    try {
      const payload = await registry.metrics();
      res.writeHead(200, { 'Content-Type': registry.contentType });
      res.end(payload);
    } catch (error) {
      logger?.error({ err: error }, 'metrics.scrape_failed');
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to collect metrics.',
          },
        })
      );
    }
  });

  return {
    server,
    async start() {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
          server.off('error', reject);
          resolve();
        });
      });
      const address = server.address();
      return {
        host,
        port: typeof address === 'object' && address ? address.port : port,
      };
    },
    async stop() {
      if (!server.listening) {
        return;
      }
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    },
  };
}
