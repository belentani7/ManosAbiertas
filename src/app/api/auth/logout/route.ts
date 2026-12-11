import { handleAccounts, sessionToken } from '@/lib/accounts/http';
import { logout } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  return handleAccounts(request, 'auth-logout', { limit: 30, windowMs: 60_000 }, (db) =>
    logout(db, sessionToken(request)),
  );
}
