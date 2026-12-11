import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LANGUAGES, type LanguageCode } from '@/i18n/languages';
import { VerifyCredential } from '@/components/manos-abiertas/account/VerifyCredential';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; codigo: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return { title: `Verificar credencial · Manos Abiertas (${locale})` };
}

export default async function VerificarPage({
  params,
}: {
  params: Promise<{ locale: string; codigo: string }>;
}) {
  const { locale: localeStr, codigo } = await params;
  const locale = localeStr as LanguageCode;
  if (!LANGUAGES.some((lang) => lang.code === locale)) notFound();

  return (
    <div className="container mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-6 text-4xl font-bold">Verificación de credenciales</h1>
      <VerifyCredential code={codigo} locale={locale} />
    </div>
  );
}
