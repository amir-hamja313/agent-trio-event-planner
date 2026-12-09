import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import type {
  DeterministicValidationResult,
  DevilsAdvocateOutput,
  FinalReviewStatus,
  ValidationIssue,
} from '../types/plan';

interface ValidationAlertsProps {
  reviewStatus: FinalReviewStatus;
  revisionPerformed: boolean;
  initialReview: DevilsAdvocateOutput;
  finalReview: DevilsAdvocateOutput;
  validation: DeterministicValidationResult;
}

interface PlainProblem {
  title: string;
  whyItMatters: string;
  recommendedAction: string;
  critical: boolean;
}

function translateValidationIssue(
  issue: ValidationIssue,
  critical: boolean
): PlainProblem {
  switch (issue.code) {
    case 'BUDGET_EXCEEDED':
      return {
        title: issue.message,
        whyItMatters: 'You will run out of funds unless costs are trimmed or the budget is raised.',
        recommendedAction: 'Lower one or more budget categories so the total fits within your limit.',
        critical,
      };
    case 'BUDGET_INFEASIBLE_PER_GUEST':
    case 'CATERING_INFEASIBLE_PER_GUEST':
      return {
        title: issue.message.replace(/^Heuristic feasibility check failed:\s*/i, ''),
        whyItMatters: 'The amount per person is very tight for this guest count and may not cover basic vendor costs.',
        recommendedAction: 'Increase the total budget, reduce the guest count, or plan for light refreshments only.',
        critical,
      };
    case 'BUDGET_LOW_PER_GUEST':
    case 'CATERING_LOW_PER_GUEST':
      return {
        title: issue.message.replace(/^Heuristic feasibility warning:\s*/i, ''),
        whyItMatters: 'Costs per person are on the low side, so vendor quotes could come in higher.',
        recommendedAction: 'Confirm catering and venue quotes early before finalizing.',
        critical,
      };
    case 'BUDGET_UNDER_ALLOCATED':
      return {
        title: issue.message,
        whyItMatters: 'Unassigned money can easily be overspent accidentally during event prep.',
        recommendedAction: 'Assign the remaining amount to a clear Contingency or Reserve category.',
        critical,
      };
    case 'BUDGET_MISSING_CONTINGENCY':
      return {
        title: 'No backup / emergency budget is set aside.',
        whyItMatters: 'Unexpected last-minute costs are common on event day.',
        recommendedAction: 'Set aside 5%–10% of your budget as a contingency buffer.',
        critical,
      };
    case 'SCHEDULE_OVERLAP':
    case 'SCHEDULE_RESOURCE_CONFLICT':
      return {
        title: issue.message,
        whyItMatters: 'Two activities cannot use the same space, equipment, or person at the exact same time.',
        recommendedAction: 'Adjust the start or end times, or assign a separate team/room.',
        critical,
      };
    case 'SCHEDULE_INVALID_RANGE':
    case 'SCHEDULE_NOT_CHRONOLOGICAL':
      return {
        title: issue.message,
        whyItMatters: 'The timeline order or end time needs correction so volunteers know what happens next.',
        recommendedAction: 'Check the start and end times (and Next Day labels for overnight events).',
        critical,
      };
    default:
      return {
        title: issue.message,
        whyItMatters: critical
          ? 'This conflict should be resolved before booking vendors.'
          : 'Addressing this will make your event run more smoothly.',
        recommendedAction: 'Review the relevant section below and adjust as needed.',
        critical,
      };
  }
}

