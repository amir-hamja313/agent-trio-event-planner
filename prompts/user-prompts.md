# User Prompts Log (Antigravity Session)

This file documents the actual prompts used to build, harden, design, and prepare **The Agent Trio** (`agent-trio-event-planner`) through Antigravity.

---

## 1. Repository Rules & Setup
> Established hackathon constraints: stay on `main`, never create extra branches, never commit `node_modules`/`.env`/secrets, keep repo under 10 MB, commit meaningful milestones, preserve commit history, and document prompts in `prompts/`.

## 2. Initial Full-Stack MVP Build (`6fa68b0`)
> Instructed Antigravity (as a senior full-stack developer) to build **The Agent Trio** from scratch using React + Vite + TypeScript + Tailwind CSS, Node.js + Express, configurable LLM API, and LocalStorage persistence:
> - Event creation form (`eventType`, `date`, `budget` in INR, `guests`, optional `location`, optional `preferredStartTime`).
> - Three independent JSON-structured agents (**Mastermind**, **Workhorse**, **Devil's Advocate**) with a 1-cycle revision loop.
> - Deterministic server-side validation for budget, schedule, and checklist completeness.
> - `POST /api/plan`, `GET /api/health`, `POST /api/plan/validate`.
> - Interactive dashboard with print-friendly view and JSON/Markdown export.

## 3. Model Update (`17acd08`)
> Reported that `models/gemini-2.5-flash` was no longer available to new users and requested updating the default model to `gemini-3.5-flash-lite`.

## 4. Visual Refinement — Initial Dark Theme (`b76700f`)
> Requested a dark SaaS dashboard theme (`#0B0D12` background, `#131720` cards, `#191F2B` elevated surfaces, `#252C3A` borders, `#F1F3F8` / `#929BAD` text, `#8B7CFF` accent) with a persistent light/dark toggle defaulting to dark mode.

## 5. Initial GitHub Publish (`9292619`)
> Requested connecting and pushing the existing local `main` branch to the empty GitHub repository (`https://github.com/amir-hamja313/agent-trio-event-planner.git`) without force-pushing or exposing secrets.

## 6. P0 & P1 Code Audit Fixes (`b3eb8d8`)
> Applied fixes from an independent Codex code audit across 7 phases:
> - Phase 1: Added regression tests for the deterministic validator (`server/validation/planValidator.test.ts`).
> - Phase 2 (P0): Fixed overnight scheduling with `startDayOffset` / `endDayOffset` and normalized minute intervals.
> - Phase 3 (P0): Fixed approval logic in `planOrchestrator.ts` (`needs_correction`, unresolved high-severity issues, and deterministic errors always block approval).
> - Phase 4 (P1): Added budget-per-guest, catering-per-guest, explicit reserve checks, and configurable heuristic feasibility thresholds.
> - Phase 5 (P1): Added resource-aware parallel schedule validation.
> - Phase 6–7: Handled infeasible events clearly and verified tests, typecheck, and production build.

## 7. Stale `localStorage` Crash Fix (`f082da9`)
> Reported `TypeError: Cannot read properties of undefined (reading 'toLocaleString')` in `BudgetBreakdown.tsx` when restoring older `agent-trio-state-v1` plans missing newer per-guest metrics. Added `agent-trio-state-v2` schema validation/migration (`src/utils/storage.ts`) and defensive numeric formatting.

## 8. Minimal Homepage & Routing (`7d3221d`)
> Requested a minimal homepage (`/`) with `"Your events, thoughtfully planned."`, `"Create New Event"` (`/planner`), saved events list (`agent-trio:events`, newest first, up to 10), empty state (`"No events planned yet."`), delete confirmation, and saved event details (`/events/:id`) without re-calling Gemini.

## 9. Non-Technical Result Page UX (`06f1703`)
> Requested simplifying the event result page for non-technical users: plain-language **Final Planning Status** (`Ready to use`, `Ready with warnings`, `Needs attention`), schedule duration and conflict badges, per-guest budget context, phased checklist (**Before the Event**, **Event Day**, **After the Event**), plain-language **Potential Problems**, and a collapsed `"How this plan was reviewed"` section.

## 10. Mindly Design System Implementation (`97b81f5`)
> Provided `mindly-design-system-ui-implementation-guide-DESIGN.md` as the visual source of truth: Outfit typography, `#438BEF` blue accent, `52px`/`26px` pill buttons and inputs (`height / 2`), `24px` cards with `20px` padding, Liquid Glass chips, and floating dark bottom navigation bar.

## 11. End-to-End Hardening (`6d0f7f5`)
> Requested fixing and hardening date input validation (`src/utils/formValidation.ts`), restoring full `agentTrace` visibility inside `"How this plan was reviewed"`, verifying delete confirmation, duplicate-submit prevention, and error handling.

## 12. Form Reset & Empty Initial State (`60063cf`, `e72fdcd`)
> Reported that the planner form retained previous values after event creation and opened with prefilled sample values (`2026-12-23`, `₹50,000`, `100`). Updated `EventForm` and `App.tsx` to start with empty fields by default and reset to empty after successful creation while preserving input on API failure.

## 13. Dark Mode (`#1C1C1C`), Hover & Icon Responsiveness (`5332b93`, `69e0a24`, `f794bf6`)
> Requested Mindly-aligned dark mode using `#1C1C1C` neutral dark surfaces (instead of dark blue), pointer cursors, hover micro-interactions, and responsive `flex-shrink` icon protection.

## 14. Cloud Run Deployment & Production Readiness (`bb2e5ff`, `ed50f20`)
> Requested preparing for Google Cloud Run (`Dockerfile`, `.dockerignore`, `PORT=8080`, `GEMINI_API_KEY`, `GEMINI_MODEL`, relative frontend `/api/*` URLs) and fixing production-readiness audit findings:
> - Strict `CLIENT_ORIGIN` enforcement in `NODE_ENV=production`.
> - Bounded Gemini retries (`maxRetries = 2` on `429`/`500`/`502`/`503`/`504`/timeout, no retry on malformed JSON/schema errors).
> - Pipeline-level orchestration timeout (`75s`).
> - Safe `GET /api/health` and secret-free error responses.
> - Bounded `GET /api/health` and production CORS verification.
