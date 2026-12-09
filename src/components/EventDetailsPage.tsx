import React, { useState } from 'react';
import { ArrowLeft, Trash2 } from 'lucide-react';
import type { SavedEventRecord } from '../utils/storage';
import { BudgetBreakdown } from './BudgetBreakdown';
import { Checklist } from './Checklist';
import { ExportActions } from './ExportActions';
import { PlanSummary } from './PlanSummary';
import { PlanningProgress } from './PlanningProgress';
import { ScheduleTable } from './ScheduleTable';
import { ValidationAlerts } from './ValidationAlerts';

interface EventDetailsPageProps {
  event: SavedEventRecord | null;
  onBack: () => void;
  onToggleChecklist: (eventId: string, index: number) => void;
  onDeleteEvent: (eventId: string) => void;
}

export const EventDetailsPage: React.FC<EventDetailsPageProps> = ({
  event,
  onBack,
  onToggleChecklist,
  onDeleteEvent,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!event) {
    return (
      <div className="mx-auto max-w-xl py-12 text-center">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-8">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Event not found
          </h2>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            This saved event may have been deleted or is no longer in browser storage.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-border)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const { data, completedChecklist } = event;

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-border)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Events
        </button>

        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDeleteEvent(event.id)}
              className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--danger)] transition hover:opacity-85"
            >
              Confirm Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--danger-border)] hover:text-[var(--danger)]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete Event
          </button>
        )}
      </div>

      <ExportActions result={data} onReset={onBack} resetLabel="Back to Events" />

      <PlanSummary
        input={data.plan.input}
        mastermind={data.plan.mastermind}
        assumptions={data.plan.workhorse.assumptions}
      />

      <ValidationAlerts
        reviewStatus={data.review.status}
        revisionPerformed={data.review.revisionPerformed}
        initialReview={data.review.initialReview}
        finalReview={data.review.finalReview}
        validation={data.validation}
      />

      <ScheduleTable
        schedule={data.plan.workhorse.schedule}
        eventDate={data.plan.input.date}
        validationErrors={data.validation.errors}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <BudgetBreakdown
          budget={data.plan.workhorse.budget}
          totalBudget={data.plan.input.budget}
          guests={data.plan.input.guests}
          validation={data.validation}
          contingencyNotes={data.plan.workhorse.contingencyNotes}
        />

        <Checklist
          checklist={data.plan.workhorse.checklist}
          eventDate={data.plan.input.date}
          completedIndices={completedChecklist}
          onToggle={(idx) => onToggleChecklist(event.id, idx)}
        />
      </div>

      <PlanningProgress
        isLoading={false}
        trace={data.agentTrace}
        durationMs={data.durationMs}
        revisionPerformed={data.review.revisionPerformed}
      />
    </div>
  );
};
