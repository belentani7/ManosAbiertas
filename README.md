# ManosAbiertas

Plataforma educativa gratuita: cursos de IA y Office, creador de CV y recursos para migrantes.

## 📚 Didáctico — Guía de Uso y Tutoriales

### 1. Puesta en marcha — Pasos para ejecutar la aplicación

```powershell
# Desde el directorio del proyecto ManosAbiertas
cd C:\Users\USER\Documents\PROYECTOS\02_educacion\ManosAbiertas

# Instalar dependencias (Node.js 22+, pnpm 10 recomendado)
pnpm install

# Levantar aplicación Next.js en modo desarrollo
pnpm dev

# Acceder en http://localhost:3000
# La plataforma debería cargarse sin errores
```

### 2. Estructura del Currículo — 832 Páginas de Lección

O currículo reúne oito módulos, 26 níveis e quatro idiomas (832 páginas de aula).

El currículo reúne ocho módulos, 26 niveles y cuatro idiomas.

The curriculum contains eight modules, 26 levels and four languages.

El currículum conté vuit mòduls, 26 nivells i quatre idiomes.

| Idioma | Módulos | Niveles por módulo | Páginas de lección |
|--------|---------|--------------------|--------------------|
| ES (Español) | 8 | 26 | 208 |
| PT (Portugués) | 8 | 26 | 208 |
| CA (Catalán) | 8 | 26 | 208 |
| EN (English) | 8 | 26 | 208 |
| **Total** | **8** | **26** | **832** |

**Ruta del catálogo:** `/curriculum-html/index.html` (se genera durante el build; no es una fuente manual del repositorio).

### 3. Verificación del Currículo

```bash
# Compilar y verificar los 832 documentos
pnpm build

# Ejecutar tests core
pnpm test:core

# Verificadores adicionales
pnpm i18n:verify
pnpm accessibility:verify
```

### 4. Cuentas, Progreso y Credenciales

#### Sin cuenta (modo básico)
- El progreso se guarda en `localStorage` del navegador
- Funciona en un solo dispositivo
- Sin sincronización entre dispositivos

#### Con cuenta (opcional)
- Accede a ` /[locale]/cuenta `
- El progreso se sincroniza entre dispositivos
- Se pueden emitir credenciales verificables
- La cuenta es gratuita y opcional

#### API de Auth y Progreso

| Endpoint | Descripción |
|----------|-------------|
| `POST /api/auth/register|login|logout` | Registro, login, logout |
| `GET /api/auth/me` | Obtener perfil del usuario |
| `GET|POST /api/me/progress` | Obtener/actualizar progreso |
| `GET|POST /api/me/credentials` | Obtener/emitir credenciales |
| `GET /api/credentials/:code` | Verificación pública de credencial |
| `GET /api/me/notifications` | Obtener notificaciones |
| `POST /api/me/notifications/read-all` | Marcar todas como leídas |
| `GET /api/me/export` | Exportar datos del usuario |
| `DELETE /api/me` | Eliminar cuenta |

#### Seguridad

- Contraseñas con `scrypt`
- Sesión con cookie HttpOnly `ma_session` (token guardado hasheado)
- Límite de intentos de login
- Rutas limitadas por `middleware.ts`
- Cabeceras `no-store` en la API

#### Base de Datos

- SQLite propio con `node:sqlite` en `data/manos-abiertas.db`
- Ignorado por Git; se crea al arrancar
- Ruta configurable con `MANOS_ABIERTAS_DB`
- Cursos leídos de `prisma/dev.db` (no sustituye a Prisma)

#### Administrador Inicial

```powershell
# Definir antes del primer arranque
$env:MANOS_ADMIN_EMAIL="tu@email.com"
$env:MANOS_ADMIN_PASSWORD="contraseña≥10_caracteres"
```

#### Credenciales

- Código `MA-XXXXX-XXXXX` verificable en ` /[locale]/verificar/:code `
- Solo se emiten si todas las lecciones requeridas están marcadas
- Son registros de práctica verificables, **no** titulaciones oficiales

### 5. Accesibilidad

- Es parte del objetivo, no un extra
- Público incluye personas con poca familiaridad digital
- Distintas lenguas: **PT > ES > EN > CA**
- Cumple WCAG 2.2 AA por diseño

### 6. Ejercicios Prácticos

#### Ejercicio 1: Configurar el entorno de desarrollo
1. Asegúrate de tener Node.js 22+ instalado
2. Instala pnpm 10 o superior
3. Ejecuta `pnpm install`
4. Levanta la aplicación con `pnpm dev`
5. Verifica que la página principal cargue sin errores

