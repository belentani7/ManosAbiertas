/**
 * Modulo LMS reutilizable: esquema + rutas para cursos, lecciones, progreso,
 * quizzes y certificados. Lo usan todas las plataformas educativas del grupo.
 */
import { randomUUID } from 'node:crypto';
import { hashPassword, verifyPassword, signToken, assertRole } from './auth.js';
import { nowIso, get, all, run } from './db.js';
import { HttpError } from './http.js';

export const LMS_SCHEMA = {
  users: `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'student',
    locale TEXT NOT NULL DEFAULT 'es', created_at TEXT NOT NULL)`,
  courses: `CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '', level TEXT NOT NULL DEFAULT 'basico', language TEXT NOT NULL DEFAULT 'es',
    cover TEXT NOT NULL DEFAULT '', published INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL)`,
  modules: `CREATE TABLE IF NOT EXISTS modules (
    id TEXT PRIMARY KEY, course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0)`,
  lessons: `CREATE TABLE IF NOT EXISTS lessons (
    id TEXT PRIMARY KEY, module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
    slug TEXT NOT NULL, title TEXT NOT NULL, content_md TEXT NOT NULL DEFAULT '',
    video_url TEXT NOT NULL DEFAULT '', duration_min INTEGER NOT NULL DEFAULT 10,
    position INTEGER NOT NULL DEFAULT 0, UNIQUE(module_id, slug))`,
  quizzes: `CREATE TABLE IF NOT EXISTS quizzes (
    id TEXT PRIMARY KEY, lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    title TEXT NOT NULL, pass_score INTEGER NOT NULL DEFAULT 70)`,
  questions: `CREATE TABLE IF NOT EXISTS questions (
    id TEXT PRIMARY KEY, quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    prompt TEXT NOT NULL, options_json TEXT NOT NULL, answer_index INTEGER NOT NULL,
    explanation TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0)`,
  enrollments: `CREATE TABLE IF NOT EXISTS enrollments (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL, completed_at TEXT, UNIQUE(user_id, course_id))`,
  lesson_progress: `CREATE TABLE IF NOT EXISTS lesson_progress (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'done', seconds INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, lesson_id))`,
  quiz_attempts: `CREATE TABLE IF NOT EXISTS quiz_attempts (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    score INTEGER NOT NULL, passed INTEGER NOT NULL, answers_json TEXT NOT NULL, created_at TEXT NOT NULL)`,
  certificates: `CREATE TABLE IF NOT EXISTS certificates (
    id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE, issued_at TEXT NOT NULL)`,
};

const PUBLIC_USER = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, locale: u.locale, created_at: u.created_at });

function requireUser(ctx) {
  if (!ctx.user) throw new HttpError(401, 'auth_required');
  return ctx.user;
}

function courseDetail(db, slug) {
  const course = get(db, 'SELECT * FROM courses WHERE slug = ?', [slug]);
  if (!course) throw new HttpError(404, 'course_not_found');
  const modules = all(db, 'SELECT * FROM modules WHERE course_id = ? ORDER BY position, rowid', [course.id]);
  const lessons = all(
    db,
    `SELECT l.* FROM lessons l JOIN modules m ON m.id = l.module_id
      WHERE m.course_id = ? ORDER BY m.position, l.position, l.rowid`,
    [course.id],
  );
  return {
    ...course,
    modules: modules.map((m) => ({ ...m, lessons: lessons.filter((l) => l.module_id === m.id) })),
    lessons_count: lessons.length,
    duration_min: lessons.reduce((a, l) => a + l.duration_min, 0),
  };
}

