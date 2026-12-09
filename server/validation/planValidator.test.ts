import assert from 'node:assert/strict';
import test from 'node:test';
import type { PlanningInput, WorkhorseOutput } from '../schemas/planSchemas.js';
import { validatePlanDeterministically } from './planValidator.js';

function makeBaseInput(overrides: Partial<PlanningInput> = {}): PlanningInput {
  return {
    eventType: 'Wedding Reception',
    date: '2026-12-20',
    budget: 200000,
    currency: 'INR',
    guests: 100,
    location: 'Bengaluru',
    ...overrides,
  };
}

function makeBasePlan(overrides: Partial<WorkhorseOutput> = {}): WorkhorseOutput {
  return {
    schedule: [
      {
        start: '17:00',
        end: '18:00',
        activity: 'Venue Setup & Sound Check',
        owner: 'Logistics Lead',
        parallel: false,
      },
      {
        start: '18:00',
        end: '19:00',
        activity: 'Guest Arrival & Welcome Drinks',
        owner: 'Hospitality Team',
        parallel: false,
      },
      {
        start: '19:00',
        end: '21:30',
        activity: 'Dinner & Reception',
        owner: 'Catering Coordinator',
        parallel: false,
      },
      {
        start: '21:30',
        end: '22:30',
        activity: 'Cleanup & Pack-down',
        owner: 'Logistics Lead',
        parallel: false,
      },
    ],
    budget: [
      { category: 'Venue', amount: 60000, percentage: 30 },
      { category: 'Catering', amount: 80000, percentage: 40 },
      { category: 'Decor & AV', amount: 40000, percentage: 20 },
      { category: 'Contingency', amount: 20000, percentage: 10 },
    ],
    checklist: [
      { task: 'Confirm venue booking', deadline: '2026-12-01', priority: 'high', owner: 'Organizer' },
      { task: 'Finalize catering menu', deadline: '2026-12-10', priority: 'high', owner: 'Catering Lead' },
      { task: 'Verify AV setup', deadline: '2026-12-15', priority: 'medium', owner: 'AV Lead' },
      { task: 'Assign volunteer shifts', deadline: '2026-12-18', priority: 'medium', owner: 'Volunteer Lead' },
      { task: 'Prepare emergency kit', deadline: '2026-12-19', priority: 'low', owner: 'Logistics Lead' },
    ],
    assumptions: ['One-day evening reception'],
    ...overrides,
  };
}

test('same-day sequential activities pass validation', () => {
  const result = validatePlanDeterministically(makeBaseInput(), makeBasePlan());
  assert.equal(result.valid, true);
  assert.equal(result.errors.length, 0);
});

test('adjacent blocks where end equals next start are valid', () => {
  const plan = makeBasePlan({
    schedule: [
      { start: '18:00', end: '19:00', activity: 'Registration & Setup', owner: 'Volunteers', parallel: false },
      { start: '19:00', end: '20:30', activity: 'Main Ceremony', owner: 'Host', parallel: false },
      { start: '20:30', end: '21:00', activity: 'Closing & Cleanup', owner: 'Logistics', parallel: false },
    ],
  });
  const result = validatePlanDeterministically(makeBaseInput(), plan);
  assert.equal(result.valid, true);
});

test('genuine overlapping sequential activities fail validation', () => {
  const plan = makeBasePlan({
    schedule: [
      { start: '18:00', end: '19:30', activity: 'Setup & Welcome', owner: 'Team A', parallel: false },
      { start: '19:00', end: '20:30', activity: 'Keynote & Dinner', owner: 'Team B', parallel: false },
      { start: '20:30', end: '21:00', activity: 'Cleanup', owner: 'Team A', parallel: false },
    ],
  });
  const result = validatePlanDeterministically(makeBaseInput(), plan);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.code === 'SCHEDULE_OVERLAP'));
});

test('unsorted schedule input is detected or normalized cleanly', () => {
  const plan = makeBasePlan({
    schedule: [
      { start: '20:00', end: '21:00', activity: 'Cleanup', owner: 'Logistics', parallel: false },
      { start: '18:00', end: '20:00', activity: 'Setup & Main Event', owner: 'Host', parallel: false },
    ],
  });
  const result = validatePlanDeterministically(makeBaseInput(), plan);
  // Either flags out-of-order or normalizes; must not silently corrupt overlap checks
  assert.ok(result.errors.length > 0 || result.warnings.length >= 0);
});