#### Ejercicio 2: Navegar el currículo de 832 lecciones
1. Accede al campus estático en `campus/index.html`
2. Navega por los 8 módulos × 26 niveles
3. Prueba la navegación en los 4 idiomas (ES, PT, CA, EN)
4. Verifica que los enlaces funcionen correctamente

#### Ejercicio 3: Configurar y usar cuentas de usuario
1. Define las variables de entorno `MANOS_ADMIN_EMAIL` y `MANOS_ADMIN_PASSWORD`
2. Arranca la aplicación y verifica que el admin se cree
3. Regístrate como usuario nuevo
4. Marca algunas lecciones como completadas
5. Verifica que el progreso se guarde en localStorage

#### Ejercicio 4: Emiter y verificar credenciales
1. Completa todas las lecciones requeridas de un módulo
2. Emite una credencial verifiable usando `POST /api/me/credentials`
3. Verifica la credencial en ` /[locale]/verificar/:code `
4. Comparte el código `MA-XXXXX-XXXXX` con otros para verificación

#### Ejercicio 5: Verificar accesibilidad
1. Activa `prefers-reduced-motion` en las configuraciones del sistema
2. Navega la plataforma usando sólo el teclado (Tab, Shift+Tab, Enter, Escape)
3. Verifica el contraste de colores en todos los textos
4. Prueba con lector de pantalla si está disponible

### 7. Lore — Universo BELENTANI

**ManosAbiertas y la Educación en el Ecosistema Belentani**  
ManosAbiertas es el proyecto educativo principal del ecosistema BELENTANI, diseñado para proporcionar formación gratuita y accesible a cualquier persona, independientemente de su contexto. En el universo BELENTANI:

- **Educación gratuita:** Sin costos, sin barreras, sin registro obligatorio
- **Lingüística inclusiva:** Soporte para portugués, español, catalán e inglés (PT > ES > EN > CA)
- **Acceso para migrantes:** Recursos específicos para comunidades recién llegadas
- **Offline-first:** O campus estático permite consultar sem conexão os recursos já armazenados em cache; o currículo completo não é pré-carregado.
- **Acceso sin conexión:** El campus estático permite consultar los recursos incluidos en su caché; el currículo completo no se precarga.
- **Offline access:** The static campus provides access to cached resources; the complete curriculum is not preloaded.
- **Accés sense connexió:** El campus estàtic permet consultar els recursos desats a la memòria cau; el currículum complet no es precarrega.

**Narrativa:** El nombre "ManosAbiertas" (Open Hands) refleja la filosofía de recibir y compartir conocimiento sin restricciones. El proyecto surgió de la necesidad de proporcionar herramientas prácticas (ofimática, IA, creación de CV) a personas que llegan a nuevos contextos y necesitan recursos inmediatos. A diferencia de las plataformas educativas comerciales, ManosAbiertas está diseñado desde el principio para ser gratuito, accesible y sin dependencias de registro forzoso.

El proyecto está integrado con el resto del ecosistema BELENTANI a través del diseño visual coherente (usando los tokens del design system), el comparto de patrones de autenticación (similar a Secure-T), y la visión de educación como bien público. El campus estático vive en `campus/` y la aplicación Next.js en `apps/manos-abiertas`, ambos compartiendo el mismo currículo y diseño.

> **Principio BELENTANI:** "El conocimiento debe fluir como el agua — disponible para todos, sin obstrucciones ni tarifas" — la base filosófica de ManosAbiertas.

> **Integración:** Los diseños visuales, los patrones de autenticación y los tokens de diseño se comparten con otros proyectos BELENTANI (Secure-T, belentani-portfolio) para mantener la coherencia en todo el ecosistema.

> **Estado actual:** Plataforma totalmente funcional con 832 lecciones en 4 idiomas, sistema de cuentas opcional, credenciales verificables y énfasis en accesibilidad. Próximos objetivos: mejorar el campus estático y expandir el currículo con nuevos módulos.

> **Referencia:** El índice educativo completo vive en `INDICE-EDUCATIVO.md` y lista todas las plataformas del ecosistema Belentani con su estado y enlaces.

## 🌌 Módulo Integrado BELENTANI MAX+ (Tutor IA, Voz Humana y Terminal Win)
- **Tutor IA Adaptativo**: Asistencia pedagógica y técnica integrada.
- **Voz Humana de Artista**: Síntesis de voz con perfil Belentani (andrógino sutil, close-mic, -14 LUFS).
- **Terminal Windows 11 Simulada**: Interfaz de comandos interactiva integrada.
