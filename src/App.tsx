import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BrainCircuit,
  CalendarPlus,
  Hammer,
  Home,
  Moon,
  ShieldCheck,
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
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [route, setRoute] = useState<Route>(() =>
    parseRoute(window.location.pathname)
  );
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
  const [formResetKey, setFormResetKey] = useState(0);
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
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (path: string) => {
    if (path === '/planner') {
      setError(null);
    }
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path);
      setRoute(parseRoute(path));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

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
    if (isLoading) return;
    setInput(submittedInput);
    setIsLoading(true);
    setError(null);

    try {
      const data = await generateEventPlan(submittedInput);
      const record = createSavedEventRecord(data, []);
      setSavedEvents((prev) => upsertSavedEvent(prev, record));
      setResult(data);
      setCompletedChecklist([]);
      setInput(DEFAULT_INPUT);
      setFormResetKey((k) => k + 1);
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
      {/* Compact Mindly Header */}
      <header className="no-print sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-5 py-3.5">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="group flex cursor-pointer items-center gap-2.5 text-left transition hover:opacity-90 focus-visible:outline-none sm:gap-3"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-blue-tint)] text-[var(--color-primary)] transition-transform group-hover:scale-105 sm:h-10 sm:w-10">
              <Sparkles className="h-4.5 w-4.5 sm:h-5 sm:w-5" strokeWidth={1.85} aria-hidden="true" />
            </div>
            <div>
              <span className="block text-[16px] font-semibold tracking-tight text-[var(--text-primary)]">
                The Agent Trio
              </span>
              <span className="block text-[12px] text-[var(--text-secondary)]">
                {savedEvents.length === 0
                  ? 'AI Event Workspace'
                  : `${savedEvents.length} saved ${savedEvents.length === 1 ? 'event' : 'events'}`}
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2.5">
            {route.page === 'planner' && (
              <div>
                {healthError ? (
                  <span className="mindly-chip border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]">
                    API Offline
                  </span>
                ) : health ? (
                  <span
                    className="mindly-chip"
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
                    {health.llm.configured
                      ? `AI Ready (${health.llm.model})`
                      : 'API Key Missing'}
                  </span>
                ) : null}
              </div>
            )}

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="mindly-icon-btn"
            >
              {theme === 'dark' ? (
                <Sun className="h-4.5 w-4.5 text-[var(--warning)]" strokeWidth={1.85} aria-hidden="true" />
              ) : (
                <Moon className="h-4.5 w-4.5 text-[var(--color-primary)]" strokeWidth={1.85} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 pt-6 pb-28">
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
                className="mindly-btn mindly-btn--compact mindly-btn--glass"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                Back to Events
              </button>
            </div>

            <EventForm
              key={formResetKey}
              isLoading={isLoading}
              onSubmit={handleGenerate}
            />

            {error && (
              <div
                role="alert"
                className="no-print mindly-card border-[var(--danger-border)] bg-[var(--danger-soft)]"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-[var(--danger)]"
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                  <div>
                    <h2 className="text-[15px] font-semibold text-[var(--danger)]">
                      Could not generate plan
                    </h2>
                    <p className="mt-1 text-sm text-[var(--text-primary)]">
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
              <section className="no-print mindly-card text-center">
                <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">
                  Ready to plan your event
                </h2>
                <p className="mx-auto mt-1.5 max-w-lg text-sm text-[var(--text-secondary)]">
                  Enter your event details above or pick a preset. Three specialized AI
                  reviewers will structure, schedule, and verify your plan.
                </p>
                <div className="mt-5 grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
                  <div className="rounded-[20px] bg-[var(--bg-elevated)] p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-primary)]">
                      <BrainCircuit className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                      Mastermind
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      Maps goals, guest count, owners, and task priorities.
                    </p>
                  </div>
                  <div className="rounded-[20px] bg-[var(--bg-elevated)] p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--success)]">
                      <Hammer className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                      Workhorse
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      Builds the schedule, INR budget split, and action checklist.
                    </p>
                  </div>
                  <div className="rounded-[20px] bg-[var(--bg-elevated)] p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                      <ShieldCheck className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.85} aria-hidden="true" />
                      Devil&apos;s Advocate
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      Checks timing overlaps, tight budgets, and event-day risks.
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

      {/* Mindly Floating Bottom Navigation Bar */}
      <nav
        aria-label="Primary navigation"
        className="no-print fixed bottom-5 left-1/2 z-30 -translate-x-1/2"
      >
        <div
          style={{ boxShadow: 'var(--shadow-floating)' }}
          className="flex items-center gap-1.5 rounded-full border border-white/10 bg-[#000203] p-1.5"
        >
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-current={route.page === 'home' ? 'page' : undefined}
            className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full px-4 text-[13px] font-medium transition ${
              route.page === 'home'
                ? 'bg-white text-[#000203]'
                : 'text-white/80 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Home className="h-[19px] w-[19px]" strokeWidth={1.85} aria-hidden="true" />
            {route.page === 'home' && <span>Events</span>}
          </button>

          <button
            type="button"
            onClick={() => navigate('/planner')}
            aria-current={route.page === 'planner' ? 'page' : undefined}
            className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full px-4 text-[13px] font-medium transition ${
              route.page === 'planner'
                ? 'bg-white text-[#000203]'
                : 'text-white/80 hover:bg-white/10 hover:text-white'
            }`}
          >
            <CalendarPlus className="h-[19px] w-[19px]" strokeWidth={1.85} aria-hidden="true" />
            {route.page === 'planner' && <span>Planner</span>}
          </button>
        </div>
      </nav>
    </div>
  );
}

export default App;
