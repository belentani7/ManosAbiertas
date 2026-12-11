import assert from 'node:assert/strict';
import test from 'node:test';
import { openDb } from '../../src/lib/accounts/db.ts';
import {
  adminStats,
  adminUsers,
  deleteAccount,
  exportAccount,
  getProgress,
  issueCredential,
  listCredentials,
  listNotifications,
  login,
  logout,
  me,
  register,
  saveProgress,
  seedAdmin,
  setUserRole,
  verifyCredential,
} from '../../src/lib/accounts/service.ts';

const db = openDb(':memory:');
let studentToken = '';
let adminToken = '';
let credentialCode = '';

test.after(() => {
  db.close();
});

test('register creates a student session without leaking the password hash', () => {
  const result = register(db, {
    email: 'ana@manos.test',
    name: 'Ana',
    password: 'correct-horse-battery',
  });
  assert.equal(result.status, 201);
  assert.equal(result.body.ok, true);
  assert.equal(result.body.user.email, 'ana@manos.test');
  assert.equal(result.body.user.role, 'student');
  assert.equal(result.body.user.password_hash, undefined);
  assert.ok(result.setSessionToken);
  studentToken = result.setSessionToken;
});

test('register rejects duplicate email, short password and invalid email', () => {
  assert.equal(
    register(db, { email: 'ana@manos.test', name: 'Ana', password: 'correct-horse-battery' }).status,
    409,
  );
  assert.equal(register(db, { email: 'b@manos.test', name: 'Bea', password: '123' }).status, 400);
  assert.equal(
    register(db, { email: 'not-an-email', name: 'Bea', password: 'correct-horse-battery' }).status,
    400,
  );
});

test('me returns the signed-in user and rejects anonymous requests', () => {
  const own = me(db, studentToken);
  assert.equal(own.status, 200);
  assert.equal(own.body.user.name, 'Ana');
  assert.equal(me(db, null).status, 401);
});

test('login rejects a wrong password and accepts the right one', () => {
  assert.equal(
    login(db, { email: 'ana@manos.test', password: 'wrong-password-123' }, 'login:ana:bad').status,
    401,
  );
  const ok = login(db, { email: 'ana@manos.test', password: 'correct-horse-battery' }, 'login:ana:ok');
  assert.equal(ok.status, 200);
  assert.ok(ok.setSessionToken);
});

test('progress round-trips and rejects invalid payloads', () => {
  const saved = saveProgress(db, studentToken, {
    items: { 'ofimatica-word/l1': true, 'ofimatica-word/l2': true },
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.items['ofimatica-word/l1'], true);

  const removed = saveProgress(db, studentToken, { items: { 'ofimatica-word/l2': false } });
  assert.equal(removed.body.items['ofimatica-word/l2'], undefined);
  assert.deepEqual(Object.keys(getProgress(db, studentToken).body.items), ['ofimatica-word/l1']);

  assert.equal(saveProgress(db, studentToken, { items: { 'ofimatica-word/l1': 'yes' } }).status, 400);
  assert.equal(saveProgress(db, null, { items: { a: true } }).status, 401);
});

test('credential is refused while incomplete and issued once complete', () => {
  const refused = issueCredential(db, studentToken, {
    programSlug: 'ofimatica-word',
    programTitle: 'Office sin Miedo · Word',
    requiredItems: ['ofimatica-word/l1', 'ofimatica-word/l2'],
  });
  assert.equal(refused.status, 409);
  assert.equal(refused.body.missing, 1);

  saveProgress(db, studentToken, { items: { 'ofimatica-word/l2': true } });
  const issued = issueCredential(db, studentToken, {
    programSlug: 'ofimatica-word',
    programTitle: 'Office sin Miedo · Word',
    requiredItems: ['ofimatica-word/l1', 'ofimatica-word/l2'],
  });
  assert.equal(issued.status, 201);
  assert.equal(issued.body.created, true);
  credentialCode = issued.body.credential.code;
  assert.match(credentialCode, /^MA-[A-Z0-9]{5}-[A-Z0-9]{5}$/);

  const again = issueCredential(db, studentToken, {
    programSlug: 'ofimatica-word',
    programTitle: 'Office sin Miedo · Word',
    requiredItems: ['ofimatica-word/l1', 'ofimatica-word/l2'],
  });
  assert.equal(again.status, 200);
  assert.equal(again.body.created, false);
  assert.equal(again.body.credential.code, credentialCode);
  assert.equal(listCredentials(db, studentToken).body.credentials.length, 1);
});

test('public verification resolves the credential and rejects unknown codes', () => {
  const found = verifyCredential(db, credentialCode);
  assert.equal(found.status, 200);
  assert.equal(found.body.valid, true);
  assert.equal(found.body.holder, 'Ana');
  assert.equal(found.body.programSlug, 'ofimatica-word');
  assert.equal(verifyCredential(db, 'MA-AAAAA-BBBBB').status, 404);
});

test('the welcome and credential notifications are created', () => {
  const result = listNotifications(db, studentToken);
  assert.equal(result.status, 200);
  assert.ok(result.body.notifications.some((item) => item.kind === 'credential'));
  assert.ok(result.body.notifications.some((item) => item.kind === 'account'));
  assert.ok(result.body.unread >= 1);
});

test('admin endpoints reject students; a seeded admin can read and promote', () => {
  assert.equal(adminStats(db, studentToken).status, 403);
  assert.equal(adminUsers(db, studentToken).status, 403);

  assert.equal(
    seedAdmin(db, { email: 'admin@manos.test', password: 'admin-password-123' }),
    true,
  );
  const adminLogin = login(
    db,
    { email: 'admin@manos.test', password: 'admin-password-123' },
    'login:admin:ok',
  );
  adminToken = adminLogin.setSessionToken;

  const stats = adminStats(db, adminToken);
  assert.equal(stats.status, 200);
  assert.equal(stats.body.stats.users, 2);
  assert.equal(stats.body.stats.credentials, 1);

  const ana = adminUsers(db, adminToken).body.users.find((u) => u.email === 'ana@manos.test');
  assert.equal(setUserRole(db, adminToken, ana.id, { role: 'bogus' }).status, 400);
  assert.equal(setUserRole(db, adminToken, ana.id, { role: 'faculty' }).status, 204);
  assert.equal(me(db, studentToken).body.user.role, 'faculty');

  const admin = adminUsers(db, adminToken).body.users.find((u) => u.role === 'admin');
  assert.equal(setUserRole(db, adminToken, admin.id, { role: 'student' }).status, 400);
});

test('export returns the account, progress and credentials', () => {
  const result = exportAccount(db, studentToken);
  assert.equal(result.status, 200);
  assert.equal(result.body.user.email, 'ana@manos.test');
  assert.equal(result.body.credentials.length, 1);
  assert.equal(result.body.progress['ofimatica-word/l1'], true);
});

test('logout destroys the session', () => {
  const again = login(db, { email: 'ana@manos.test', password: 'correct-horse-battery' }, 'login:ana:again');
  const token = again.setSessionToken;
  assert.equal(logout(db, token).status, 204);
  assert.equal(me(db, token).status, 401);
});

test('account deletion requires the password and removes the account', () => {
  const again = login(db, { email: 'ana@manos.test', password: 'correct-horse-battery' }, 'login:ana:delete');
  const token = again.setSessionToken;
  assert.equal(deleteAccount(db, token, { password: 'nope' }).status, 403);
  assert.equal(deleteAccount(db, token, { password: 'correct-horse-battery' }).status, 204);
  assert.equal(me(db, token).status, 401);
});
