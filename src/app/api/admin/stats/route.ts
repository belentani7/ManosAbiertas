import { handleAccounts, sessionToken } from '@/lib/accounts/http';
import { adminStats } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  return handleAccounts(request, 'admin-stats', { limit: 60, windowMs: 60_000 }, (db) =>
    adminStats(db, sessionToken(request)),
  );
}
