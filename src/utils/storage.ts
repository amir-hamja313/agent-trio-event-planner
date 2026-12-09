import type { OrchestratedPlanResponse, PlanningInput } from '../types/plan';

export const STORAGE_KEY_V2 = 'agent-trio-state-v2';
export const LEGACY_STORAGE_KEY_V1 = 'agent-trio-state-v1';

export interface PersistedState {
  version: 2;
  input: PlanningInput;
  result: OrchestratedPlanResponse | null;
  completedChecklist: number[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isValidPlanningInput(value: unknown): value is PlanningInput {
  if (!isPlainObject(value)) return false;
  return (
    typeof value.eventType === 'string' &&
    typeof value.date === 'string' &&
    isFiniteNumber(value.budget) &&
    value.budget > 0 &&
    isFiniteNumber(value.guests) &&
    value.guests >= 1
  );
}

export function migrateOrValidatePlanResult(
  raw: unknown
): OrchestratedPlanResponse | null {
  if (!isPlainObject(raw)) return null;

  const plan = raw.plan;
  const review = raw.review;
  const validation = raw.validation;

  if (!isPlainObject(plan) || !isPlainObject(review) || !isPlainObject(validation)) {
    return null;
  }

  if (
    !isValidPlanningInput(plan.input) ||
    !isPlainObject(plan.mastermind) ||
    !Array.isArray(plan.mastermind.tasks) ||
    !isPlainObject(plan.workhorse) ||
    !Array.isArray(plan.workhorse.schedule) ||
    !Array.isArray(plan.workhorse.budget) ||
    !Array.isArray(plan.workhorse.checklist)
  ) {
    return null;
  }

  if (!isPlainObject(review.initialReview) || !isPlainObject(review.finalReview)) {
    return null;
  }

  const metrics = validation.metrics;
  if (
    !isPlainObject(metrics) ||
    !isFiniteNumber(metrics.allocatedTotal) ||
    !isFiniteNumber(metrics.budgetRemaining) ||
    !isFiniteNumber(metrics.percentageSum)
  ) {
    return null;
  }

  // Migrate v1 plans that lack newer per-guest & reserve metrics by computing them deterministically
  const budgetItems = plan.workhorse.budget as Array<{
    category?: unknown;
    amount?: unknown;
  }>;

  let cateringTotal = 0;
  let hasCatering = false;
  let explicitReserveTotal = 0;

  for (const item of budgetItems) {
    if (!isPlainObject(item) || typeof item.category !== 'string' || !isFiniteNumber(item.amount)) {
      return null;
    }
    if (/cater|food|meal|refreshment|banquet|dining|snack/i.test(item.category)) {
      hasCatering = true;
      cateringTotal += item.amount;
    }
    if (/reserve|unallocated/i.test(item.category)) {
      explicitReserveTotal += item.amount;
    }
  }

  const budgetPerGuest = isFiniteNumber(metrics.budgetPerGuest)
    ? metrics.budgetPerGuest
    : Number((plan.input.budget / plan.input.guests).toFixed(2));

  const computedCateringTotal = isFiniteNumber(metrics.cateringTotal)
    ? metrics.cateringTotal
    : Math.round(cateringTotal);

  const cateringPerGuest =
    metrics.cateringPerGuest === null || isFiniteNumber(metrics.cateringPerGuest)
      ? metrics.cateringPerGuest
      : hasCatering
        ? Number((cateringTotal / plan.input.guests).toFixed(2))
        : null;

  const computedReserveTotal = isFiniteNumber(metrics.explicitReserveTotal)
    ? metrics.explicitReserveTotal
    : Math.round(explicitReserveTotal);

  return {
    ...(raw as unknown as OrchestratedPlanResponse),
    validation: {
      ...(validation as unknown as OrchestratedPlanResponse['validation']),
      metrics: {
        ...(metrics as unknown as OrchestratedPlanResponse['validation']['metrics']),
        budgetPerGuest,
        cateringTotal: computedCateringTotal,
        cateringPerGuest,
        explicitReserveTotal: computedReserveTotal,
      },
    },
  };
}

export function parsePersistedState(
  rawJson: string | null,
  defaultInput: PlanningInput
): PersistedState {
  if (!rawJson) {
    return { version: 2, input: defaultInput, result: null, completedChecklist: [] };
  }

  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!isPlainObject(parsed)) {
      return { version: 2, input: defaultInput, result: null, completedChecklist: [] };
    }

    const input = isValidPlanningInput(parsed.input) ? parsed.input : defaultInput;
    const result = migrateOrValidatePlanResult(parsed.result);
    const completedChecklist =
      result && Array.isArray(parsed.completedChecklist)
        ? parsed.completedChecklist.filter(
            (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0
          )
        : [];

    return {
      version: 2,
      input,
      result,
      completedChecklist,
    };
  } catch {
    return { version: 2, input: defaultInput, result: null, completedChecklist: [] };
  }
}