function recomputeEnrollment(db, userId, courseId) {
  const total = get(
    db,
    `SELECT COUNT(*) AS n FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.course_id = ?`,
    [courseId],
  ).n;
  const done = get(
    db,
    `SELECT COUNT(*) AS n FROM lesson_progress lp
       JOIN lessons l ON l.id = lp.lesson_id JOIN modules m ON m.id = l.module_id
      WHERE lp.user_id = ? AND m.course_id = ? AND lp.status = 'done'`,
    [userId, courseId],
  ).n;
  const enrollment = get(db, 'SELECT * FROM enrollments WHERE user_id = ? AND course_id = ?', [userId, courseId]);
  if (!enrollment) return null;
  if (total > 0 && done >= total && !enrollment.completed_at) {
    const ts = nowIso();
    run(db, 'UPDATE enrollments SET completed_at = ? WHERE id = ?', [ts, enrollment.id]);
    const existing = get(db, 'SELECT * FROM certificates WHERE user_id = ? AND course_id = ?', [userId, courseId]);
    if (!existing) {
      const code = `CERT-${randomUUID().slice(0, 8).toUpperCase()}`;
      run(db, 'INSERT INTO certificates (id, code, user_id, course_id, issued_at) VALUES (?,?,?,?,?)', [
        randomUUID(), code, userId, courseId, ts,
      ]);
    }
  }
  return { total, done, completed: done >= total && total > 0 };
}

