'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  apiAdminStats,
  apiAdminUsers,
  apiDeleteAccount,
  apiExportAccount,
  apiIssueCredential,
  apiListCredentials,
  apiListNotifications,
  apiMarkAllNotificationsRead,
  type AccountCredential,
  type AccountNotification,
  type AdminUser,
} from '@/lib/account-api';
import { readLocalProgressItems, useSyncedProgress, type ProgressItems } from '@/hooks/useSyncedProgress';
import { useAuth } from './auth-context';

export type AccountProgram = {
  courseId: string;
  slug: string;
  title: string;
  lessonIds: string[];
};

type Copy = Record<
  | 'loading' | 'guestTitle' | 'guestBody' | 'login' | 'register' | 'name' | 'email'
  | 'password' | 'passwordHint' | 'sessionNote' | 'logout' | 'synced' | 'syncing'
  | 'syncError' | 'programs' | 'completeHint' | 'issue' | 'issued' | 'noCredentials'
  | 'verify' | 'notifications' | 'noNotifications' | 'markRead' | 'export' | 'exportDesc'
  | 'delete' | 'deleteDesc' | 'deleteConfirm' | 'deleted' | 'adminTitle' | 'users'
  | 'errorGeneric',
  string
>;

const COPY: Record<string, Copy> = {
  pt: {
    loading: 'Carregando…', guestTitle: 'Você precisa de uma conta',
    guestBody: 'O progresso sincronizado, as credenciais verificáveis e as notificações são guardados na sua conta. Sem conta, tudo fica só neste navegador.',
    login: 'Entrar', register: 'Criar conta', name: 'Nome', email: 'E-mail',
    password: 'Senha', passwordHint: 'Pelo menos 10 caracteres.',
    sessionNote: 'A sessão usa um cookie HttpOnly. A senha é guardada com scrypt e nunca é devolvida ao navegador.',
    logout: 'Sair', synced: 'Progresso sincronizado com a sua conta.',
    syncing: 'Sincronizando com a sua conta…', syncError: 'Não foi possível sincronizar.',
    programs: 'Seus programas', completeHint: 'Conclua todas as lições para emitir a credencial',
    issue: 'Emitir credencial', issued: 'Emitida', noCredentials: 'Ainda não há credenciais. Conclua um programa para emitir a primeira.',
    verify: 'Verificar', notifications: 'Notificações', noNotifications: 'Sem notificações.',
    markRead: 'Marcar tudo como lido', export: 'Exportar meus dados',
    exportDesc: 'Baixe um JSON com sua conta, progresso, credenciais e notificações.',
    delete: 'Excluir minha conta', deleteDesc: 'A conta, o progresso, as credenciais e as notificações são apagados. Isso não pode ser desfeito.',
    deleteConfirm: 'Excluir a conta e todos os dados?', deleted: 'Conta excluída.',
    adminTitle: 'Administração', users: 'Usuários', errorGeneric: 'Algo deu errado. Tente de novo.',
  },
  es: {
    loading: 'Cargando…', guestTitle: 'Necesitas una cuenta',
    guestBody: 'El progreso sincronizado, las credenciales verificables y las notificaciones se guardan en tu cuenta. Sin cuenta, todo queda solo en este navegador.',
    login: 'Iniciar sesión', register: 'Crear cuenta', name: 'Nombre', email: 'Correo electrónico',
    password: 'Contraseña', passwordHint: 'Al menos 10 caracteres.',
    sessionNote: 'La sesión usa una cookie HttpOnly. La contraseña se guarda con scrypt y nunca se devuelve al navegador.',
    logout: 'Cerrar sesión', synced: 'Progreso sincronizado con tu cuenta.',
    syncing: 'Sincronizando con tu cuenta…', syncError: 'No se pudo sincronizar.',
    programs: 'Tus programas', completeHint: 'Completa todas las lecciones para emitir la credencial',
    issue: 'Emitir credencial', issued: 'Emitida', noCredentials: 'Aún no tienes credenciales. Completa un programa para emitir la primera.',
    verify: 'Verificar', notifications: 'Notificaciones', noNotifications: 'Sin notificaciones.',
    markRead: 'Marcar todo como leído', export: 'Exportar mis datos',
    exportDesc: 'Descarga un JSON con tu cuenta, progreso, credenciales y notificaciones.',
    delete: 'Eliminar mi cuenta', deleteDesc: 'La cuenta, el progreso, las credenciales y las notificaciones se eliminan. Esto no se puede deshacer.',
    deleteConfirm: '¿Eliminar la cuenta y todos sus datos?', deleted: 'Cuenta eliminada.',
    adminTitle: 'Administración', users: 'Usuarios', errorGeneric: 'Algo salió mal. Inténtalo de nuevo.',
  },
  en: {
    loading: 'Loading…', guestTitle: 'You need an account',
    guestBody: 'Synced progress, verifiable credentials and notifications are stored in your account. Without an account, everything stays in this browser only.',
    login: 'Sign in', register: 'Create account', name: 'Name', email: 'Email',
    password: 'Password', passwordHint: 'At least 10 characters.',
    sessionNote: 'The session uses an HttpOnly cookie. The password is stored with scrypt and never returned to the browser.',
    logout: 'Sign out', synced: 'Progress synced with your account.',
    syncing: 'Syncing with your account…', syncError: 'Could not sync.',
    programs: 'Your programs', completeHint: 'Complete every lesson to issue the credential',
    issue: 'Issue credential', issued: 'Issued', noCredentials: 'You have no credentials yet. Complete a program to issue the first one.',
    verify: 'Verify', notifications: 'Notifications', noNotifications: 'No notifications.',
    markRead: 'Mark all as read', export: 'Export my data',
    exportDesc: 'Download a JSON file with your account, progress, credentials and notifications.',
    delete: 'Delete my account', deleteDesc: 'The account, progress, credentials and notifications are deleted. This cannot be undone.',
    deleteConfirm: 'Delete the account and all its data?', deleted: 'Account deleted.',
    adminTitle: 'Administration', users: 'Users', errorGeneric: 'Something went wrong. Try again.',
  },
  ca: {
    loading: 'Carregant…', guestTitle: 'Necessites un compte',
    guestBody: 'El progrés sincronitzat, les credencials verificables i les notificacions es guarden al teu compte. Sense compte, tot queda només en aquest navegador.',
    login: 'Inicia la sessió', register: 'Crea un compte', name: 'Nom', email: 'Correu electrònic',
    password: 'Contrasenya', passwordHint: 'Almenys 10 caràcters.',
    sessionNote: 'La sessió usa una cookie HttpOnly. La contrasenya es guarda amb scrypt i mai no es retorna al navegador.',
    logout: 'Tanca la sessió', synced: 'Progrés sincronitzat amb el teu compte.',
    syncing: 'Sincronitzant amb el teu compte…', syncError: 'No s\'ha pogut sincronitzar.',
    programs: 'Els teus programes', completeHint: 'Completa totes les lliçons per emetre la credencial',
    issue: 'Emet la credencial', issued: 'Emesa', noCredentials: 'Encara no tens credencials. Completa un programa per emetre la primera.',
    verify: 'Verifica', notifications: 'Notificacions', noNotifications: 'Sense notificacions.',
    markRead: 'Marca-ho tot com a llegit', export: 'Exporta les meves dades',
    exportDesc: 'Descarrega un JSON amb el teu compte, progrés, credencials i notificacions.',
    delete: 'Elimina el meu compte', deleteDesc: 'El compte, el progrés, les credencials i les notificacions s\'eliminen. Això no es pot desfer.',
    deleteConfirm: 'Vols eliminar el compte i totes les dades?', deleted: 'Compte eliminat.',
    adminTitle: 'Administració', users: 'Usuaris', errorGeneric: 'Alguna cosa ha anat malament. Torna-ho a provar.',
  },
};

