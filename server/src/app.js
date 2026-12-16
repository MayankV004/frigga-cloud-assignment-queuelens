import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { isDatabaseReady } from './config/database.js';
import { getEnv } from './config/env.js';
import { createAuthenticate } from './middleware/authenticate.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { createRateLimiters } from './middleware/rateLimiters.js';
import { requestId } from './middleware/requestId.js';
import { createRequireSameOrigin } from './middleware/requireSameOrigin.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createDashboardRouter } from './routes/dashboardRoutes.js';
import { createHealthRouter } from './routes/healthRoutes.js';
import { createJobRouter } from './routes/jobRoutes.js';
import { logger } from './utils/logger.js';

const clientDistDir = path.resolve(import.meta.dirname, '../../../client/dist');
const clientIndexPath = path.join(clientDistDir, 'index.html');

/**
 * Create the configured Express application without calling listen().
 * @param {{ env?: ReturnType<typeof getEnv>, isReady?: () => Promise<boolean> }} [options]
 */
export function createApp({ env = getEnv(), isReady = isDatabaseReady } = {}) {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(requestId);

  if (env.NODE_ENV !== 'test') {
    app.use(
      pinoHttp({
        logger,
        genReqId: (req) => req.id,
      })
    );
  }

  app.use(express.json({ limit: '64kb' }));
  app.use(cookieParser());
  app.use('/api', createRequireSameOrigin(env));

  const authenticate = createAuthenticate(env);
  const { authLimiter, jobCreateLimiter } = createRateLimiters(env);

  app.use('/api/health', createHealthRouter({ isReady }));
  app.use('/api/auth', createAuthRouter({ env, authenticate, authLimiter }));
  app.use(
    '/api/jobs',
    createJobRouter({ env, authenticate, jobCreateLimiter })
  );
  app.use('/api/dashboard', createDashboardRouter({ authenticate }));
  app.use('/api', notFound);

  if (env.NODE_ENV === 'production' && fs.existsSync(clientIndexPath)) {
    app.use(express.static(clientDistDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(clientIndexPath);
    });
  }

  app.use(errorHandler);
  return app;
}
