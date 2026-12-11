# ManosAbiertas

Plataforma educativa gratuita: cursos de IA y Office, creador de CV y recursos para migrantes.

## Qué es

Formación **gratuita y práctica** para personas que llegan y necesitan herramientas concretas:
ofimática, inteligencia artificial aplicada, un currículum que funcione. Sin registro, sin
coste, sin barreras innecesarias.

El [sitio educativo público](https://www.belentani.es/ManosAbiertas/) incluye [orientación](https://www.belentani.es/ManosAbiertas/orientacion.html) y el [campus estático](https://www.belentani.es/ManosAbiertas/campus/). También hay un [espejo estático en Vercel](https://manosabiertas-nine.vercel.app/). Para ejecutar la aplicación Next.js, consulta «Puesta en marcha» más abajo.

## Qué incluye

- Cursos de IA y Office
- Creador de currículums
- Guías de derechos
- Recursos para comunidades migrantes

## Biblioteca HTML del currículo

La compilación publica **832 páginas de lección** a partir del currículo existente: 8 módulos × 26 niveles × 4 ediciones de idioma (ES, PT, CA, EN). La fuente sigue en `public/contenido/curriculum/`; el lector generado vive en `/curriculum-html/` y no inventa niveles, certificaciones ni progreso.

- Ruta del catálogo en la aplicación: `/curriculum-html/index.html` (se genera durante el build; no es una fuente manual del repositorio).
- Verificación: `pnpm build` y `pnpm test:core` regeneran y comprueban los 832 documentos, sus idiomas, navegación, enlaces, seguridad Markdown y textos no duplicados.
- El enlace también está en el inicio y el campus estático para que se pueda encontrar sin conocer la ruta.

## Cuentas, progreso y credenciales (opcional)

La cuenta es **gratuita y opcional**: sin cuenta, el progreso sigue guardándose en el navegador
(localStorage), como antes. Con cuenta (en [`/[locale]/cuenta`](src/app/[locale]/cuenta/page.tsx))
el progreso se sincroniza entre dispositivos y se pueden emitir credenciales verificables.
Mismo patrón que Secure-T (merge del 2026-12-11) adaptado a Next.js — sin servidor Express nuevo:

- **API:** `POST /api/auth/register|login|logout`, `GET /api/auth/me`, `GET|POST /api/me/progress`,
  `GET|POST /api/me/credentials`, `GET /api/credentials/:code` (verificación pública),
  `GET /api/me/notifications`, `POST /api/me/notifications/read-all`, `GET /api/me/export`,
  `DELETE /api/me`, `GET /api/admin/stats|users`, `PATCH /api/admin/users/:id/role`.
- **Seguridad:** contraseñas con `scrypt`, sesión con cookie HttpOnly `ma_session`
  (token guardado hasheado), límite de intentos de login, rutas limitadas por
  `middleware.ts` y cabeceras `no-store` en la API.
- **Base de datos:** SQLite propio con `node:sqlite` en `data/manos-abiertas.db`
  (ignorado por Git; se crea al arrancar). Ruta configurable con `MANOS_ABIERTAS_DB`.
  No sustituye a Prisma: los cursos se siguen leyendo de `prisma/dev.db`.
- **Administrador inicial:** define `MANOS_ADMIN_EMAIL` y `MANOS_ADMIN_PASSWORD`
  (≥10 caracteres) antes del primer arranque; se crea solo si no existe.
- **Credenciales:** código `MA-XXXXX-XXXXX` verificable en `/[locale]/verificar/:code`.
  Solo se emiten si todas las lecciones requeridas están marcadas. Son registros de
  práctica verificables, **no** titulaciones oficiales.
- **Verificación:** `pnpm test:core` incluye `tests/core/accounts.test.mjs`;
  con el servidor levantado, `pnpm e2e:accounts` recorre registro → progreso → credencial.
- **Limitación:** la persistencia exige un host Node con disco escribible y
  `node:sqlite` disponible (Node ≥22, igual que Secure-T). En un despliegue
  estático/sin servidor las rutas de cuenta no persisten aunque la página se renderice.

## Accesibilidad

Es parte del objetivo, no un extra: el público incluye personas con poca familiaridad digital
y distintas lenguas. **PT > ES > EN > CA.**

## Puesta en marcha

Requisitos: Node.js 20.9+ (recomendado Node 22) y pnpm 10. Next.js 16 no admite Node 18.

```bash
pnpm install
pnpm dev        # aplicación Next.js en http://localhost:3000
```

Otros comandos: `pnpm build` (genera contenidos, iconos PWA y cliente Prisma antes de `next build`), `pnpm lint`, `pnpm typecheck`, `pnpm test:core` y los verificadores `pnpm i18n:verify`, `pnpm accessibility:verify`. El campus estático vive en [`campus/`](campus/) (abre `campus/index.html` o sírvelo como archivos estáticos).

## Licencia

MIT (ver [`LICENSE`](LICENSE)).

---

## Parte del indice educativo

Esta plataforma forma parte del conjunto educativo de **Belentani / NOIACORE**:
formacion gratuita y abierta. El indice completo, con material y estado de cada una,
vive en este repositorio: [`INDICE-EDUCATIVO.md`](INDICE-EDUCATIVO.md).

| Plataforma | Que ensena | Enlace |
|---|---|---|
| Open School | Instituto digital universal | publicacion pendiente |
| ManosAbiertas | IA y ofimática para recién llegados | [Sitio educativo](https://www.belentani.es/ManosAbiertas/) |
| WILLIAMSCHOOL | Escuela comunitaria (curriculo Nepal) | https://williamschool.vercel.app |
| UX Academy | Diseno UX/Producto, trilingue | https://ux-academy-professional.vercel.app |
| Aprende Brasil | Educacion para Brasil | https://aprende-brasil.vercel.app/ |
| Lingua Aberta | Idiomas, progresion CEFR | publicacion pendiente |
| Cruzando el Charco | Acogida y arraigo | publicacion pendiente |
| secure-t | Ciberseguridad e IA | publicacion pendiente |

**PT > ES > EN > CA.** Gratuito, accesible (WCAG) y conectado.

## Campus consolidado — 22 octubre 2026

El repositorio canónico integra el lector de cursos del campus, práctica evaluable con progreso local, precarga offline delimitada y exportación de lecciones de Nivel 0. El campus complementa la aplicación Next.js existente y conserva el contenido educativo original.

La entrega actual incluye unidades ampliadas de **Office sin Miedo**, **Puente PT–ES** y un examen PT–ES de 40 casos con retroalimentación. La CI ejecuta comprobaciones específicas para el contenido de ciberseguridad y para la estructura de los cursos generados, además de los tests del proyecto.

El contenido educativo es material de práctica. No constituye certificación institucional ni asesoramiento jurídico personalizado.


## Uso

Instala dependencias y ejecuta el proyecto:

```powershell
# Dependencias
npm install

# Desarrollo
npm run dev

# Pruebas
npm test

# Construcción de producción
npm run build
```

Consulta `package.json` para la lista completa de scripts disponibles.


## Producto
Página comercial: [`public/servicios.html`](public/servicios.html). Oferta, precios y contratación: [`plataforma/OFERTA.md`](plataforma/OFERTA.md), [`plataforma/precios.json`](plataforma/precios.json), [`plataforma/COBRO.md`](plataforma/COBRO.md) y [`plataforma/ONEPAGER.md`](plataforma/ONEPAGER.md).

## Alcance del producto

Consulta la [ficha del producto](plataforma/FICHA.md) para las funciones y límites previstos.

## Verificacion

```bash
npm install
npm test
```
