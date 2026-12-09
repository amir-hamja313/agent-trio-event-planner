import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BrainCircuit,
  Hammer,
  Moon,
  ShieldAlert,
  Sparkles,
  Sun,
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
import {
  LEGACY_STORAGE_KEY_V1,
  parsePersistedState,
  STORAGE_KEY_V2,
  type PersistedState,
} from './utils/storage';
import type {
  HealthResponse,
  OrchestratedPlanResponse,
  PlanningInput,
} from './types/plan';

const THEME_STORAGE_KEY = 'agent-trio-theme';

type Theme = 'dark' | 'light';

function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'dark';
}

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

function loadPersistedState(): PersistedState {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
    if (rawV2) {
      return parsePersistedState(rawV2, DEFAULT_INPUT);
    }
    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY_V1);
    if (rawV1) {
      return parsePersistedState(rawV1, DEFAULT_INPUT);
    }
    return {
      version: 2,
      input: DEFAULT_INPUT,
      result: null,
      completedChecklist: [],
    };
  } catch {
    return {
      version: 2,
      input: DEFAULT_INPUT,
      result: null,
      completedChecklist: [],
    };
  }
}

export function App() {
  const initial = loadPersistedState();
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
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
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
    } else {
      root.classList.remove('light');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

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
        version: 2,
        input,
        result,
        completedChecklist,
      };
      localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(payload));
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
    localStorage.removeItem(STORAGE_KEY_V2);
    localStorage.removeItem(LEGACY_STORAGE_KEY_V1);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)]">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-[var(--text-primary)] sm:text-lg">
                The Agent Trio
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                Mastermind · Workhorse · Devil&apos;s Advocate Event Planner
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {healthError ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3 py-1 text-xs font-medium text-[var(--danger)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--danger)]" />
                API Offline
              </span>
            ) : health ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
                style={
                  health.llm.configured
                    ? {
                        borderColor: 'var(--success-border)',
                        backgroundColor: 'var(--success-soft)',
                        color: 'var(--success)',
                      }
                    : {
                        borderColor: 'var(--warning-border)',
                        backgroundColor: 'var(--warning-soft)',
                        color: 'var(--warning)',
                      }
                }
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: health.llm.configured
                      ? 'var(--success)'
                      : 'var(--warning)',
                  }}
                />
                {health.llm.configured
                  ? `LLM Ready (${health.llm.model})`
                  : 'LLM API Key Not Configured'}
              </span>
            ) : (
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
                Checking API…
              </span>
            )}

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition hover:border-[var(--accent-border)] hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[var(--warning)]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              )}
            </button>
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
            className="no-print rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-soft)] p-4 text-[var(--text-primary)]"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--danger)]"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-sm font-bold text-[var(--danger)]">
                  Could not generate plan
                </h2>
                <p className="mt-0.5 text-sm text-[var(--text-primary)]">
                  {error.message}
                </p>
                {error.details && error.details.length > 0 && (
                  <ul className="mt-2 list-inside list-disc space-y-0.5 text-xs text-[var(--text-secondary)]">
                    {error.details.map((d, idx) => (
                      <li key={idx}>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {d.field}:
                        </span>{' '}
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
          <section className="no-print rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] p-8 text-center">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Ready to plan your event
            </h2>
            <p className="mx-auto mt-1 max-w-xl text-sm text-[var(--text-secondary)]">
              Fill in the event brief above or pick a preset. Three specialized AI
              agents and deterministic server checks will collaborate to produce a
              verified plan.
            </p>
            <div className="mx-auto mt-6 grid max-w-3xl grid-cols-1 gap-3 text-left sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
                  <BrainCircuit className="h-4 w-4" aria-hidden="true" />
                  Mastermind
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Structures constraints, assigns owners, sets priorities, and maps task dependencies.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--success)]">
                  <Hammer className="h-4 w-4" aria-hidden="true" />
                  Workhorse
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Builds the chronological schedule, INR budget with contingency, and checklist.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--warning)]">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  Devil&apos;s Advocate
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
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

            <ScheduleTable
              schedule={result.plan.workhorse.schedule}
              eventDate={result.plan.input.date}
            />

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
