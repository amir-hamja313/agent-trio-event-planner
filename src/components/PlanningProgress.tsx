import React from 'react';
import {
  BrainCircuit,
  CheckCircle2,
  Hammer,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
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
    icon: React.ComponentType<{ className?: string }>;
    colorVar: string;
    softVar: string;
    borderVar: string;
  }
> = {
  mastermind: {
    name: 'Mastermind',
    icon: BrainCircuit,
    colorVar: 'var(--accent)',
    softVar: 'var(--accent-soft)',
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
    name: 'Deterministic Validator',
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
              Orchestrating The Agent Trio
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Executing Mastermind → Workhorse → Deterministic Checks → Devil&apos;s Advocate (with up to 1 revision cycle if needed).
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
              <BrainCircuit className="h-4 w-4" aria-hidden="true" />
              1. Mastermind
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Decomposing requirements, owners, priorities & dependencies
            </p>
          </div>
          <div className="rounded-xl border border-[var(--success-border)] bg-[var(--success-soft)] p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--success)]">
              <Hammer className="h-4 w-4" aria-hidden="true" />
              2. Workhorse
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Building timeline, INR budget allocation & checklist
            </p>
          </div>
          <div className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-soft)] p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--warning)]">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              3. Devil&apos;s Advocate
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Auditing conflicts, overruns & event-specific risks
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (!trace || trace.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="agent-activity-heading"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 print-break-inside-avoid"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="agent-activity-heading"
            className="text-base font-semibold text-[var(--text-primary)]"
          >
            Agent Activity Trace
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Explicit JSON handoffs across each agent and deterministic check
          </p>
        </div>
        <div className="flex items-center gap-2">
          {revisionPerformed && (
            <span className="rounded-full border border-[var(--warning-border)] bg-[var(--warning-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--warning)]">
              1 Revision Cycle Executed
            </span>
          )}
          {typeof durationMs === 'number' && (
            <span className="font-mono-num rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
              {(durationMs / 1000).toFixed(1)}s total
            </span>
          )}
        </div>
      </div>

      <ol className="space-y-2.5">
        {trace.map((step, idx) => {
          const meta = AGENT_META[step.agent];
          const Icon = meta.icon;
          return (
            <li
              key={`${step.agent}-${idx}`}
              className="flex flex-col gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <span
                  style={{
                    color: meta.colorVar,
                    backgroundColor: meta.softVar,
                    borderColor: meta.borderVar,
                  }}
                  className="mt-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold"
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {meta.name}
                </span>
                <div>
                  <div className="text-sm font-medium text-[var(--text-primary)]">
                    {step.phase}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {step.summary}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                  {step.durationMs}ms
                </span>
                {step.status === 'completed' ? (
                  <CheckCircle2
                    className="h-4 w-4 text-[var(--success)]"
                    aria-label="Completed"
                  />
                ) : (
                  <AlertTriangle
                    className="h-4 w-4 text-[var(--warning)]"
                    aria-label={step.status}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
};
