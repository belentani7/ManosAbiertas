import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
test('historical capsule activities are available in four languages without a network dependency', () => {
  const section = read('campus/index.html').match(/<section id="agente"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  for (const language of ['pt','es','en','ca']) assert.ok(section.includes('lang="'+language+'"'));
  assert.equal((section.match(/<details>/g)||[]).length,4);
  assert.equal((section.match(/<summary>/g)||[]).length,4);
  assert.doesNotMatch(section, /<script|<iframe|<form|https?:\/\//i);
  assert.ok(read('campus/index.html').includes('href="#agente"'));
});
test('campus displays the actual forty-question bridge exam', () => {
  const quiz = JSON.parse(read('campus/cursos/falsos-amigos-pt-es/quiz.json'));
  assert.equal(quiz.length,40);
  assert.match(read('campus/index.html'),/quiz 40 preguntas/);
});
