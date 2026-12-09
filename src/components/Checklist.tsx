import React from 'react';
import { CheckSquare } from 'lucide-react';
import type { ChecklistItem } from '../types/plan';

interface ChecklistProps {
  checklist: ChecklistItem[];
  eventDate?: string;
  completedIndices: number[];
  onToggle: (index: number) => void;
}

type ChecklistPhase = 'before' | 'day' | 'after';

function classifyTaskPhase(item: ChecklistItem, eventDate?: string): ChecklistPhase {
  if (/clean|wrap|post-event|follow-up|feedback|thank|teardown/i.test(item.task)) {
    if (!eventDate || item.deadline >= eventDate) {
      return 'after';
    }
  }
  if (eventDate && item.deadline === eventDate) {
    return 'day';
  }
  if (eventDate && item.deadline > eventDate) {
    return 'after';
  }
  return 'before';
}

const PHASE_LABELS: Array<{ key: ChecklistPhase; title: string }> = [
  { key: 'before', title: 'Before the Event' },
  { key: 'day', title: 'Event Day' },
  { key: 'after', title: 'After the Event' },
];

export const Checklist: React.FC<ChecklistProps> = ({
  checklist,
  eventDate,
  completedIndices,
  onToggle,
}) => {
  const completedSet = new Set(completedIndices);
  const completedCount = checklist.filter((_, idx) => completedSet.has(idx)).length;
  const pct =
    checklist.length > 0
      ? Math.round((completedCount / checklist.length) * 100)
      : 0;

  const grouped: Record<
    ChecklistPhase,
    Array<{ item: ChecklistItem; originalIndex: number }>
  > = {
    before: [],
    day: [],
    after: [],
  };

  checklist.forEach((item, originalIndex) => {
    const phase = classifyTaskPhase(item, eventDate);
    grouped[phase].push({ item, originalIndex });
  });

  return (
    <section
      aria-labelledby="checklist-heading"
      className="mindly-card print-break-inside-avoid"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.85} aria-hidden="true" />
            <h2
              id="checklist-heading"
              className="text-[18px] font-semibold text-[var(--text-primary)]"
            >
              Action Checklist
            </h2>
          </div>
          <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
            Check off tasks as you prepare (progress saves automatically)
          </p>
        </div>

        <div className="mindly-chip font-mono-num">
          {completedCount}/{checklist.length} done ({pct}%)
        </div>
      </div>

      <div className="mb-5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
        <div
          style={{ width: `${pct}%`, backgroundColor: 'var(--color-primary)' }}
          className="h-full rounded-full transition-all duration-300"
        />
      </div>

      <div className="space-y-5">
        {PHASE_LABELS.map(({ key, title }) => {
          const items = grouped[key];
          if (items.length === 0) return null;

          return (
            <div key={key} className="space-y-2.5">
              <h3 className="text-[13px] font-semibold text-[var(--text-secondary)]">
                {title} ({items.length})
              </h3>
              <ul className="space-y-2.5">
                {items.map(({ item, originalIndex }) => {
                  const isChecked = completedSet.has(originalIndex);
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
                    <li key={`${item.task}-${originalIndex}`}>
                      <label
                        style={
                          isChecked
                            ? {
                                borderColor: 'var(--success-border)',
                                backgroundColor: 'var(--success-soft)',
                              }
                            : undefined
                        }
                        className={`flex cursor-pointer items-start gap-3 rounded-[20px] border p-4 transition ${
                          isChecked
                            ? ''
                            : 'border-transparent bg-[var(--bg-elevated)] hover:border-[var(--accent-border)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => onToggle(originalIndex)}
                          className="mt-0.5 h-4.5 w-4.5 rounded border-[var(--border-input)] accent-[#438BEF] focus:ring-[#438BEF]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`text-[14px] font-medium ${
                                isChecked
                                  ? 'text-[var(--text-secondary)] line-through'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {item.task}
                            </span>
                            <span
                              style={priorityStyle}
                              className="mindly-chip !min-h-[26px] !px-2.5 !text-[11px]"
                            >
                              {item.priority === 'high' ? 'Important' : item.priority}
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12px] text-[var(--text-secondary)]">
                            <span>Assigned to: {item.owner}</span>
                            <span className="font-mono-num">By {item.deadline}</span>
                          </div>
                        </div>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
};
