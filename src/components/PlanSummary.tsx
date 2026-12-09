import React from 'react';
import { BrainCircuit, Calendar, IndianRupee, MapPin, Users } from 'lucide-react';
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
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent)]">
            <BrainCircuit className="h-3.5 w-3.5" aria-hidden="true" />
            Mastermind Blueprint
          </div>
          <h2
            id="plan-summary-heading"
            className="mt-2 text-2xl font-bold tracking-tight text-[var(--text-primary)]"
          >
            {input.eventType}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            {mastermind.eventSummary}
          </p>
        </div>

        <div className="font-mono-num rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-secondary)]">
          Plan ID: {mastermind.planId.slice(0, 8)}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            Event Date
          </div>
          <div className="font-mono-num mt-1 text-sm font-semibold text-[var(--text-primary)]">
            {input.date}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <IndianRupee className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
            Total Budget
          </div>
          <div className="font-mono-num mt-1 text-sm font-semibold text-[var(--text-primary)]">
            ₹{input.budget.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <Users className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            Guest Count
          </div>
          <div className="font-mono-num mt-1 text-sm font-semibold text-[var(--text-primary)]">
            {input.guests.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <MapPin className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
            Location / Start
          </div>
          <div className="mt-1 truncate text-sm font-semibold text-[var(--text-primary)]">
            {input.location || 'Flexible'}{' '}
            {input.preferredStartTime ? `(${input.preferredStartTime})` : ''}
          </div>
        </div>
      </div>

      {/* Mastermind Task Decomposition */}
      <div className="mt-6">
        <h3 className="text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
          Mastermind Task Breakdown & Dependencies
        </h3>
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {mastermind.tasks.map((task) => {
            const priorityStyle =
              task.priority === 'high'
                ? {
                    color: 'var(--danger)',
                    backgroundColor: 'var(--danger-soft)',
                    borderColor: 'var(--danger-border)',
                  }
                : task.priority === 'medium'
                  ? {
                      color: 'var(--warning)',
                      backgroundColor: 'var(--warning-soft)',
                      borderColor: 'var(--warning-border)',
                    }
                  : {
                      color: 'var(--text-secondary)',
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-subtle)',
                    };
            return (
              <div
                key={task.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-xs font-semibold text-[var(--accent)]">
                    #{task.id}
                  </span>
                  <span
                    style={priorityStyle}
                    className="rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase"
                  >
                    {task.priority}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-[var(--text-primary)]">
                  {task.description}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                  <span>Owner: {task.owner}</span>
                  {task.dependencies.length > 0 && (
                    <span className="font-mono-num">
                      Deps: {task.dependencies.join(', ')}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {assumptions.length > 0 && (
        <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
          <h3 className="text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
            Planning Assumptions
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
