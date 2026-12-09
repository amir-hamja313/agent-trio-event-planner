import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  DeterministicValidationResult,
  DevilsAdvocateOutput,
} from '../schemas/planSchemas.js';
import { determineFinalReviewStatus } from './planOrchestrator.js';

function makeValidation(
  overrides: Partial<DeterministicValidationResult> = {}
): DeterministicValidationResult {
  return {
    valid: true,
    errors: [],
    warnings: [],
    metrics: {
      allocatedTotal: 50000,
      budgetRemaining: 0,
      percentageSum: 100,
      budgetPerGuest: 500,
      cateringTotal: 20000,
      cateringPerGuest: 200,
      explicitReserveTotal: 5000,
      scheduleCount: 4,
      checklistCount: 5,
    },
    ...overrides,
  };
}

function makeReview(
  overrides: Partial<DevilsAdvocateOutput> = {}
): DevilsAdvocateOutput {
  return {
    status: 'approved',
    issues: [],
    corrections: [],
    risks: [],
    ...overrides,
  };
}

test('approved only when validator and finalReview both pass cleanly', () => {
  assert.equal(
    determineFinalReviewStatus(makeValidation(), makeReview()),
    'approved'
  );
});

test('finalReview.status === needs_correction blocks approval -> needs_attention', () => {
  assert.equal(
    determineFinalReviewStatus(
      makeValidation(),
      makeReview({ status: 'needs_correction', issues: [] })
    ),
    'needs_attention'
  );
});

test('unresolved high-severity issue results in needs_attention even if status is approved', () => {
  assert.equal(
    determineFinalReviewStatus(
      makeValidation(),
      makeReview({
        status: 'approved',
        issues: [
          {
            type: 'budget',
            severity: 'high',
            message: 'Catering per guest is unrealistically low.',
            target: 'budget',
          },
        ],
      })
    ),
    'needs_attention'
  );
});

test('deterministic validation errors always block approval -> needs_attention', () => {
  assert.equal(
    determineFinalReviewStatus(
      makeValidation({
        valid: false,
        errors: [
          {
            code: 'BUDGET_EXCEEDED',
            field: 'budget',
            message: 'Over budget',
          },
        ],
      }),
      makeReview({ status: 'approved', issues: [] })
    ),
    'needs_attention'
  );
});

test('non-blocking medium/low issues or warnings result in approved_with_warnings', () => {
  assert.equal(
    determineFinalReviewStatus(
      makeValidation(),
      makeReview({
        status: 'approved',
        issues: [
          {
            type: 'risk',
            severity: 'medium',
            message: 'Confirm backup generator.',
            target: 'schedule',
          },
        ],
      })
    ),
    'approved_with_warnings'
  );
});

import { orchestrateEventPlan } from './planOrchestrator.js';
import { LlmError } from '../llm/client.js';

test('orchestrateEventPlan aborts and returns TIMEOUT when overall deadline is exceeded', async () => {
  let workhorseCalled = false;
  await assert.rejects(
    () =>
      orchestrateEventPlan(
        {
          eventType: 'Workshop',
          date: '2026-12-30',
          budget: 50000,
          currency: 'INR',
          guests: 50,
        },
        {
          timeoutMs: 30,
          agents: {
            mastermind: () =>
              new Promise((resolve) =>
                setTimeout(
                  () =>
                    resolve({
                      planId: 'p1',
                      eventSummary: 'Workshop',
                      constraints: { date: '2026-12-30', budget: 50000, guests: 50 },
                      tasks: [
                        { id: 't1', description: 'Schedule', owner: 'Org', priority: 'high', dependencies: [] },
                        { id: 't2', description: 'Budget', owner: 'Fin', priority: 'high', dependencies: [] },
                        { id: 't3', description: 'Checklist', owner: 'Vol', priority: 'medium', dependencies: [] },
                      ],
                    }),
                  150
                )
              ),
            workhorse: async () => {
              workhorseCalled = true;
              throw new Error('Should not be reached');
            },
          },
        }
      ),
    (err: unknown) => {
      assert.ok(err instanceof LlmError);
      assert.equal(err.code, 'TIMEOUT');
      assert.equal(err.statusCode, 504);
      assert.equal(workhorseCalled, false);
      return true;
    }
  );
});
