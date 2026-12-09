import { runMastermindAgent } from '../agents/mastermind.js';
import { runWorkhorseAgent, type WorkhorseRevisionContext } from '../agents/workhorse.js';
import { runDevilsAdvocateAgent } from '../agents/devil.js';
import { LlmError } from '../llm/client.js';
import {
  AgentTraceStep,
  DeterministicValidationResult,
  DevilsAdvocateOutput,
  MastermindOutput,
  PlanningInput,
  WorkhorseOutput,
} from '../schemas/planSchemas.js';
import { validatePlanDeterministically } from '../validation/planValidator.js';

export const DEFAULT_PIPELINE_TIMEOUT_MS =
  Number(process.env.PIPELINE_TIMEOUT_MS) || 75_000;

const PLAN_CACHE_TTL_MS = 10 * 60 * 1000;
const PLAN_CACHE_MAX_ENTRIES = 25;
const planCache = new Map<
  string,
  { expiresAt: number; response: OrchestratedPlanResponse }
>();

function buildPlanCacheKey(input: PlanningInput): string {
  return JSON.stringify({
    eventType: input.eventType.trim().toLowerCase(),
    date: input.date,
    budget: input.budget,
    currency: input.currency,
    guests: input.guests,
    location: input.location?.trim().toLowerCase() ?? '',
    preferredStartTime: input.preferredStartTime ?? '',
  });
}

export function clearPlanCache(): void {
  planCache.clear();
}

export interface OrchestratorOptions {
  timeoutMs?: number;
  agents?: {
    mastermind?: (input: PlanningInput, signal?: AbortSignal) => Promise<MastermindOutput>;
    workhorse?: (
      input: PlanningInput,
      mastermind: MastermindOutput,
      revision?: WorkhorseRevisionContext,
      signal?: AbortSignal
    ) => Promise<WorkhorseOutput>;
    devil?: (params: {
      input: PlanningInput;
      mastermind: MastermindOutput;
      workhorse: WorkhorseOutput;
      validation: DeterministicValidationResult;
      isPostRevision?: boolean;
      signal?: AbortSignal;
    }) => Promise<DevilsAdvocateOutput>;
  };
}

function throwIfPipelineAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new LlmError(
      'Event planning timed out before completion. Please try again.',
      'TIMEOUT',
      504
    );
  }
}

function raceWithPipelineTimeout<T>(
  promise: Promise<T>,
  signal: AbortSignal
): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(
      new LlmError(
        'Event planning timed out before completion. Please try again.',
        'TIMEOUT',
        504
      )
    );
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(
        new LlmError(
          'Event planning timed out before completion. Please try again.',
          'TIMEOUT',
          504
        )
      );
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

export type FinalReviewStatus =
  | 'approved'
  | 'approved_with_warnings'
  | 'needs_attention';

export function determineFinalReviewStatus(
  validation: DeterministicValidationResult,
  finalReview: DevilsAdvocateOutput
): FinalReviewStatus {
  const hasHighSeverityIssue = finalReview.issues.some(
    (issue) => issue.severity === 'high'
  );

  // Deterministic errors, needs_correction, or any unresolved high-severity issue block approval
  if (
    !validation.valid ||
    finalReview.status === 'needs_correction' ||
    hasHighSeverityIssue
  ) {
    return 'needs_attention';
  }

  // Only approved when both deterministic checks and Devil's Advocate pass cleanly
  if (
    finalReview.status === 'approved' &&
    validation.warnings.length === 0 &&
    finalReview.issues.length === 0
  ) {
    return 'approved';
  }

  // Non-blocking medium/low issues or deterministic warnings
  return 'approved_with_warnings';
}

export interface OrchestratedPlanResponse {
  plan: {
    planId: string;
    eventSummary: string;
    input: PlanningInput;
    mastermind: MastermindOutput;
    workhorse: WorkhorseOutput;
  };
  review: {
    status: FinalReviewStatus;
    revisionPerformed: boolean;
    initialReview: DevilsAdvocateOutput;
    finalReview: DevilsAdvocateOutput;
    warnings: string[];
  };
  validation: DeterministicValidationResult;
  agentTrace: AgentTraceStep[];
  durationMs: number;
}

