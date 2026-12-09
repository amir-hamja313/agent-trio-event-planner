import type { PlanningInput } from '../types/plan';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidCalendarDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface RawEventFormValues {
  eventType: string;
  date: string;
  budget: string;
  guests: string;
  location: string;
  preferredStartTime: string;
}

export function validateAndBuildPlanningInput(
  values: RawEventFormValues,
  todayIso: string = getTodayIso()
): {
  errors: Record<string, string>;
  payload: PlanningInput | null;
} {
  const errors: Record<string, string> = {};

  const trimmedType = values.eventType.trim();
  if (trimmedType.length < 2 || trimmedType.length > 120) {
    errors.eventType = 'Enter an event type between 2 and 120 characters.';
  }

  const trimmedDate = values.date.trim();
  if (!trimmedDate) {
    errors.date = 'Event date is required.';
  } else if (!isValidCalendarDate(trimmedDate)) {
    errors.date = 'Enter a valid calendar date in YYYY-MM-DD format.';
  } else if (trimmedDate < todayIso) {
    errors.date = 'Choose a valid date today or in the future.';
  }

  const numBudget = Number(values.budget);
  if (
    values.budget.trim() === '' ||
    !Number.isFinite(numBudget) ||
    numBudget < 500 ||
    numBudget > 100_000_000
  ) {
    errors.budget = 'Budget must be between ₹500 and ₹10,00,00,000.';
  }

  const numGuests = Number(values.guests);
  if (
    values.guests.trim() === '' ||
    !Number.isInteger(numGuests) ||
    numGuests < 1 ||
    numGuests > 50_000
  ) {
    errors.guests = 'Guest count must be a whole number between 1 and 50,000.';
  }

  const trimmedLocation = values.location.trim();
  if (trimmedLocation.length > 150) {
    errors.location = 'Location must be 150 characters or fewer.';
  }

  const trimmedTime = values.preferredStartTime.trim();
  if (trimmedTime && !TIME_RE.test(trimmedTime)) {
    errors.preferredStartTime = 'Use 24-hour HH:MM format.';
  }

  if (Object.keys(errors).length > 0) {
    return { errors, payload: null };
  }

  return {
    errors: {},
    payload: {
      eventType: trimmedType,
      date: trimmedDate,
      budget: numBudget,
      currency: 'INR',
      guests: numGuests,
      location: trimmedLocation || undefined,
      preferredStartTime: trimmedTime || undefined,
    },
  };
}
