import { handleAccounts, readAccountsJson } from '@/lib/accounts/http';
import { register } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const body = await readAccountsJson(request, 4_096);
  if (!body.ok) return body.response;
  return handleAccounts(request, 'auth-register', { limit: 10, windowMs: 60_000 }, (db) =>
    register(db, body.data),
  );
}
