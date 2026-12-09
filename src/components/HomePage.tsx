import React, { useState } from 'react';
import {
  ArrowUpRight,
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
    <div className="mx-auto max-w-2xl space-y-8 py-2 sm:py-4">
      {/* Mindly AI Hero Card */}
      <section className="mindly-feature-card text-center">
        <div className="mx-auto max-w-lg py-4">
          <h1 className="text-[28px] leading-tight font-bold tracking-tight text-white sm:text-[32px]">
            Your events, thoughtfully planned.
          </h1>
          <p className="mt-2.5 text-[15px] leading-relaxed text-white/90">
            Manage your plans or start something new.
          </p>

          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => onNavigate('/planner')}
              className="mindly-btn mindly-btn--inverted"
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Create New Event
            </button>
          </div>
        </div>
      </section>

      {/* Recent Events or Empty State */}
      <section aria-labelledby="recent-events-heading" className="space-y-4">
        {recentEvents.length === 0 ? (
          <div className="mindly-card py-10 text-center">
            <h2
              id="recent-events-heading"
              className="text-[18px] font-semibold text-[var(--text-primary)]"
            >
              No events planned yet.
            </h2>
            <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
              Your next event starts with a plan.
            </p>
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => onNavigate('/planner')}
                className="mindly-btn mindly-btn--primary"
              >
                <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                Create New Event
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between px-1">
              <h2
                id="recent-events-heading"
                className="text-[18px] font-semibold text-[var(--text-primary)]"
              >
                Recent Events
              </h2>
              <span className="text-[12px] font-medium text-[var(--text-secondary)]">
                {recentEvents.length} {recentEvents.length === 1 ? 'plan' : 'plans'}
              </span>
            </div>

            <ul className="space-y-3">
              {recentEvents.map((event) => {
                const badge = getApprovalBadge(event.approvalStatus);
                const isConfirming = confirmingId === event.id;

                return (
                  <li key={event.id} className="mindly-card group hover:-translate-y-0.5 hover:border-[var(--accent-border)]">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/events/${event.id}`)}
                        className="min-w-0 flex-1 cursor-pointer text-left focus-visible:outline-none"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="mindly-chip">
                            <Calendar className="h-3.5 w-3.5 text-[var(--color-primary)]" strokeWidth={1.85} aria-hidden="true" />
                            {event.eventDate}
                          </span>
                          <span
                            style={badge.style}
                            className="mindly-chip"
                          >
                            {badge.label}
                          </span>
                        </div>

                        <h3 className="mt-2.5 truncate text-[16px] font-semibold text-[var(--text-primary)]">
                          {event.title}
                        </h3>

                        <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                          {event.eventType} · Created {formatCreatedAt(event.createdAt)}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className="mindly-chip">
                            <IndianRupee className="h-3.5 w-3.5 text-[var(--success)]" strokeWidth={1.85} aria-hidden="true" />
                            ₹{event.budget.toLocaleString('en-IN')}
                          </span>
                          <span className="mindly-chip">
                            <Users className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.85} aria-hidden="true" />
                            {event.guests.toLocaleString('en-IN')} guests
                          </span>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                        {isConfirming ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteEvent(event.id);
                                setConfirmingId(null);
                              }}
                              className="mindly-btn mindly-btn--compact border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingId(null)}
                              className="mindly-btn mindly-btn--compact mindly-btn--glass"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmingId(event.id)}
                              aria-label={`Delete ${event.title}`}
                              className="mindly-icon-btn hover:border-[var(--danger-border)] hover:text-[var(--danger)]"
                            >
                              <Trash2 className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onNavigate(`/events/${event.id}`)}
                              aria-label={`Open ${event.title}`}
                              className="mindly-icon-btn group/arrow !border-white/15 !bg-[#000203] !text-white hover:!border-[var(--accent-border)] hover:!bg-[#438BEF]"
                            >
                              <ArrowUpRight className="h-4 w-4 transition-transform group-hover/arrow:translate-x-0.5 group-hover/arrow:-translate-y-0.5 sm:h-4.5 sm:w-4.5" strokeWidth={2} aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
};