export const ValidationAlerts: React.FC<ValidationAlertsProps> = ({
  reviewStatus,
  finalReview,
  validation,
}) => {
  const statusBanner =
    reviewStatus === 'approved'
      ? {
          colorVar: 'var(--success)',
          softVar: 'var(--success-soft)',
          borderVar: 'var(--success-border)',
          icon: CheckCircle2,
          title: 'Ready to use',
          subtitle:
            'Your schedule, budget, and checklist all look solid with no conflicts found.',
        }
      : reviewStatus === 'approved_with_warnings'
        ? {
            colorVar: 'var(--warning)',
            softVar: 'var(--warning-soft)',
            borderVar: 'var(--warning-border)',
            icon: AlertTriangle,
            title: 'Ready with warnings',
            subtitle:
              'The core plan works, but there are a few helpful suggestions to review below.',
          }
        : {
            colorVar: 'var(--danger)',
            softVar: 'var(--danger-soft)',
            borderVar: 'var(--danger-border)',
            icon: AlertOctagon,
            title: 'Needs attention',
            subtitle:
              'There are important budget or timing issues that should be fixed before using this plan.',
          };

  const BannerIcon = statusBanner.icon;

  const criticalProblems: PlainProblem[] = [
    ...validation.errors.map((e) => translateValidationIssue(e, true)),
    ...finalReview.issues
      .filter((i) => i.severity === 'high')
      .map((i) => ({
        title: i.message,
        whyItMatters: `This affects your ${i.target} and could disrupt the event if left unresolved.`,
        recommendedAction:
          finalReview.corrections[0] ||
          `Review and adjust your ${i.target} before finalizing.`,
        critical: true,
      })),
  ];

  const optionalImprovements: PlainProblem[] = [
    ...validation.warnings.map((w) => translateValidationIssue(w, false)),
    ...finalReview.issues
      .filter((i) => i.severity !== 'high')
      .map((i) => ({
        title: i.message,
        whyItMatters: `Minor ${i.type} consideration that is worth double-checking.`,
        recommendedAction: `Consider updating your ${i.target} if needed.`,
        critical: false,
      })),
    ...finalReview.risks.map((r) => ({
      title: r.risk,
      whyItMatters: 'Potential event-day risk based on your event type and guest count.',
      recommendedAction: r.mitigation,
      critical: r.severity === 'high',
    })),
  ];

  // Move any high-severity risks into criticalProblems so critical issues are always visually distinct
  const criticalRisks = optionalImprovements.filter((p) => p.critical);
  const nonCriticalImprovements = optionalImprovements.filter((p) => !p.critical);
  const allCritical = [...criticalProblems, ...criticalRisks];

  return (
    <section
      aria-labelledby="review-heading"
      className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 print-break-inside-avoid"
    >
      {/* Final Planning Status */}
      <div
        style={{
          borderColor: statusBanner.borderVar,
          backgroundColor: statusBanner.softVar,
        }}
        className="flex items-start gap-3 rounded-xl border p-4"
      >
        <BannerIcon
          style={{ color: statusBanner.colorVar }}
          className="mt-0.5 h-5 w-5 shrink-0"
          aria-hidden="true"
        />
        <div>
          <div className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
            Final Planning Status
          </div>
          <div
            style={{ color: statusBanner.colorVar }}
            className="text-base font-bold"
          >
            {statusBanner.title}
          </div>
          <div className="mt-0.5 text-xs text-[var(--text-primary)] opacity-90">
            {statusBanner.subtitle}
          </div>
        </div>
      </div>

      {/* Potential Problems */}
      <div className="pt-1">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[var(--warning)]" aria-hidden="true" />
          <h2
            id="review-heading"
            className="text-lg font-semibold text-[var(--text-primary)]"
          >
            Potential Problems
          </h2>
        </div>

        {allCritical.length === 0 && nonCriticalImprovements.length === 0 ? (
          <p className="mt-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs text-[var(--text-secondary)]">
            No conflicts or major risks were found in this plan.
          </p>
        ) : (
          <div className="mt-3 space-y-4">
            {allCritical.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--danger)] uppercase">
                  Critical Problems ({allCritical.length})
                </h3>
                <ul className="space-y-2.5">
                  {allCritical.map((item, idx) => (
                    <li
                      key={`crit-${idx}`}
                      className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-soft)] p-3.5 text-xs"
                    >
                      <div className="font-semibold text-[var(--text-primary)]">
                        {item.title}
                      </div>
                      <p className="mt-1 text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">Why it matters:</strong>{' '}
                        {item.whyItMatters}
                      </p>
                      <p className="mt-1 text-[var(--text-primary)]">
                        <strong className="text-[var(--danger)]">Recommended action:</strong>{' '}
                        {item.recommendedAction}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {nonCriticalImprovements.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
                  Optional Improvements ({nonCriticalImprovements.length})
                </h3>
                <ul className="space-y-2.5">
                  {nonCriticalImprovements.map((item, idx) => (
                    <li
                      key={`opt-${idx}`}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs"
                    >
                      <div className="font-semibold text-[var(--text-primary)]">
                        {item.title}
                      </div>
                      <p className="mt-1 text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">Why it matters:</strong>{' '}
                        {item.whyItMatters}
                      </p>
                      <p className="mt-1 text-[var(--text-secondary)]">
                        <strong className="text-[var(--success)]">Recommended action:</strong>{' '}
                        {item.recommendedAction}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
