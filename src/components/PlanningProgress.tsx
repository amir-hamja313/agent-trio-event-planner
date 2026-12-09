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

const AGENT_META = {
  mastermind: {
    name: 'Mastermind',
    role: 'Event Architect',
    icon: BrainCircuit,
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  workhorse: {
    name: 'Workhorse',
    role: 'Operations Planner',
    icon: Hammer,
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  validator: {
    name: 'Deterministic Validator',
    role: 'Code-Level Checks',
    icon: ShieldCheck,
    badge: 'bg-slate-100 text-slate-800 border-slate-200',
  },
  devil: {
    name: "Devil's Advocate",
    role: 'Critical Auditor',
    icon: ShieldAlert,
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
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
        className="no-print rounded-2xl border border-indigo-200 bg-white p-6 shadow-xs"
      >
        <div className="flex items-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-[#141517]">
              Orchestrating The Agent Trio
            </h2>
            <p className="text-sm text-[#5A5D65]">
              Executing Mastermind → Workhorse → Deterministic Checks → Devil&apos;s Advocate (with up to 1 revision cycle if needed).
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800">
              <BrainCircuit className="h-4 w-4" />
              1. Mastermind
            </div>
            <p className="mt-1 text-xs text-[#5A5D65]">
              Decomposing requirements, owners, priorities & dependencies
            </p>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
              <Hammer className="h-4 w-4" />
              2. Workhorse
            </div>
            <p className="mt-1 text-xs text-[#5A5D65]">
              Building timeline, INR budget allocation & checklist
            </p>
          </div>
          <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
              <ShieldAlert className="h-4 w-4" />
              3. Devil&apos;s Advocate
            </div>
            <p className="mt-1 text-xs text-[#5A5D65]">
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
      className="rounded-2xl border border-[#E5E4DF] bg-white p-5 shadow-xs print-break-inside-avoid"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="agent-activity-heading"
            className="text-base font-semibold text-[#141517]"
          >
            Agent Activity Trace
          </h2>
          <p className="text-xs text-[#5A5D65]">
            Explicit JSON handoffs across each agent and deterministic check
          </p>
        </div>
        <div className="flex items-center gap-2">
          {revisionPerformed && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
              1 Revision Cycle Executed
            </span>
          )}
          {typeof durationMs === 'number' && (
            <span className="font-mono-num rounded-full border border-[#E5E4DF] bg-[#F8F7F4] px-2.5 py-0.5 text-xs font-medium text-[#5A5D65]">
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
              className="flex flex-col gap-2 rounded-xl border border-[#EFECE6] bg-[#FAF9F6] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold ${meta.badge}`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {meta.name}
                </span>
                <div>
                  <div className="text-sm font-medium text-[#141517]">
                    {step.phase}
                  </div>
                  <div className="text-xs text-[#5A5D65]">{step.summary}</div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <span className="font-mono-num text-xs text-[#5A5D65]">
                  {step.durationMs}ms
                </span>
                {step.status === 'completed' ? (
                  <CheckCircle2
                    className="h-4 w-4 text-emerald-600"
                    aria-label="Completed"
                  />
                ) : (
                  <AlertTriangle
                    className="h-4 w-4 text-amber-600"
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
