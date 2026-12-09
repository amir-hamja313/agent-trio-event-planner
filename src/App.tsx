import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BrainCircuit,
  Hammer,
  Moon,
  ShieldAlert,
  Sparkles,
  Sun,
} from 'lucide-react';
import { BudgetBreakdown } from './components/BudgetBreakdown';
import { Checklist } from './components/Checklist';
import { EventDetailsPage } from './components/EventDetailsPage';
import { EventForm } from './components/EventForm';
import { ExportActions } from './components/ExportActions';
import { HomePage } from './components/HomePage';
import { PlanSummary } from './components/PlanSummary';
import { PlanningProgress } from './components/PlanningProgress';
import { ScheduleTable } from './components/ScheduleTable';
import { ValidationAlerts } from './components/ValidationAlerts';
import { ApiError, fetchHealth, generateEventPlan } from './services/api';
import {
  createSavedEventRecord,
  deleteSavedEventById,
  LEGACY_STORAGE_KEY_V1,
  loadAllSavedEvents,
  parsePersistedState,
  STORAGE_KEY_V2,
  upsertSavedEvent,
  type PersistedState,
  type SavedEventRecord,
} from './utils/storage';
import type {
  HealthResponse,
  OrchestratedPlanResponse,
  PlanningInput,
} from './types/plan';

const THEME_STORAGE_KEY = 'agent-trio-theme';

type Theme = 'dark' | 'light';

type Route =
  | { page: 'home' }
  | { page: 'planner' }
  | { page: 'event'; eventId: string };

function parseRoute(pathname: string): Route {
  if (pathname === '/planner') {
    return { page: 'planner' };
  }
  const eventMatch = pathname.match(/^\/events\/([^/]+)$/);
  if (eventMatch) {
    return { page: 'event', eventId: decodeURIComponent(eventMatch[1]) };
  }
  return { page: 'home' };
}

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
  } catch {
    // Ignore storage errors
  }
  return {
    version: 2,
    input: DEFAULT_INPUT,
    result: null,
    completedChecklist: [],
  };
}

export function App() {
  const initial = loadPersistedState();
  const [route, setRoute] = useState<Route>(() =>
    parseRoute(window.location.pathname)
  );
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [savedEvents, setSavedEvents] = useState<SavedEventRecord[]>(() =>
    loadAllSavedEvents()
  );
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
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path);
      setRoute(parseRoute(path));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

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

      const record = createSavedEventRecord(data, []);
      setSavedEvents((prev) => upsertSavedEvent(prev, record));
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
    setCompletedChecklist((prev) => {
      const next = prev.includes(index)
        ? prev.filter((i) => i !== index)
        : [...prev, index];

      if (result) {
        const existing = savedEvents.find((e) => e.id === result.plan.planId);
        if (existing) {
          const updated: SavedEventRecord = {
            ...existing,
            completedChecklist: next,
          };
          setSavedEvents((events) => upsertSavedEvent(events, updated));
        }
      }
      return next;
    });
  };

  const handleToggleSavedEventChecklist = (eventId: string, index: number) => {
    setSavedEvents((prev) => {
      const target = prev.find((e) => e.id === eventId);
      if (!target) return prev;
      const nextChecklist = target.completedChecklist.includes(index)
        ? target.completedChecklist.filter((i) => i !== index)
        : [...target.completedChecklist, index];
      const updated: SavedEventRecord = {
        ...target,
        completedChecklist: nextChecklist,
      };
      if (result?.plan.planId === eventId) {
        setCompletedChecklist(nextChecklist);
      }
      return upsertSavedEvent(prev, updated);
    });
  };

  const handleDeleteEvent = (eventId: string) => {
    setSavedEvents((prev) => deleteSavedEventById(prev, eventId));
    if (result?.plan.planId === eventId) {
      setResult(null);
      setCompletedChecklist([]);
    }
    if (route.page === 'event' && route.eventId === eventId) {
      navigate('/');
    }
  };

  const handleReset = () => {
    setResult(null);
    setCompletedChecklist([]);
    setError(null);
    localStorage.removeItem(STORAGE_KEY_V2);
    localStorage.removeItem(LEGACY_STORAGE_KEY_V1);
  };

  const activeEvent =
    route.page === 'event'
      ? savedEvents.find((e) => e.id === route.eventId) ?? null
      : null;

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)]">
      {/* Minimal Header */}
      <header className="no-print sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-base font-bold tracking-tight text-[var(--text-primary)]">
              The Agent Trio
            </span>
          </button>

          <div className="flex items-center gap-2.5">
            {route.page === 'planner' && (
              <>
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
                ) : null}
              </>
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

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {route.page === 'home' && (
          <HomePage
            events={savedEvents}
            onNavigate={navigate}
            onDeleteEvent={handleDeleteEvent}
          />
        )}

        {route.page === 'event' && (
          <EventDetailsPage
            event={activeEvent}
            onBack={() => navigate('/')}
            onToggleChecklist={handleToggleSavedEventChecklist}
            onDeleteEvent={handleDeleteEvent}
          />
        )}

        {route.page === 'planner' && (
          <div className="space-y-6">
            <div className="no-print">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-border)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Events
              </button>
            </div>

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

            {isLoading && <PlanningProgress isLoading={true} />}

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
                  validationErrors={result.validation.errors}
                />

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <BudgetBreakdown
                    budget={result.plan.workhorse.budget}
                    totalBudget={result.plan.input.budget}
                    guests={result.plan.input.guests}
                    validation={result.validation}
                    contingencyNotes={result.plan.workhorse.contingencyNotes}
                  />

                  <Checklist
                    checklist={result.plan.workhorse.checklist}
                    eventDate={result.plan.input.date}
                    completedIndices={completedChecklist}
                    onToggle={handleToggleChecklist}
                  />
                </div>

                <PlanningProgress
                  isLoading={false}
                  trace={result.agentTrace}
                  durationMs={result.durationMs}
                  revisionPerformed={result.review.revisionPerformed}
                />
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
