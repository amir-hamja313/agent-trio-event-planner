import assert from 'node:assert/strict';
import test from 'node:test';
import { parsePersistedState } from './storage.js';
import type { PlanningInput } from '../types/plan.js';

const DEFAULT_INPUT: PlanningInput = {
  eventType: '',
  date: '2026-12-20',
  budget: 50000,
  currency: 'INR',
  guests: 100,
};

test('corrupted JSON in localStorage safely falls back without throwing', () => {
  const state = parsePersistedState('{invalid-json', DEFAULT_INPUT);
  assert.equal(state.result, null);
  assert.deepEqual(state.input, DEFAULT_INPUT);
  assert.deepEqual(state.completedChecklist, []);
});

test('incomplete stale result object is safely discarded', () => {
  const stale = JSON.stringify({
    input: { eventType: 'Workshop', date: '2026-12-20', budget: 50000, currency: 'INR', guests: 100 },
    result: { plan: { planId: '123' }, validation: {} },
    completedChecklist: [0, 1],
  });
  const state = parsePersistedState(stale, DEFAULT_INPUT);
  assert.equal(state.input.eventType, 'Workshop');
  assert.equal(state.result, null);
  assert.deepEqual(state.completedChecklist, []);
});

test('valid v1 saved plan without per-guest metrics is migrated cleanly', () => {
  const v1Saved = JSON.stringify({
    input: { eventType: 'Workshop', date: '2026-12-20', budget: 50000, currency: 'INR', guests: 100 },
    result: {
      plan: {
        planId: 'abc',
        eventSummary: 'Workshop',
        input: { eventType: 'Workshop', date: '2026-12-20', budget: 50000, currency: 'INR', guests: 100 },
        mastermind: { planId: 'abc', eventSummary: 'Workshop', constraints: { date: '2026-12-20', budget: 50000, guests: 100 }, tasks: [] },
        workhorse: {
          schedule: [],
          budget: [
            { category: 'Venue', amount: 25000, percentage: 50 },
            { category: 'Catering', amount: 20000, percentage: 40 },
            { category: 'Contingency', amount: 5000, percentage: 10 },
          ],
          checklist: [],
          assumptions: [],
        },
      },
      review: {
        status: 'approved',
        revisionPerformed: false,
        initialReview: { status: 'approved', issues: [], corrections: [], risks: [] },
        finalReview: { status: 'approved', issues: [], corrections: [], risks: [] },
        warnings: [],
      },
      validation: {
        valid: true,
        errors: [],
        warnings: [],
        metrics: {
          allocatedTotal: 50000,
          budgetRemaining: 0,
          percentageSum: 100,
          scheduleCount: 0,
          checklistCount: 0,
        },
      },
      agentTrace: [],
      durationMs: 1200,
    },
    completedChecklist: [0],
  });

  const state = parsePersistedState(v1Saved, DEFAULT_INPUT);
  assert.ok(state.result !== null);
  assert.equal(state.result.validation.metrics.budgetPerGuest, 500);
  assert.equal(state.result.validation.metrics.cateringPerGuest, 200);
  assert.equal(state.result.validation.metrics.cateringTotal, 20000);
  assert.deepEqual(state.completedChecklist, [0]);
});

import {
  createSavedEventRecord,
  deleteSavedEventById,
  parseSavedEvents,
} from './storage.js';
import type { OrchestratedPlanResponse } from '../types/plan.js';

function makePlanResponse(id: string, eventType: string): OrchestratedPlanResponse {
  return {
    plan: {
      planId: id,
      eventSummary: `${eventType} summary`,
      input: { eventType, date: '2026-12-20', budget: 50000, currency: 'INR', guests: 100 },
      mastermind: {
        planId: id,
        eventSummary: `${eventType} summary`,
        constraints: { date: '2026-12-20', budget: 50000, guests: 100 },
        tasks: [],
      },
      workhorse: {
        schedule: [],
        budget: [{ category: 'Venue', amount: 50000, percentage: 100 }],
        checklist: [],
        assumptions: [],
      },
    },
    review: {
      status: 'approved',
      revisionPerformed: false,
      initialReview: { status: 'approved', issues: [], corrections: [], risks: [] },
      finalReview: { status: 'approved', issues: [], corrections: [], risks: [] },
      warnings: [],
    },
    validation: {
      valid: true,
      errors: [],
      warnings: [],
      metrics: {
        allocatedTotal: 50000,
        budgetRemaining: 0,
        percentageSum: 100,
        budgetPerGuest: 500,
        cateringTotal: 0,
        cateringPerGuest: null,
        explicitReserveTotal: 0,
        scheduleCount: 0,
        checklistCount: 0,
      },
    },
    agentTrace: [],
    durationMs: 500,
  };
}

test('parseSavedEvents sorts newest first and ignores malformed entries', () => {
  const older = createSavedEventRecord(makePlanResponse('ev-1', 'Older Event'), [], '2026-12-01T10:00:00.000Z');
  const newer = createSavedEventRecord(makePlanResponse('ev-2', 'Newer Event'), [], '2026-12-05T10:00:00.000Z');
  const raw = JSON.stringify([older, { invalid: true }, newer]);

  const parsed = parseSavedEvents(raw);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].id, 'ev-2');
  assert.equal(parsed[1].id, 'ev-1');
});

test('parseSavedEvents handles malformed JSON safely', () => {
  assert.deepEqual(parseSavedEvents('not-json'), []);
});

test('deleteSavedEventById removes only the targeted event and preserves others', () => {
  const ev1 = createSavedEventRecord(makePlanResponse('ev-1', 'Event One'), [], '2026-12-01T10:00:00.000Z');
  const ev2 = createSavedEventRecord(makePlanResponse('ev-2', 'Event Two'), [], '2026-12-02T10:00:00.000Z');
  const remaining = deleteSavedEventById([ev1, ev2], 'ev-1');
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, 'ev-2');
});
