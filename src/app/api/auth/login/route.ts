import { handleAccounts, readAccountsJson } from '@/lib/accounts/http';
import { login } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const body = await readAccountsJson(request, 4_096);
  if (!body.ok) return body.response;
  const email = typeof body.data.email === 'string' ? body.data.email.trim().toLowerCase() : '';
  return handleAccounts(request, 'auth-login', { limit: 30, windowMs: 60_000 }, (db) =>
    login(db, body.data, `login:${email}`),
  );
}
