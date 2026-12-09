import React from 'react';
import { CheckSquare } from 'lucide-react';
import type { ChecklistItem } from '../types/plan';

interface ChecklistProps {
  checklist: ChecklistItem[];
  completedIndices: number[];
  onToggle: (index: number) => void;
}

export const Checklist: React.FC<ChecklistProps> = ({
  checklist,
  completedIndices,
  onToggle,
}) => {
  const completedSet = new Set(completedIndices);
  const completedCount = checklist.filter((_, idx) => completedSet.has(idx)).length;
  const pct =
    checklist.length > 0
      ? Math.round((completedCount / checklist.length) * 100)
      : 0;

  return (
    <section
      aria-labelledby="checklist-heading"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 print-break-inside-avoid"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <h2
              id="checklist-heading"
              className="text-lg font-semibold text-[var(--text-primary)]"
            >
              Actionable Checklist
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Pre-event & event-day execution tasks (saved automatically in browser)
          </p>
        </div>

        <div className="font-mono-num text-xs font-semibold text-[var(--text-primary)]">
          {completedCount}/{checklist.length} done ({pct}%)
        </div>
      </div>

      <div className="mb-4 h-2 w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
        <div
          style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
          className="h-full rounded-full transition-all duration-300"
        />
      </div>

      <ul className="space-y-2">
        {checklist.map((item, idx) => {
          const isChecked = completedSet.has(idx);
          const priorityStyle =
            item.priority === 'high'
              ? {
                  color: 'var(--danger)',
                  backgroundColor: 'var(--danger-soft)',
                  borderColor: 'var(--danger-border)',
                }
              : item.priority === 'medium'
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
            <li key={`${item.task}-${idx}`}>
              <label
                style={
                  isChecked
                    ? {
                        borderColor: 'var(--success-border)',
                        backgroundColor: 'var(--success-soft)',
                      }
                    : undefined
                }
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                  isChecked
                    ? ''
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent-border)]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggle(idx)}
                  className="mt-0.5 h-4 w-4 rounded border-[var(--border-input)] accent-[var(--accent)] focus:ring-[var(--accent)]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-sm font-medium ${
                        isChecked
                          ? 'text-[var(--text-secondary)] line-through'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {item.task}
                    </span>
                    <span
                      style={priorityStyle}
                      className="rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase"
                    >
                      {item.priority}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                    <span>Owner: {item.owner}</span>
                    <span className="font-mono-num">Due: {item.deadline}</span>
                    {item.category && (
                      <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)]">
                        {item.category}
                      </span>
                    )}
                  </div>
                </div>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
