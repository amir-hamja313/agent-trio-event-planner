import { runMastermindAgent } from '../agents/mastermind.js';
import { runWorkhorseAgent } from '../agents/workhorse.js';
import { runDevilsAdvocateAgent } from '../agents/devil.js';
import {
  AgentTraceStep,
  DeterministicValidationResult,
  DevilsAdvocateOutput,
  MastermindOutput,
  PlanningInput,
  WorkhorseOutput,
} from '../schemas/planSchemas.js';
import { validatePlanDeterministically } from '../validation/planValidator.js';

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
  input: PlanningInput
): Promise<OrchestratedPlanResponse> {
  const pipelineStart = Date.now();
  const agentTrace: AgentTraceStep[] = [];

  // Step 1: Mastermind creates task plan
  const mmStart = Date.now();
  const mastermind = await runMastermindAgent(input);
  agentTrace.push({
    agent: 'mastermind',
    phase: 'Task Decomposition & Strategy',
    status: 'completed',
    durationMs: Date.now() - mmStart,
    summary: `Broken down into ${mastermind.tasks.length} prioritized tasks with owners and dependencies.`,
  });

  // Step 2: Workhorse generates initial schedule, budget, and checklist
  const whStart = Date.now();
  let currentWorkhorse = await runWorkhorseAgent(input, mastermind);
  agentTrace.push({
    agent: 'workhorse',
    phase: 'Initial Plan Generation',
    status: 'completed',
    durationMs: Date.now() - whStart,
    summary: `Generated ${currentWorkhorse.schedule.length} schedule blocks, ${currentWorkhorse.budget.length} budget categories, and ${currentWorkhorse.checklist.length} checklist items.`,
  });

  // Step 3: Server performs deterministic validation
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
  const da1Start = Date.now();
  const initialReview = await runDevilsAdvocateAgent({
    input,
    mastermind,
    workhorse: currentWorkhorse,
    validation: currentValidation,
    isPostRevision: false,
  });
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
    revisionPerformed = true;

    const whRevStart = Date.now();
    currentWorkhorse = await runWorkhorseAgent(input, mastermind, {
      previousPlan: currentWorkhorse,
      devilReview: initialReview,
      deterministicErrors: currentValidation.errors,
      deterministicWarnings: currentValidation.warnings,
    });
    agentTrace.push({
      agent: 'workhorse',
      phase: 'Revision Cycle',
      status: 'completed',
      durationMs: Date.now() - whRevStart,
      summary: `Revised plan to address ${initialReview.corrections.length} correction(s) and ${currentValidation.errors.length} validation error(s).`,
    });

    const val2Start = Date.now();
    currentValidation = validatePlanDeterministically(input, currentWorkhorse);
    agentTrace.push({
      agent: 'validator',
      phase: 'Deterministic Check (Post-Revision)',
      status: currentValidation.valid ? 'completed' : 'failed',
      durationMs: Date.now() - val2Start,
      summary: `${currentValidation.errors.length} error(s), ${currentValidation.warnings.length} warning(s).`,
    });

    const da2Start = Date.now();
    finalReview = await runDevilsAdvocateAgent({
      input,
      mastermind,
      workhorse: currentWorkhorse,
      validation: currentValidation,
      isPostRevision: true,
    });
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

  // Never mark an invalid or rejected plan as approved
  const status = determineFinalReviewStatus(currentValidation, finalReview);

  const warnings: string[] = [
    ...currentValidation.errors.map((e) => `[Validation Error] ${e.message}`),
    ...currentValidation.warnings.map((w) => `[Validation Warning] ${w.message}`),
    ...finalReview.issues.map(
      (i) => `[${i.severity.toUpperCase()} ${i.type}] ${i.message}`
    ),
  ];

  return {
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
}
