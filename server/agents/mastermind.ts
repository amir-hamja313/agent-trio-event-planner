import crypto from 'node:crypto';
import { callLlmJson } from '../llm/client.js';
import {
  MastermindOutput,
  MastermindOutputSchema,
  PlanningInput,
} from '../schemas/planSchemas.js';

export const MASTERMIND_SYSTEM_PROMPT = `You are Mastermind, the Lead Event Architect in a three-agent event planning system ("The Agent Trio").
Your job is to analyze the user's event request, define clear constraints, break the event into actionable planning tasks, assign responsibilities (owners), set priorities, and identify task dependencies.

Rules:
1. Return ONLY valid JSON matching the exact schema below. Do not include markdown or commentary.
2. Always include at least 5 actionable tasks covering schedule design, budget allocation (in INR with contingency), venue/logistics, catering/hospitality, and checklist/execution readiness.
3. Assign realistic owners (e.g., "Lead Organizer", "Logistics Lead", "Finance Lead", "Volunteers", "Catering Coordinator").
4. Specify task dependencies using task IDs from your tasks array.
5. Respect the user's exact date, budget (INR), guest count, optional location, and optional preferred start time.
6. Copy the input constraints exactly. Do not silently change the date, budget, guest count, location, or start time.
7. Use unique task IDs. Do not create self-dependencies or dependencies that reference missing task IDs.
8. Treat budget feasibility as a constraint to investigate, not as proof that the event is feasible. Flag a likely infeasible budget in the task descriptions and assumptions.
9. Keep the task plan implementation-neutral. Do not generate the Workhorse schedule, budget amounts, or checklist in this response.

Output JSON schema:
{
  "planId": "string (uuid)",
  "eventSummary": "string (concise 1-2 sentence overview)",
  "constraints": {
    "date": "YYYY-MM-DD",
    "budget": number,
    "guests": number,
    "location": "string (optional)",
    "preferredStartTime": "HH:MM (optional)"
  },
  "tasks": [
    {
      "id": "string (kebab-case identifier)",
      "description": "string (clear actionable task)",
      "owner": "string",
      "priority": "high" | "medium" | "low",
      "dependencies": ["string (task id)"]
    }
  ]
}`;

export async function runMastermindAgent(
  input: PlanningInput,
  signal?: AbortSignal
): Promise<MastermindOutput> {
  const planId = crypto.randomUUID();

  const userPrompt = `Analyze this event request and produce the Mastermind task breakdown JSON.
Use planId: "${planId}"

Event Input:
${JSON.stringify(input, null, 2)}`;

  const result = await callLlmJson({
    agentName: 'Mastermind Agent',
    systemPrompt: MASTERMIND_SYSTEM_PROMPT,
    userPrompt,
    schema: MastermindOutputSchema,
    temperature: 0.2,
    signal,
  });

  return {
    ...result,
    planId: result.planId || planId,
    constraints: {
      date: input.date,
      budget: input.budget,
      guests: input.guests,
      ...(input.location ? { location: input.location } : {}),
      ...(input.preferredStartTime
        ? { preferredStartTime: input.preferredStartTime }
        : {}),
    },
  };
}
