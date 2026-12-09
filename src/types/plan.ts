export interface PlanningInput {
  eventType: string;
  date: string;
  budget: number;
  currency: 'INR';
  guests: number;
  location?: string;
  preferredStartTime?: string;
}

export interface MastermindTask {
  id: string;
  description: string;
  owner: string;
  priority: 'high' | 'medium' | 'low';
  dependencies: string[];
}

export interface MastermindOutput {
  planId: string;
  eventSummary: string;
  constraints: {
    date: string;
    budget: number;
    guests: number;
    location?: string;
    preferredStartTime?: string;
  };
  tasks: MastermindTask[];
}

export interface ScheduleItem {
  start: string;
  end: string;
  startDayOffset?: number;
  endDayOffset?: number;
  activity: string;
  owner: string;
  resource?: string;
  parallel?: boolean;
  notes?: string;
}

export interface BudgetItem {
  category: string;
  amount: number;
  percentage: number;
  notes?: string;
}

export interface ChecklistItem {
  task: string;
  deadline: string;
  priority: 'high' | 'medium' | 'low';
  owner: string;
  category?: string;
}

export interface WorkhorseOutput {
  schedule: ScheduleItem[];
  budget: BudgetItem[];
  checklist: ChecklistItem[];
  assumptions: string[];
  contingencyNotes?: string;
}

export interface ReviewIssue {
  type: 'schedule' | 'budget' | 'checklist' | 'risk' | 'assumptions';
  severity: 'high' | 'medium' | 'low';
  message: string;
  target: string;
}

export interface RiskRecommendation {
  risk: string;
  mitigation: string;
  severity: 'high' | 'medium' | 'low';
}

export interface DevilsAdvocateOutput {
  status: 'approved' | 'needs_correction';
  issues: ReviewIssue[];
  corrections: string[];
  risks: RiskRecommendation[];
}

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

export type FinalReviewStatus =
  | 'approved'
  | 'approved_with_warnings'
  | 'needs_attention';

export interface OrchestratedPlanResponse {
  plan: {
    planId: string;
    eventSummary: string;
    input: PlanningInput;
    mastermind: MastermindOutput;
    workhorse: WorkhorseOutput;
  };
  review: {
    status: FinalReviewStatus;
    revisionPerformed: boolean;
    initialReview: DevilsAdvocateOutput;
    finalReview: DevilsAdvocateOutput;
    warnings: string[];
  };
  validation: DeterministicValidationResult;
  agentTrace: AgentTraceStep[];
  durationMs: number;
}

export interface HealthResponse {
  status: string;
  service: string;
  timestamp: string;
  llm: {
    configured: boolean;
    model: string;
    baseUrlHost: string;
  };
}
