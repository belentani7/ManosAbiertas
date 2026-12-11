#!/usr/bin/env node
// End-to-end check against a running Manos Abiertas server (npm run dev/start).
// Usage: node scripts/e2e-accounts.mjs [baseUrl]
const base = (process.argv[2] || process.env.E2E_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const stamp = Date.now();
const email = `e2e-${stamp}@manos.test`;
let cookie = '';

function status(label, value) {
  console.log(`${label.padEnd(48)} ${value}`);
}

async function call(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const response = await fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = response.headers.getSetCookie?.() ?? [];
  if (setCookie[0]) cookie = setCookie[0].split(';')[0];
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  return { status: response.status, data };
}

const health = await call('/api/health');
status('GET /api/health', health.status);

const reg = await call('/api/auth/register', {
  method: 'POST',
  body: { email, name: 'E2E', password: 'e2e-password-123' },
});
status('POST /api/auth/register', `${reg.status} ${reg.data?.user?.email ?? ''}`);

const me = await call('/api/auth/me');
status('GET /api/auth/me', `${me.status} ${me.data?.user?.email ?? ''}`);

await call('/api/me/progress', {
  method: 'POST',
  body: { items: { 'ofimatica-word/l1': true, 'ofimatica-word/l2': true } },
});
const progress = await call('/api/me/progress');
status('GET /api/me/progress', `${progress.status} ${Object.keys(progress.data?.items ?? {}).length} items`);

const cred = await call('/api/me/credentials', {
  method: 'POST',
  body: {
    programSlug: 'ofimatica-word',
    programTitle: 'Office sin Miedo · Word',
    requiredItems: ['ofimatica-word/l1', 'ofimatica-word/l2'],
  },
});
const code = cred.data?.credential?.code ?? '';
status('POST /api/me/credentials', `${cred.status} ${code}`);

const verify = await call(`/api/credentials/${code}`);
status('GET /api/credentials/:code', `${verify.status} valid=${verify.data?.valid}`);

const admin = await call('/api/admin/stats');
status('GET /api/admin/stats (student)', admin.status);

const page = await fetch(`${base}/es/cuenta`);
status('GET /es/cuenta', page.status);
const verifyPage = code ? await fetch(`${base}/es/verificar/${code}`) : null;
status('GET /es/verificar/:code', verifyPage ? verifyPage.status : 'skipped');

await call('/api/auth/logout', { method: 'POST' });
const meAfter = await call('/api/auth/me');
status('GET /api/auth/me after logout', meAfter.status);
