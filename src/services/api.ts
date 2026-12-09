import type {
  HealthResponse,
  OrchestratedPlanResponse,
  PlanningInput,
} from '../types/plan';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export class ApiError extends Error {
  public readonly code?: string;
  public readonly details?: Array<{ field: string; message: string }>;

  constructor(
    message: string,
    code?: string,
    details?: Array<{ field: string; message: string }>
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
  }
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) {
    throw new ApiError('Unable to reach backend health endpoint.');
  }
  return res.json() as Promise<HealthResponse>;
}

export async function generateEventPlan(
  input: PlanningInput
): Promise<OrchestratedPlanResponse> {
  const res = await fetch(`${API_BASE}/api/plan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
    details?: Array<{ field: string; message: string }>;
  } & Partial<OrchestratedPlanResponse>;

  if (!res.ok) {
    throw new ApiError(
      data.error || `Request failed with status ${res.status}`,
      data.code,
      data.details
    );
  }

  return data as OrchestratedPlanResponse;
}