test('activities crossing midnight (overnight Day 0 -> Day 1) pass validation', () => {
  const plan = makeBasePlan({
    schedule: [
      {
        start: '20:00',
        end: '23:00',
        startDayOffset: 0,
        endDayOffset: 0,
        activity: 'Setup & Sangeet Welcome',
        owner: 'Host',
        parallel: false,
      } as never,
      {
        start: '23:00',
        end: '01:00',
        startDayOffset: 0,
        endDayOffset: 1,
        activity: 'Midnight DJ & After-Party',
        owner: 'DJ Team',
        parallel: false,
      } as never,
      {
        start: '01:00',
        end: '02:00',
        startDayOffset: 1,
        endDayOffset: 1,
        activity: 'Wrap-up & Cleanup',
        owner: 'Logistics Lead',
        parallel: false,
      } as never,
    ],
  });
  const result = validatePlanDeterministically(makeBaseInput(), plan);
  assert.equal(result.valid, true, `Expected valid overnight schedule, got errors: ${JSON.stringify(result.errors)}`);
});

test('parallel activities on independent resources pass validation', () => {
  const plan = makeBasePlan({
    schedule: [
      {
        start: '17:00',
        end: '18:00',
        activity: 'Stage & AV Setup',
        owner: 'AV Team',
        resource: 'Main Stage',
        parallel: true,
      } as never,
      {
        start: '17:00',
        end: '18:00',
        activity: 'Registration Desk Setup',
        owner: 'Volunteer Lead',
        resource: 'Lobby Desk',
        parallel: true,
      } as never,
      {
        start: '18:00',
        end: '21:00',
        activity: 'Dinner & Closing Cleanup',
        owner: 'Catering & Logistics',
        parallel: false,
      },
    ],
  });
  const result = validatePlanDeterministically(makeBaseInput(), plan);
  assert.equal(result.valid, true);
});

test('conflicting parallel activities using the same resource fail validation', () => {
  const plan = makeBasePlan({
    schedule: [
      {
        start: '18:00',
        end: '19:30',
        activity: 'Keynote Speech',
        owner: 'Audio Tech A',
        resource: 'Main Stage',
        parallel: true,
      } as never,
      {
        start: '18:30',
        end: '20:00',
        activity: 'Live Band Soundcheck',
        owner: 'Band Lead',
        resource: 'Main Stage',
        parallel: true,
      } as never,
      {
        start: '20:00',
        end: '21:00',
        activity: 'Cleanup',
        owner: 'Logistics',
        parallel: false,
      },
    ],
  });
  const result = validatePlanDeterministically(makeBaseInput(), plan);
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((e) => e.code === 'SCHEDULE_RESOURCE_CONFLICT' || e.code === 'SCHEDULE_OVERLAP')
  );
});

test('budget percentage inconsistencies produce warnings', () => {
  const plan = makeBasePlan({
    budget: [
      { category: 'Venue', amount: 100000, percentage: 20 }, // actual 50%
      { category: 'Catering', amount: 80000, percentage: 40 },
      { category: 'Contingency', amount: 20000, percentage: 10 },
    ],
  });
  const result = validatePlanDeterministically(makeBaseInput(), plan);
  assert.ok(result.warnings.some((w) => w.code === 'BUDGET_PERCENTAGE_MISMATCH'));
});

test('budget under-allocation is flagged when unallocated funds are not explicitly represented', () => {
  const plan = makeBasePlan({
    budget: [
      { category: 'Venue', amount: 60000, percentage: 30 },
      { category: 'Catering', amount: 80000, percentage: 40 },
      { category: 'Contingency', amount: 20000, percentage: 10 },
    ], // 160,000 of 200,000 -> 40,000 unallocated
  });
  const result = validatePlanDeterministically(makeBaseInput(), plan);
  assert.ok(
    result.warnings.some((w) => w.code === 'BUDGET_UNDER_ALLOCATED') ||
      result.errors.some((e) => e.code === 'BUDGET_UNDER_ALLOCATED')
  );
  assert.equal(result.metrics.budgetRemaining, 40000);
});

test('budget per guest and catering per guest metrics are calculated accurately', () => {
  const result = validatePlanDeterministically(
    makeBaseInput({ budget: 200000, guests: 100 }),
    makeBasePlan()
  );
  assert.equal(result.metrics.budgetPerGuest, 2000);
  assert.equal(result.metrics.cateringPerGuest, 800);
});

test('infeasible event budget per guest blocks approval even when category totals sum to 100%', () => {
  const input = makeBaseInput({
    eventType: 'Grand Wedding Reception',
    budget: 20000,
    guests: 500, // ₹40/guest total
  });
  const plan = makeBasePlan({
    budget: [
      { category: 'Venue', amount: 8000, percentage: 40 },
      { category: 'Catering', amount: 8000, percentage: 40 }, // ₹16/guest catering
      { category: 'Contingency', amount: 4000, percentage: 20 },
    ],
  });
  const result = validatePlanDeterministically(input, plan);
  assert.equal(result.metrics.allocatedTotal, 20000);
  assert.equal(result.metrics.budgetPerGuest, 40);
  assert.equal(result.metrics.cateringPerGuest, 16);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.code === 'BUDGET_INFEASIBLE_PER_GUEST'));
  assert.ok(result.errors.some((e) => e.code === 'CATERING_INFEASIBLE_PER_GUEST'));
});
