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
      className="rounded-2xl border border-[#E5E4DF] bg-white p-6 shadow-xs print-break-inside-avoid"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <h2
              id="checklist-heading"
              className="text-lg font-semibold text-[#141517]"
            >
              Actionable Checklist
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#5A5D65]">
            Pre-event & event-day execution tasks (saved automatically in browser)
          </p>
        </div>

        <div className="font-mono-num text-xs font-semibold text-[#141517]">
          {completedCount}/{checklist.length} done ({pct}%)
        </div>
      </div>

      <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-[#EFECE6]">
        <div
          style={{ width: `${pct}%` }}
          className="h-full rounded-full bg-indigo-600 transition-all duration-300"
        />
      </div>

      <ul className="space-y-2">
        {checklist.map((item, idx) => {
          const isChecked = completedSet.has(idx);
          return (
            <li key={`${item.task}-${idx}`}>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                  isChecked
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-[#EFECE6] bg-white hover:border-[#D8D6CF] hover:bg-[#FAF9F6]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggle(idx)}
                  className="mt-0.5 h-4 w-4 rounded border-[#D8D6CF] text-indigo-600 focus:ring-indigo-600"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-sm font-medium ${
                        isChecked
                          ? 'text-[#5A5D65] line-through'
                          : 'text-[#141517]'
                      }`}
                    >
                      {item.task}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                        item.priority === 'high'
                          ? 'bg-red-50 text-red-700'
                          : item.priority === 'medium'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.priority}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[#5A5D65]">
                    <span>Owner: {item.owner}</span>
                    <span className="font-mono-num">Due: {item.deadline}</span>
                    {item.category && (
                      <span className="rounded bg-[#F8F7F4] px-1.5 py-0.5 text-[11px] text-[#5A5D65]">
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
