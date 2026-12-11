import { handleAccounts } from '@/lib/accounts/http';
import { verifyCredential } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  const { code } = await context.params;
  return handleAccounts(request, 'credential-verify', { limit: 120, windowMs: 60_000 }, (db) =>
    verifyCredential(db, code),
  );
}
