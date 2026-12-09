import React from 'react';
import { IndianRupee } from 'lucide-react';
import type { BudgetItem, DeterministicValidationResult } from '../types/plan';

interface BudgetBreakdownProps {
  budget: BudgetItem[];
  totalBudget: number;
  validation: DeterministicValidationResult;
  contingencyNotes?: string;
}

const BAR_COLORS = [
  'bg-indigo-600',
  'bg-emerald-600',
  'bg-amber-500',
  'bg-sky-600',
  'bg-violet-600',
  'bg-rose-500',
  'bg-teal-600',
  'bg-slate-500',
];

export const BudgetBreakdown: React.FC<BudgetBreakdownProps> = ({
  budget,
  totalBudget,
  validation,
  contingencyNotes,
}) => {
  const { allocatedTotal, budgetRemaining, percentageSum } = validation.metrics;
  const isOverBudget = allocatedTotal > totalBudget;

  return (
    <section
      aria-labelledby="budget-heading"
      className="rounded-2xl border border-[#E5E4DF] bg-white p-6 shadow-xs print-break-inside-avoid"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <IndianRupee className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <h2
              id="budget-heading"
              className="text-lg font-semibold text-[#141517]"
            >
              INR Budget Breakdown
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#5A5D65]">
            Category-wise allocation verified against your ₹
            {totalBudget.toLocaleString('en-IN')} ceiling
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] px-3 py-1.5 text-right">
            <div className="text-[11px] font-medium text-[#5A5D65]">Allocated</div>
            <div
              className={`font-mono-num text-sm font-bold ${
                isOverBudget ? 'text-red-600' : 'text-[#141517]'
              }`}
            >
              ₹{allocatedTotal.toLocaleString('en-IN')} ({percentageSum}%)
            </div>
          </div>
          <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] px-3 py-1.5 text-right">
            <div className="text-[11px] font-medium text-[#5A5D65]">
              {budgetRemaining >= 0 ? 'Unallocated' : 'Overrun'}
            </div>
            <div
              className={`font-mono-num text-sm font-bold ${
                budgetRemaining < 0 ? 'text-red-600' : 'text-emerald-700'
              }`}
            >
              ₹{Math.abs(budgetRemaining).toLocaleString('en-IN')}
            </div>
          </div>
        </div>
      </div>

      {/* Stacked Allocation Bar */}
      <div
        className="mb-5 flex h-3.5 w-full overflow-hidden rounded-full bg-[#EFECE6]"
        role="img"
        aria-label="Visual budget allocation bar"
      >
        {budget.map((item, idx) => (
          <div
            key={`${item.category}-${idx}`}
            style={{ width: `${Math.max(item.percentage, 1)}%` }}
            title={`${item.category}: ₹${item.amount.toLocaleString('en-IN')} (${item.percentage}%)`}
            className={`${BAR_COLORS[idx % BAR_COLORS.length]} transition-all`}
          />
        ))}
      </div>

      {/* Category List */}
      <div className="space-y-3">
        {budget.map((item, idx) => (
          <div
            key={`${item.category}-${idx}`}
            className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6]/60 p-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold text-[#141517]">
                  {item.category}
                </span>
              </div>

              <div className="font-mono-num flex items-center gap-2 text-sm">
                <span className="font-bold text-[#141517]">
                  ₹{item.amount.toLocaleString('en-IN')}
                </span>
                <span className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-[#5A5D65] ring-1 ring-[#E5E4DF]">
                  {item.percentage}%
                </span>
              </div>
            </div>

            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE6]">
              <div
                style={{ width: `${Math.min(item.percentage, 100)}%` }}
                className={`h-full rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
              />
            </div>

            {item.notes && (
              <p className="mt-1.5 text-xs text-[#5A5D65]">{item.notes}</p>
            )}
          </div>
        ))}
      </div>

      {contingencyNotes && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs text-emerald-900">
          <span className="font-semibold">Contingency Guidance:</span>{' '}
          {contingencyNotes}
        </div>
      )}
    </section>
  );
};
