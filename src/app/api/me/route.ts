import { handleAccounts, readAccountsJson, sessionToken } from '@/lib/accounts/http';
import { deleteAccount } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function DELETE(request: Request) {
  const body = await readAccountsJson(request, 4_096);
  if (!body.ok) return body.response;
  return handleAccounts(request, 'me-delete', { limit: 10, windowMs: 60_000 }, (db) =>
    deleteAccount(db, sessionToken(request), body.data),
  );
}
