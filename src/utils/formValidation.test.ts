import assert from 'node:assert/strict';
import test from 'node:test';
import { validateAndBuildPlanningInput } from './formValidation.js';

const TODAY = '2026-12-09';

test('updated date (2026-12-30) is preserved in submitted payload', () => {
  const { errors, payload } = validateAndBuildPlanningInput(
    {
      eventType: 'Year-End Meetup',
      date: '2026-12-30',
      budget: '50000',
      guests: '100',
      location: 'Bengaluru',
      preferredStartTime: '18:00',
    },
    TODAY
  );

  assert.deepEqual(errors, {});
  assert.ok(payload !== null);
  assert.equal(payload.date, '2026-12-30');
});

test('empty, past, and malformed dates return clear validation errors', () => {
  const empty = validateAndBuildPlanningInput(
    { eventType: 'Meetup', date: '', budget: '50000', guests: '50', location: '', preferredStartTime: '' },
    TODAY
  );
  assert.ok(empty.errors.date);
  assert.equal(empty.payload, null);

  const past = validateAndBuildPlanningInput(
    { eventType: 'Meetup', date: '2026-12-01', budget: '50000', guests: '50', location: '', preferredStartTime: '' },
    TODAY
  );
  assert.ok(past.errors.date);
  assert.equal(past.payload, null);

  const malformed = validateAndBuildPlanningInput(
    { eventType: 'Meetup', date: '2026-02-30', budget: '50000', guests: '50', location: '', preferredStartTime: '' },
    TODAY
  );
  assert.ok(malformed.errors.date);
  assert.equal(malformed.payload, null);
});

test('invalid budget, guest count, and empty eventType return errors', () => {
  const res = validateAndBuildPlanningInput(
    { eventType: ' ', date: '2026-12-30', budget: '100', guests: '0', location: '', preferredStartTime: '' },
    TODAY
  );
  assert.ok(res.errors.eventType);
  assert.ok(res.errors.budget);
  assert.ok(res.errors.guests);
  assert.equal(res.payload, null);
});
