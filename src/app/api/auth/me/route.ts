import { handleAccounts, sessionToken } from '@/lib/accounts/http';
import { me } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  return handleAccounts(request, 'auth-me', { limit: 120, windowMs: 60_000 }, (db) =>
    me(db, sessionToken(request)),
  );
}
