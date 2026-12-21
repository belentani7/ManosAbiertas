import { handleAccounts, sessionToken } from '@/lib/accounts/http';
import { adminUsers } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  return handleAccounts(request, 'admin-users', { limit: 60, windowMs: 60_000 }, (db) =>
    adminUsers(db, sessionToken(request)),
  );
}
