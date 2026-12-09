import assert from 'node:assert/strict';
import test from 'node:test';
import { z } from 'zod';
import { callLlmJson, LlmError } from './client.js';

const TestSchema = z.object({ ok: z.boolean() });

function withTestEnv(fn: () => Promise<void>) {
  return async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    const prevTimeout = process.env.LLM_TIMEOUT_MS;
    process.env.GEMINI_API_KEY = 'test-secret-key-do-not-leak';
    process.env.LLM_TIMEOUT_MS = '500';
    try {
      await fn();
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
      if (prevTimeout === undefined) delete process.env.LLM_TIMEOUT_MS;
      else process.env.LLM_TIMEOUT_MS = prevTimeout;
    }
  };
}

test(
  'retries on 429 and 503 (up to 2 retries) and succeeds on 3rd attempt',
  withTestEnv(async () => {
    let calls = 0;
    const mockFetch: typeof fetch = async () => {
      calls++;
      if (calls === 1) return new Response('rate limited', { status: 429 });
      if (calls === 2) return new Response('unavailable', { status: 503 });
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const result = await callLlmJson({
      agentName: 'TestAgent',
      systemPrompt: 'sys',
      userPrompt: 'usr',
      schema: TestSchema,
      fetchImpl: mockFetch,
      baseDelayMs: 5,
    });

    assert.equal(calls, 3);
    assert.deepEqual(result, { ok: true });
  })
);

test(
  'does not retry on malformed JSON and returns safe error',
  withTestEnv(async () => {
    let calls = 0;
    const mockFetch: typeof fetch = async () => {
      calls++;
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{not-valid-json' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    await assert.rejects(
      () =>
        callLlmJson({
          agentName: 'TestAgent',
          systemPrompt: 'sys',
          userPrompt: 'usr',
          schema: TestSchema,
          fetchImpl: mockFetch,
          baseDelayMs: 5,
        }),
      (err: unknown) => {
        assert.ok(err instanceof LlmError);
        assert.equal(err.code, 'MALFORMED_JSON');
        assert.equal(calls, 1);
        assert.ok(!err.message.includes('test-secret-key'));
        return true;
      }
    );
  })
);

test(
  'retries on network timeout up to maxRetries and returns 504 TIMEOUT',
  withTestEnv(async () => {
    let calls = 0;
    const mockFetch: typeof fetch = async () => {
      calls++;
      const abortErr = new Error('The operation was aborted');
      abortErr.name = 'AbortError';
      throw abortErr;
    };

    await assert.rejects(
      () =>
        callLlmJson({
          agentName: 'TestAgent',
          systemPrompt: 'sys',
          userPrompt: 'usr',
          schema: TestSchema,
          fetchImpl: mockFetch,
          maxRetries: 2,
          baseDelayMs: 5,
        }),
      (err: unknown) => {
        assert.ok(err instanceof LlmError);
        assert.equal(err.code, 'TIMEOUT');
        assert.equal(err.statusCode, 504);
        assert.equal(calls, 3);
        return true;
      }
    );
  })
);
