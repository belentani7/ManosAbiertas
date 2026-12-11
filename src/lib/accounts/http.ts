import { NextResponse } from 'next/server';
import { apiError, apiJson, enforceRateLimit, readJsonBody, reportServerError } from '@/lib/api-security';
import { isTrustedStateChangeRequest } from '@/lib/request-origin';
import { clearCookieHeader, sessionCookieHeader, sessionTokenFromCookieHeader } from './auth.ts';
import { defaultDbPath, openDb, type Db } from './db.ts';
import { seedAdmin, type ServiceResult } from './service.ts';

/**
 * Adaptador HTTP (solo Next.js) sobre el núcleo de cuentas.
 * Las rutas en src/app/api/** usan estos helpers; el núcleo no conoce Next.
 */

const globalStore = globalThis as typeof globalThis & {
  __manosAbiertasAccountsDb?: Db;
};

export function getAccountsDb(): Db {
  if (!globalStore.__manosAbiertasAccountsDb) {
    const db = openDb(defaultDbPath());
    const adminEmail = process.env.MANOS_ADMIN_EMAIL;
    const adminPassword = process.env.MANOS_ADMIN_PASSWORD;
    if (adminEmail && adminPassword) {
      seedAdmin(db, { email: adminEmail, password: adminPassword });
    }
    globalStore.__manosAbiertasAccountsDb = db;
  }
  return globalStore.__manosAbiertasAccountsDb;
}

export function sessionToken(request: Request): string | null {
  return sessionTokenFromCookieHeader(request.headers.get('cookie'));
}

export function toResponse(request: Request, result: ServiceResult): NextResponse {
  const secure =
    new URL(request.url).protocol === 'https:' ||
    request.headers.get('x-forwarded-proto') === 'https';
  let response: NextResponse;
  if (result.status === 204) {
    response = new NextResponse(null, {
      status: 204,
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer',
      },
    });
  } else {
    response = apiJson(result.body ?? { ok: true }, result.status);
  }
  if (result.setSessionToken) {
    response.headers.set('Set-Cookie', sessionCookieHeader(result.setSessionToken, secure));
  }
  if (result.clearSession) {
    response.headers.set('Set-Cookie', clearCookieHeader(secure));
  }
  return response;
}

type RateLimit = { limit: number; windowMs: number };

export async function handleAccounts(
  request: Request,
  scope: string,
  rateLimit: RateLimit,
  run: (db: Db) => ServiceResult | Promise<ServiceResult>,
): Promise<NextResponse> {
  try {
    if (!isTrustedStateChangeRequest(request)) {
      return apiError('ORIGIN_FORBIDDEN', 'Solicitud entre sitios bloqueada.', 403);
    }
    const limited = await enforceRateLimit(request, scope, rateLimit);
    if (limited) return limited;
    const result = await run(getAccountsDb());
    return toResponse(request, result);
  } catch (error) {
    reportServerError(scope, error);
    return apiError('INTERNAL_ERROR', 'No se pudo completar la solicitud.', 500);
  }
}

export async function readAccountsJson(
  request: Request,
  maxBytes = 32_768,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; response: NextResponse }> {
  const body = await readJsonBody(request, maxBytes);
  if (!body.ok) return { ok: false, response: body.response };
  const data =
    body.data && typeof body.data === 'object' && !Array.isArray(body.data)
      ? (body.data as Record<string, unknown>)
      : {};
  return { ok: true, data };
}
