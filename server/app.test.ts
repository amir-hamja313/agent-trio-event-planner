import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp, isOriginAllowed, parseAllowedOrigins } from './app.js';
import { LlmError } from './llm/client.js';

async function withServer(
  app: ReturnType<typeof createApp>,
  fn: (baseUrl: string) => Promise<void>
) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('CORS production behavior: allows configured CLIENT_ORIGIN, rejects others, rejects when missing', () => {
  const allowed = parseAllowedOrigins('https://agent-trio.example.com');
  assert.equal(isOriginAllowed(undefined, 'production', []), true);
  assert.equal(isOriginAllowed('https://evil.example.com', 'production', []), false);
  assert.equal(isOriginAllowed('https://agent-trio.example.com', 'production', allowed), true);
  assert.equal(isOriginAllowed('https://other.example.com', 'production', allowed), false);
  assert.equal(isOriginAllowed('http://localhost:5173', 'development', []), true);
});

test('CORS rejects unauthorized cross-origin HTTP request with 403', async () => {
  const app = createApp({
    nodeEnv: 'production',
    clientOrigin: 'https://allowed.example.com',
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(res.status, 403);
    const body = (await res.json()) as { code: string };
    assert.equal(body.code, 'CORS_FORBIDDEN');
  });
});

test('GET /api/health returns 200 without exposing secrets', async () => {
  const app = createApp({ nodeEnv: 'production', clientOrigin: 'https://allowed.example.com' });
  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { status: string; service: string; version: string };
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'agent-trio');
    assert.ok(typeof body.version === 'string');
    const raw = JSON.stringify(body);
    assert.ok(!raw.includes('apiKey'));
  });
});

test('POST /api/plan returns safe error responses without stack traces', async () => {
  const app = createApp({
    nodeEnv: 'production',
    clientOrigin: 'https://allowed.example.com',
    orchestrate: async () => {
      throw new LlmError('Event planning timed out before completion. Please try again.', 'TIMEOUT', 504);
    },
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: 'Workshop',
        date: '2026-12-30',
        budget: 50000,
        guests: 100,
      }),
    });
    assert.equal(res.status, 504);
    const body = (await res.json()) as { error: string; code: string; stack?: unknown };
    assert.equal(body.code, 'TIMEOUT');
    assert.equal(body.stack, undefined);
    assert.ok(!body.error.includes('D:\\'));
  });
});
