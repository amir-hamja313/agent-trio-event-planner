# The Agent Trio — AI Event Planner

A full-stack AI Event Planner powered by three specialized, independent agents (**Mastermind**, **Workhorse**, and **Devil's Advocate**) backed by **deterministic server-side validation** and a single bounded revision cycle.

## Demo Video

- [Watch Demo Walkthrough (Google Drive)](https://drive.google.com/file/d/1pc7836SfRwXUvbDJRckcYlQASo590hCR/view?usp=drive_link)

## Architecture

```text
React + Vite + TypeScript + Tailwind CSS (src/)
              │
              ▼
Express API Server (server/index.ts)
              │
      Orchestrator (server/orchestration/planOrchestrator.ts)
       ├── 1. Mastermind Agent (task breakdown, owners, priorities, dependencies)
       ├── 2. Workhorse Agent (schedule, INR budget + contingency, checklist)
       ├── 3. Deterministic Validator (budget ceiling, chronological/overlap checks)
       ├── 4. Devil's Advocate Agent (audit, risks, corrections)
       └── 5. Optional 1-Cycle Revision (Workhorse -> Validator -> Devil's Advocate)
```

- All AI calls run server-side using `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL` (with optional `GEMINI_API_KEY` fallback). API keys are never exposed to the browser.
- Every agent response is parsed and validated with **Zod** schemas (`server/schemas/planSchemas.ts`).
- Deterministic validation (`server/validation/planValidator.ts`) guarantees that an invalid plan is never marked `approved`.

## Prerequisites

- Node.js 20+ and npm 10+
- An API key for an OpenAI-compatible LLM endpoint (e.g., Google Gemini via `https://generativelanguage.googleapis.com/v1beta/openai`, OpenAI, OpenRouter, or Groq).

## Setup & Running Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set your API key:
   ```bash
   cp .env.example .env
   ```
   Edit `.env`:
   ```env
   PORT=3000
   CLIENT_ORIGIN=http://localhost:5173
   LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
   LLM_API_KEY=your_actual_api_key_here
   LLM_MODEL=gemini-3.5-flash-lite
   ```

3. **Run in development mode (Express + Vite):**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:8080` (or `PORT` from `.env`)

4. **Build and run in production:**
   ```bash
   npm run build
   NODE_ENV=production CLIENT_ORIGIN=https://your-service.run.app npm start
   ```

## Google Cloud Run Deployment

### Execution Limits & Security Notes

- **Agent Call Sequence & Revisions**: Runs at most **5 LLM calls** (`Mastermind` → `Workhorse` → `Devil's Advocate`, plus at most **1** `Workhorse` revision → final `Devil's Advocate` when needed).
- **Pipeline Timeout**: Bounded by `PIPELINE_TIMEOUT_MS` (default `75000` ms / 75s).
- **Rate Limiting**: In-memory limiter (`15` requests per `5` minutes per IP); note that on Cloud Run this limit is **instance-local** per container instance.
- **CORS**: Development allows `localhost`; production requires `CLIENT_ORIGIN` for cross-origin requests (same-host requests remain allowed; unauthorized cross-origin requests return `403`).
- **Zod Advisory (`GHSA-mrhx-c7xc-m3w5`)**: Currently pinned on `zod@^3.24.2` to preserve v3 schema compatibility, mitigated via `64 KB` request body limits, `100 KB` LLM output limits, and explicit `.max()` array bounds on all schemas. Upgrading to `zod@^4.6.7` is documented as a future major migration.

### Required Environment Variables

- `GEMINI_API_KEY` — Required server-side Gemini API key (never exposed to browser).
- `GEMINI_MODEL` — Optional model override (default: `gemini-3.5-flash-lite`).
- `CLIENT_ORIGIN` — Recommended in production (`NODE_ENV=production`) for cross-origin access; unauthorized cross-origin requests are rejected with `403`.
- `PORT` — Automatically injected by Cloud Run (default: `8080`).
- `PIPELINE_TIMEOUT_MS` — Optional overall orchestration timeout in ms (default: `75000`).

### Test & Build Commands

```bash
npm test
npm run typecheck
npm run build
```

### Deploy Command

```bash
gcloud run deploy agent-trio-event-planner \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,GEMINI_MODEL=gemini-3.5-flash-lite,CLIENT_ORIGIN=https://YOUR_CLOUD_RUN_URL" \
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest"
```

### Smoke-Test Procedure

1. Verify health check:
   ```bash
   curl https://YOUR_CLOUD_RUN_URL/api/health
   ```
   Expect HTTP `200` with `{"status":"ok","service":"agent-trio",...}`.
2. Open `/planner` in your browser, generate a small test event, and confirm Mastermind, Workhorse, Devil's Advocate, and deterministic validation complete cleanly.

## API Endpoints

- `GET /api/health` — Returns server status and LLM configuration status (without exposing secrets).
- `POST /api/plan` — Validates input, runs the three-agent pipeline + deterministic checks, and returns the complete plan, review, validation report, and agent trace.
- `POST /api/plan/validate` — Runs deterministic validation on a plan payload.

## Prompt Documentation

Actual system and user prompts used by each agent are documented in [`prompts/`](prompts/):
- [`prompts/mastermind.md`](prompts/mastermind.md)
- [`prompts/workhorse.md`](prompts/workhorse.md)
- [`prompts/devils-advocate.md`](prompts/devils-advocate.md)
