import { handleAccounts, sessionToken } from '@/lib/accounts/http';
import { markAllNotificationsRead } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  return handleAccounts(request, 'me-notifications-read-all', { limit: 60, windowMs: 60_000 }, (db) =>
    markAllNotificationsRead(db, sessionToken(request)),
  );
}
