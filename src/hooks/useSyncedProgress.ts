'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { apiGetProgress, apiSaveProgress } from '@/lib/account-api';

export type ProgressItems = Record<string, true>;

/**
 * Fusiona el progreso local del navegador con el de la cuenta (mismo patrón
 * que Secure-T): la unión nunca borra marcas, y lo que solo existe en este
 * navegador se sube a la cuenta una vez. Sin sesión, devuelve lo local.
 */
export function useSyncedProgress(localItems: ProgressItems, enabled: boolean) {
  const [serverItems, setServerItems] = useState<ProgressItems>({});
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const serverRef = useRef<ProgressItems>({});

  const localKey = useMemo(() => Object.keys(localItems).sort().join('\n'), [localItems]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setSyncing(true);
    setError(null);

    void (async () => {
      try {
        const { items } = await apiGetProgress();
        if (cancelled) return;
        serverRef.current = items;
        const missing: Record<string, boolean> = {};
        for (const id of Object.keys(localItems)) {
          if (items[id] !== true) missing[id] = true;
        }
        let merged = items;
        if (Object.keys(missing).length > 0) {
          const saved = await apiSaveProgress(missing);
          if (cancelled) return;
          merged = saved.items;
        }
        serverRef.current = merged;
        setServerItems(merged);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'No se pudo sincronizar el progreso.');
        }
      } finally {
        if (!cancelled) setSyncing(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // localItems se representa por localKey para no repetir por identidad.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, localKey]);

  const items: ProgressItems = useMemo(
    () => (enabled ? { ...serverItems, ...localItems } : localItems),
    [enabled, serverItems, localItems],
  );

  return { items, syncing, error, synced: enabled && !syncing && !error };
}

/** Lee las marcas locales `curso/lección` guardadas por el campus. */
export function readLocalProgressItems(): ProgressItems {
  const items: ProgressItems = {};
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith('course-progress-')) continue;
      const courseId = key.slice('course-progress-'.length);
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as { courseId?: unknown; completedLessons?: unknown };
      if (parsed.courseId !== courseId || !Array.isArray(parsed.completedLessons)) continue;
      for (const lessonId of parsed.completedLessons) {
        if (typeof lessonId === 'string' && lessonId && lessonId.length <= 128) {
          items[`${courseId}/${lessonId}`] = true;
        }
      }
    }
  } catch {
    // Almacenamiento bloqueado: la cuenta sigue mostrando el progreso del servidor.
  }
  return items;
}
