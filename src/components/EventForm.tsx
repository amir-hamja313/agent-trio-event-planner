import React, { useState } from 'react';
import { Calendar, IndianRupee, MapPin, Sparkles, Clock, Users } from 'lucide-react';
import type { PlanningInput } from '../types/plan';

interface EventFormProps {
  initialValue: PlanningInput;
  isLoading: boolean;
  onSubmit: (input: PlanningInput) => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysIso(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const SAMPLE_PRESETS: Array<{ label: string; data: PlanningInput }> = [
  {
    label: 'College Workshop (100)',
    data: {
      eventType: 'College AI & Robotics Workshop',
      date: addDaysIso(14),
      budget: 50000,
      currency: 'INR',
      guests: 100,
      location: 'Main Auditorium, Bengaluru',
      preferredStartTime: '09:30',
    },
  },
  {
    label: 'Birthday Party (40)',
    data: {
      eventType: 'Milestone Birthday Dinner & Games',
      date: addDaysIso(10),
      budget: 30000,
      currency: 'INR',
      guests: 40,
      location: 'Rooftop Lounge, Pune',
      preferredStartTime: '18:30',
    },
  },
  {
    label: 'Startup Demo Day (150)',
    data: {
      eventType: 'Startup Pitch & Networking Mixer',
      date: addDaysIso(21),
      budget: 120000,
      currency: 'INR',
      guests: 150,
      location: 'Co-working Hub, Hyderabad',
      preferredStartTime: '14:00',
    },
  },
];

export const EventForm: React.FC<EventFormProps> = ({
  initialValue,
  isLoading,
  onSubmit,
}) => {
  const [eventType, setEventType] = useState(initialValue.eventType);
  const [date, setDate] = useState(initialValue.date);
  const [budget, setBudget] = useState(String(initialValue.budget));
  const [guests, setGuests] = useState(String(initialValue.guests));
  const [location, setLocation] = useState(initialValue.location || '');
  const [preferredStartTime, setPreferredStartTime] = useState(
    initialValue.preferredStartTime || ''
  );
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const today = getTodayIso();

  const applyPreset = (preset: PlanningInput) => {
    setEventType(preset.eventType);
    setDate(preset.date);
    setBudget(String(preset.budget));
    setGuests(String(preset.guests));
    setLocation(preset.location || '');
    setPreferredStartTime(preset.preferredStartTime || '');
    setFormErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    const trimmedType = eventType.trim();
    if (trimmedType.length < 2 || trimmedType.length > 120) {
      errors.eventType = 'Enter an event type between 2 and 120 characters.';
    }

    if (!date || date < today) {
      errors.date = 'Choose a valid date today or in the future.';
    }

    const numBudget = Number(budget);
    if (!Number.isFinite(numBudget) || numBudget < 500 || numBudget > 100_000_000) {
      errors.budget = 'Budget must be between ₹500 and ₹10,00,00,000.';
    }

    const numGuests = Number(guests);
    if (
      !Number.isInteger(numGuests) ||
      numGuests < 1 ||
      numGuests > 50_000
    ) {
      errors.guests = 'Guest count must be a whole number between 1 and 50,000.';
    }

    if (location.trim().length > 150) {
      errors.location = 'Location must be 150 characters or fewer.';
    }

    if (
      preferredStartTime &&
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(preferredStartTime)
    ) {
      errors.preferredStartTime = 'Use 24-hour HH:MM format.';
    }

    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    onSubmit({
      eventType: trimmedType,
      date,
      budget: numBudget,
      currency: 'INR',
      guests: numGuests,
      location: location.trim() || undefined,
      preferredStartTime: preferredStartTime || undefined,
    });
  };

  return (
    <section
      aria-labelledby="event-form-heading"
      className="no-print rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="event-form-heading"
            className="text-lg font-semibold tracking-tight text-[var(--text-primary)]"
          >
            Event Brief
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Define your constraints. The trio will architect, execute, and audit your plan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Presets:
          </span>
          {SAMPLE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={isLoading}
              onClick={() => applyPreset(preset.data)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label
              htmlFor="eventType"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              Event Type <span className="text-[var(--danger)]">*</span>
            </label>
            <input
              id="eventType"
              name="eventType"
              type="text"
              required
              minLength={2}
              maxLength={120}
              placeholder="e.g., Annual Tech Symposium, Milestone Birthday, Product Launch"
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              aria-invalid={Boolean(formErrors.eventType)}
              className="field-input w-full rounded-xl border px-3.5 py-2.5 text-sm transition focus:outline-none"
            />
            {formErrors.eventType && (
              <p className="mt-1 text-xs font-medium text-[var(--danger)]" role="alert">
                {formErrors.eventType}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="eventDate"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]"
            >
              <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              Event Date <span className="text-[var(--danger)]">*</span>
            </label>
            <input
              id="eventDate"
              name="date"
              type="date"
              required
              min={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={Boolean(formErrors.date)}
              className="field-input w-full rounded-xl border px-3.5 py-2.5 text-sm transition focus:outline-none"
            />
            {formErrors.date && (
              <p className="mt-1 text-xs font-medium text-[var(--danger)]" role="alert">
                {formErrors.date}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="preferredStartTime"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]"
            >
              <Clock className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
              Preferred Start Time{' '}
              <span className="text-xs font-normal text-[var(--text-secondary)]">
                (optional)
              </span>
            </label>
            <input
              id="preferredStartTime"
              name="preferredStartTime"
              type="time"
              value={preferredStartTime}
              onChange={(e) => setPreferredStartTime(e.target.value)}
              aria-invalid={Boolean(formErrors.preferredStartTime)}
              className="field-input w-full rounded-xl border px-3.5 py-2.5 text-sm transition focus:outline-none"
            />
            {formErrors.preferredStartTime && (
              <p className="mt-1 text-xs font-medium text-[var(--danger)]" role="alert">
                {formErrors.preferredStartTime}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="budget"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]"
            >
              <IndianRupee className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
              Total Budget (INR) <span className="text-[var(--danger)]">*</span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-medium text-[var(--text-secondary)]">
                ₹
              </span>
              <input
                id="budget"
                name="budget"
                type="number"
                required
                min={500}
                max={100000000}
                step={100}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                aria-invalid={Boolean(formErrors.budget)}
                className="field-input font-mono-num w-full rounded-xl border py-2.5 pr-3.5 pl-8 text-sm transition focus:outline-none"
              />
            </div>
            {formErrors.budget && (
              <p className="mt-1 text-xs font-medium text-[var(--danger)]" role="alert">
                {formErrors.budget}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="guests"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]"
            >
              <Users className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
              Number of Guests <span className="text-[var(--danger)]">*</span>
            </label>
            <input
              id="guests"
              name="guests"
              type="number"
              required
              min={1}
              max={50000}
              step={1}
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
              aria-invalid={Boolean(formErrors.guests)}
              className="field-input font-mono-num w-full rounded-xl border px-3.5 py-2.5 text-sm transition focus:outline-none"
            />
            {formErrors.guests && (
              <p className="mt-1 text-xs font-medium text-[var(--danger)]" role="alert">
                {formErrors.guests}
              </p>
            )}
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="location"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]"
            >
              <MapPin className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
              Location / Venue Type{' '}
              <span className="text-xs font-normal text-[var(--text-secondary)]">
                (optional)
              </span>
            </label>
            <input
              id="location"
              name="location"
              type="text"
              maxLength={150}
              placeholder="e.g., Indiranagar, Bengaluru or Outdoor Courtyard"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              aria-invalid={Boolean(formErrors.location)}
              className="field-input w-full rounded-xl border px-3.5 py-2.5 text-sm transition focus:outline-none"
            />
            {formErrors.location && (
              <p className="mt-1 text-xs font-medium text-[var(--danger)]" role="alert">
                {formErrors.location}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end pt-2">
          <button
            type="submit"
            disabled={isLoading}
            style={{
              backgroundColor: 'var(--btn-primary-bg)',
              color: 'var(--btn-primary-text)',
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-card)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {isLoading ? 'Running Agent Trio...' : 'Generate Event Plan'}
          </button>
        </div>
      </form>
    </section>
  );
};
