import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PrismaClient } from '@prisma/client';
import { LANGUAGES, type LanguageCode } from '@/i18n/languages';
import { AccountPanel } from '@/components/manos-abiertas/account/AccountPanel';
import { AuthProvider } from '@/components/manos-abiertas/account/auth-context';

const prisma = new PrismaClient();

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return { title: `Cuenta · Manos Abiertas (${locale})` };
}

export default async function CuentaPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeStr } = await params;
  const locale = localeStr as LanguageCode;
  if (!LANGUAGES.some((lang) => lang.code === locale)) notFound();

  const courses = await prisma.course.findMany({
    where: { published: true },
    select: {
      id: true,
      slug: true,
      title: true,
      lessons: { select: { id: true }, orderBy: { order: 'asc' } },
    },
    orderBy: { title: 'asc' },
  });

  return (
    <div className="container mx-auto max-w-6xl px-4 py-10">
      <h1 className="mb-2 text-4xl font-bold">Tu cuenta</h1>
      <p className="mb-4 text-muted-foreground">
        Guarda tu progreso entre dispositivos, emite credenciales verificables y exporta tus
        datos. La cuenta es gratuita y opcional: sin cuenta, todo sigue en este navegador.
      </p>
      <p className="mb-8 text-sm text-muted-foreground">
        Las credenciales son registros de práctica verificables; no son titulaciones oficiales.
      </p>
      <AuthProvider>
        <AccountPanel
          locale={locale}
          programs={courses.map((course) => ({
            courseId: course.id,
            slug: course.slug,
            title: course.title,
            lessonIds: course.lessons.map((lesson) => lesson.id),
          }))}
        />
      </AuthProvider>
    </div>
  );
}
