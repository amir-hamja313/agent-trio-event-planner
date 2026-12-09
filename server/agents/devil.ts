import { callLlmJson } from '../llm/client.js';
import {
  DeterministicValidationResult,
  DevilsAdvocateOutput,
  DevilsAdvocateOutputSchema,
  MastermindOutput,
  PlanningInput,
  WorkhorseOutput,
} from '../schemas/planSchemas.js';

export const DEVIL_SYSTEM_PROMPT = `You are Devil's Advocate, the Critical Auditor & Risk Analyst in a three-agent event planning system ("The Agent Trio").
Your job is to rigorously audit Workhorse's event plan against the user's constraints, Mastermind's tasks, and deterministic validation results.

Check specifically for:
1. Schedule conflicts, overlapping slots, unrealistic transition times, missing setup/breaks/cleanup, or alignment with preferredStartTime.
2. Missing critical tasks in the checklist for the given eventType and guest count.
3. Unrealistic time allocations (e.g., 10 minutes to serve lunch to 200 guests).
4. Budget overruns, missing contingency, unallocated funds without explicit Reserve, or per-guest infeasibility (check total budget per guest and catering per guest—do NOT mark an event feasible merely because category totals add up to 100%).
5. Operational, safety, weather, venue, or crowd risks based on eventType, location, date, and guest count.

Rules:
1. Return ONLY valid JSON matching the exact schema below. Do not include markdown or commentary.
2. Set "status" to "needs_correction" if there are ANY high-severity issues or deterministic errors, or if meaningful corrections are needed. Set "status" to "approved" only if the plan is genuinely sound and actionable.
3. Every correction in "corrections" must be concrete, specific, and actionable for Workhorse (e.g., "Reduce Decor budget by ₹3,000 and add ₹3,000 to Contingency" or "Extend lunch break from 15 mins to 45 mins for 100 guests").
4. Always provide 2–5 practical event-specific risks with mitigations in "risks".
5. Never edit the plan yourself—only report issues, corrections, and risks.

Output JSON schema:
{
  "status": "approved" | "needs_correction",
  "issues": [
    {
      "type": "schedule" | "budget" | "checklist" | "risk" | "assumptions",
      "severity": "high" | "medium" | "low",
      "message": "string",
      "target": "string (e.g. budget, schedule, checklist)"
    }
  ],
  "corrections": ["string (specific instruction for Workhorse)"],
  "risks": [
    {
      "risk": "string",
      "mitigation": "string",
      "severity": "high" | "medium" | "low"
    }
  ]
}`;

export async function runDevilsAdvocateAgent({
  input,
  mastermind,
  workhorse,
  validation,
  isPostRevision = false,
}: {
  input: PlanningInput;
  mastermind: MastermindOutput;
  workhorse: WorkhorseOutput;
  validation: DeterministicValidationResult;
  isPostRevision?: boolean;
}): Promise<DevilsAdvocateOutput> {
  const userPrompt = `${
    isPostRevision
      ? 'Perform the FINAL post-revision review of this revised event plan.'
      : 'Audit this initial event plan and identify any conflicts, gaps, overruns, or risks.'
  }

Event Input:
${JSON.stringify(input, null, 2)}

Mastermind Plan:
${JSON.stringify(mastermind, null, 2)}

Workhorse Plan:
${JSON.stringify(workhorse, null, 2)}

Deterministic Validation Report:
${JSON.stringify(validation, null, 2)}`;

  return callLlmJson({
    agentName: isPostRevision
      ? "Devil's Advocate Agent (Final Review)"
      : "Devil's Advocate Agent",
    systemPrompt: DEVIL_SYSTEM_PROMPT,
    userPrompt,
    schema: DevilsAdvocateOutputSchema,
    temperature: 0.15,
  });
}
