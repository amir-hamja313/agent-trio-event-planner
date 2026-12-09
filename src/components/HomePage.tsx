import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  IndianRupee,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import type { FinalReviewStatus } from '../types/plan';
import type { SavedEventRecord } from '../utils/storage';

interface HomePageProps {
  events: SavedEventRecord[];
  onNavigate: (path: string) => void;
  onDeleteEvent: (eventId: string) => void;
}

function getApprovalBadge(status: FinalReviewStatus) {
  if (status === 'approved') {
    return {
      label: 'Ready to use',
      style: {
        color: 'var(--success)',
        backgroundColor: 'var(--success-soft)',
        borderColor: 'var(--success-border)',
      },
    };
  }
  if (status === 'approved_with_warnings') {
    return {
      label: 'Ready with warnings',
      style: {
        color: 'var(--warning)',
        backgroundColor: 'var(--warning-soft)',
        borderColor: 'var(--warning-border)',
      },
    };
  }
  return {
    label: 'Needs attention',
    style: {
      color: 'var(--danger)',
      backgroundColor: 'var(--danger-soft)',
      borderColor: 'var(--danger-border)',
    },
  };
}

function formatCreatedAt(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const HomePage: React.FC<HomePageProps> = ({
  events,
  onNavigate,
  onDeleteEvent,
}) => {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const recentEvents = events.slice(0, 10);

  return (
    <div className="mx-auto max-w-3xl space-y-12 py-6 sm:py-12">
      {/* Centered Hero */}
      <section className="text-center">
        <h2 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          Your events, thoughtfully planned.
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
          Manage your plans or start something new.
        </p>

        <div className="mt-7 flex justify-center">
          <button
            type="button"
            onClick={() => onNavigate('/planner')}
            style={{
              backgroundColor: 'var(--btn-primary-bg)',
              color: 'var(--btn-primary-text)',
            }}
            className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-main)] focus-visible:outline-none"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create New Event
          </button>
        </div>
      </section>

      {/* Recent Events or Empty State */}
      <section aria-labelledby="recent-events-heading">
        {recentEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] px-6 py-12 text-center">
            <h3
              id="recent-events-heading"
              className="text-base font-semibold text-[var(--text-primary)]"
            >
              No events planned yet.
            </h3>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Your next event starts with a plan.
            </p>
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => onNavigate('/planner')}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-2 text-sm font-semibold text-[var(--accent)] transition hover:opacity-90"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create New Event
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3
                id="recent-events-heading"
                className="text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
              >
                Recent Events ({recentEvents.length})
              </h3>
            </div>

            <ul className="space-y-3">
              {recentEvents.map((event) => {
                const badge = getApprovalBadge(event.approvalStatus);
                const isConfirming = confirmingId === event.id;

                return (
                  <li
                    key={event.id}
                    className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] transition hover:border-[var(--accent-border)]"
                  >
                    <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/events/${event.id}`)}
                        className="min-w-0 flex-1 text-left focus-visible:outline-none"
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="truncate text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                            {event.title}
                          </span>
                          <span
                            style={badge.style}
                            className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                          >
                            {badge.label}
                          </span>
                        </div>

                        <div className="mt-1 text-xs text-[var(--text-secondary)]">
                          {event.eventType} · Created {formatCreatedAt(event.createdAt)}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                          <span className="font-mono-num inline-flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                            {event.eventDate}
                          </span>
                          <span className="font-mono-num inline-flex items-center gap-1.5">
                            <IndianRupee className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
                            ₹{event.budget.toLocaleString('en-IN')}
                          </span>
                          <span className="font-mono-num inline-flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                            {event.guests.toLocaleString('en-IN')} guests
                          </span>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                        {isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteEvent(event.id);
                                setConfirmingId(null);
                              }}
                              className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--danger)] transition hover:opacity-85"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingId(null)}
                              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onNavigate(`/events/${event.id}`)}
                              aria-label={`Open ${event.title}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent-border)]"
                            >
                              View
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingId(event.id)}
                              aria-label={`Delete ${event.title}`}
                              className="inline-flex items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-secondary)] transition hover:border-[var(--danger-border)] hover:text-[var(--danger)]"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
};
