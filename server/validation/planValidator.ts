import {
  DeterministicValidationResult,
  isValidCalendarDate,
  PlanningInput,
  ValidationIssue,
  WorkhorseOutput,
} from '../schemas/planSchemas.js';

export interface FeasibilityThresholds {
  /** Heuristic minimum total budget per guest (INR) below which a warning is issued. */
  warnTotalBudgetPerGuestInr: number;
  /** Heuristic minimum total budget per guest (INR) below which feasibility is blocked. */
  blockTotalBudgetPerGuestInr: number;
  /** Heuristic minimum catering budget per guest (INR) below which a warning is issued. */
  warnCateringPerGuestInr: number;
  /** Heuristic minimum catering budget per guest (INR) below which feasibility is blocked. */
  blockCateringPerGuestInr: number;
  /** Tolerance (%) for unallocated funds when no explicit Reserve/Unallocated line exists. */
  unallocatedTolerancePct: number;
}

export const DEFAULT_FEASIBILITY_THRESHOLDS: FeasibilityThresholds = {
  warnTotalBudgetPerGuestInr: 250,
  blockTotalBudgetPerGuestInr: 100,
  warnCateringPerGuestInr: 150,
  blockCateringPerGuestInr: 50,
  unallocatedTolerancePct: 2,
};

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function normalizeResourceKey(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim().toLowerCase();
  return trimmed.length > 0 ? trimmed : null;
}

