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
      <div className="mx-auto max-w-xl py-10 text-center">
        <div className="mindly-card py-10">
          <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">
            Event not found
          </h2>
          <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
            This saved event may have been deleted or is no longer in browser storage.
          </p>
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={onBack}
              className="mindly-btn mindly-btn--primary"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              Back to Home
            </button>
          </div>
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
          className="mindly-btn mindly-btn--compact mindly-btn--glass"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          Back to Events
        </button>

        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDeleteEvent(event.id)}
              className="mindly-btn mindly-btn--compact border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]"
            >
              Confirm Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="mindly-btn mindly-btn--compact mindly-btn--glass"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="mindly-btn mindly-btn--compact mindly-btn--glass hover:border-[var(--danger-border)] hover:text-[var(--danger)]"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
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
