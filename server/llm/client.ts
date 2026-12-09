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
  // Strip markdown code fences if present
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  // Fallback: locate first '{' and last '}'
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export async function callLlmJson<T>({
  agentName,
  systemPrompt,
  userPrompt,
  schema,
  temperature = 0.2,
}: {
  agentName: string;
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  temperature?: number;
}): Promise<T> {
  if (!isLlmConfigured()) {
    throw new LlmError(
      'LLM API is not configured. Set LLM_API_KEY (or GEMINI_API_KEY), LLM_BASE_URL, and LLM_MODEL in your server environment.',
      'NOT_CONFIGURED',
      503
    );
  }

  const cfg = getLlmConfig();
  const endpoint = `${cfg.baseUrl}/chat/completions`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

  let response: Response;
  try {
    response = await fetch(endpoint, {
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
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.name === 'AbortError') {
      throw new LlmError(
        `${agentName} timed out after ${cfg.timeoutMs}ms.`,
        'TIMEOUT',
        504
      );
    }
    throw new LlmError(
      `${agentName} network error: ${err instanceof Error ? err.message : 'Unknown error'}`,
      'API_ERROR',
      502
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new LlmError(
      `${agentName} API error (${response.status}): ${errBody.slice(0, 300) || response.statusText}`,
      'API_ERROR',
      response.status >= 500 ? 502 : response.status
    );
  }

  let payload: {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    throw new LlmError(
      `${agentName} received non-JSON HTTP response from LLM provider.`,
      'MALFORMED_JSON',
      502
    );
  }

  const rawContent = payload.choices?.[0]?.message?.content;
  if (!rawContent || typeof rawContent !== 'string') {
    throw new LlmError(
      `${agentName} received empty content from LLM provider.`,
      'MALFORMED_JSON',
      502
    );
  }

  const jsonText = extractJsonText(rawContent);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new LlmError(
      `${agentName} returned malformed JSON that could not be parsed.`,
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
    throw new LlmError(
      `${agentName} output failed schema validation: ${issueSummary}`,
      'SCHEMA_VALIDATION',
      502
    );
  }

  return validated.data;
}
