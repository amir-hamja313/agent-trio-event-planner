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
      className="mindly-card print-break-inside-avoid"
    >
      <div className="border-b border-[var(--border-subtle)] pb-5">
        <span className="mindly-chip border-[var(--accent-border)] bg-[var(--color-blue-tint)] text-[var(--color-primary)]">
          Event Overview
        </span>
        <h2
          id="plan-summary-heading"
          className="mt-3 text-[24px] font-bold tracking-tight text-[var(--text-primary)] sm:text-[28px]"
        >
          {input.eventType}
        </h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
          {mastermind.eventSummary}
        </p>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[20px] bg-[var(--bg-elevated)] p-4">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
            <Calendar className="h-3.5 w-3.5 text-[var(--color-primary)]" strokeWidth={1.85} aria-hidden="true" />
            Date
          </div>
          <div className="font-mono-num mt-1 text-[15px] font-semibold text-[var(--text-primary)]">
            {input.date}
          </div>
        </div>

        <div className="rounded-[20px] bg-[var(--bg-elevated)] p-4">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
            <IndianRupee className="h-3.5 w-3.5 text-[var(--success)]" strokeWidth={1.85} aria-hidden="true" />
            Total Budget
          </div>
          <div className="font-mono-num mt-1 text-[15px] font-semibold text-[var(--text-primary)]">
            ₹{input.budget.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="rounded-[20px] bg-[var(--bg-elevated)] p-4">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
            <Users className="h-3.5 w-3.5 text-[var(--color-primary)]" strokeWidth={1.85} aria-hidden="true" />
            Guests
          </div>
          <div className="font-mono-num mt-1 text-[15px] font-semibold text-[var(--text-primary)]">
            {input.guests.toLocaleString('en-IN')} people
          </div>
        </div>

        <div className="rounded-[20px] bg-[var(--bg-elevated)] p-4">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
            <MapPin className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.85} aria-hidden="true" />
            Location
          </div>
          <div className="mt-1 truncate text-[15px] font-semibold text-[var(--text-primary)]">
            {input.location || 'To be decided'}
            {input.preferredStartTime ? ` · ${input.preferredStartTime}` : ''}
          </div>
        </div>
      </div>

      {assumptions.length > 0 && (
        <div className="mt-5 rounded-[20px] bg-[var(--bg-elevated)] p-4">
          <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
            Key Planning Notes
          </h3>
          <ul className="mt-2 list-inside list-disc space-y-1 text-[13px] text-[var(--text-secondary)]">
            {assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