function copyFor(locale: string): Copy {
  if (locale.startsWith('pt')) return COPY.pt;
  if (locale.startsWith('ca')) return COPY.ca;
  if (locale.startsWith('en')) return COPY.en;
  return COPY.es;
}

const inputClass =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const buttonClass =
  'inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50';

export function AccountPanel({ locale, programs }: { locale: string; programs: AccountProgram[] }) {
  const t = copyFor(locale);
  const { user, loading, login, register, logout } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [localItems, setLocalItems] = useState<ProgressItems>({});
  const [credentials, setCredentials] = useState<AccountCredential[]>([]);
  const [notifications, setNotifications] = useState<AccountNotification[]>([]);
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [deletePassword, setDeletePassword] = useState('');

  useEffect(() => {
    setLocalItems(readLocalProgressItems());
  }, [user?.id]);

  const synced = useSyncedProgress(localItems, Boolean(user));

  const refreshAccountData = useCallback(async () => {
    const [creds, notifs] = await Promise.all([apiListCredentials(), apiListNotifications()]);
    setCredentials(creds.credentials);
    setNotifications(notifs.notifications);
  }, []);

  useEffect(() => {
    if (!user) return;
    void refreshAccountData().catch(() => undefined);
    if (user.role === 'admin') {
      void (async () => {
        try {
          const [s, u] = await Promise.all([apiAdminStats(), apiAdminUsers()]);
          setStats(s.stats);
          setUsers(u.users);
        } catch {
          setStats(null);
        }
      })();
    }
  }, [user, refreshAccountData]);

  async function submitAuth(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') await login({ email, password });
      else await register({ name, email, password });
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setBusy(false);
    }
  }

  async function issue(program: AccountProgram) {
    setError(null);
    setBusy(true);
    try {
      await apiIssueCredential({
        programSlug: program.slug,
        programTitle: program.title,
        requiredItems: program.lessonIds.map((id) => `${program.courseId}/${id}`),
      });
      await refreshAccountData();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setBusy(false);
    }
  }

  async function exportData() {
    setError(null);
    try {
      const data = await apiExportAccount();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'manos-abiertas-mis-datos.json';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorGeneric);
    }
  }

  async function removeAccount(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await apiDeleteAccount(deletePassword);
      setNotice(t.deleted);
      setDeletePassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorGeneric);
    }
  }

  if (loading) return <p role="status">{t.loading}</p>;

  if (!user) {
    return (
      <section aria-labelledby="cuenta-title" className="max-w-xl space-y-4">
        <h2 id="cuenta-title" className="text-xl font-semibold">{t.guestTitle}</h2>
        <p className="text-muted-foreground">{t.guestBody}</p>
        <div className="flex gap-2" role="tablist" aria-label={t.login}>
          <button type="button" className={buttonClass} aria-pressed={mode === 'login'} onClick={() => setMode('login')}>
            {t.login}
          </button>
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent"
            aria-pressed={mode === 'register'}
            onClick={() => setMode('register')}
          >
            {t.register}
          </button>
        </div>
        <form onSubmit={submitAuth} className="space-y-3">
          {mode === 'register' && (
            <div>
              <label htmlFor="cuenta-name" className="mb-1 block text-sm font-medium">{t.name}</label>
              <input id="cuenta-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
            </div>
          )}
          <div>
            <label htmlFor="cuenta-email" className="mb-1 block text-sm font-medium">{t.email}</label>
            <input id="cuenta-email" type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          <div>
            <label htmlFor="cuenta-password" className="mb-1 block text-sm font-medium">{t.password}</label>
            <input id="cuenta-password" type="password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} aria-describedby="cuenta-pass-hint" required />
            <p id="cuenta-pass-hint" className="mt-1 text-xs text-muted-foreground">{t.passwordHint}</p>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {notice && <p role="status" className="text-sm">{notice}</p>}
          <button type="submit" className={buttonClass} disabled={busy}>
            {mode === 'login' ? t.login : t.register}
          </button>
          <p className="text-xs text-muted-foreground">{t.sessionNote}</p>
        </form>
      </section>
    );
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby="cuenta-user" className="space-y-2">
        <h2 id="cuenta-user" className="text-xl font-semibold">{user.email}</h2>
        <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
          {synced.syncing ? t.syncing : synced.error ? `${t.syncError} ${synced.error}` : t.synced}
        </p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="text-sm">{notice}</p>}
        <button type="button" className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent" onClick={() => void logout()}>
          {t.logout}
        </button>
      </section>

      <section aria-labelledby="cuenta-programs">
        <h2 id="cuenta-programs" className="mb-3 text-lg font-semibold">{t.programs}</h2>
        {programs.length === 0 ? (
          <p className="text-muted-foreground">{t.noCredentials}</p>
        ) : (
          <ul className="space-y-3">
            {programs.map((program) => {
              const required = program.lessonIds.map((id) => `${program.courseId}/${id}`);
              const done = required.filter((id) => synced.items[id] === true).length;
              const complete = required.length > 0 && done === required.length;
              const already = credentials.some((c) => c.programSlug === program.slug);
              return (
                <li key={program.slug} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
                  <div>
                    <p className="font-medium">{program.title}</p>
                    <p className="text-sm text-muted-foreground">{done}/{required.length}</p>
                    {!complete && <p className="text-xs text-muted-foreground">{t.completeHint}</p>}
                  </div>
                  {already ? (
                    <span className="text-sm font-medium">{t.issued}</span>
                  ) : (
                    <button type="button" className={buttonClass} disabled={!complete || busy} onClick={() => void issue(program)}>
                      {t.issue}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="cuenta-creds">
        <h2 id="cuenta-creds" className="mb-3 text-lg font-semibold">{t.issued}</h2>
        {credentials.length === 0 ? (
          <p className="text-muted-foreground">{t.noCredentials}</p>
        ) : (
          <ul className="space-y-2">
            {credentials.map((cred) => (
              <li key={cred.code} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                <span>
                  <strong>{cred.code}</strong> · {cred.programTitle}
                </span>
                <Link className="font-medium underline" href={`/${locale}/verificar/${cred.code}`}>
                  {t.verify}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="cuenta-notifs">
        <h2 id="cuenta-notifs" className="mb-3 text-lg font-semibold">{t.notifications}</h2>
        {notifications.length === 0 ? (
          <p className="text-muted-foreground">{t.noNotifications}</p>
        ) : (
          <>
            <ul className="space-y-2">
              {notifications.map((n) => (
                <li key={n.id} className="rounded-lg border p-3">
                  <p className="font-medium">{n.title}</p>
                  <p className="text-sm text-muted-foreground">{n.body}</p>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="mt-3 rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent"
              onClick={() => void apiMarkAllNotificationsRead().then(refreshAccountData).catch(() => undefined)}
            >
              {t.markRead}
            </button>
          </>
        )}
      </section>

      <section aria-labelledby="cuenta-export">
        <h2 id="cuenta-export" className="text-lg font-semibold">{t.export}</h2>
        <p className="mb-3 text-sm text-muted-foreground">{t.exportDesc}</p>
        <button type="button" className={buttonClass} onClick={() => void exportData()}>
          {t.export}
        </button>
      </section>

      {user.role === 'admin' && stats && (
        <section aria-labelledby="cuenta-admin">
          <h2 id="cuenta-admin" className="mb-3 text-lg font-semibold">{t.adminTitle}</h2>
          <p className="text-sm text-muted-foreground">
            {t.users}: {stats.users} · {t.issued}: {stats.credentials}
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {users.map((u) => (
              <li key={u.id}>{u.email} · {u.role} · {u.progressItems}</li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="cuenta-delete">
        <h2 id="cuenta-delete" className="text-lg font-semibold">{t.delete}</h2>
        <p className="mb-3 text-sm text-muted-foreground">{t.deleteDesc}</p>
        <form onSubmit={removeAccount} className="flex max-w-md flex-wrap items-end gap-2">
          <div className="flex-1">
            <label htmlFor="cuenta-delete-pass" className="mb-1 block text-sm font-medium">{t.password}</label>
            <input id="cuenta-delete-pass" type="password" className={inputClass} value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} autoComplete="current-password" required />
          </div>
          <button type="submit" className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90">
            {t.deleteConfirm}
          </button>
        </form>
      </section>
    </div>
  );
}
