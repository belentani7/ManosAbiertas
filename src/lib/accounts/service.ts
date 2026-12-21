import { randomBytes } from 'node:crypto';
import type { Db } from './db.ts';
import { audit } from './db.ts';
import {
  clearLoginAttempts,
  createSession,
  createUser,
  destroySession,
  findUserByEmail,
  findUserById,
  loginAllowed,
  toUser,
  userFromToken,
  verifyPassword,
  type Role,
  type User,
} from './auth.ts';

/**
 * Lógica de cuentas de Manos Abiertas, espejo del merge de Secure-T
 * (2026-12-11): registro/login con scrypt y cookie HttpOnly, progreso
 * sincronizado, credenciales verificables, notificaciones, exportación,
 * borrado de cuenta y administración básica. Sin framework: las rutas de
 * Next.js solo traducen HTTP <-> estas funciones.
 */

export type ServiceResult = {
  status: number;
  body?: Record<string, unknown>;
  setSessionToken?: string;
  clearSession?: boolean;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{1,59}$/;
const ROLES: Role[] = ['student', 'faculty', 'admin'];

type ProgressMap = Record<string, true>;

function fail(status: number, error: string, code: string, extra?: Record<string, unknown>): ServiceResult {
  return { status, body: { ok: false, error, code, ...extra } };
}

function succeed(status: number, body: Record<string, unknown>): ServiceResult {
  return { status, body: { ok: true, ...body } };
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
}

function readProgress(db: Db, userId: string): ProgressMap {
  const rows = db
    .prepare('SELECT item_id FROM progress WHERE user_id = ? AND done = 1')
    .all(userId) as { item_id: string }[];
  return Object.fromEntries(rows.map((row) => [row.item_id, true])) as ProgressMap;
}

function notify(db: Db, userId: string, kind: string, title: string, body: string): void {
  db.prepare(
    `INSERT INTO notifications (id, user_id, kind, title, body, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(randomBytes(10).toString('hex'), userId, kind, title, body, new Date().toISOString());
}

function credentialCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(10);
  let out = '';
  for (const byte of bytes) out += alphabet[byte % alphabet.length];
  return `MA-${out.slice(0, 5)}-${out.slice(5)}`;
}

function requireUser(db: Db, token: string | null): User | ServiceResult {
  const user = userFromToken(db, token);
  if (!user) return fail(401, 'Inicia sesión para continuar.', 'AUTH_REQUIRED');
  return user;
}

/** Crea el administrador inicial solo si el correo aún no existe. */
export function seedAdmin(
  db: Db,
  input: { email: string; password: string; name?: string },
): boolean {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL.test(email) || input.password.length < 10) return false;
  if (findUserByEmail(db, email)) return false;
  createUser(db, {
    email,
    name: input.name ?? 'Administrador',
    password: input.password,
    role: 'admin',
  });
  return true;
}

export function register(
  db: Db,
  input: { email?: unknown; name?: unknown; password?: unknown },
): ServiceResult {
  const email = text(input.email, 254)?.toLowerCase() ?? '';
  const name = text(input.name, 80);
  const password = typeof input.password === 'string' ? input.password : '';

  if (!EMAIL.test(email)) return fail(400, 'Escribe un correo electrónico válido.', 'INVALID_EMAIL');
  if (!name || name.length < 2)
    return fail(400, 'El nombre debe tener al menos 2 caracteres.', 'INVALID_NAME');
  if (password.length < 10)
    return fail(400, 'La contraseña debe tener al menos 10 caracteres.', 'INVALID_PASSWORD');
  if (findUserByEmail(db, email))
    return fail(409, 'Este correo ya está registrado. Inicia sesión.', 'EMAIL_EXISTS');

  const row = createUser(db, { email, name, password });
  const { token } = createSession(db, row.id);
  audit(db, row.id, 'auth.register', { email });
  notify(
    db,
    row.id,
    'account',
    'Cuenta creada',
    'Tu progreso, credenciales y notificaciones ya se guardan en tu cuenta.',
  );
  return { ...succeed(201, { user: toUser(row) }), setSessionToken: token };
}

export function login(
  db: Db,
  input: { email?: unknown; password?: unknown },
  throttleKey: string,
): ServiceResult {
  const email = text(input.email, 254)?.toLowerCase() ?? '';
  const password = typeof input.password === 'string' ? input.password : '';

  if (!loginAllowed(throttleKey))
    return fail(429, 'Demasiados intentos. Inténtalo de nuevo más tarde.', 'RATE_LIMITED');

  const row = findUserByEmail(db, email);
  if (!row || !verifyPassword(password, row.password_hash)) {
    audit(db, row?.id ?? null, 'auth.login_failed', { email });
    return fail(401, 'Correo o contraseña incorrectos.', 'INVALID_CREDENTIALS');
  }

  clearLoginAttempts(throttleKey);
  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    row.id,
  );
  const { token } = createSession(db, row.id);
  audit(db, row.id, 'auth.login', { email });
  return { ...succeed(200, { user: toUser(row) }), setSessionToken: token };
}

export function logout(db: Db, token: string | null): ServiceResult {
  if (token) destroySession(db, token);
  return { status: 204, clearSession: true };
}

export function me(db: Db, token: string | null): ServiceResult {
  const user = requireUser(db, token);
  if ('status' in user) return user;
  return succeed(200, { user });
}

export function getProgress(db: Db, token: string | null): ServiceResult {
  const user = requireUser(db, token);
  if ('status' in user) return user;
  return succeed(200, { items: readProgress(db, user.id) });
}

export function saveProgress(
  db: Db,
  token: string | null,
  input: { items?: unknown },
): ServiceResult {
  const user = requireUser(db, token);
  if ('status' in user) return user;

  const items = input.items;
  if (!items || typeof items !== 'object' || Array.isArray(items))
    return fail(400, 'items debe ser un objeto.', 'INVALID_PROGRESS');
  const entries = Object.entries(items as Record<string, unknown>);
  if (entries.length === 0 || entries.length > 500)
    return fail(400, 'items debe contener entre 1 y 500 entradas.', 'INVALID_PROGRESS');

  const now = new Date().toISOString();
  const upsert = db.prepare(
    `INSERT INTO progress (user_id, item_id, done, updated_at) VALUES (?, ?, 1, ?)
     ON CONFLICT (user_id, item_id) DO UPDATE SET done = 1, updated_at = excluded.updated_at`,
  );
  const remove = db.prepare('DELETE FROM progress WHERE user_id = ? AND item_id = ?');

  for (const [id, value] of entries) {
    if (typeof id !== 'string' || id.length === 0 || id.length > 120)
      return fail(400, 'Identificador de progreso no válido.', 'INVALID_PROGRESS');
    if (typeof value !== 'boolean')
      return fail(400, 'Los valores de progreso deben ser booleanos.', 'INVALID_PROGRESS');
    if (value) upsert.run(user.id, id, now);
    else remove.run(user.id, id);
  }

  return succeed(200, { items: readProgress(db, user.id) });
}

export function listCredentials(db: Db, token: string | null): ServiceResult {
  const user = requireUser(db, token);
  if ('status' in user) return user;
  const rows = db
    .prepare(
      `SELECT code, program_slug, program_title, issued_at, revoked_at
       FROM credentials WHERE user_id = ? ORDER BY issued_at DESC`,
    )
    .all(user.id) as {
    code: string;
    program_slug: string;
    program_title: string;
    issued_at: string;
    revoked_at: string | null;
  }[];
  return succeed(200, {
    credentials: rows.map((row) => ({
      code: row.code,
      programSlug: row.program_slug,
      programTitle: row.program_title,
      issuedAt: row.issued_at,
      revoked: row.revoked_at !== null,
    })),
  });
}

export function issueCredential(
  db: Db,
  token: string | null,
  input: { programSlug?: unknown; programTitle?: unknown; requiredItems?: unknown },
): ServiceResult {
  const user = requireUser(db, token);
  if ('status' in user) return user;

  const slug = text(input.programSlug, 60);
  const title = text(input.programTitle, 120);
  const required = input.requiredItems;

  if (!slug || !SLUG.test(slug)) return fail(400, 'Identificador de programa no válido.', 'INVALID_SLUG');
  if (!title) return fail(400, 'Falta el título del programa.', 'INVALID_TITLE');
  if (!Array.isArray(required) || required.length === 0 || required.length > 500)
    return fail(400, 'requiredItems debe ser una lista no vacía.', 'INVALID_REQUIREMENTS');

  const done = readProgress(db, user.id);
  const missing = required.filter((item) => typeof item !== 'string' || done[item] !== true);
  if (missing.length > 0)
    return fail(409, 'El programa todavía no está completo.', 'PROGRAM_INCOMPLETE', {
      missing: missing.length,
    });

  const existing = db
    .prepare('SELECT * FROM credentials WHERE user_id = ? AND program_slug = ?')
    .get(user.id, slug) as
    | { code: string; program_title: string; issued_at: string; revoked_at: string | null }
    | undefined;

  if (existing) {
    return succeed(200, {
      credential: {
        code: existing.code,
        programSlug: slug,
        programTitle: existing.program_title,
        issuedAt: existing.issued_at,
        revoked: existing.revoked_at !== null,
      },
      created: false,
    });
  }

  const code = credentialCode();
  const issuedAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO credentials (id, code, user_id, program_slug, program_title, issued_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(randomBytes(12).toString('hex'), code, user.id, slug, title, issuedAt);

  audit(db, user.id, 'credential.issue', { slug, code });
  notify(db, user.id, 'credential', 'Credencial emitida', `${title} · código ${code}`);

  return succeed(201, {
    credential: { code, programSlug: slug, programTitle: title, issuedAt, revoked: false },
    created: true,
  });
}

export function verifyCredential(db: Db, code: string): ServiceResult {
  const row = db
    .prepare(
      `SELECT c.code, c.program_slug, c.program_title, c.issued_at, c.revoked_at, u.name
       FROM credentials c JOIN users u ON u.id = c.user_id
       WHERE c.code = ?`,
    )
    .get(code) as
    | {
        code: string;
        program_slug: string;
        program_title: string;
        issued_at: string;
        revoked_at: string | null;
        name: string;
      }
    | undefined;

  if (!row) return fail(404, 'No existe ninguna credencial con este código.', 'CREDENTIAL_NOT_FOUND');
  return succeed(200, {
    valid: row.revoked_at === null,
    code: row.code,
    holder: row.name,
    programSlug: row.program_slug,
    programTitle: row.program_title,
    issuedAt: row.issued_at,
  });
}

export function listNotifications(db: Db, token: string | null): ServiceResult {
  const user = requireUser(db, token);
  if ('status' in user) return user;
  const rows = db
    .prepare(
      `SELECT id, kind, title, body, read_at, created_at FROM notifications
       WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
    )
    .all(user.id) as {
    id: string;
    kind: string;
    title: string;
    body: string;
    read_at: string | null;
    created_at: string;
  }[];
  return succeed(200, {
    notifications: rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      title: row.title,
      body: row.body,
      read: row.read_at !== null,
      createdAt: row.created_at,
    })),
    unread: rows.filter((row) => row.read_at === null).length,
  });
}

