import React from 'react';
import { Calendar, IndianRupee, MapPin, Users } from 'lucide-react';
import type { MastermindOutput, PlanningInput } from '../types/plan';

interface PlanSummaryProps {
  input: PlanningInput;
  mastermind: MastermindOutput;
  assumptions: string[];
}

export const PlanSummary: React.FC<PlanSummaryProps> = ({
  input,
  mastermind,
  assumptions,
}) => {
  return (
    <section
      aria-labelledby="plan-summary-heading"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 print-break-inside-avoid"
    >
      <div className="border-b border-[var(--border-subtle)] pb-5">
        <span className="text-xs font-semibold tracking-wider text-[var(--accent)] uppercase">
          Event Overview
        </span>
        <h2
          id="plan-summary-heading"
          className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--text-primary)]"
        >
          {input.eventType}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          {mastermind.eventSummary}
        </p>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            Date
          </div>
          <div className="font-mono-num mt-1 text-sm font-semibold text-[var(--text-primary)]">
            {input.date}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <IndianRupee className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
            Total Budget
          </div>
          <div className="font-mono-num mt-1 text-sm font-semibold text-[var(--text-primary)]">
            ₹{input.budget.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <Users className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            Guests
          </div>
          <div className="font-mono-num mt-1 text-sm font-semibold text-[var(--text-primary)]">
            {input.guests.toLocaleString('en-IN')} people
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <MapPin className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
            Location
          </div>
          <div className="mt-1 truncate text-sm font-semibold text-[var(--text-primary)]">
            {input.location || 'To be decided'}
            {input.preferredStartTime ? ` · ${input.preferredStartTime}` : ''}
          </div>
        </div>
      </div>

      {assumptions.length > 0 && (
        <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
          <h3 className="text-xs font-semibold text-[var(--text-primary)]">
            Key Planning Notes
          </h3>
          <ul className="mt-1.5 list-inside list-disc space-y-1 text-xs text-[var(--text-secondary)]">
            {assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
