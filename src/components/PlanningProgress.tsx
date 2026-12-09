import React from 'react';
import {
  BrainCircuit,
  ChevronDown,
  Hammer,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import type { AgentTraceStep } from '../types/plan';

interface PlanningProgressProps {
  isLoading: boolean;
  trace?: AgentTraceStep[];
  durationMs?: number;
  revisionPerformed?: boolean;
}

export const PlanningProgress: React.FC<PlanningProgressProps> = ({
  isLoading,
  trace,
  durationMs,
  revisionPerformed,
}) => {
  if (isLoading) {
    return (
      <section
        aria-live="polite"
        className="no-print rounded-2xl border border-[var(--accent-border)] bg-[var(--bg-card)] p-6"
      >
        <div className="flex items-center gap-3">
          <Loader2
            className="h-5 w-5 animate-spin text-[var(--accent)]"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Building your event plan…
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Drafting the schedule, splitting your budget, and checking for any conflicts.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <details className="no-print group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-6 py-4 text-sm font-semibold text-[var(--text-primary)] select-none">
        <span>How this plan was reviewed</span>
        <div className="flex items-center gap-2">
          {typeof durationMs === 'number' && (
            <span className="font-mono-num text-xs font-normal text-[var(--text-secondary)]">
              Prepared in {(durationMs / 1000).toFixed(1)}s
              {revisionPerformed ? ' · 1 automatic revision' : ''}
            </span>
          )}
          <ChevronDown
            className="h-4 w-4 text-[var(--text-secondary)] transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </div>
      </summary>

      <div className="space-y-4 border-t border-[var(--border-subtle)] px-6 py-5">
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          Three specialized AI reviewers worked together on your plan, backed by automated math and timing checks:
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
              <BrainCircuit className="h-4 w-4" aria-hidden="true" />
              1. Mastermind (Strategist)
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Understood your event goals, guest count, and priorities to map out what needs to happen.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--success)]">
              <Hammer className="h-4 w-4" aria-hidden="true" />
              2. Workhorse (Planner)
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Built the day&apos;s schedule, split the INR budget across categories, and wrote your checklist.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--warning)]">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              3. Devil&apos;s Advocate (Reviewer)
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Checked for tight budgets, overlapping times, and event-day risks before giving a final rating.
            </p>
          </div>
        </div>

        {trace && trace.length > 0 && (
          <div className="text-xs text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">
              Review steps completed:
            </span>{' '}
            {trace.map((step) => step.phase).join(' → ')}
          </div>
        )}
      </div>
    </details>
  );
};
