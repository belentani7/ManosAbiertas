import { handleAccounts, readAccountsJson, sessionToken } from '@/lib/accounts/http';
import { setUserRole } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const body = await readAccountsJson(request, 4_096);
  if (!body.ok) return body.response;
  return handleAccounts(request, 'admin-user-role', { limit: 30, windowMs: 60_000 }, (db) =>
    setUserRole(db, sessionToken(request), id, body.data),
  );
}
