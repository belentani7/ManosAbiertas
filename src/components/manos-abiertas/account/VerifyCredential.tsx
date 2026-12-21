'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiVerifyCredential } from '@/lib/account-api';

type Result = {
  valid: boolean;
  code: string;
  holder: string;
  programSlug: string;
  programTitle: string;
  issuedAt: string;
};

const COPY = {
  pt: { eyebrow: 'Verificação pública', title: 'Credencial Manos Abiertas', loading: 'Verificando…', notFound: 'Não existe credencial com este código.', valid: 'Credencial válida emitida por Manos Abiertas.', revoked: 'Credencial revogada.', holder: 'Titular', program: 'Programa', issued: 'Emitida', back: 'Voltar ao campus' },
  es: { eyebrow: 'Verificación pública', title: 'Credencial de Manos Abiertas', loading: 'Comprobando…', notFound: 'No existe ninguna credencial con este código.', valid: 'Credencial válida emitida por Manos Abiertas.', revoked: 'Credencial revocada.', holder: 'Titular', program: 'Programa', issued: 'Emitida', back: 'Volver al campus' },
  en: { eyebrow: 'Public verification', title: 'Manos Abiertas credential', loading: 'Checking…', notFound: 'No credential exists with this code.', valid: 'Valid credential issued by Manos Abiertas.', revoked: 'Credential revoked.', holder: 'Holder', program: 'Program', issued: 'Issued', back: 'Back to campus' },
  ca: { eyebrow: 'Verificació pública', title: 'Credencial de Manos Abiertas', loading: 'Comprovant…', notFound: 'No existeix cap credencial amb aquest codi.', valid: 'Credencial vàlida emesa per Manos Abiertas.', revoked: 'Credencial revocada.', holder: 'Titular', program: 'Programa', issued: 'Emesa', back: 'Torna al campus' },
} as const;

function copyFor(locale: string) {
  if (locale.startsWith('pt')) return COPY.pt;
  if (locale.startsWith('ca')) return COPY.ca;
  if (locale.startsWith('en')) return COPY.en;
  return COPY.es;
}

export function VerifyCredential({ code, locale }: { code: string; locale: string }) {
  const t = copyFor(locale);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void apiVerifyCredential(code)
      .then((data) => {
        if (!cancelled) setResult(data);
      })
      .catch(() => {
        if (!cancelled) setError(t.notFound);
      });
    return () => {
      cancelled = true;
    };
  }, [code, t.notFound]);

  return (
    <section aria-labelledby="verify-title" className="max-w-xl space-y-4">
      <p className="text-sm font-medium text-muted-foreground">{t.eyebrow}</p>
      <h2 id="verify-title" className="text-2xl font-bold">{t.title}</h2>
      {!result && !error && <p role="status">{t.loading}</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {result && (
        <dl className="space-y-2">
          <p role="status" className="font-medium">{result.valid ? t.valid : t.revoked}</p>
          <div><dt className="text-sm text-muted-foreground">{t.holder}</dt><dd>{result.holder}</dd></div>
          <div><dt className="text-sm text-muted-foreground">{t.program}</dt><dd>{result.programTitle}</dd></div>
          <div><dt className="text-sm text-muted-foreground">{t.issued}</dt><dd>{result.issuedAt}</dd></div>
          <div><dt className="text-sm text-muted-foreground">MA</dt><dd>{result.code}</dd></div>
        </dl>
      )}
      <Link className="inline-block font-medium underline" href={`/${locale}/dashboard`}>
        {t.back}
      </Link>
    </section>
  );
}
