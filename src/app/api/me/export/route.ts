import { handleAccounts, sessionToken } from '@/lib/accounts/http';
import { exportAccount } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  return handleAccounts(request, 'me-export', { limit: 30, windowMs: 60_000 }, (db) =>
    exportAccount(db, sessionToken(request)),
  );
}
