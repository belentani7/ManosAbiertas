import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const read = file => readFileSync(file, 'utf8');

test('home and campus keep study navigation inside Manos Abiertas', () => {
  for (const prefix of ['', 'public/']) {
    const home = read(prefix + 'index.html');
    assert.match(home, /href="\.\/taller-aula\.html"/);
    assert.ok(existsSync(prefix + 'taller-aula.html'));
    for (const file of ['index.html', 'campus/index.html']) {
      const html = read(prefix + file);
      assert.match(html, /href="\.{1,2}\/plan\.html"/);
      assert.doesNotMatch(html, /href="https:\/\/www\.belentani\.es\/"/);
    }
  }
});

test('plan addresses 208 distinct levels with four existing translations each', () => {
  const data = read('assets/plan-data.js');
  assert.equal(data, read('public/assets/plan-data.js'));
  const modules = JSON.parse(data.split(' = ')[1].trim().slice(0, -1));
  assert.equal(modules.length, 8);
  const files = new Set();
  for (const m of modules) {
    assert.equal(m.lessons.length, 26);
    for (const {level, goals} of m.lessons) {
      for (const lang of ['ES','PT','CA','EN']) {
        assert.ok(goals[lang]?.trim());
        const path = join('curriculum-html', m.dir, 'nivel-' + level, 'nivel-' + level + '-' + lang + '.html');
        assert.ok(existsSync(path), path);
        files.add(path);
      }
    }
  }
  assert.equal(files.size, 832);
});
