export type AccountUser = {
  id: string;
  email: string;
  name: string;
  role: 'student' | 'faculty' | 'admin';
  createdAt: string;
  lastLoginAt: string | null;
};

export type AccountCredential = {
  code: string;
  programSlug: string;
  programTitle: string;
  issuedAt: string;
  revoked: boolean;
};

export type AccountNotification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
};

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
      ...init,
    });
  } catch {
    throw new Error('No se pudo contactar con el servidor. Inténtalo de nuevo.');
  }
  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }
  if (!response.ok) {
    const message =
      typeof data.error === 'string' ? data.error : 'La solicitud no se pudo completar.';
    throw new Error(message);
  }
  return data as T;
}

export function apiMe(): Promise<{ user: AccountUser }> {
  return call('/api/auth/me');
}

export function apiRegister(input: { name: string; email: string; password: string }) {
  return call<{ user: AccountUser }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function apiLogin(input: { email: string; password: string }) {
  return call<{ user: AccountUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function apiLogout(): Promise<void> {
  await call('/api/auth/logout', { method: 'POST' });
}

export function apiGetProgress(): Promise<{ items: Record<string, true> }> {
  return call('/api/me/progress');
}

export function apiSaveProgress(items: Record<string, boolean>) {
  return call<{ items: Record<string, true> }>('/api/me/progress', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

export function apiListCredentials() {
  return call<{ credentials: AccountCredential[] }>('/api/me/credentials');
}

export function apiIssueCredential(input: {
  programSlug: string;
  programTitle: string;
  requiredItems: string[];
}) {
  return call<{ credential: AccountCredential; created: boolean }>('/api/me/credentials', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function apiVerifyCredential(code: string) {
  return call<{
    valid: boolean;
    code: string;
    holder: string;
    programSlug: string;
    programTitle: string;
    issuedAt: string;
  }>(`/api/credentials/${encodeURIComponent(code)}`);
}

export function apiListNotifications() {
  return call<{ notifications: AccountNotification[]; unread: number }>('/api/me/notifications');
}

export async function apiMarkAllNotificationsRead(): Promise<void> {
  await call('/api/me/notifications/read-all', { method: 'POST' });
}

export function apiExportAccount() {
  return call<Record<string, unknown>>('/api/me/export');
}

export async function apiDeleteAccount(password: string): Promise<void> {
  await call('/api/me', { method: 'DELETE', body: JSON.stringify({ password }) });
}

export function apiAdminStats() {
  return call<{ stats: Record<string, number> }>('/api/admin/stats');
}

export type AdminUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
  progressItems: number;
  credentials: number;
};

export function apiAdminUsers() {
  return call<{ users: AdminUser[] }>('/api/admin/users');
}
