import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPlanRouter } from './routes/planRoutes.js';
import type { OrchestratedPlanResponse } from './orchestration/planOrchestrator.js';
import type { PlanningInput } from './schemas/planSchemas.js';

export interface CreateAppOptions {
  nodeEnv?: string;
  clientOrigin?: string;
  orchestrate?: (input: PlanningInput) => Promise<OrchestratedPlanResponse>;
}

const LOCALHOST_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

export function parseAllowedOrigins(clientOrigin?: string): string[] {
  return (clientOrigin || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

export function isSameHostOrigin(origin: string, host?: string): boolean {
  if (!host) return false;
  return origin === `https://${host}` || origin === `http://${host}`;
}

export function isOriginAllowed(
  origin: string | undefined,
  nodeEnv: string,
  allowedOrigins: string[],
  requestHost?: string
): boolean {
  // Allow non-browser / same-origin requests without Origin header
  if (!origin) return true;

  // Always allow true same-origin requests (e.g. module scripts with crossorigin or same-origin POSTs)
  if (isSameHostOrigin(origin, requestHost)) {
    return true;
  }

  if (nodeEnv === 'production') {
    if (allowedOrigins.length === 0) {
      return false;
    }
    return allowedOrigins.includes(origin);
  }

  // Development: allow configured origins or localhost / 127.0.0.1
  if (allowedOrigins.includes(origin)) return true;
  return LOCALHOST_ORIGIN_RE.test(origin);
}

export function createApp(options: CreateAppOptions = {}) {
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const clientOrigin = options.clientOrigin ?? process.env.CLIENT_ORIGIN ?? '';
  const allowedOrigins = parseAllowedOrigins(clientOrigin);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  // Serve built frontend static assets without API CORS restrictions
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const distDir = path.resolve(__dirname, '../dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
  }

  // Apply CORS policy to /api routes with same-host awareness
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const requestHost = req.get('host');
    const corsMiddleware = cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin, nodeEnv, allowedOrigins, requestHost)) {
          callback(null, true);
        } else {
          callback(new Error('CORS_ORIGIN_DENIED'));
        }
      },
    });
    corsMiddleware(req, res, next);
  });

  app.use('/api', createPlanRouter(options.orchestrate));

  if (fs.existsSync(distDir)) {
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/assets/')) {
        return next();
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Safe global error handler (CORS rejections, malformed request JSON, etc.)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof Error && err.message === 'CORS_ORIGIN_DENIED') {
      res.status(403).json({
        error: 'Cross-origin request blocked by CORS policy.',
        code: 'CORS_FORBIDDEN',
      });
      return;
    }

    if (
      err instanceof Error &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.too.large'
    ) {
      res.status(413).json({
        error: 'Request payload exceeds the 64 KB size limit.',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }

    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      res.status(400).json({
        error: 'Invalid JSON request body.',
        code: 'INVALID_JSON',
      });
      return;
    }

    console.error(
      '[Server] Unhandled error:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    res.status(500).json({
      error: 'An unexpected server error occurred.',
      code: 'INTERNAL_ERROR',
    });
  });

  return app;
}
