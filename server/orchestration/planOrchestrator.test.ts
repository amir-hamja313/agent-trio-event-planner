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

import type { MastermindOutput, PlanningInput, WorkhorseOutput } from '../schemas/planSchemas.js';

const VALID_INPUT: PlanningInput = {
  eventType: 'Tech Workshop',
  date: '2026-12-30',
  budget: 50000,
  currency: 'INR',
  guests: 50,
};

const VALID_MASTERMIND: MastermindOutput = {
  planId: 'plan-1',
  eventSummary: 'Tech Workshop for 50 guests',
  constraints: { date: '2026-12-30', budget: 50000, guests: 50 },
  tasks: [
    { id: 't1', description: 'Schedule', owner: 'Org', priority: 'high', dependencies: [] },
    { id: 't2', description: 'Budget', owner: 'Fin', priority: 'high', dependencies: [] },
    { id: 't3', description: 'Checklist', owner: 'Vol', priority: 'medium', dependencies: [] },
  ],
};

const VALID_WORKHORSE: WorkhorseOutput = {
  schedule: [
    { start: '09:00', end: '09:30', activity: 'Setup & Registration', owner: 'Volunteers', parallel: false },
    { start: '09:30', end: '12:00', activity: 'Workshop Session', owner: 'Speaker', parallel: false },
    { start: '12:00', end: '12:30', activity: 'Wrap-up & Cleanup', owner: 'Volunteers', parallel: false },
  ],
  budget: [
    { category: 'Venue', amount: 20000, percentage: 40 },
    { category: 'Catering', amount: 25000, percentage: 50 },
    { category: 'Contingency', amount: 5000, percentage: 10 },
  ],
  checklist: [
    { task: 'Book venue', deadline: '2026-12-20', priority: 'high', owner: 'Org' },
    { task: 'Confirm catering', deadline: '2026-12-22', priority: 'high', owner: 'Catering' },
    { task: 'Test projector', deadline: '2026-12-28', priority: 'medium', owner: 'AV' },
    { task: 'Print badges', deadline: '2026-12-29', priority: 'medium', owner: 'Vol' },
    { task: 'Setup registration desk', deadline: '2026-12-30', priority: 'high', owner: 'Vol' },
  ],
  assumptions: ['One-day indoor event'],
};

test('no unnecessary revision when first plan passes both deterministic validator and Devil Advocate', async () => {
  let mastermindCalls = 0;
  let workhorseCalls = 0;
  let devilCalls = 0;

  const res = await orchestrateEventPlan(VALID_INPUT, {
    agents: {
      mastermind: async () => {
        mastermindCalls++;
        return VALID_MASTERMIND;
      },
      workhorse: async () => {
        workhorseCalls++;
        return VALID_WORKHORSE;
      },
      devil: async () => {
        devilCalls++;
        return { status: 'approved', issues: [], corrections: [], risks: [] };
      },
    },
  });

  assert.equal(mastermindCalls, 1);
  assert.equal(workhorseCalls, 1);
  assert.equal(devilCalls, 1);
  assert.equal(res.review.revisionPerformed, false);
  assert.equal(res.review.status, 'approved');
});

test('maximum one revision cycle even when post-revision review still needs_correction', async () => {
  let workhorseCalls = 0;
  let devilCalls = 0;

  const res = await orchestrateEventPlan(VALID_INPUT, {
    agents: {
      mastermind: async () => VALID_MASTERMIND,
      workhorse: async () => {
        workhorseCalls++;
        return VALID_WORKHORSE;
      },
      devil: async () => {
        devilCalls++;
        return {
          status: 'needs_correction',
          issues: [{ type: 'budget', severity: 'high', message: 'Still needs work', target: 'budget' }],
          corrections: ['Adjust budget'],
          risks: [],
        };
      },
    },
  });

  assert.equal(workhorseCalls, 2);
  assert.equal(devilCalls, 2);
  assert.equal(res.review.revisionPerformed, true);
  assert.equal(res.review.status, 'needs_attention');
});
