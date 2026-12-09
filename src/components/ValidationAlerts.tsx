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
          style: 'border-emerald-200 bg-emerald-50 text-emerald-950',
          icon: CheckCircle2,
          iconColor: 'text-emerald-700',
          title: 'Plan Approved',
          subtitle:
            "Passed all deterministic checks and Devil's Advocate critical audit.",
        }
      : reviewStatus === 'approved_with_warnings'
        ? {
            style: 'border-amber-200 bg-amber-50 text-amber-950',
            icon: AlertTriangle,
            iconColor: 'text-amber-700',
            title: 'Approved with Warnings',
            subtitle:
              'Deterministic constraints passed, but review the advisory warnings and risks below.',
          }
        : {
            style: 'border-red-200 bg-red-50 text-red-950',
            icon: AlertOctagon,
            iconColor: 'text-red-700',
            title: 'Needs Attention (Validation Errors)',
            subtitle:
              'Deterministic validation detected constraint violations. Review and adjust before execution.',
          };

  const BannerIcon = statusBanner.icon;

  return (
    <section
      aria-labelledby="review-heading"
      className="space-y-4 rounded-2xl border border-[#E5E4DF] bg-white p-6 shadow-xs print-break-inside-avoid"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-700" aria-hidden="true" />
          <h2 id="review-heading" className="text-lg font-semibold text-[#141517]">
            Audit, Validation & Risks
          </h2>
        </div>
        {revisionPerformed && (
          <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-800">
            Revised after initial Devil&apos;s Advocate feedback
          </span>
        )}
      </div>

      {/* Overall Review Outcome */}
      <div className={`flex items-start gap-3 rounded-xl border p-4 ${statusBanner.style}`}>
        <BannerIcon className={`mt-0.5 h-5 w-5 shrink-0 ${statusBanner.iconColor}`} />
        <div>
          <div className="text-sm font-bold">{statusBanner.title}</div>
          <div className="mt-0.5 text-xs opacity-90">{statusBanner.subtitle}</div>
        </div>
      </div>

      {/* Deterministic Errors & Warnings */}
      <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#141517] uppercase">
            <ShieldCheck className="h-4 w-4 text-slate-700" aria-hidden="true" />
            Deterministic Server Validation
          </div>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              validation.valid
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-red-100 text-red-800'
            }`}
          >
            {validation.valid ? 'PASSED' : `${validation.errors.length} ERROR(S)`}
          </span>
        </div>

        {validation.errors.length === 0 && validation.warnings.length === 0 ? (
          <p className="mt-2 text-xs text-[#5A5D65]">
            All programmatic checks passed (budget ceiling, non-negative amounts, chronological order, no overlaps, checklist deadlines).
          </p>
        ) : (
          <ul className="mt-2.5 space-y-1.5 text-xs">
            {validation.errors.map((err, i) => (
              <li
                key={`err-${i}`}
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-900"
              >
                <span className="font-mono-num font-semibold">[{err.code}]</span>{' '}
                {err.message}
              </li>
            ))}
            {validation.warnings.map((warn, i) => (
              <li
                key={`warn-${i}`}
                className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900"
              >
                <span className="font-mono-num font-semibold">[{warn.code}]</span>{' '}
                {warn.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Initial Revision Log if revision occurred */}
      {revisionPerformed && initialReview.corrections.length > 0 && (
        <div className="rounded-xl border border-[#EFECE6] bg-white p-4">
          <h3 className="text-xs font-semibold tracking-wider text-[#5A5D65] uppercase">
            Corrections Sent to Workhorse (Pass 1 → Pass 2)
          </h3>
          <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-[#5A5D65]">
            {initialReview.corrections.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Unresolved Devil's Advocate Issues */}
      {finalReview.issues.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
          <h3 className="text-xs font-semibold tracking-wider text-amber-900 uppercase">
            Remaining Devil&apos;s Advocate Observations
          </h3>
          <ul className="mt-2 space-y-2 text-xs">
            {finalReview.issues.map((issue, idx) => (
              <li
                key={idx}
                className="rounded-lg border border-amber-200/80 bg-white px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#141517] uppercase">
                    {issue.type} · {issue.target}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      issue.severity === 'high'
                        ? 'bg-red-100 text-red-800'
                        : issue.severity === 'medium'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {issue.severity}
                  </span>
                </div>
                <p className="mt-1 text-[#5A5D65]">{issue.message}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Risks & Mitigations Panel */}
      {finalReview.risks.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold tracking-wider text-[#5A5D65] uppercase">
            Event Risks & Recommended Mitigations
          </h3>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {finalReview.risks.map((item, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#141517]">
                    Risk #{idx + 1}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      item.severity === 'high'
                        ? 'bg-red-100 text-red-800'
                        : item.severity === 'medium'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {item.severity}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-[#141517]">
                  {item.risk}
                </p>
                <p className="mt-1.5 text-xs text-[#5A5D65]">
                  <span className="font-semibold text-emerald-800">Mitigation:</span>{' '}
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
