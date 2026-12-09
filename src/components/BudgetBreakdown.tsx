import React from 'react';
import { IndianRupee } from 'lucide-react';
import type { BudgetItem, DeterministicValidationResult } from '../types/plan';

interface BudgetBreakdownProps {
  budget: BudgetItem[];
  totalBudget: number;
  validation: DeterministicValidationResult;
  contingencyNotes?: string;
}

const CHART_COLORS = [
  '#8B7CFF',
  '#35C98A',
  '#F4B84A',
  '#38BDF8',
  '#F16C75',
  '#A78BFA',
  '#2DD4BF',
  '#94A3B8',
];

function formatInr(value: unknown): string {
  return typeof value === 'number' && Number.isFinite(value)
    ? value.toLocaleString('en-IN')
    : '—';
}

function isFiniteNum(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export const BudgetBreakdown: React.FC<BudgetBreakdownProps> = ({
  budget,
  totalBudget,
  validation,
  contingencyNotes,
}) => {
  const metrics = validation?.metrics;
  const allocatedTotal = isFiniteNum(metrics?.allocatedTotal)
    ? metrics.allocatedTotal
    : 0;
  const budgetRemaining = isFiniteNum(metrics?.budgetRemaining)
    ? metrics.budgetRemaining
    : totalBudget - allocatedTotal;
  const percentageSum = isFiniteNum(metrics?.percentageSum)
    ? metrics.percentageSum
    : 0;
  const budgetPerGuest = isFiniteNum(metrics?.budgetPerGuest)
    ? metrics.budgetPerGuest
    : null;
  const cateringPerGuest = isFiniteNum(metrics?.cateringPerGuest)
    ? metrics.cateringPerGuest
    : null;
  const isOverBudget = allocatedTotal > totalBudget;

  return (
    <section
      aria-labelledby="budget-heading"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 print-break-inside-avoid"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <IndianRupee className="h-4 w-4 text-[var(--success)]" aria-hidden="true" />
            <h2
              id="budget-heading"
              className="text-lg font-semibold text-[var(--text-primary)]"
            >
              INR Budget Breakdown
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Category-wise allocation verified against your ₹
            {totalBudget.toLocaleString('en-IN')} ceiling
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-right">
            <div className="text-[11px] font-medium text-[var(--text-secondary)]">
              Allocated
            </div>
            <div
              style={{
                color: isOverBudget ? 'var(--danger)' : 'var(--text-primary)',
              }}
              className="font-mono-num text-sm font-bold"
            >
              ₹{allocatedTotal.toLocaleString('en-IN')} ({percentageSum}%)
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-right">
            <div className="text-[11px] font-medium text-[var(--text-secondary)]">
              {budgetRemaining >= 0 ? 'Unallocated' : 'Overrun'}
            </div>
            <div
              style={{
                color:
                  budgetRemaining < 0 ? 'var(--danger)' : 'var(--success)',
              }}
              className="font-mono-num text-sm font-bold"
            >
              ₹{Math.abs(budgetRemaining).toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-right">
            <div className="text-[11px] font-medium text-[var(--text-secondary)]">
              Per Guest
            </div>
            <div className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
              {budgetPerGuest !== null ? `₹${formatInr(budgetPerGuest)}` : '—'}
              {cateringPerGuest !== null && (
                <span className="ml-1 text-[11px] font-normal text-[var(--text-secondary)]">
                  (Food: ₹{formatInr(cateringPerGuest)})
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Stacked Allocation Bar */}
      <div
        className="mb-5 flex h-3.5 w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
        role="img"
        aria-label="Visual budget allocation bar"
      >
        {budget.map((item, idx) => (
          <div
            key={`${item.category}-${idx}`}
            style={{
              width: `${Math.max(item.percentage, 1)}%`,
              backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
            }}
            title={`${item.category}: ₹${item.amount.toLocaleString('en-IN')} (${item.percentage}%)`}
            className="transition-all"
          />
        ))}
      </div>

      {/* Category List */}
      <div className="space-y-3">
        {budget.map((item, idx) => {
          const color = CHART_COLORS[idx % CHART_COLORS.length];
          return (
            <div
              key={`${item.category}-${idx}`}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    style={{ backgroundColor: color }}
                    className="h-2.5 w-2.5 rounded-full"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {item.category}
                  </span>
                </div>

                <div className="font-mono-num flex items-center gap-2 text-sm">
                  <span className="font-bold text-[var(--text-primary)]">
                    ₹{item.amount.toLocaleString('en-IN')}
                  </span>
                  <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                    {item.percentage}%
                  </span>
                </div>
              </div>

              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-card)]">
                <div
                  style={{
                    width: `${Math.min(item.percentage, 100)}%`,
                    backgroundColor: color,
                  }}
                  className="h-full rounded-full"
                />
              </div>

              {item.notes && (
                <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                  {item.notes}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {contingencyNotes && (
        <div className="mt-4 rounded-xl border border-[var(--success-border)] bg-[var(--success-soft)] p-3 text-xs text-[var(--text-primary)]">
          <span className="font-semibold text-[var(--success)]">
            Contingency Guidance:
          </span>{' '}
          {contingencyNotes}
        </div>
      )}
    </section>
  );
};
