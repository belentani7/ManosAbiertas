# Instrucciones de Copilot

- Sigue el stack real, el lockfile, la estructura y los workflows de este repositorio. Prioriza cambios pequeños y comprobables; no introduzcas otros frameworks, proveedores, bases de datos ni herramientas de build sin necesidad.
- Usa HTML semántico, foco visible y navegación por teclado. Prefiere controles nativos antes de agregar ARIA. No declares conformidad WCAG completa por pasar solo una herramienta automática.
- No guardes secretos ni datos personales en código, logs o fixtures. Usa datos de prueba ficticios y los permisos mínimos necesarios. No desactives controles de seguridad ni pruebas para obtener un CI verde.
- Actualiza el README cuando cambien los comandos, las rutas o el despliegue. En la descripción del PR indica lo que se verificó y lo que no; no declares producción lista sin comprobarla.

## Reglas del proyecto

- La aplicación Next.js y el campus estático se complementan. No mezcles sus fuentes ni edites los HTML generados: cambia la fuente en `public/contenido/curriculum/` y ejecuta el generador del build.
- Mantén las cuatro ediciones y la prioridad PT > ES > EN > CA. No inventes certificaciones, niveles o datos de progreso. Comprueba los enlaces y conserva la accesibilidad para personas con poca familiaridad digital.
- Usa el pnpm fijado en `package.json`. Ejecuta `pnpm run test:core`, `pnpm run i18n:verify` y `pnpm run accessibility:verify` al cambiar contenidos o navegación; `pnpm run quality:check` antes de dar por lista una entrega amplia.
