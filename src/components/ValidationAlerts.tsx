import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  DeterministicValidationResult,
  DevilsAdvocateOutput,
  FinalReviewStatus,
} from '../types/plan';

interface ValidationAlertsProps {
  reviewStatus: FinalReviewStatus;
  revisionPerformed: boolean;
  initialReview: DevilsAdvocateOutput;
  finalReview: DevilsAdvocateOutput;
  validation: DeterministicValidationResult;
}

function getSeverityStyle(severity: 'high' | 'medium' | 'low') {
  if (severity === 'high') {
    return {
      color: 'var(--danger)',
      backgroundColor: 'var(--danger-soft)',
      borderColor: 'var(--danger-border)',
    };
  }
  if (severity === 'medium') {
    return {
      color: 'var(--warning)',
      backgroundColor: 'var(--warning-soft)',
      borderColor: 'var(--warning-border)',
    };
  }
  return {
    color: 'var(--text-secondary)',
    backgroundColor: 'var(--bg-card)',
    borderColor: 'var(--border-subtle)',
  };
}

export const ValidationAlerts: React.FC<ValidationAlertsProps> = ({
  reviewStatus,
  revisionPerformed,
  initialReview,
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
          title: 'Plan Approved',
          subtitle:
            "Passed all deterministic checks and Devil's Advocate critical audit.",
        }
      : reviewStatus === 'approved_with_warnings'
        ? {
            colorVar: 'var(--warning)',
            softVar: 'var(--warning-soft)',
            borderVar: 'var(--warning-border)',
            icon: AlertTriangle,
            title: 'Approved with Warnings',
            subtitle:
              'Deterministic constraints passed, but review the advisory warnings and risks below.',
          }
        : {
            colorVar: 'var(--danger)',
            softVar: 'var(--danger-soft)',
            borderVar: 'var(--danger-border)',
            icon: AlertOctagon,
            title: 'Needs Attention (Validation Errors)',
            subtitle:
              'Deterministic validation detected constraint violations. Review and adjust before execution.',
          };

  const BannerIcon = statusBanner.icon;

  return (
    <section
      aria-labelledby="review-heading"
      className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 print-break-inside-avoid"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[var(--warning)]" aria-hidden="true" />
          <h2
            id="review-heading"
            className="text-lg font-semibold text-[var(--text-primary)]"
          >
            Audit, Validation & Risks
          </h2>
        </div>
        {revisionPerformed && (
          <span className="rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--accent)]">
            Revised after initial Devil&apos;s Advocate feedback
          </span>
        )}
      </div>

      {/* Overall Review Outcome */}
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
          <div
            style={{ color: statusBanner.colorVar }}
            className="text-sm font-bold"
          >
            {statusBanner.title}
          </div>
          <div className="mt-0.5 text-xs text-[var(--text-primary)] opacity-90">
            {statusBanner.subtitle}
          </div>
        </div>
      </div>

      {/* Deterministic Errors & Warnings */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--text-primary)] uppercase">
            <ShieldCheck className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
            Deterministic Server Validation
          </div>
          <span
            style={
              validation.valid
                ? {
                    color: 'var(--success)',
                    backgroundColor: 'var(--success-soft)',
                    borderColor: 'var(--success-border)',
                  }
                : {
                    color: 'var(--danger)',
                    backgroundColor: 'var(--danger-soft)',
                    borderColor: 'var(--danger-border)',
                  }
            }
            className="rounded-full border px-2 py-0.5 text-[11px] font-semibold"
          >
            {validation.valid ? 'PASSED' : `${validation.errors.length} ERROR(S)`}
          </span>
        </div>

        {validation.errors.length === 0 && validation.warnings.length === 0 ? (
          <p className="mt-2 text-xs text-[var(--text-secondary)]">
            All programmatic checks passed (budget ceiling, non-negative amounts, chronological order, no overlaps, checklist deadlines).
          </p>
        ) : (
          <ul className="mt-2.5 space-y-1.5 text-xs">
            {validation.errors.map((err, i) => (
              <li
                key={`err-${i}`}
                className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3 py-2 text-[var(--text-primary)]"
              >
                <span className="font-mono-num font-semibold text-[var(--danger)]">
                  [{err.code}]
                </span>{' '}
                {err.message}
              </li>
            ))}
            {validation.warnings.map((warn, i) => (
              <li
                key={`warn-${i}`}
                className="rounded-lg border border-[var(--warning-border)] bg-[var(--warning-soft)] px-3 py-2 text-[var(--text-primary)]"
              >
                <span className="font-mono-num font-semibold text-[var(--warning)]">
                  [{warn.code}]
                </span>{' '}
                {warn.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Initial Revision Log if revision occurred */}
      {revisionPerformed && initialReview.corrections.length > 0 && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <h3 className="text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
            Corrections Sent to Workhorse (Pass 1 → Pass 2)
          </h3>
          <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-[var(--text-secondary)]">
            {initialReview.corrections.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Unresolved Devil's Advocate Issues */}
      {finalReview.issues.length > 0 && (
        <div className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-soft)] p-4">
          <h3 className="text-xs font-semibold tracking-wider text-[var(--warning)] uppercase">
            Remaining Devil&apos;s Advocate Observations
          </h3>
          <ul className="mt-2 space-y-2 text-xs">
            {finalReview.issues.map((issue, idx) => (
              <li
                key={idx}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)] uppercase">
                    {issue.type} · {issue.target}
                  </span>
                  <span
                    style={getSeverityStyle(issue.severity)}
                    className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase"
                  >
                    {issue.severity}
                  </span>
                </div>
                <p className="mt-1 text-[var(--text-secondary)]">{issue.message}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Risks & Mitigations Panel */}
      {finalReview.risks.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
            Event Risks & Recommended Mitigations
          </h3>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {finalReview.risks.map((item, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Risk #{idx + 1}
                  </span>
                  <span
                    style={getSeverityStyle(item.severity)}
                    className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase"
                  >
                    {item.severity}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-[var(--text-primary)]">
                  {item.risk}
                </p>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                  <span className="font-semibold text-[var(--success)]">
                    Mitigation:
                  </span>{' '}
                  {item.mitigation}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
