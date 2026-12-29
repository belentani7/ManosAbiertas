import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../core/app.js';
import { openDb, migrate, ensureMeta, setMeta, getMeta } from '../core/db.js';
import { registerLms, seedLms, LMS_SCHEMA } from '../core/lms.js';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..');
const PORT = Number(process.env.PORT || 4173);
const DATA_DIR = process.env.DATA_DIR || join(ROOT, 'data');
const DB_FILE = process.env.DB_FILE || join(DATA_DIR, 'app.db');
const SECRET = process.env.APP_SECRET || 'dev-secret-cambiar-en-produccion';

mkdirSync(DATA_DIR, { recursive: true });
const db = openDb(DB_FILE);
ensureMeta(db);
migrate(db, LMS_SCHEMA);

const app = createApp({
  db,
  secret: SECRET,
  staticDir: join(ROOT, 'web'),
});

registerLms(app, { db, secret: SECRET });

if (!getMeta(db, 'seeded')) {
  const seedFile = process.env.SEED_FILE || join(ROOT, 'data', 'seed.json');
  try {
    const seed = JSON.parse(readFileSync(seedFile, 'utf8'));
    seedLms(db, seed);
    setMeta(db, 'seeded', new Date().toISOString());
  } catch (err) {
    console.warn('[seed] no aplicado:', err.message);
  }
}

app.server.listen(PORT, () => {
  console.log(`[app] escuchando en http://localhost:${PORT} (db=${DB_FILE})`);
});