export function markNotificationRead(
  db: Db,
  token: string | null,
  notificationId: string,
): ServiceResult {
  const user = requireUser(db, token);
  if ('status' in user) return user;
  const result = db
    .prepare('UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?')
    .run(new Date().toISOString(), notificationId, user.id);
  if (result.changes === 0) return fail(404, 'Notificación no encontrada.', 'NOTIFICATION_NOT_FOUND');
  return { status: 204 };
}

export function markAllNotificationsRead(db: Db, token: string | null): ServiceResult {
  const user = requireUser(db, token);
  if ('status' in user) return user;
  db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').run(
    new Date().toISOString(),
    user.id,
  );
  return { status: 204 };
}

export function exportAccount(db: Db, token: string | null): ServiceResult {
  const user = requireUser(db, token);
  if ('status' in user) return user;
  const credentials = db
    .prepare(
      'SELECT code, program_slug, program_title, issued_at FROM credentials WHERE user_id = ?',
    )
    .all(user.id);
  const notifications = db
    .prepare('SELECT kind, title, body, created_at FROM notifications WHERE user_id = ?')
    .all(user.id);
  audit(db, user.id, 'account.export');
  return succeed(200, {
    exportedAt: new Date().toISOString(),
    user,
    progress: readProgress(db, user.id),
    credentials,
    notifications,
  });
}

