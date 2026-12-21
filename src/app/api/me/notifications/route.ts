import { handleAccounts, sessionToken } from '@/lib/accounts/http';
import { listNotifications } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  return handleAccounts(request, 'me-notifications', { limit: 120, windowMs: 60_000 }, (db) =>
    listNotifications(db, sessionToken(request)),
  );
}
