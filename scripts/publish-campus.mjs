/**
 * Make the existing campus available to Next.js as /campus/index.html.
 * GitHub Pages continues using campus/ directly. No duplicate curriculum source
 * is committed: public/campus/ is produced at build time.
 */
import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publishCurriculumHtml } from './generate-curriculum-html.mjs';

export const CAMPUS_FILES = Object.freeze([
  'index.html', 'favicon.svg', 'tokens.css', 'app.js', 'course-core.mjs',
  'course-viewer.mjs', 'sw.js', 'manifest.webmanifest', 'belentani-edu-terminal.js',
]);
export const CAMPUS_DIRECTORIES = Object.freeze(['cursos', 'voces', 'escudo']);

export const INSTITUTIONAL_FILES = Object.freeze([
  'index.html', 'orientacion.html', 'programas.html', 'guia-web.html', 'ai-lab.html',
  'assets/online-guide.css', 'assets/online-guide.js',
  'taller-aula.html', 'plan.html', 'assets/plan.js', 'assets/plan.css',
  'taller-documentos.html', 'taller-criterio-ia.html', 'taller-puente-pt-es.html',
  'empleo.html', 'recursos.html', 'proyecto.html',
  'idiomas.html', 'ofimatica.html', 'inteligencia-artificial.html',
  'assets/brand.css', 'assets/workshops.css', 'assets/workshops.js',
  'assets/site.js', 'assets/manos-symbol.svg', 'assets/plantilla-cv.txt',
  'assets/a11y.css', 'assets/favicon.svg', 'assets/belentani-edu-terminal.js', 'brand/og-image.svg',
]);

export function publishInstitutional(root = resolve(dirname(fileURLToPath(import.meta.url)), '..')) {
  for (const file of INSTITUTIONAL_FILES) {
    const from = join(root, file);
    if (!existsSync(from)) throw Error('Missing institutional source: ' + file);
    // Never publish an unrelated artistic landing over the institutional home.
    if (file === 'index.html') {
      const html = readFileSync(from, 'utf8');
      if (!/<title>\s*Manos Abiertas\b/i.test(html) || /<title>[^<]*JUDAS ERA/i.test(html)) {
        throw new Error('Institutional home identity mismatch: refusing to overwrite public/index.html');
      }
    }
    const target = join(root, 'public', file);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(from, target, { force: true });
  }
}

//
// Publish only the educational pages with real, reviewed content.
// The other architectural HTML drafts are intentionally excluded: they must not
// be presented as functioning enrollment, payments or administration screens.
//
export const RELEASED_PLATFORM_PAGES = Object.freeze([
  '01-home.html', '09-accessibility.html', '11-help.html',
  '16-privacy.html', '18-safety.html', '21-courses.html',
  '25-category-legal.html', '28-course-detail.html',
  '22-category-ai.html', '23-category-office.html',
  '24-category-cv.html', '29-learning-paths.html',
  '41-login.html', '42-register.html', '60-dashboard.html',
  '80-lesson.html', '84-quiz.html',
  'platform.css',
]);

export function publishPlatformPages(root = resolve(dirname(fileURLToPath(import.meta.url)), '..')) {
  const source = join(root, 'platform-pages');
  const target = join(root, 'public', 'platform-pages');
  for (const file of RELEASED_PLATFORM_PAGES) {
    const from = join(source, file);
    if (!existsSync(from)) throw Error('Missing reviewed institutional page: ' + file);
    mkdirSync(target, { recursive: true });
    cpSync(from, join(target, file), { force: true });
  }
  console.log('Reviewed educational pages ready: /platform-pages/ (draft-only screens excluded)');
}

export function publishCampus(root = resolve(dirname(fileURLToPath(import.meta.url)), '..')) {
  const source = join(root, 'campus');
  const target = join(root, 'public', 'campus');
  for (const file of CAMPUS_FILES) {
    const from = join(source, file);
    if (!existsSync(from)) throw Error('Missing required campus asset: ' + file);
    mkdirSync(dirname(join(target, file)), { recursive: true });
    cpSync(from, join(target, file), { force: true });
  }
  for (const dir of CAMPUS_DIRECTORIES) {
    const from = join(source, dir);
    if (!existsSync(from)) throw Error('Missing required campus directory: ' + dir);
    cpSync(from, join(target, dir), { recursive: true, force: true });
  }
  console.log('Campus ready: /campus/index.html (lessons, quizzes, offline assets, voices)');
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  publishInstitutional();
  publishCampus();
  publishPlatformPages();
  publishCurriculumHtml();
}