export function deleteAccount(
  db: Db,
  token: string | null,
  input: { password?: unknown },
): ServiceResult {
  const user = requireUser(db, token);
  if ('status' in user) return user;
  const password = typeof input.password === 'string' ? input.password : '';
  const row = findUserById(db, user.id);
  if (!row || !verifyPassword(password, row.password_hash))
    return fail(403, 'La contraseña no coincide.', 'PASSWORD_MISMATCH');
  db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
  audit(db, null, 'account.delete', { email: user.email });
  return { status: 204, clearSession: true };
}

function requireAdmin(db: Db, token: string | null): User | ServiceResult {
  const user = requireUser(db, token);
  if ('status' in user) return user;
  if (user.role !== 'admin')
    return fail(403, 'Esta sección requiere el rol de administrador.', 'ADMIN_REQUIRED');
  return user;
}

export function adminStats(db: Db, token: string | null): ServiceResult {
  const admin = requireAdmin(db, token);
  if ('status' in admin) return admin;
  const count = (sql: string): number => (db.prepare(sql).get() as { n: number }).n;
  return succeed(200, {
    stats: {
      users: count('SELECT COUNT(*) AS n FROM users'),
      students: count("SELECT COUNT(*) AS n FROM users WHERE role = 'student'"),
      faculty: count("SELECT COUNT(*) AS n FROM users WHERE role = 'faculty'"),
      admins: count("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'"),
      credentials: count('SELECT COUNT(*) AS n FROM credentials WHERE revoked_at IS NULL'),
      progressItems: count('SELECT COUNT(*) AS n FROM progress WHERE done = 1'),
      activeSessions: count(
        `SELECT COUNT(*) AS n FROM sessions WHERE expires_at > '${new Date().toISOString()}'`,
      ),
      newUsers7d: count(
        `SELECT COUNT(*) AS n FROM users WHERE created_at > '${new Date(
          Date.now() - 7 * 24 * 60 * 60 * 1000,
        ).toISOString()}'`,
      ),
    },
  });
}