export function validatePlanDeterministically(
  input: PlanningInput,
  plan: WorkhorseOutput,
  thresholds: FeasibilityThresholds = DEFAULT_FEASIBILITY_THRESHOLDS
): DeterministicValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  // 1. Budget Validation & Per-Guest Metrics
  let allocatedTotal = 0;
  let percentageSum = 0;
  let hasContingency = false;
  let explicitReserveTotal = 0;
  let cateringTotal = 0;
  let hasCateringCategory = false;

  for (const item of plan.budget) {
    if (!Number.isFinite(item.amount) || item.amount < 0) {
      errors.push({
        code: 'BUDGET_NEGATIVE_AMOUNT',
        field: `budget.${item.category}`,
        message: `Budget category "${item.category}" has an invalid or negative amount (${item.amount}).`,
      });
    } else {
      allocatedTotal += item.amount;
    }

    if (!Number.isFinite(item.percentage) || item.percentage < 0 || item.percentage > 100) {
      errors.push({
        code: 'BUDGET_INVALID_PERCENTAGE',
        field: `budget.${item.category}`,
        message: `Budget category "${item.category}" has an invalid percentage (${item.percentage}%).`,
      });
    } else {
      percentageSum += item.percentage;
    }

    const expectedPct = (item.amount / input.budget) * 100;
    if (Math.abs(item.percentage - expectedPct) > 3) {
      warnings.push({
        code: 'BUDGET_PERCENTAGE_MISMATCH',
        field: `budget.${item.category}`,
        message: `"${item.category}" reports ${item.percentage}%, but ₹${item.amount.toLocaleString('en-IN')} is ${expectedPct.toFixed(1)}% of ₹${input.budget.toLocaleString('en-IN')}.`,
      });
    }

    if (item.percentage > 65) {
      warnings.push({
        code: 'BUDGET_CONCENTRATION',
        field: `budget.${item.category}`,
        message: `"${item.category}" consumes ${item.percentage}% of the total budget, leaving limited room for other essentials.`,
      });
    }

    if (/contingenc|buffer|reserve|emergency|unallocated/i.test(item.category)) {
      hasContingency = true;
    }
    if (/reserve|unallocated/i.test(item.category) && Number.isFinite(item.amount)) {
      explicitReserveTotal += item.amount;
    }
    if (/cater|food|meal|refreshment|banquet|dining|snack/i.test(item.category) && Number.isFinite(item.amount)) {
      hasCateringCategory = true;
      cateringTotal += item.amount;
    }
  }

  const budgetRemaining = Math.round(input.budget - allocatedTotal);
  const budgetPerGuest = Number((input.budget / input.guests).toFixed(2));
  const cateringPerGuest = hasCateringCategory
    ? Number((cateringTotal / input.guests).toFixed(2))
    : null;

  // Allow tiny floating-point rounding tolerance (₹1)
  if (allocatedTotal > input.budget + 1) {
    errors.push({
      code: 'BUDGET_EXCEEDED',
      field: 'budget',
      message: `Total allocated budget (₹${Math.round(allocatedTotal).toLocaleString('en-IN')}) exceeds the maximum budget (₹${input.budget.toLocaleString('en-IN')}) by ₹${Math.round(allocatedTotal - input.budget).toLocaleString('en-IN')}.`,
    });
  } else if (
    budgetRemaining > 1 &&
    (budgetRemaining / input.budget) * 100 > thresholds.unallocatedTolerancePct
  ) {
    warnings.push({
      code: 'BUDGET_UNDER_ALLOCATED',
      field: 'budget',
      message: `₹${budgetRemaining.toLocaleString('en-IN')} (${((budgetRemaining / input.budget) * 100).toFixed(1)}%) of the ₹${input.budget.toLocaleString('en-IN')} budget is unallocated. Represent unallocated funds explicitly as a Reserve/Unallocated category.`,
    });
  }

  if (Math.abs(percentageSum - 100) > 2.5) {
    warnings.push({
      code: 'BUDGET_PERCENTAGE_SUM',
      field: 'budget',
      message: `Budget category percentages sum to ${percentageSum.toFixed(1)}% instead of ~100%.`,
    });
  }

  if (!hasContingency) {
    warnings.push({
      code: 'BUDGET_MISSING_CONTINGENCY',
      field: 'budget',
      message: 'No dedicated Contingency / Reserve category was included in the budget.',
    });
  }

  // Heuristic per-guest feasibility checks (distinct from mathematical budget totals)
  if (budgetPerGuest < thresholds.blockTotalBudgetPerGuestInr) {
    errors.push({
      code: 'BUDGET_INFEASIBLE_PER_GUEST',
      field: 'budget',
      message: `Heuristic feasibility check failed: total budget per guest is ₹${budgetPerGuest.toLocaleString('en-IN')} (₹${input.budget.toLocaleString('en-IN')} / ${input.guests} guests), below the configured heuristic floor of ₹${thresholds.blockTotalBudgetPerGuestInr}/guest.`,
    });
  } else if (budgetPerGuest < thresholds.warnTotalBudgetPerGuestInr) {
    warnings.push({
      code: 'BUDGET_LOW_PER_GUEST',
      field: 'budget',
      message: `Heuristic feasibility warning: total budget per guest is ₹${budgetPerGuest.toLocaleString('en-IN')}, which is below the heuristic guideline of ₹${thresholds.warnTotalBudgetPerGuestInr}/guest.`,
    });
  }

  if (cateringPerGuest !== null) {
    if (cateringPerGuest < thresholds.blockCateringPerGuestInr) {
      errors.push({
        code: 'CATERING_INFEASIBLE_PER_GUEST',
        field: 'budget.Catering',
        message: `Heuristic feasibility check failed: catering allocation is ₹${cateringPerGuest.toLocaleString('en-IN')}/guest (₹${Math.round(cateringTotal).toLocaleString('en-IN')} / ${input.guests} guests), below the configured heuristic floor of ₹${thresholds.blockCateringPerGuestInr}/guest.`,
      });
    } else if (cateringPerGuest < thresholds.warnCateringPerGuestInr) {
      warnings.push({
        code: 'CATERING_LOW_PER_GUEST',
        field: 'budget.Catering',
        message: `Heuristic feasibility warning: catering allocation is ₹${cateringPerGuest.toLocaleString('en-IN')}/guest, below the heuristic guideline of ₹${thresholds.warnCateringPerGuestInr}/guest.`,
      });
    }
  }

  // 2. Schedule Validation (Day-Offset Normalized & Resource-Aware)
  const parsedSlots = plan.schedule.map((item, idx) => {
    const startDayOffset = item.startDayOffset ?? 0;
    const endDayOffset = item.endDayOffset ?? startDayOffset;
    const absStart = startDayOffset * 1440 + timeToMinutes(item.start);
    const absEnd = endDayOffset * 1440 + timeToMinutes(item.end);
    return {
      idx,
      item,
      startDayOffset,
      endDayOffset,
      absStart,
      absEnd,
      resourceKey: normalizeResourceKey(item.resource),
      ownerKey: normalizeResourceKey(item.owner),
    };
  });

  for (const slot of parsedSlots) {
    if (slot.absStart >= slot.absEnd) {
      errors.push({
        code: 'SCHEDULE_INVALID_RANGE',
        field: `schedule[${slot.idx}]`,
        message: `Activity "${slot.item.activity}" has start (Day ${slot.startDayOffset + 1} ${slot.item.start}) >= end (Day ${slot.endDayOffset + 1} ${slot.item.end}).`,
      });
    }

    if (slot.absEnd - slot.absStart > 210) {
      warnings.push({
        code: 'SCHEDULE_LONG_SESSION',
        field: `schedule[${slot.idx}]`,
        message: `"${slot.item.activity}" runs continuously for ${slot.absEnd - slot.absStart} minutes without a break.`,
      });
    }
  }

  // Check chronological order on normalized start times
  for (let i = 1; i < parsedSlots.length; i++) {
    const prev = parsedSlots[i - 1];
    const curr = parsedSlots[i];
    if (curr.absStart < prev.absStart) {
      errors.push({
        code: 'SCHEDULE_NOT_CHRONOLOGICAL',
        field: `schedule[${curr.idx}]`,
        message: `"${curr.item.activity}" (Day ${curr.startDayOffset + 1} ${curr.item.start}) is out of chronological order after "${prev.item.activity}" (Day ${prev.startDayOffset + 1} ${prev.item.start}).`,
      });
    }
  }

  // Sort normalized intervals to detect overlaps and resource conflicts accurately even if unsorted
  const sortedSlots = [...parsedSlots].sort(
    (a, b) => a.absStart - b.absStart || a.absEnd - b.absEnd || a.idx - b.idx
  );

  for (let i = 0; i < sortedSlots.length; i++) {
    const a = sortedSlots[i];
    if (a.absStart >= a.absEnd) continue;

    for (let j = i + 1; j < sortedSlots.length; j++) {
      const b = sortedSlots[j];
      if (b.absStart >= b.absEnd) continue;
      // Adjacent blocks (b.absStart === a.absEnd) do not overlap
      if (b.absStart >= a.absEnd) break;

      // Both are sequential (not parallel) -> overlap error
      if (!a.item.parallel && !b.item.parallel) {
        errors.push({
          code: 'SCHEDULE_OVERLAP',
          field: `schedule[${b.idx}]`,
          message: `"${b.item.activity}" (Day ${b.startDayOffset + 1} ${b.item.start}–${b.item.end}) overlaps with "${a.item.activity}" (Day ${a.startDayOffset + 1} ${a.item.start}–${a.item.end}).`,
        });
        continue;
      }

      // Parallel-aware check: cannot share the same constrained resource or same owner when resources are unspecified
      const sameResource =
        a.resourceKey !== null &&
        b.resourceKey !== null &&
        a.resourceKey === b.resourceKey;
      const bothLackDistinctResources =
        a.resourceKey === null || b.resourceKey === null;
      const sameOwner =
        a.ownerKey !== null &&
        b.ownerKey !== null &&
        a.ownerKey === b.ownerKey;

      if (sameResource) {
        errors.push({
          code: 'SCHEDULE_RESOURCE_CONFLICT',
          field: `schedule[${b.idx}]`,
          message: `Parallel activity "${b.item.activity}" conflicts with "${a.item.activity}" on shared resource "${b.item.resource}".`,
        });
      } else if (bothLackDistinctResources && sameOwner) {
        errors.push({
          code: 'SCHEDULE_RESOURCE_CONFLICT',
          field: `schedule[${b.idx}]`,
          message: `Parallel activity "${b.item.activity}" conflicts with "${a.item.activity}" because both rely on the same owner "${b.item.owner}" without distinct resources.`,
        });
      }
    }
  }

  const hasSetup = plan.schedule.some((s) =>
    /setup|prep|arrival|registration|check-in|welcome/i.test(s.activity)
  );
  const hasCleanup = plan.schedule.some((s) =>
    /clean|wrap|teardown|pack|closing|departure|exit/i.test(s.activity)
  );

  if (!hasSetup) {
    warnings.push({
      code: 'SCHEDULE_MISSING_SETUP',
      field: 'schedule',
      message: 'Schedule does not explicitly include a setup, vendor arrival, or registration block.',
    });
  }
  if (!hasCleanup) {
    warnings.push({
      code: 'SCHEDULE_MISSING_CLEANUP',
      field: 'schedule',
      message: 'Schedule does not explicitly include a wrap-up, closing, or cleanup block.',
    });
  }

  // 3. Checklist Validation
  if (plan.checklist.length < 3) {
    errors.push({
      code: 'CHECKLIST_INCOMPLETE',
      field: 'checklist',
      message: `Checklist has only ${plan.checklist.length} items; at least 3 actionable items are required.`,
    });
  } else if (input.guests >= 25 && plan.checklist.length < 5) {
    warnings.push({
      code: 'CHECKLIST_LIGHT',
      field: 'checklist',
      message: `Checklist has ${plan.checklist.length} items for ${input.guests} guests; consider adding more operational checkpoints.`,
    });
  }

  plan.checklist.forEach((item, idx) => {
    if (!isValidCalendarDate(item.deadline)) {
      warnings.push({
        code: 'CHECKLIST_INVALID_DEADLINE',
        field: `checklist[${idx}]`,
        message: `Checklist task "${item.task}" has a non-standard deadline "${item.deadline}" (expected YYYY-MM-DD).`,
      });
    } else if (item.deadline > input.date) {
      errors.push({
        code: 'CHECKLIST_DEADLINE_AFTER_EVENT',
        field: `checklist[${idx}]`,
        message: `Checklist task "${item.task}" has deadline ${item.deadline}, which is after the event date (${input.date}).`,
      });
    }
  });

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    metrics: {
      allocatedTotal: Math.round(allocatedTotal),
      budgetRemaining,
      percentageSum: Number(percentageSum.toFixed(1)),
      budgetPerGuest,
      cateringTotal: Math.round(cateringTotal),
      cateringPerGuest,
      explicitReserveTotal: Math.round(explicitReserveTotal),
      scheduleCount: plan.schedule.length,
      checklistCount: plan.checklist.length,
    },
  };
}
