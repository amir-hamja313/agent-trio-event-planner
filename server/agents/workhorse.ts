import { callLlmJson } from '../llm/client.js';
import {
  DevilsAdvocateOutput,
  MastermindOutput,
  PlanningInput,
  ValidationIssue,
  WorkhorseOutput,
  WorkhorseOutputSchema,
} from '../schemas/planSchemas.js';

export const WORKHORSE_SYSTEM_PROMPT = `You are Workhorse, the Operations & Execution Planner in a three-agent event planning system ("The Agent Trio").
Your job is to take Mastermind's task breakdown and produce a concrete, practical event schedule, a category-wise budget allocation in INR, and an actionable preparation & event-day checklist.

Rules:
1. Return ONLY valid JSON matching the exact schema below. Do not include markdown or commentary.
2. SCHEDULE RULES:
   - Use 24-hour "HH:MM" format for all start and end times.
   - Include "startDayOffset" and "endDayOffset" on every entry. Day 0 is the event date; Day 1 is the following calendar day.
   - Use the same offset for a same-day block. For a block crossing midnight, set endDayOffset to startDayOffset + 1.
   - Ensure normalizedStart = startDayOffset * 1440 + startMinutes and normalizedEnd = endDayOffset * 1440 + endMinutes, with normalizedStart < normalizedEnd.
   - Return entries sorted by normalizedStart. Adjacent entries are valid when one normalized end equals the next normalized start.
   - Do NOT create overlapping time slots unless "parallel": true represents independent work. Parallel entries must have distinct resources and, where possible, distinct owners.
   - Never use "parallel": true to hide a conflict on the same venue, equipment, resource, or owner.
   - Include practical operational blocks: setup/vendor arrival, registration/welcome, core program, breaks/meals, and wrap-up/cleanup.
   - Honor preferredStartTime if provided.
3. BUDGET RULES:
   - All amounts are in INR (non-negative numbers).
   - The sum of all budget category amounts MUST NOT exceed the total budget.
   - Allocate the full budget, or represent every unallocated amount explicitly as "Reserve", "Unallocated", or "Contingency".
   - Include a dedicated "Contingency" category (typically 5%–15% of total budget).
   - Percentages must be accurate ((amount / totalBudget) * 100, rounded to 1 decimal) and sum to ~100%.
   - Never invent certainty about market prices. If the total budget or a category appears infeasible for the guest count, state that clearly in assumptions and contingencyNotes.
4. CHECKLIST RULES:
   - Include pre-event preparation tasks (with realistic deadlines before the event date) and event-day execution tasks.
   - Every item needs task, deadline (YYYY-MM-DD), priority ("high" | "medium" | "low"), and owner.
5. If revision feedback is provided, fix EVERY identified deterministic error and correction instruction while keeping valid parts intact.
6. Re-check the complete revised output against the input. Do not claim that an infeasible budget is feasible merely because the category totals add up.

Output JSON schema:
{
  "schedule": [
    {
      "start": "HH:MM",
      "end": "HH:MM",
      "startDayOffset": 0,
      "endDayOffset": 0,
      "activity": "string",
      "owner": "string",
      "resource": "string (optional constrained venue/equipment)",
      "parallel": false,
      "notes": "string (optional)"
    }
  ],
  "budget": [
    {
      "category": "string",
      "amount": number,
      "percentage": number,
      "notes": "string (optional)"
    }
  ],
  "checklist": [
    {
      "task": "string",
      "deadline": "YYYY-MM-DD",
      "priority": "high" | "medium" | "low",
      "owner": "string",
      "category": "string (optional)"
    }
  ],
  "assumptions": ["string"],
  "contingencyNotes": "string (optional)"
}`;

export interface WorkhorseRevisionContext {
  previousPlan: WorkhorseOutput;
  devilReview: DevilsAdvocateOutput;
  deterministicErrors: ValidationIssue[];
  deterministicWarnings: ValidationIssue[];
}

export async function runWorkhorseAgent(
  input: PlanningInput,
  mastermind: MastermindOutput,
  revision?: WorkhorseRevisionContext,
  signal?: AbortSignal
): Promise<WorkhorseOutput> {
  const baseContext = {
    eventInput: input,
    mastermindPlan: mastermind,
  };

  const userPrompt = revision
    ? `REVISE the event plan based on the Devil's Advocate review and deterministic validation findings.
Fix ALL errors, budget overruns, schedule conflicts, and missing items.

Original Input & Mastermind Plan:
${JSON.stringify(baseContext, null, 2)}

Previous Workhorse Plan:
${JSON.stringify(revision.previousPlan, null, 2)}

Devil's Advocate Issues & Corrections:
${JSON.stringify(
  {
    issues: revision.devilReview.issues,
    corrections: revision.devilReview.corrections,
  },
  null,
  2
)}

Deterministic Validation Errors & Warnings:
${JSON.stringify(
  {
    errors: revision.deterministicErrors,
    warnings: revision.deterministicWarnings,
  },
  null,
  2
)}`
    : `Generate the complete schedule, INR budget allocation (including contingency), and actionable checklist for this event.

Input & Mastermind Plan:
${JSON.stringify(baseContext, null, 2)}`;

  return callLlmJson({
    agentName: revision ? 'Workhorse Agent (Revision)' : 'Workhorse Agent',
    systemPrompt: WORKHORSE_SYSTEM_PROMPT,
    userPrompt,
    schema: WorkhorseOutputSchema,
    temperature: 0.2,
    signal,
  });
}
