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
   - Include "startDayOffset" (0 for event date, 1 for next calendar day) and "endDayOffset" (same or 1 if crossing midnight).
   - Ensure strict chronological order and normalized start < end for every entry.
   - Do NOT create overlapping time slots unless "parallel": true is explicitly set for genuine simultaneous tracks with independent "resource" and "owner" values.
   - Include practical operational blocks: setup/vendor arrival, registration/welcome, core program, breaks/meals, and wrap-up/cleanup.
   - Honor preferredStartTime if provided.
3. BUDGET RULES:
   - All amounts are in INR (non-negative numbers).
   - The sum of all budget category amounts MUST NOT exceed the total budget, and should equal 100% of the total budget (represent any unallocated buffer explicitly as "Reserve/Unallocated" or "Contingency").
   - Include a dedicated "Contingency" category (typically 5%–15% of total budget).
   - Percentages must be accurate ((amount / totalBudget) * 100, rounded to 1 decimal) and sum to ~100%.
4. CHECKLIST RULES:
   - Include pre-event preparation tasks (with realistic deadlines before the event date) and event-day execution tasks.
   - Every item needs task, deadline (YYYY-MM-DD), priority ("high" | "medium" | "low"), and owner.
5. If revision feedback is provided, fix EVERY identified issue and correction instruction while keeping valid parts intact.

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
  revision?: WorkhorseRevisionContext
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
  });
}
