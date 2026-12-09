import React from 'react';
import { Download, Printer, RotateCcw, FileText } from 'lucide-react';
import type { OrchestratedPlanResponse } from '../types/plan';

interface ExportActionsProps {
  result: OrchestratedPlanResponse;
  onReset: () => void;
  resetLabel?: string;
}

function buildMarkdownReport(result: OrchestratedPlanResponse): string {
  const { plan, review, validation } = result;
  const lines: string[] = [
    `# ${plan.input.eventType}`,
    '',
    `**Plan ID:** \`${plan.planId}\``,
    `**Date:** ${plan.input.date} | **Guests:** ${plan.input.guests} | **Budget:** ₹${plan.input.budget.toLocaleString('en-IN')}`,
    plan.input.location ? `**Location:** ${plan.input.location}` : '',
    '',
    `## Summary`,
    plan.eventSummary,
    '',
    `## Schedule`,
    `| Time | Activity | Owner | Notes |`,
    `| --- | --- | --- | --- |`,
    ...plan.workhorse.schedule.map(
      (s) =>
        `| ${s.start} - ${s.end}${s.parallel ? ' (Parallel)' : ''} | ${s.activity} | ${s.owner} | ${s.notes || '-'} |`
    ),
    '',
    `## Budget (Allocated: ₹${validation.metrics.allocatedTotal.toLocaleString('en-IN')})`,
    `| Category | Amount (INR) | Share | Notes |`,
    `| --- | --- | --- | --- |`,
    ...plan.workhorse.budget.map(
      (b) =>
        `| ${b.category} | ₹${b.amount.toLocaleString('en-IN')} | ${b.percentage}% | ${b.notes || '-'} |`
    ),
    '',
    `## Checklist`,
    ...plan.workhorse.checklist.map(
      (c) =>
        `- [ ] **${c.task}** (Due: ${c.deadline}, Priority: ${c.priority}, Owner: ${c.owner})`
    ),
    '',
    `## Review Status: ${review.status}`,
    ...review.warnings.map((w) => `- ${w}`),
  ];

  return lines.filter((l) => l !== undefined).join('\n');
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const ExportActions: React.FC<ExportActionsProps> = ({
  result,
  onReset,
  resetLabel = 'Clear Saved Plan',
}) => {
  const slug = result.plan.input.eventType
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40);

  return (
    <div className="no-print mindly-card flex flex-wrap items-center justify-between gap-3">
      <div className="text-[13px] font-medium text-[var(--text-secondary)]">
        Export or print your finalized event plan
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => window.print()}
          className="mindly-btn mindly-btn--compact mindly-btn--glass"
        >
          <Printer className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          Print Plan
        </button>

        <button
          type="button"
          onClick={() =>
            triggerDownload(
              `${slug || 'event-plan'}.json`,
              JSON.stringify(result, null, 2),
              'application/json'
            )
          }
          className="mindly-btn mindly-btn--compact mindly-btn--glass"
        >
          <Download className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          Export JSON
        </button>

        <button
          type="button"
          onClick={() =>
            triggerDownload(
              `${slug || 'event-plan'}.md`,
              buildMarkdownReport(result),
              'text/markdown'
            )
          }
          className="mindly-btn mindly-btn--compact mindly-btn--glass"
        >
          <FileText className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          Export Markdown
        </button>

        <button
          type="button"
          onClick={onReset}
          className="mindly-btn mindly-btn--compact border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          {resetLabel}
        </button>
      </div>
    </div>
  );
};
