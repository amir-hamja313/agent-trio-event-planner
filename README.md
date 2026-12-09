# The Agent Trio — AI Event Planner

A full-stack AI Event Planner powered by three specialized, independent agents (**Mastermind**, **Workhorse**, and **Devil's Advocate**) backed by **deterministic server-side validation** and a single bounded revision cycle.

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
   - Backend API: `http://localhost:3000`

4. **Build and run in production:**
   ```bash
   npm run build
   npm start
   ```

## API Endpoints

- `GET /api/health` — Returns server status and LLM configuration status (without exposing secrets).
- `POST /api/plan` — Validates input, runs the three-agent pipeline + deterministic checks, and returns the complete plan, review, validation report, and agent trace.
- `POST /api/plan/validate` — Runs deterministic validation on a plan payload.

## Prompt Documentation

Actual system and user prompts used by each agent are documented in [`prompts/`](prompts/):
- [`prompts/mastermind.md`](prompts/mastermind.md)
- [`prompts/workhorse.md`](prompts/workhorse.md)
- [`prompts/devils-advocate.md`](prompts/devils-advocate.md)
