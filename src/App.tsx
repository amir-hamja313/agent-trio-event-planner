import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BrainCircuit,
  Hammer,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { BudgetBreakdown } from './components/BudgetBreakdown';
import { Checklist } from './components/Checklist';
import { EventForm } from './components/EventForm';
import { ExportActions } from './components/ExportActions';
import { PlanSummary } from './components/PlanSummary';
import { PlanningProgress } from './components/PlanningProgress';
import { ScheduleTable } from './components/ScheduleTable';
import { ValidationAlerts } from './components/ValidationAlerts';
import { ApiError, fetchHealth, generateEventPlan } from './services/api';
import type {
  HealthResponse,
  OrchestratedPlanResponse,
  PlanningInput,
} from './types/plan';

const STORAGE_KEY = 'agent-trio-state-v1';

function getDefaultDate(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + 14);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const DEFAULT_INPUT: PlanningInput = {
  eventType: '',
  date: getDefaultDate(),
  budget: 50000,
  currency: 'INR',
  guests: 100,
  location: '',
  preferredStartTime: '',
};

interface PersistedState {
  input: PlanningInput;
  result: OrchestratedPlanResponse | null;
  completedChecklist: number[];
}

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { input: DEFAULT_INPUT, result: null, completedChecklist: [] };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      input: parsed.input ?? DEFAULT_INPUT,
      result: parsed.result ?? null,
      completedChecklist: Array.isArray(parsed.completedChecklist)
        ? parsed.completedChecklist
        : [],
    };
  } catch {
    return { input: DEFAULT_INPUT, result: null, completedChecklist: [] };
  }
}

export function App() {
  const initial = loadPersistedState();
  const [input, setInput] = useState<PlanningInput>(initial.input);
  const [result, setResult] = useState<OrchestratedPlanResponse | null>(
    initial.result
  );
  const [completedChecklist, setCompletedChecklist] = useState<number[]>(
    initial.completedChecklist
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<{
    message: string;
    details?: Array<{ field: string; message: string }>;
  } | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);

  useEffect(() => {
    fetchHealth()
      .then((h) => {
        setHealth(h);
        setHealthError(false);
      })
      .catch(() => {
        setHealthError(true);
      });
  }, []);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        input,
        result,
        completedChecklist,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [input, result, completedChecklist]);

  const handleGenerate = async (submittedInput: PlanningInput) => {
    setInput(submittedInput);
    setIsLoading(true);
    setError(null);

    try {
      const data = await generateEventPlan(submittedInput);
      setResult(data);
      setCompletedChecklist([]);
    } catch (err) {
      if (err instanceof ApiError) {
        setError({ message: err.message, details: err.details });
      } else {
        setError({
          message:
            err instanceof Error
              ? err.message
              : 'Failed to generate event plan.',
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleChecklist = (index: number) => {
    setCompletedChecklist((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const handleReset = () => {
    setResult(null);
    setCompletedChecklist([]);
    setError(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#141517]">
      {/* Top Bar */}
      <header className="no-print border-b border-[#E5E4DF] bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#141517] text-white shadow-xs">
              <Sparkles className="h-5 w-5 text-indigo-300" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#141517]">
                The Agent Trio
              </h1>
              <p className="text-xs text-[#5A5D65]">
                Mastermind · Workhorse · Devil&apos;s Advocate Event Planner
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {healthError ? (
              <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
                API Offline
              </span>
            ) : health ? (
              <span
                className={`rounded-full border px-3 py-1 text-xs font-medium ${
                  health.llm.configured
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {health.llm.configured
                  ? `LLM Ready (${health.llm.model})`
                  : 'LLM API Key Not Configured'}
              </span>
            ) : (
              <span className="rounded-full border border-[#E5E4DF] bg-[#F8F7F4] px-3 py-1 text-xs font-medium text-[#5A5D65]">
                Checking API…
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <EventForm
          initialValue={input}
          isLoading={isLoading}
          onSubmit={handleGenerate}
        />

        {error && (
          <div
            role="alert"
            className="no-print rounded-2xl border border-red-200 bg-red-50 p-4 text-red-900"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <h2 className="text-sm font-bold">Could not generate plan</h2>
                <p className="mt-0.5 text-sm">{error.message}</p>
                {error.details && error.details.length > 0 && (
                  <ul className="mt-2 list-inside list-disc space-y-0.5 text-xs">
                    {error.details.map((d, idx) => (
                      <li key={idx}>
                        <span className="font-semibold">{d.field}:</span>{' '}
                        {d.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        <PlanningProgress
          isLoading={isLoading}
          trace={result?.agentTrace}
          durationMs={result?.durationMs}
          revisionPerformed={result?.review.revisionPerformed}
        />

        {!isLoading && !result && (
          <section className="no-print rounded-2xl border border-dashed border-[#D8D6CF] bg-white/70 p-8 text-center">
            <h2 className="text-base font-semibold text-[#141517]">
              Ready to plan your event
            </h2>
            <p className="mx-auto mt-1 max-w-xl text-sm text-[#5A5D65]">
              Fill in the event brief above or pick a preset. Three specialized AI
              agents and deterministic server checks will collaborate to produce a
              verified plan.
            </p>
            <div className="mx-auto mt-6 grid max-w-3xl grid-cols-1 gap-3 text-left sm:grid-cols-3">
              <div className="rounded-xl border border-[#EFECE6] bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800">
                  <BrainCircuit className="h-4 w-4" />
                  Mastermind
                </div>
                <p className="mt-1.5 text-xs text-[#5A5D65]">
                  Structures constraints, assigns owners, sets priorities, and maps task dependencies.
                </p>
              </div>
              <div className="rounded-xl border border-[#EFECE6] bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                  <Hammer className="h-4 w-4" />
                  Workhorse
                </div>
                <p className="mt-1.5 text-xs text-[#5A5D65]">
                  Builds the chronological schedule, INR budget with contingency, and checklist.
                </p>
              </div>
              <div className="rounded-xl border border-[#EFECE6] bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                  <ShieldAlert className="h-4 w-4" />
                  Devil&apos;s Advocate
                </div>
                <p className="mt-1.5 text-xs text-[#5A5D65]">
                  Audits conflicts, budget overruns, and risks—triggering 1 revision cycle if needed.
                </p>
              </div>
            </div>
          </section>
        )}

        {!isLoading && result && (
          <div className="space-y-6">
            <ExportActions result={result} onReset={handleReset} />

            <PlanSummary
              input={result.plan.input}
              mastermind={result.plan.mastermind}
              assumptions={result.plan.workhorse.assumptions}
            />

            <ValidationAlerts
              reviewStatus={result.review.status}
              revisionPerformed={result.review.revisionPerformed}
              initialReview={result.review.initialReview}
              finalReview={result.review.finalReview}
              validation={result.validation}
            />

            <ScheduleTable schedule={result.plan.workhorse.schedule} />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <BudgetBreakdown
                budget={result.plan.workhorse.budget}
                totalBudget={result.plan.input.budget}
                validation={result.validation}
                contingencyNotes={result.plan.workhorse.contingencyNotes}
              />

              <Checklist
                checklist={result.plan.workhorse.checklist}
                completedIndices={completedChecklist}
                onToggle={handleToggleChecklist}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
