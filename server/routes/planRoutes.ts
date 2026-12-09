import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getLlmConfigSummary, LlmError } from '../llm/client.js';
import {
  orchestrateEventPlan,
  type OrchestratedPlanResponse,
} from '../orchestration/planOrchestrator.js';
import {
  PlanningInputSchema,
  WorkhorseOutputSchema,
  type PlanningInput,
} from '../schemas/planSchemas.js';
import { validatePlanDeterministically } from '../validation/planValidator.js';

const APP_VERSION = process.env.npm_package_version || '1.0.0';

// Simple in-memory rate limiter for /api/plan (15 requests per 5 minutes per IP)
const rateLimitWindowMs = 5 * 60 * 1000;
const rateLimitMax = 15;
const ipHits = new Map<string, number[]>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const timestamps = (ipHits.get(ip) || []).filter(
    (t) => now - t < rateLimitWindowMs
  );
  if (timestamps.length >= rateLimitMax) {
    ipHits.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  ipHits.set(ip, timestamps);
  return true;
}

export function createPlanRouter(
  orchestrate: (input: PlanningInput) => Promise<OrchestratedPlanResponse> = (
    input
  ) => orchestrateEventPlan(input)
): Router {
  const router = Router();

  router.get('/health', (_req: Request, res: Response) => {
    const llm = getLlmConfigSummary();
    res.status(200).json({
      status: 'ok',
      service: 'agent-trio',
      version: APP_VERSION,
      timestamp: new Date().toISOString(),
      llm,
    });
  });

  router.post('/plan', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Too many planning requests. Please wait a few minutes and try again.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    const parsedInput = PlanningInputSchema.safeParse({
      ...req.body,
      currency: req.body?.currency ?? 'INR',
      budget:
        typeof req.body?.budget === 'string'
          ? Number(req.body.budget)
          : req.body?.budget,
      guests:
        typeof req.body?.guests === 'string'
          ? Number(req.body.guests)
          : req.body?.guests,
    });

    if (!parsedInput.success) {
      res.status(400).json({
        error: 'Invalid event planning input.',
        code: 'VALIDATION_ERROR',
        details: parsedInput.error.issues.map((issue) => ({
          field: issue.path.join('.') || 'input',
          message: issue.message,
        })),
      });
      return;
    }

    try {
      const result = await orchestrate(parsedInput.data);
      res.json(result);
    } catch (err) {
      if (err instanceof LlmError) {
        res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
        });
        return;
      }

      console.error(
        '[POST /api/plan] Unexpected error:',
        err instanceof Error ? err.message : 'Unknown error'
      );
      res.status(500).json({
        error: 'An unexpected server error occurred while generating the event plan.',
        code: 'INTERNAL_ERROR',
      });
    }
  });

  const ValidatePayloadSchema = z.object({
    input: PlanningInputSchema,
    workhorse: WorkhorseOutputSchema,
  });

  router.post('/plan/validate', (req: Request, res: Response) => {
    const parsed = ValidatePayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid validation payload.',
        code: 'VALIDATION_ERROR',
        details: parsed.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      });
      return;
    }

    const validation = validatePlanDeterministically(
      parsed.data.input,
      parsed.data.workhorse
    );
    res.json({ validation });
  });

  return router;
}

export const planRouter = createPlanRouter();