/** Registra todas las rutas del LMS sobre el router dado. */
export function registerLms(app, { db, secret }) {
  const { router } = app;

  app.hooks.push((ctx) => {
    if (ctx.claims?.sub) {
      const row = get(db, 'SELECT id, name, email, role, locale FROM users WHERE id = ?', [ctx.claims.sub]);
      if (row) ctx.user = row;
    }
  });

  router.add('POST', '/api/auth/register', ({ body }) => {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const name = String(body.name || '').trim() || email.split('@')[0];
    if (!email.includes('@') || password.length < 8) throw new HttpError(400, 'datos_invalidos');
    if (get(db, 'SELECT id FROM users WHERE email = ?', [email])) throw new HttpError(409, 'email_en_uso');
    const user = { id: randomUUID(), name, email, password_hash: hashPassword(password), role: 'student', locale: body.locale === 'ca' || body.locale === 'en' ? body.locale : 'es', created_at: nowIso() };
    run(db, 'INSERT INTO users (id,name,email,password_hash,role,locale,created_at) VALUES (?,?,?,?,?,?,?)', [
      user.id, user.name, user.email, user.password_hash, user.role, user.locale, user.created_at,
    ]);
    const token = signToken({ sub: user.id, role: user.role, email: user.email, name: user.name }, secret);
    return { token, user: PUBLIC_USER(user) };
  });

  router.add('POST', '/api/auth/login', ({ body }) => {
    const email = String(body.email || '').trim().toLowerCase();
    const row = get(db, 'SELECT * FROM users WHERE email = ?', [email]);
    if (!row || !verifyPassword(body.password || '', row.password_hash)) throw new HttpError(401, 'credenciales_invalidas');
    const token = signToken({ sub: row.id, role: row.role, email: row.email, name: row.name }, secret);
    return { token, user: PUBLIC_USER(row) };
  });

  router.add('GET', '/api/auth/me', (ctx) => {
    const user = requireUser(ctx);
    return { user: PUBLIC_USER(get(db, 'SELECT * FROM users WHERE id = ?', [user.id])) };
  });

  router.add('GET', '/api/courses', ({ query }) => {
    const where = ['published = 1'];
    const params = [];
    if (query.q) {
      where.push('(title LIKE ? OR summary LIKE ? OR description LIKE ?)');
      const like = `%${query.q}%`;
      params.push(like, like, like);
    }
    if (query.level) { where.push('level = ?'); params.push(query.level); }
    if (query.language) { where.push('language = ?'); params.push(query.language); }
    const rows = all(
      db,
      `SELECT c.*, (SELECT COUNT(*) FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.course_id = c.id) AS lessons_count
         FROM courses c WHERE ${where.join(' AND ')} ORDER BY c.created_at DESC, c.title`,
      params,
    );
    return { courses: rows, total: rows.length };
  });

  router.add('GET', '/api/courses/:slug', ({ params }) => ({ course: courseDetail(db, params.slug) }));

  router.add('POST', '/api/courses/:slug/enroll', (ctx) => {
    const user = requireUser(ctx);
    const course = get(db, 'SELECT * FROM courses WHERE slug = ?', [ctx.params.slug]);
    if (!course) throw new HttpError(404, 'course_not_found');
    if (!get(db, 'SELECT id FROM enrollments WHERE user_id = ? AND course_id = ?', [user.id, course.id])) {
      run(db, 'INSERT INTO enrollments (id,user_id,course_id,created_at) VALUES (?,?,?,?)', [
        randomUUID(), user.id, course.id, nowIso(),
      ]);
    }
    return { enrolled: true, course: course.slug };
  });

  router.add('GET', '/api/me/enrollments', (ctx) => {
    const user = requireUser(ctx);
    const rows = all(
      db,
      `SELECT e.*, c.slug, c.title, c.cover,
              (SELECT COUNT(*) FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.course_id = c.id) AS total,
              (SELECT COUNT(*) FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id
                 JOIN modules m ON m.id = l.module_id
                WHERE lp.user_id = e.user_id AND m.course_id = c.id AND lp.status = 'done') AS done
         FROM enrollments e JOIN courses c ON c.id = e.course_id
        WHERE e.user_id = ? ORDER BY e.created_at DESC`,
      [user.id],
    );
    return { enrollments: rows.map((r) => ({ ...r, percent: r.total ? Math.round((r.done / r.total) * 100) : 0 })) };
  });

  router.add('POST', '/api/lessons/:id/progress', (ctx) => {
    const user = requireUser(ctx);
    const lesson = get(db, 'SELECT * FROM lessons WHERE id = ?', [ctx.params.id]);
    if (!lesson) throw new HttpError(404, 'lesson_not_found');
    const status = ctx.body.status === 'started' ? 'started' : 'done';
    run(
      db,
      `INSERT INTO lesson_progress (user_id, lesson_id, status, seconds, updated_at) VALUES (?,?,?,?,?)
       ON CONFLICT(user_id, lesson_id) DO UPDATE SET status = excluded.status,
         seconds = lesson_progress.seconds + excluded.seconds, updated_at = excluded.updated_at`,
      [user.id, lesson.id, status, Number(ctx.body.seconds || 0), nowIso()],
    );
    const course = get(db, 'SELECT course_id FROM modules WHERE id = ?', [lesson.module_id]);
    return { progress: recomputeEnrollment(db, user.id, course.course_id) };
  });

  router.add('GET', '/api/lessons/:id/quiz', (ctx) => {
    const lessonId = ctx.params.id;
    const quiz = get(db, 'SELECT * FROM quizzes WHERE lesson_id = ?', [lessonId]);
    if (!quiz) return { quiz: null };
    const questions = all(db, 'SELECT id, prompt, options_json, position FROM questions WHERE quiz_id = ? ORDER BY position', [quiz.id]);
    return {
      quiz: {
        ...quiz,
        questions: questions.map((q) => ({ ...q, options: JSON.parse(q.options_json), options_json: undefined })),
      },
    };
  });

  router.add('POST', '/api/quizzes/:id/attempt', (ctx) => {
    const user = requireUser(ctx);
    const quiz = get(db, 'SELECT * FROM quizzes WHERE id = ?', [ctx.params.id]);
    if (!quiz) throw new HttpError(404, 'quiz_not_found');
    const questions = all(db, 'SELECT * FROM questions WHERE quiz_id = ? ORDER BY position', [quiz.id]);
    const answers = Array.isArray(ctx.body.answers) ? ctx.body.answers : [];
    let correct = 0;
    const detail = questions.map((q, i) => {
      const ok = Number(answers[i]) === q.answer_index;
      if (ok) correct += 1;
      return { question_id: q.id, correct: ok, answer_index: q.answer_index, explanation: q.explanation };
    });
    const score = questions.length ? Math.round((correct / questions.length) * 100) : 0;
    const passed = score >= quiz.pass_score;
    run(db, 'INSERT INTO quiz_attempts (id,user_id,quiz_id,score,passed,answers_json,created_at) VALUES (?,?,?,?,?,?,?)', [
      randomUUID(), user.id, quiz.id, score, passed ? 1 : 0, JSON.stringify(answers), nowIso(),
    ]);
    if (passed) {
      run(
        db,
        `INSERT INTO lesson_progress (user_id, lesson_id, status, seconds, updated_at) VALUES (?,?,?,0,?)
         ON CONFLICT(user_id, lesson_id) DO UPDATE SET status = 'done', updated_at = excluded.updated_at`,
        [user.id, quiz.lesson_id, 'done', nowIso()],
      );
      const lesson = get(db, 'SELECT module_id FROM lessons WHERE id = ?', [quiz.lesson_id]);
      const course = lesson && get(db, 'SELECT course_id FROM modules WHERE id = ?', [lesson.module_id]);
      if (course) recomputeEnrollment(db, user.id, course.course_id);
    }
    return { score, passed, correct, total: questions.length, detail };
  });

  router.add('GET', '/api/me/certificates', (ctx) => {
    const user = requireUser(ctx);
    return {
      certificates: all(
        db,
        `SELECT ce.code, ce.issued_at, c.title, c.slug FROM certificates ce JOIN courses c ON c.id = ce.course_id
          WHERE ce.user_id = ? ORDER BY ce.issued_at DESC`,
        [user.id],
      ),
    };
  });

  router.add('GET', '/api/certificates/:code', ({ params }) => {
    const row = get(
      db,
      `SELECT ce.code, ce.issued_at, c.title, c.slug, u.name FROM certificates ce
         JOIN courses c ON c.id = ce.course_id JOIN users u ON u.id = ce.user_id WHERE ce.code = ?`,
      [params.code],
    );
    if (!row) throw new HttpError(404, 'certificado_no_encontrado');
    return { certificate: row, valid: true };
  });

  router.add('GET', '/api/admin/stats', (ctx) => {
    assertRole(requireUser(ctx), 'admin');
    const table = (name) => get(db, `SELECT COUNT(*) AS n FROM ${name}`).n;
    return {
      stats: {
        courses: table('courses'), lessons: table('lessons'), students: table('users'),
        enrollments: table('enrollments'), certificates: table('certificates'), attempts: table('quiz_attempts'),
      },
    };
  });

  return { courseDetail };
}

