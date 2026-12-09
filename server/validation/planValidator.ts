import {
  DeterministicValidationResult,
  isValidCalendarDate,
  PlanningInput,
  ValidationIssue,
  WorkhorseOutput,
} from '../schemas/planSchemas.js';

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function validatePlanDeterministically(
  input: PlanningInput,
  plan: WorkhorseOutput
): DeterministicValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  // 1. Budget Validation
  let allocatedTotal = 0;
  let percentageSum = 0;
  let hasContingency = false;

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

    if (/contingenc|buffer|reserve|emergency/i.test(item.category)) {
      hasContingency = true;
    }
  }

  // Allow tiny floating-point rounding tolerance (₹1)
  if (allocatedTotal > input.budget + 1) {
    errors.push({
      code: 'BUDGET_EXCEEDED',
      field: 'budget',
      message: `Total allocated budget (₹${Math.round(allocatedTotal).toLocaleString('en-IN')}) exceeds the maximum budget (₹${input.budget.toLocaleString('en-IN')}) by ₹${Math.round(allocatedTotal - input.budget).toLocaleString('en-IN')}.`,
    });
  } else if (allocatedTotal < input.budget * 0.9) {
    warnings.push({
      code: 'BUDGET_UNDER_ALLOCATED',
      field: 'budget',
      message: `Only ₹${Math.round(allocatedTotal).toLocaleString('en-IN')} (${((allocatedTotal / input.budget) * 100).toFixed(1)}%) of the ₹${input.budget.toLocaleString('en-IN')} budget is allocated.`,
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

  // 2. Schedule Validation
  const parsedSlots = plan.schedule.map((item, idx) => ({
    idx,
    item,
    startMin: timeToMinutes(item.start),
    endMin: timeToMinutes(item.end),
  }));

  for (const slot of parsedSlots) {
    if (slot.startMin >= slot.endMin) {
      errors.push({
        code: 'SCHEDULE_INVALID_RANGE',
        field: `schedule[${slot.idx}]`,
        message: `Activity "${slot.item.activity}" has start (${slot.item.start}) >= end (${slot.item.end}).`,
      });
    }

    if (slot.endMin - slot.startMin > 210) {
      warnings.push({
        code: 'SCHEDULE_LONG_SESSION',
        field: `schedule[${slot.idx}]`,
        message: `"${slot.item.activity}" runs continuously for ${slot.endMin - slot.startMin} minutes without a break.`,
      });
    }
  }

  // Check chronological order and overlaps for non-parallel slots
  let lastSequentialEnd = -1;
  let lastSequentialStart = -1;
  let lastSequentialName = '';

  for (const slot of parsedSlots) {
    if (slot.idx > 0 && slot.startMin < parsedSlots[slot.idx - 1].startMin) {
      errors.push({
        code: 'SCHEDULE_NOT_CHRONOLOGICAL',
        field: `schedule[${slot.idx}]`,
        message: `"${slot.item.activity}" (${slot.item.start}) is out of chronological order after "${parsedSlots[slot.idx - 1].item.activity}" (${parsedSlots[slot.idx - 1].item.start}).`,
      });
    }

    if (!slot.item.parallel) {
      if (lastSequentialEnd !== -1 && slot.startMin < lastSequentialEnd && slot.startMin >= lastSequentialStart) {
        errors.push({
          code: 'SCHEDULE_OVERLAP',
          field: `schedule[${slot.idx}]`,
          message: `"${slot.item.activity}" (${slot.item.start}–${slot.item.end}) overlaps with "${lastSequentialName}" (ends at ${parsedSlots.find((s) => s.item.activity === lastSequentialName)?.item.end ?? ''}).`,
        });
      }
      lastSequentialEnd = Math.max(lastSequentialEnd, slot.endMin);
      lastSequentialStart = slot.startMin;
      lastSequentialName = slot.item.activity;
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
      budgetRemaining: Math.round(input.budget - allocatedTotal),
      percentageSum: Number(percentageSum.toFixed(1)),
      scheduleCount: plan.schedule.length,
      checklistCount: plan.checklist.length,
    },
  };
}
