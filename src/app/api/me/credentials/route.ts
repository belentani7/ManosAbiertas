import { handleAccounts, readAccountsJson, sessionToken } from '@/lib/accounts/http';
import { issueCredential, listCredentials } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  return handleAccounts(request, 'me-credentials-get', { limit: 120, windowMs: 60_000 }, (db) =>
    listCredentials(db, sessionToken(request)),
  );
}

export async function POST(request: Request) {
  const body = await readAccountsJson(request, 32_768);
  if (!body.ok) return body.response;
  return handleAccounts(request, 'me-credentials-issue', { limit: 30, windowMs: 60_000 }, (db) =>
    issueCredential(db, sessionToken(request), body.data),
  );
}
