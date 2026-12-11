import { handleAccounts, readAccountsJson, sessionToken } from '@/lib/accounts/http';
import { getProgress, saveProgress } from '@/lib/accounts/service';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  return handleAccounts(request, 'me-progress-get', { limit: 120, windowMs: 60_000 }, (db) =>
    getProgress(db, sessionToken(request)),
  );
}

export async function POST(request: Request) {
  const body = await readAccountsJson(request, 32_768);
  if (!body.ok) return body.response;
  return handleAccounts(request, 'me-progress-save', { limit: 120, windowMs: 60_000 }, (db) =>
    saveProgress(db, sessionToken(request), body.data),
  );
}
