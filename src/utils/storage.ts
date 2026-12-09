import type {
  FinalReviewStatus,
  OrchestratedPlanResponse,
  PlanningInput,
} from '../types/plan';

export const STORAGE_KEY_V2 = 'agent-trio-state-v2';
export const LEGACY_STORAGE_KEY_V1 = 'agent-trio-state-v1';
export const EVENTS_STORAGE_KEY = 'agent-trio:events';

export interface PersistedState {
  version: 2;
  input: PlanningInput;
  result: OrchestratedPlanResponse | null;
  completedChecklist: number[];
}

export interface SavedEventRecord {
  id: string;
  title: string;
  eventType: string;
  eventDate: string;
  budget: number;
  guests: number;
  createdAt: string;
  approvalStatus: FinalReviewStatus;
  data: OrchestratedPlanResponse;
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

export function createSavedEventRecord(
  response: OrchestratedPlanResponse,
  completedChecklist: number[] = [],
  createdAt: string = new Date().toISOString()
): SavedEventRecord {
  return {
    id: response.plan.planId,
    title: response.plan.input.eventType,
    eventType: response.plan.input.eventType,
    eventDate: response.plan.input.date,
    budget: response.plan.input.budget,
    guests: response.plan.input.guests,
    createdAt,
    approvalStatus: response.review.status,
    data: response,
    completedChecklist,
  };
}

export function parseSavedEvents(rawJson: string | null): SavedEventRecord[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];

    const records: SavedEventRecord[] = [];
    for (const item of parsed) {
      if (!isPlainObject(item)) continue;
      const validatedData = migrateOrValidatePlanResult(item.data);
      if (!validatedData) continue;

      const id =
        typeof item.id === 'string' && item.id.trim().length > 0
          ? item.id
          : validatedData.plan.planId;
      const title =
        typeof item.title === 'string' && item.title.trim().length > 0
          ? item.title
          : validatedData.plan.input.eventType;
      const eventType =
        typeof item.eventType === 'string' && item.eventType.trim().length > 0
          ? item.eventType
          : validatedData.plan.input.eventType;
      const eventDate =
        typeof item.eventDate === 'string'
          ? item.eventDate
          : validatedData.plan.input.date;
      const budget = isFiniteNumber(item.budget)
        ? item.budget
        : validatedData.plan.input.budget;
      const guests = isFiniteNumber(item.guests)
        ? item.guests
        : validatedData.plan.input.guests;
      const createdAt =
        typeof item.createdAt === 'string' && !Number.isNaN(Date.parse(item.createdAt))
          ? item.createdAt
          : new Date().toISOString();
      const approvalStatus = validatedData.review.status;
      const completedChecklist = Array.isArray(item.completedChecklist)
        ? item.completedChecklist.filter(
            (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0
          )
        : [];

      records.push({
        id,
        title,
        eventType,
        eventDate,
        budget,
        guests,
        createdAt,
        approvalStatus,
        data: validatedData,
        completedChecklist,
      });
    }

    // Sort newest first
    records.sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
    return records;
  } catch {
    return [];
  }
}

export function loadAllSavedEvents(): SavedEventRecord[] {
  try {
    const rawEvents = localStorage.getItem(EVENTS_STORAGE_KEY);
    const events = parseSavedEvents(rawEvents);
    if (events.length > 0) {
      return events;
    }

    // One-time migration if a plan was saved in v2 or v1 state before agent-trio:events existed
    const legacyRaw =
      localStorage.getItem(STORAGE_KEY_V2) ||
      localStorage.getItem(LEGACY_STORAGE_KEY_V1);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as Record<string, unknown>;
      const migratedResult = migrateOrValidatePlanResult(parsed?.result);
      if (migratedResult) {
        const checklist = Array.isArray(parsed?.completedChecklist)
          ? parsed.completedChecklist.filter(
              (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0
            )
          : [];
        const record = createSavedEventRecord(migratedResult, checklist);
        saveAllEvents([record]);
        return [record];
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

export function saveAllEvents(events: SavedEventRecord[]): void {
  try {
    localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(events));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertSavedEvent(
  events: SavedEventRecord[],
  record: SavedEventRecord
): SavedEventRecord[] {
  const filtered = events.filter((e) => e.id !== record.id);
  const next = [record, ...filtered].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );
  saveAllEvents(next);
  return next;
}

export function deleteSavedEventById(
  events: SavedEventRecord[],
  eventId: string
): SavedEventRecord[] {
  const next = events.filter((e) => e.id !== eventId);
  saveAllEvents(next);
  return next;
}
