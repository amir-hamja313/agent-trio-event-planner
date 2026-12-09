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
      className="rounded-2xl border border-[#E5E4DF] bg-white p-6 shadow-xs print-break-inside-avoid"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFECE6] pb-5">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
            <BrainCircuit className="h-3.5 w-3.5" aria-hidden="true" />
            Mastermind Blueprint
          </div>
          <h2
            id="plan-summary-heading"
            className="mt-2 text-2xl font-bold tracking-tight text-[#141517]"
          >
            {input.eventType}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#5A5D65]">
            {mastermind.eventSummary}
          </p>
        </div>

        <div className="font-mono-num rounded-xl border border-[#E5E4DF] bg-[#F8F7F4] px-3 py-2 text-xs text-[#5A5D65]">
          Plan ID: {mastermind.planId.slice(0, 8)}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#5A5D65]">
            <Calendar className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
            Event Date
          </div>
          <div className="font-mono-num mt-1 text-sm font-semibold text-[#141517]">
            {input.date}
          </div>
        </div>

        <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#5A5D65]">
            <IndianRupee className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            Total Budget
          </div>
          <div className="font-mono-num mt-1 text-sm font-semibold text-[#141517]">
            ₹{input.budget.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#5A5D65]">
            <Users className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
            Guest Count
          </div>
          <div className="font-mono-num mt-1 text-sm font-semibold text-[#141517]">
            {input.guests.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#5A5D65]">
            <MapPin className="h-3.5 w-3.5 text-[#5A5D65]" aria-hidden="true" />
            Location / Start
          </div>
          <div className="mt-1 truncate text-sm font-semibold text-[#141517]">
            {input.location || 'Flexible'}{' '}
            {input.preferredStartTime ? `(${input.preferredStartTime})` : ''}
          </div>
        </div>
      </div>

      {/* Mastermind Task Decomposition */}
      <div className="mt-6">
        <h3 className="text-xs font-semibold tracking-wider text-[#5A5D65] uppercase">
          Mastermind Task Breakdown & Dependencies
        </h3>
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {mastermind.tasks.map((task) => (
            <div
              key={task.id}
              className="rounded-xl border border-[#EFECE6] bg-white p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-xs font-semibold text-indigo-700">
                  #{task.id}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                    task.priority === 'high'
                      ? 'bg-red-50 text-red-700'
                      : task.priority === 'medium'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {task.priority}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-[#141517]">{task.description}</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A5D65]">
                <span>Owner: {task.owner}</span>
                {task.dependencies.length > 0 && (
                  <span className="font-mono-num">
                    Deps: {task.dependencies.join(', ')}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {assumptions.length > 0 && (
        <div className="mt-5 rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-3.5">
          <h3 className="text-xs font-semibold tracking-wider text-[#5A5D65] uppercase">
            Planning Assumptions
          </h3>
          <ul className="mt-1.5 list-inside list-disc space-y-1 text-xs text-[#5A5D65]">
            {assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
