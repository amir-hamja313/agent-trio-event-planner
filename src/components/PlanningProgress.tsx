import React from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  Hammer,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { AgentTraceStep } from '../types/plan';

interface PlanningProgressProps {
  isLoading: boolean;
  trace?: AgentTraceStep[];
  durationMs?: number;
  revisionPerformed?: boolean;
}

const AGENT_META: Record<
  AgentTraceStep['agent'],
  {
    name: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    colorVar: string;
    softVar: string;
    borderVar: string;
  }
> = {
  mastermind: {
    name: 'Mastermind',
    icon: BrainCircuit,
    colorVar: 'var(--color-primary)',
    softVar: 'var(--color-blue-tint)',
    borderVar: 'var(--accent-border)',
  },
  workhorse: {
    name: 'Workhorse',
    icon: Hammer,
    colorVar: 'var(--success)',
    softVar: 'var(--success-soft)',
    borderVar: 'var(--success-border)',
  },
  validator: {
    name: 'Validation Checks',
    icon: ShieldCheck,
    colorVar: 'var(--text-primary)',
    softVar: 'var(--bg-card)',
    borderVar: 'var(--border-subtle)',
  },
  devil: {
    name: "Devil's Advocate",
    icon: ShieldAlert,
    colorVar: 'var(--warning)',
    softVar: 'var(--warning-soft)',
    borderVar: 'var(--warning-border)',
  },
};

export const PlanningProgress: React.FC<PlanningProgressProps> = ({
  isLoading,
  trace,
  durationMs,
  revisionPerformed,
}) => {
  if (isLoading) {
    return (
      <section
        role="status"
        aria-live="polite"
        className="no-print mindly-card border-[var(--accent-border)] bg-[var(--color-blue-tint)]"
      >
        <div className="flex items-center gap-3">
          <Loader2
            className="h-5 w-5 animate-spin text-[var(--color-primary)]"
            strokeWidth={1.85}
            aria-hidden="true"
          />
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Building your event plan…
            </h2>
            <p className="text-[14px] text-[var(--text-secondary)]">
              Drafting the schedule, splitting your budget, and checking for any conflicts.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <details className="no-print group mindly-card !p-0 overflow-hidden">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4 text-[14px] font-semibold text-[var(--text-primary)] select-none">
        <span>How this plan was reviewed</span>
        <div className="flex flex-wrap items-center gap-2">
          {revisionPerformed && (
            <span className="mindly-chip !min-h-[26px] !px-2.5 !text-[11px] border-[var(--warning-border)] bg-[var(--warning-soft)] text-[var(--warning)]">
              1 Revision Cycle Executed
            </span>
          )}
          {typeof durationMs === 'number' && (
            <span className="font-mono-num text-[12px] font-normal text-[var(--text-secondary)]">
              Prepared in {(durationMs / 1000).toFixed(1)}s
            </span>
          )}
          <ChevronDown
            className="h-4 w-4 text-[var(--text-secondary)] transition-transform group-open:rotate-180"
            strokeWidth={1.85}
            aria-hidden="true"
          />
        </div>
      </summary>

      <div className="space-y-5 border-t border-[var(--border-subtle)] px-5 py-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-[20px] bg-[var(--bg-elevated)] p-4">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--color-primary)]">
              <BrainCircuit className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              1. Mastermind (Strategist)
            </div>
            <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
              Understood your event goals, guest count, and priorities to map out what needs to happen.
            </p>
          </div>

          <div className="rounded-[20px] bg-[var(--bg-elevated)] p-4">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--success)]">
              <Hammer className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              2. Workhorse (Planner)
            </div>
            <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
              Built the day&apos;s schedule, split the INR budget across categories, and wrote your checklist.
            </p>
          </div>

          <div className="rounded-[20px] bg-[var(--bg-elevated)] p-4">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.85} aria-hidden="true" />
              3. Devil&apos;s Advocate (Reviewer)
            </div>
            <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
              Checked for tight budgets, overlapping times, and event-day risks before giving a final rating.
            </p>
          </div>
        </div>

        {trace && trace.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
              Execution Trace ({trace.length} steps)
            </h3>
            <ol className="space-y-2">
              {trace.map((step, idx) => {
                const meta = AGENT_META[step.agent];
                const Icon = meta.icon;
                return (
                  <li
                    key={`${step.agent}-${idx}`}
                    className="flex flex-col gap-2 rounded-[18px] bg-[var(--bg-elevated)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        style={{
                          color: meta.colorVar,
                          backgroundColor: meta.softVar,
                          borderColor: meta.borderVar,
                        }}
                        className="mindly-chip !min-h-[28px] shrink-0 !px-2.5 !text-[12px]"
                      >
                        <Icon className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                        {meta.name}
                      </span>
                      <div>
                        <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                          {step.phase}
                        </div>
                        <div className="text-[12px] text-[var(--text-secondary)]">
                          {step.summary}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <span className="font-mono-num text-[12px] text-[var(--text-secondary)]">
                        {step.durationMs}ms
                      </span>
                      {step.status === 'completed' ? (
                        <CheckCircle2
                          className="h-4 w-4 text-[var(--success)]"
                          strokeWidth={1.85}
                          aria-label="Completed"
                        />
                      ) : step.status === 'failed' ? (
                        <XCircle
                          className="h-4 w-4 text-[var(--danger)]"
                          strokeWidth={1.85}
                          aria-label="Failed"
                        />
                      ) : (
                        <AlertTriangle
                          className="h-4 w-4 text-[var(--warning)]"
                          strokeWidth={1.85}
                          aria-label="Warning"
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>
    </details>
  );
};