export function adminUsers(db: Db, token: string | null): ServiceResult {
  const admin = requireAdmin(db, token);
  if ('status' in admin) return admin;
  const rows = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.role, u.created_at, u.last_login_at,
              (SELECT COUNT(*) FROM progress p WHERE p.user_id = u.id AND p.done = 1) AS done,
              (SELECT COUNT(*) FROM credentials c WHERE c.user_id = u.id) AS credentials
       FROM users u ORDER BY u.created_at DESC LIMIT 200`,
    )
    .all() as {
    id: string;
    email: string;
    name: string;
    role: Role;
    created_at: string;
    last_login_at: string | null;
    done: number;
    credentials: number;
  }[];
  return succeed(200, {
    users: rows.map((row) => ({
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      createdAt: row.created_at,
      lastLoginAt: row.last_login_at,
      progressItems: row.done,
      credentials: row.credentials,
    })),
  });
}

export function setUserRole(
  db: Db,
  token: string | null,
  targetId: string,
  input: { role?: unknown },
): ServiceResult {
  const admin = requireAdmin(db, token);
  if ('status' in admin) return admin;
  const role = input.role as Role;
  if (!ROLES.includes(role)) return fail(400, 'Rol no válido.', 'INVALID_ROLE');
  if (targetId === admin.id)
    return fail(400, 'No puedes cambiar tu propio rol.', 'SELF_ROLE_CHANGE');
  const result = db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, targetId);
  if (result.changes === 0) return fail(404, 'Usuario no encontrado.', 'USER_NOT_FOUND');
  audit(db, admin.id, 'admin.role_change', { target: targetId, role });
  return { status: 204 };
}
