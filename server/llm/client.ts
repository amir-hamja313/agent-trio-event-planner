import { z } from 'zod';

export class LlmError extends Error {
  public readonly code:
    | 'NOT_CONFIGURED'
    | 'TIMEOUT'
    | 'API_ERROR'
    | 'MALFORMED_JSON'
    | 'SCHEMA_VALIDATION';
  public readonly statusCode: number;

  constructor(
    message: string,
    code:
      | 'NOT_CONFIGURED'
      | 'TIMEOUT'
      | 'API_ERROR'
      | 'MALFORMED_JSON'
      | 'SCHEMA_VALIDATION',
    statusCode = 502
  ) {
    super(message);
    this.name = 'LlmError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface LlmConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
}

const TRANSIENT_HTTP_STATUSES = new Set([429, 500, 502, 503, 504]);
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BASE_DELAY_MS = 250;

export function getLlmConfig(): LlmConfig {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.LLM_API_KEY ||
    ''
  ).trim();
  const baseUrl = (
    process.env.LLM_BASE_URL ||
    'https://generativelanguage.googleapis.com/v1beta/openai'
  )
    .trim()
    .replace(/\/+$/, '');
  const model = (
    process.env.GEMINI_MODEL ||
    process.env.LLM_MODEL ||
    'gemini-3.5-flash-lite'
  ).trim();
  const timeoutMs = Number(process.env.LLM_TIMEOUT_MS) || 45000;

  return { baseUrl, apiKey, model, timeoutMs };
}

export function isLlmConfigured(): boolean {
  const cfg = getLlmConfig();
  return (
    cfg.apiKey.length > 0 &&
    cfg.apiKey !== 'your_api_key_here' &&
    cfg.apiKey !== 'your_gemini_api_key_here' &&
    cfg.baseUrl.length > 0 &&
    cfg.model.length > 0
  );
}

export function getLlmConfigSummary(): {
  configured: boolean;
  model: string;
  baseUrlHost: string;
} {
  const cfg = getLlmConfig();
  let baseUrlHost = 'unconfigured';
  try {
    baseUrlHost = new URL(cfg.baseUrl).host;
  } catch {
    baseUrlHost = 'invalid-url';
  }
  return {
    configured: isLlmConfigured(),
    model: cfg.model,
    baseUrlHost,
  };
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new LlmError('Event planning timed out. Please try again.', 'TIMEOUT', 504));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new LlmError('Event planning timed out. Please try again.', 'TIMEOUT', 504));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function callLlmJson<T>({
  agentName,
  systemPrompt,
  userPrompt,
  schema,
  temperature = 0.2,
  signal,
  fetchImpl = fetch,
  maxRetries = DEFAULT_MAX_RETRIES,
  baseDelayMs = DEFAULT_BASE_DELAY_MS,
}: {
  agentName: string;
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  temperature?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  maxRetries?: number;
  baseDelayMs?: number;
}): Promise<T> {
  if (!isLlmConfigured()) {
    throw new LlmError(
      'AI planning service is not configured on the server.',
      'NOT_CONFIGURED',
      503
    );
  }

  const cfg = getLlmConfig();
  const endpoint = `${cfg.baseUrl}/chat/completions`;
  let lastError: LlmError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (signal?.aborted) {
      throw new LlmError(
        'Event planning timed out. Please try again.',
        'TIMEOUT',
        504
      );
    }

    const attemptController = new AbortController();
    let timedOutLocally = false;
    const onExternalAbort = () => attemptController.abort();
    signal?.addEventListener('abort', onExternalAbort, { once: true });
    const timer = setTimeout(() => {
      timedOutLocally = true;
      attemptController.abort();
    }, cfg.timeoutMs);

    let response: Response;
    try {
      response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: cfg.model,
          temperature,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: attemptController.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onExternalAbort);

      if (signal?.aborted && !timedOutLocally) {
        throw new LlmError(
          'Event planning timed out. Please try again.',
          'TIMEOUT',
          504
        );
      }

      const isTimeout = err instanceof Error && err.name === 'AbortError';
      console.error(
        `[${agentName}] Attempt ${attempt + 1} failed (${isTimeout ? 'timeout' : 'network'}):`,
        err instanceof Error ? err.message : 'Unknown error'
      );

      lastError = new LlmError(
        isTimeout
          ? 'The AI planning service timed out. Please try again.'
          : 'Unable to reach the AI planning service. Please try again.',
        isTimeout ? 'TIMEOUT' : 'API_ERROR',
        isTimeout ? 504 : 502
      );

      if (attempt < maxRetries) {
        await sleep(baseDelayMs * Math.pow(2, attempt), signal);
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onExternalAbort);
    }

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      console.error(
        `[${agentName}] Attempt ${attempt + 1} HTTP ${response.status}:`,
        errBody.slice(0, 300) || response.statusText
      );

      const isTransient = TRANSIENT_HTTP_STATUSES.has(response.status);
      lastError = new LlmError(
        response.status === 429
          ? 'The AI planning service is busy. Please try again shortly.'
          : 'The AI planning service encountered an error. Please try again.',
        'API_ERROR',
        response.status >= 500 || response.status === 429 ? 502 : 502
      );

      if (isTransient && attempt < maxRetries) {
        await sleep(baseDelayMs * Math.pow(2, attempt), signal);
        continue;
      }
      throw lastError;
    }

    // Never retry malformed JSON or schema validation failures
    let payload: {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    try {
      payload = (await response.json()) as typeof payload;
    } catch {
      console.error(`[${agentName}] Provider returned non-JSON HTTP response.`);
      throw new LlmError(
        'The AI planning service returned an invalid response. Please try again.',
        'MALFORMED_JSON',
        502
      );
    }

    const rawContent = payload.choices?.[0]?.message?.content;
    if (!rawContent || typeof rawContent !== 'string') {
      console.error(`[${agentName}] Provider returned empty message content.`);
      throw new LlmError(
        'The AI planning service returned an empty response. Please try again.',
        'MALFORMED_JSON',
        502
      );
    }

    if (rawContent.length > 100_000) {
      console.error(`[${agentName}] Provider output exceeded 100KB limit (${rawContent.length} chars).`);
      throw new LlmError(
        'The AI planning service returned an oversized response. Please try again.',
        'MALFORMED_JSON',
        502
      );
    }

    const jsonText = extractJsonText(rawContent);
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      console.error(`[${agentName}] Provider returned malformed JSON content.`);
      throw new LlmError(
        'The AI planning service returned malformed data. Please try again.',
        'MALFORMED_JSON',
        502
      );
    }

    const validated = schema.safeParse(parsed);
    if (!validated.success) {
      const issueSummary = validated.error.issues
        .slice(0, 4)
        .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
        .join('; ');
      console.error(`[${agentName}] Schema validation failed: ${issueSummary}`);
      throw new LlmError(
        'The AI planning service returned an unexpected format. Please try again.',
        'SCHEMA_VALIDATION',
        502
      );
    }

    return validated.data;
  }

  throw (
    lastError ??
    new LlmError(
      'The AI planning service is temporarily unavailable. Please try again.',
      'API_ERROR',
      502
    )
  );
}
