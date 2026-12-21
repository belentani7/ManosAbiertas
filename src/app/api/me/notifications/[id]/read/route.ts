import { handleAccounts, sessionToken } from '@/lib/accounts/http';
import { markNotificationRead } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handleAccounts(request, 'me-notification-read', { limit: 120, windowMs: 60_000 }, (db) =>
    markNotificationRead(db, sessionToken(request), id),
  );
}
