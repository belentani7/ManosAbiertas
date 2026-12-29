import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb, migrate, ensureMeta } from '../core/db.js';
import { createApp } from '../core/app.js';
import { registerLms, seedLms, LMS_SCHEMA } from '../core/lms.js';

async function boot() {
  const db = openDb(':memory:');
  ensureMeta(db);
  migrate(db, LMS_SCHEMA);
  seedLms(db, {
    admin: { email: 'admin@test.local', password: 'clave-admin-1234', name: 'Admin' },
    courses: [{
      slug: 'demo', title: 'Demo', summary: 's',
      modules: [{ title: 'M1', lessons: [{
        slug: 'l1', title: 'L1', content_md: '# Hola', duration_min: 5,
        quiz: { title: 'Q1', pass_score: 70, questions: [{ prompt: 'p', options: ['a', 'b'], answer_index: 1, explanation: 'e' }] },
      }] }],
    }],
  });
  const app = createApp({ db, secret: 'test-secret' });
  registerLms(app, { db, secret: 'test-secret' });
  await new Promise((r) => app.server.listen(0, r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  return { db, app, base };
}

test('salud, listado y detalle de curso', async () => {
  const { app, base } = await boot();
  try {
    const list = await (await fetch(`${base}/api/courses`)).json();
    assert.equal(list.total, 1);
    const detail = await (await fetch(`${base}/api/courses/demo`)).json();
    assert.equal(detail.course.lessons_count, 1);
    assert.equal(detail.course.modules[0].lessons[0].slug, 'l1');
  } finally { app.server.close(); }
});

test('registro, inscripcion, progreso, quiz y certificado', async () => {
  const { app, base } = await boot();
  const post = (path, body, token) => fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  try {
    const reg = await (await post('/api/auth/register', { email: 'a@b.c', password: '12345678', name: 'Ana' })).json();
    assert.ok(reg.token);
    await post('/api/courses/demo/enroll', {}, reg.token);
    const detail = await (await fetch(`${base}/api/courses/demo`)).json();
    const lesson = detail.course.modules[0].lessons[0];
    const quiz = await (await fetch(`${base}/api/lessons/${lesson.id}/quiz`)).json();
    assert.equal(quiz.quiz.questions[0].answer_index, undefined);
    const attempt = await (await post(`/api/quizzes/${quiz.quiz.id}/attempt`, { answers: [1] }, reg.token)).json();
    assert.equal(attempt.passed, true);
    assert.equal(attempt.score, 100);
    const enr = await (await fetch(`${base}/api/me/enrollments`, { headers: { authorization: `Bearer ${reg.token}` } })).json();
    assert.equal(enr.enrollments[0].percent, 100);
    const certs = await (await fetch(`${base}/api/me/certificates`, { headers: { authorization: `Bearer ${reg.token}` } })).json();
    assert.equal(certs.certificates.length, 1);
    const verify = await (await fetch(`${base}/api/certificates/${certs.certificates[0].code}`)).json();
    assert.equal(verify.valid, true);
  } finally { app.server.close(); }
});

test('proteccion de rutas y roles', async () => {
  const { app, base } = await boot();
  try {
    const anon = await fetch(`${base}/api/me/enrollments`);
    assert.equal(anon.status, 401);
    const reg = await (await fetch(`${base}/api/auth/register`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'z@b.c', password: '12345678' }),
    })).json();
    const stats = await fetch(`${base}/api/admin/stats`, { headers: { authorization: `Bearer ${reg.token}` } });
    assert.equal(stats.status, 403);
    const login = await (await fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@test.local', password: 'clave-admin-1234' }),
    })).json();
    const adm = await (await fetch(`${base}/api/admin/stats`, { headers: { authorization: `Bearer ${login.token}` } })).json();
    assert.equal(adm.stats.courses, 1);
  } finally { app.server.close(); }
});

test('token manipulado es rechazado', async () => {
  const { app, base } = await boot();
  try {
    const res = await fetch(`${base}/api/auth/me`, { headers: { authorization: 'Bearer a.b.c' } });
    assert.equal(res.status, 401);
  } finally { app.server.close(); }
});