export async function orchestrateEventPlan(
  input: PlanningInput,
  options: OrchestratorOptions = {}
): Promise<OrchestratedPlanResponse> {
  const pipelineStart = Date.now();
  const timeoutMs = options.timeoutMs ?? DEFAULT_PIPELINE_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const { signal } = controller;

  const mastermindFn = options.agents?.mastermind ?? runMastermindAgent;
  const workhorseFn = options.agents?.workhorse ?? runWorkhorseAgent;
  const devilFn = options.agents?.devil ?? runDevilsAdvocateAgent;
  const useCache = !options.agents;
  const cacheKey = useCache ? buildPlanCacheKey(input) : '';

  if (useCache) {
    const cached = planCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      clearTimeout(timer);
      return {
        ...cached.response,
        durationMs: Date.now() - pipelineStart,
      };
    }
    if (cached) {
      planCache.delete(cacheKey);
    }
  }

  const agentTrace: AgentTraceStep[] = [];

  try {
    // Step 1: Mastermind creates task plan
    throwIfPipelineAborted(signal);
    const mmStart = Date.now();
    const mastermind = await raceWithPipelineTimeout(
      mastermindFn(input, signal),
      signal
    );
    agentTrace.push({
      agent: 'mastermind',
      phase: 'Task Decomposition & Strategy',
      status: 'completed',
      durationMs: Date.now() - mmStart,
      summary: `Broken down into ${mastermind.tasks.length} prioritized tasks with owners and dependencies.`,
    });

    // Step 2: Workhorse generates initial schedule, budget, and checklist
    throwIfPipelineAborted(signal);
    const whStart = Date.now();
    let currentWorkhorse = await raceWithPipelineTimeout(
      workhorseFn(input, mastermind, undefined, signal),
      signal
    );
    agentTrace.push({
      agent: 'workhorse',
      phase: 'Initial Plan Generation',
      status: 'completed',
      durationMs: Date.now() - whStart,
      summary: `Generated ${currentWorkhorse.schedule.length} schedule blocks, ${currentWorkhorse.budget.length} budget categories, and ${currentWorkhorse.checklist.length} checklist items.`,
    });

    // Step 3: Server performs deterministic validation
    throwIfPipelineAborted(signal);
    const val1Start = Date.now();
    let currentValidation = validatePlanDeterministically(input, currentWorkhorse);
    agentTrace.push({
      agent: 'validator',
      phase: 'Deterministic Check (Pass 1)',
      status: currentValidation.valid ? 'completed' : 'warning',
      durationMs: Date.now() - val1Start,
      summary: `${currentValidation.errors.length} error(s), ${currentValidation.warnings.length} warning(s).`,
    });

    // Step 4: Devil's Advocate reviews the complete plan
    throwIfPipelineAborted(signal);
    const da1Start = Date.now();
    const initialReview = await raceWithPipelineTimeout(
      devilFn({
        input,
        mastermind,
        workhorse: currentWorkhorse,
        validation: currentValidation,
        isPostRevision: false,
        signal,
      }),
      signal
    );
    agentTrace.push({
      agent: 'devil',
      phase: 'Critical Audit (Pass 1)',
      status:
        initialReview.status === 'approved' && currentValidation.valid
          ? 'completed'
          : 'warning',
      durationMs: Date.now() - da1Start,
      summary: `Verdict: ${initialReview.status} (${initialReview.issues.length} issue(s), ${initialReview.corrections.length} correction(s)).`,
    });

    let finalReview = initialReview;
    let revisionPerformed = false;

    // Step 5: One correction cycle if Devil's Advocate or deterministic validation found issues
    const needsRevision =
      initialReview.status === 'needs_correction' || !currentValidation.valid;

    if (needsRevision) {
      throwIfPipelineAborted(signal);
      revisionPerformed = true;

      const whRevStart = Date.now();
      currentWorkhorse = await raceWithPipelineTimeout(
        workhorseFn(
          input,
          mastermind,
          {
            previousPlan: currentWorkhorse,
            devilReview: initialReview,
            deterministicErrors: currentValidation.errors,
            deterministicWarnings: currentValidation.warnings,
          },
          signal
        ),
        signal
      );
      agentTrace.push({
        agent: 'workhorse',
        phase: 'Revision Cycle',
        status: 'completed',
        durationMs: Date.now() - whRevStart,
        summary: `Revised plan to address ${initialReview.corrections.length} correction(s) and ${currentValidation.errors.length} validation error(s).`,
      });

      throwIfPipelineAborted(signal);
      const val2Start = Date.now();
      currentValidation = validatePlanDeterministically(input, currentWorkhorse);
      agentTrace.push({
        agent: 'validator',
        phase: 'Deterministic Check (Post-Revision)',
        status: currentValidation.valid ? 'completed' : 'failed',
        durationMs: Date.now() - val2Start,
        summary: `${currentValidation.errors.length} error(s), ${currentValidation.warnings.length} warning(s).`,
      });

      throwIfPipelineAborted(signal);
      const da2Start = Date.now();
      finalReview = await raceWithPipelineTimeout(
        devilFn({
          input,
          mastermind,
          workhorse: currentWorkhorse,
          validation: currentValidation,
          isPostRevision: true,
          signal,
        }),
        signal
      );
      agentTrace.push({
        agent: 'devil',
        phase: 'Final Audit (Post-Revision)',
        status:
          finalReview.status === 'approved' && currentValidation.valid
            ? 'completed'
            : 'warning',
        durationMs: Date.now() - da2Start,
        summary: `Final verdict: ${finalReview.status} (${finalReview.issues.length} remaining issue(s)).`,
      });
    }

    throwIfPipelineAborted(signal);

    // Never mark an invalid or rejected plan as approved
    const status = determineFinalReviewStatus(currentValidation, finalReview);

    const warnings: string[] = [
      ...currentValidation.errors.map((e) => `[Validation Error] ${e.message}`),
      ...currentValidation.warnings.map((w) => `[Validation Warning] ${w.message}`),
      ...finalReview.issues.map(
        (i) => `[${i.severity.toUpperCase()} ${i.type}] ${i.message}`
      ),
    ];

    const response: OrchestratedPlanResponse = {
      plan: {
        planId: mastermind.planId,
        eventSummary: mastermind.eventSummary,
        input,
        mastermind,
        workhorse: currentWorkhorse,
      },
      review: {
        status,
        revisionPerformed,
        initialReview,
        finalReview,
        warnings,
      },
      validation: currentValidation,
      agentTrace,
      durationMs: Date.now() - pipelineStart,
    };

    if (useCache) {
      if (planCache.size >= PLAN_CACHE_MAX_ENTRIES) {
        const oldestKey = planCache.keys().next().value;
        if (oldestKey) planCache.delete(oldestKey);
      }
      planCache.set(cacheKey, {
        expiresAt: Date.now() + PLAN_CACHE_TTL_MS,
        response,
      });
    }

    return response;
  } finally {
    clearTimeout(timer);
  }
}