/** Semilla: crea admin y cursos si la tabla esta vacia. */
export function seedLms(db, { courses = [], admin = null } = {}) {
  if (admin && !get(db, 'SELECT id FROM users WHERE email = ?', [admin.email])) {
    run(db, 'INSERT INTO users (id,name,email,password_hash,role,locale,created_at) VALUES (?,?,?,?,?,?,?)', [
      randomUUID(), admin.name || 'Admin', admin.email, hashPassword(admin.password), 'admin', 'es', nowIso(),
    ]);
  }
  for (const c of courses) {
    if (get(db, 'SELECT id FROM courses WHERE slug = ?', [c.slug])) continue;
    const courseId = randomUUID();
    run(db, 'INSERT INTO courses (id,slug,title,summary,description,level,language,cover,published,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)', [
      courseId, c.slug, c.title, c.summary || '', c.description || '', c.level || 'basico', c.language || 'es', c.cover || '', c.published === false ? 0 : 1, nowIso(),
    ]);
    (c.modules || []).forEach((m, mi) => {
      const moduleId = randomUUID();
      run(db, 'INSERT INTO modules (id,course_id,title,position) VALUES (?,?,?,?)', [moduleId, courseId, m.title, mi]);
      (m.lessons || []).forEach((l, li) => {
        const lessonId = randomUUID();
        run(db, 'INSERT INTO lessons (id,module_id,slug,title,content_md,video_url,duration_min,position) VALUES (?,?,?,?,?,?,?,?)', [
          lessonId, moduleId, l.slug || `leccion-${mi + 1}-${li + 1}`, l.title, l.content_md || '', l.video_url || '', l.duration_min || 10, li,
        ]);
        if (l.quiz) {
          const quizId = randomUUID();
          run(db, 'INSERT INTO quizzes (id,lesson_id,title,pass_score) VALUES (?,?,?,?)', [quizId, lessonId, l.quiz.title || `Quiz: ${l.title}`, l.quiz.pass_score || 70]);
          (l.quiz.questions || []).forEach((q, qi) => {
            run(db, 'INSERT INTO questions (id,quiz_id,prompt,options_json,answer_index,explanation,position) VALUES (?,?,?,?,?,?,?)', [
              randomUUID(), quizId, q.prompt, JSON.stringify(q.options), q.answer_index, q.explanation || '', qi,
            ]);
          });
        }
      });
    });
  }
}
