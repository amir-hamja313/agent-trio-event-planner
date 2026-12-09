import React from 'react';
import { AlertTriangle, Clock, Layers } from 'lucide-react';
import type { ScheduleItem, ValidationIssue } from '../types/plan';

interface ScheduleTableProps {
  schedule: ScheduleItem[];
  eventDate?: string;
  validationErrors?: ValidationIssue[];
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatDuration(start: string, end: string, startDay: number, endDay: number): string {
  const mins = endDay * 1440 + toMinutes(end) - (startDay * 1440 + toMinutes(start));
  if (mins <= 0) return 'Check times';
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs === 0) return `${rem}m`;
  if (rem === 0) return `${hrs}h`;
  return `${hrs}h ${rem}m`;
}

function formatDayBadge(offset: number, eventDate?: string): string {
  if (offset <= 0) return '';
  if (eventDate) {
    const [y, m, d] = eventDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + offset));
    const iso = dt.toISOString().slice(0, 10);
    return offset === 1 ? `Next Day (${iso})` : `Day ${offset + 1} (${iso})`;
  }
  return offset === 1 ? 'Next Day' : `Day ${offset + 1}`;
}

export const ScheduleTable: React.FC<ScheduleTableProps> = ({
  schedule,
  eventDate,
  validationErrors = [],
}) => {
  const conflictIndices = new Set<number>();
  for (const err of validationErrors) {
    const match = err.field.match(/^schedule\[(\d+)\]$/);
    if (match) {
      conflictIndices.add(Number(match[1]));
    }
  }

  const ordered = schedule
    .map((item, originalIndex) => {
      const startDay = item.startDayOffset ?? 0;
      const endDay = item.endDayOffset ?? startDay;
      const absStart = startDay * 1440 + toMinutes(item.start);
      return { item, originalIndex, startDay, endDay, absStart };
    })
    .sort((a, b) => a.absStart - b.absStart || a.originalIndex - b.originalIndex);

  return (
    <section
      aria-labelledby="schedule-heading"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 print-break-inside-avoid"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--success)]" aria-hidden="true" />
            <h2
              id="schedule-heading"
              className="text-lg font-semibold text-[var(--text-primary)]"
            >
              Schedule
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Step-by-step timeline for your event in chronological order
          </p>
        </div>
        <span className="font-mono-num rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
          {schedule.length} {schedule.length === 1 ? 'activity' : 'activities'}
        </span>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-labelledby="schedule-heading"
        className="schedule-table-wrapper rounded-xl border border-[var(--border-subtle)]"
      >
        <table className="schedule-responsive-table w-full border-collapse text-left text-sm">
          <thead className="bg-[var(--bg-elevated)] text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
            <tr>
              <th scope="col" className="border-b border-[var(--border-subtle)] px-4 py-3">
                Time
              </th>
              <th scope="col" className="border-b border-[var(--border-subtle)] px-4 py-3">
                Duration
              </th>
              <th scope="col" className="border-b border-[var(--border-subtle)] px-4 py-3">
                Activity
              </th>
              <th scope="col" className="border-b border-[var(--border-subtle)] px-4 py-3">
                In Charge
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {ordered.map(({ item, originalIndex, startDay, endDay }) => {
              const hasConflict = conflictIndices.has(originalIndex);
              const dayLabel =
                endDay > 0
                  ? formatDayBadge(endDay, eventDate)
                  : startDay > 0
                    ? formatDayBadge(startDay, eventDate)
                    : '';
              const duration = formatDuration(item.start, item.end, startDay, endDay);

              return (
                <tr
                  key={`${item.start}-${startDay}-${originalIndex}`}
                  style={
                    hasConflict
                      ? { backgroundColor: 'var(--danger-soft)' }
                      : undefined
                  }
                  className="transition-colors hover:bg-[var(--bg-elevated)]"
                >
                  <td
                    data-label="Time"
                    className="font-mono-num whitespace-nowrap px-4 py-3 font-medium text-[var(--text-primary)]"
                  >
                    <div>
                      {startDay > 0 ? `Day ${startDay + 1} · ` : ''}
                      {item.start} – {item.end}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {dayLabel && (
                        <span className="inline-block rounded-md border border-[var(--warning-border)] bg-[var(--warning-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--warning)]">
                          {dayLabel}
                        </span>
                      )}
                      {item.parallel && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                          <Layers className="h-3 w-3" aria-hidden="true" />
                          Same Time
                        </span>
                      )}
                    </div>
                  </td>

                  <td
                    data-label="Duration"
                    className="font-mono-num whitespace-nowrap px-4 py-3 text-xs text-[var(--text-secondary)]"
                  >
                    {duration}
                  </td>

                  <td
                    data-label="Activity"
                    className="px-4 py-3 font-medium text-[var(--text-primary)]"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{item.activity}</span>
                      {hasConflict && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[var(--danger-border)] bg-[var(--danger-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--danger)]">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          Timing Conflict
                        </span>
                      )}
                    </div>
                    {item.notes && (
                      <p className="mt-1 text-xs font-normal text-[var(--text-secondary)]">
                        {item.notes}
                      </p>
                    )}
                  </td>

                  <td data-label="In Charge" className="px-4 py-3 text-[var(--text-secondary)]">
                    <span className="inline-block rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-medium text-[var(--text-primary)]">
                      {item.owner}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
