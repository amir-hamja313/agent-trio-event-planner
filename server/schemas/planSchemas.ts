import { z } from 'zod';

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export function isValidCalendarDate(value: string): boolean {
  if (!dateRegex.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const PlanningInputSchema = z.object({
  eventType: z
    .string()
    .trim()
    .min(2, 'Event type must be at least 2 characters.')
    .max(120, 'Event type must be at most 120 characters.'),
  date: z
    .string()
    .trim()
    .refine(isValidCalendarDate, 'Event date must be a valid YYYY-MM-DD date.')
    .refine((val) => val >= getTodayIsoDate(), 'Event date cannot be in the past.'),
  budget: z
    .number({ invalid_type_error: 'Budget must be a number.' })
    .finite('Budget must be a finite number.')
    .min(500, 'Budget must be at least ₹500.')
    .max(100_000_000, 'Budget cannot exceed ₹10,00,00,000.'),
  currency: z.literal('INR').default('INR'),
  guests: z
    .number({ invalid_type_error: 'Guest count must be a number.' })
    .int('Guest count must be a whole number.')
    .min(1, 'At least 1 guest is required.')
    .max(50_000, 'Guest count cannot exceed 50,000.'),
  location: z
    .string()
    .trim()
    .max(150, 'Location must be at most 150 characters.')
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  preferredStartTime: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .refine(
      (v) => v === undefined || timeRegex.test(v),
      'Preferred start time must be in HH:MM (24-hour) format.'
    ),
});

export type PlanningInput = z.infer<typeof PlanningInputSchema>;

export const MastermindTaskSchema = z.object({
  id: z.string().min(1),
  description: z.string().min(1),
  owner: z.string().min(1).default('Organizer'),
  priority: z.enum(['high', 'medium', 'low']),
  dependencies: z.array(z.string()).default([]),
});

export const MastermindOutputSchema = z.object({
  planId: z.string().min(1),
  eventSummary: z.string().min(1),
  constraints: z.object({
    date: z.string().min(1),
    budget: z.number().positive(),
    guests: z.number().int().positive(),
    location: z.string().optional(),
    preferredStartTime: z.string().optional(),
  }),
  tasks: z.array(MastermindTaskSchema).min(3).max(30),
});

export type MastermindOutput = z.infer<typeof MastermindOutputSchema>;

export const ScheduleItemSchema = z.object({
  start: z.string().regex(timeRegex, 'Start time must be HH:MM'),
  end: z.string().regex(timeRegex, 'End time must be HH:MM'),
  startDayOffset: z.number().int().min(0).max(7).optional(),
  endDayOffset: z.number().int().min(0).max(7).optional(),
  activity: z.string().min(1),
  owner: z.string().min(1),
  resource: z.string().trim().min(1).optional(),
  parallel: z.boolean().optional().default(false),
  notes: z.string().optional(),
});

export const BudgetItemSchema = z.object({
  category: z.string().min(1),
  amount: z.number().finite().nonnegative(),
  percentage: z.number().finite().min(0).max(100),
  notes: z.string().optional(),
});

export const ChecklistItemSchema = z.object({
  task: z.string().min(1),
  deadline: z.string().min(1),
  priority: z.enum(['high', 'medium', 'low']),
  owner: z.string().min(1),
  category: z.string().optional(),
});

export const WorkhorseOutputSchema = z.object({
  schedule: z.array(ScheduleItemSchema).min(1).max(60),
  budget: z.array(BudgetItemSchema).min(1).max(30),
  checklist: z.array(ChecklistItemSchema).min(1).max(80),
  assumptions: z.array(z.string().max(300)).max(20).default([]),
  contingencyNotes: z.string().max(500).optional(),
});

export type WorkhorseOutput = z.infer<typeof WorkhorseOutputSchema>;

export const ReviewIssueSchema = z.object({
  type: z.enum(['schedule', 'budget', 'checklist', 'risk', 'assumptions']),
  severity: z.enum(['high', 'medium', 'low']),
  message: z.string().min(1),
  target: z.string().min(1),
});

export const RiskRecommendationSchema = z.object({
  risk: z.string().min(1),
  mitigation: z.string().min(1),
  severity: z.enum(['high', 'medium', 'low']),
});

export const DevilsAdvocateOutputSchema = z.object({
  status: z.enum(['approved', 'needs_correction']),
  issues: z.array(ReviewIssueSchema).max(30).default([]),
  corrections: z.array(z.string().max(400)).max(20).default([]),
  risks: z.array(RiskRecommendationSchema).max(20).default([]),
});

export type DevilsAdvocateOutput = z.infer<typeof DevilsAdvocateOutputSchema>;

export interface ValidationIssue {
  code: string;
  field: string;
  message: string;
}

export interface DeterministicValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  metrics: {
    allocatedTotal: number;
    budgetRemaining: number;
    percentageSum: number;
    budgetPerGuest: number;
    cateringTotal: number;
    cateringPerGuest: number | null;
    explicitReserveTotal: number;
    scheduleCount: number;
    checklistCount: number;
  };
}

export interface AgentTraceStep {
  agent: 'mastermind' | 'workhorse' | 'devil' | 'validator';
  phase: string;
  status: 'completed' | 'failed' | 'warning';
  durationMs: number;
  summary: string;
}
