const state = {
  token: localStorage.getItem('token') || '',
  user: JSON.parse(localStorage.getItem('user') || 'null'),
};

const $ = (sel, root = document) => root.querySelector(sel);
const main = $('#main');
const sessionBox = $('#session');
const toast = $('#toast');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function mdLite(text) {
  return esc(text)
    .replace(/^### (.*)$/gm, '<h3>$1</h3>')
    .replace(/^## (.*)$/gm, '<h2>$1</h2>')
    .replace(/^# (.*)$/gm, '<h1>$1</h1>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/^- (.*)$/gm, '<li>$1</li>')
    .replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/^(?!<[huplo])/gm, '<p>$&')
    .replace(/(<\/p>)(?=<p>)/g, '$1');
}

async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (state.token) headers.authorization = `Bearer ${state.token}`;
  const res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function notify(msg) {
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(notify.t);
  notify.t = setTimeout(() => { toast.hidden = true; }, 2600);
}

function setSession(token, user) {
  state.token = token || '';
  state.user = user || null;
  if (token) localStorage.setItem('token', token); else localStorage.removeItem('token');
  if (user) localStorage.setItem('user', JSON.stringify(user)); else localStorage.removeItem('user');
  renderSession();
}

function renderSession() {
  sessionBox.innerHTML = state.user
    ? `<span class="muted">${esc(state.user.name)} · ${esc(state.user.role)}</span><button class="ghost" id="logout">Salir</button>`
    : `<a href="#/entrar">Entrar</a><a href="#/registro">Crear cuenta</a>`;
  const out = $('#logout');
  if (out) out.addEventListener('click', () => { setSession('', null); location.hash = '#/'; });
}

function viewCourses() {
  return api('/api/courses').then(({ courses }) => {
    main.innerHTML = `
      <h1>Cursos disponibles</h1>
      <p class="muted">${courses.length} cursos publicados. Progreso, quizzes y certificados incluidos.</p>
      <div class="grid">${courses.map((c) => `
        <article class="card">
          <span class="pill">${esc(c.level)} · ${esc(c.language)}</span>
          <h3><a href="#/curso/${esc(c.slug)}">${esc(c.title)}</a></h3>
          <p>${esc(c.summary)}</p>
          <p class="muted">${c.lessons_count} lecciones</p>
        </article>`).join('')}</div>`;
  });
}

function viewCourse(slug) {
  return api(`/api/courses/${encodeURIComponent(slug)}`).then(({ course }) => {
    main.innerHTML = `
      <p><a href="#/">← Volver</a></p>
      <h1>${esc(course.title)}</h1>
      <p class="muted">${esc(course.summary)}</p>
      <p>${esc(course.description)}</p>
      <p class="muted">${course.lessons_count} lecciones · ${course.duration_min} min estimados</p>
      <button id="enroll">Inscribirme</button>
      <h2>Contenido</h2>
      ${course.modules.map((m) => `
        <h3>${esc(m.title)}</h3>
        <ul class="lesson">${m.lessons.map((l) => `
          <li><a href="#/leccion/${esc(l.id)}">${esc(l.title)}</a><span class="muted">${l.duration_min} min</span></li>`).join('')}
        </ul>`).join('')}`;
    $('#enroll').addEventListener('click', async () => {
      try { await api(`/api/courses/${encodeURIComponent(slug)}/enroll`, { method: 'POST', body: {} }); notify('Inscripción realizada'); }
      catch (e) { notify(e.message === 'auth_required' ? 'Entra para inscribirte' : e.message); }
    });
  });
}

function viewLesson(id) {
  return Promise.all([api('/api/courses').then(() => null), fetchLesson(id)]).then(async ([, lesson]) => {
    const quiz = await api(`/api/lessons/${encodeURIComponent(id)}/quiz`);
    main.innerHTML = `
      <p><a href="#/">← Cursos</a></p>
      <h1>${esc(lesson.title)}</h1>
      <article>${mdLite(lesson.content_md)}</article>
      <div class="row" style="margin-top:20px">
        <button id="done">Marcar como completada</button>
        <span id="doneState" class="muted"></span>
      </div>
      <h2>Comprobación</h2>
      ${quiz.quiz ? `
        <form id="quizForm" class="quiz">${quiz.quiz.questions.map((q, i) => `
          <fieldset><legend>${esc(q.prompt)}</legend>
            ${q.options.map((o, oi) => `<label><input type="radio" name="q${i}" value="${oi}"> ${esc(o)}</label>`).join('')}
          </fieldset>`).join('')}
          <button type="submit">Enviar respuestas</button>
        </form>
        <div id="quizResult"></div>` : '<p class="muted">Sin quiz para esta lección.</p>'}`;
    $('#done').addEventListener('click', async () => {
      try { await api(`/api/lessons/${encodeURIComponent(id)}/progress`, { method: 'POST', body: { status: 'done' } }); notify('Progreso guardado'); $('#doneState').textContent = '✓ completada'; }
      catch (e) { notify(e.message === 'auth_required' ? 'Entra para guardar progreso' : e.message); }
    });
    const form = $('#quizForm');
    if (form) form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const answers = quiz.quiz.questions.map((_, i) => Number(form.querySelector(`input[name="q${i}"]:checked`)?.value ?? -1));
      try {
        const r = await api(`/api/quizzes/${encodeURIComponent(quiz.quiz.id)}/attempt`, { method: 'POST', body: { answers } });
        $('#quizResult').innerHTML = `<p class="${r.passed ? 'ok' : 'err'}">${r.score}% — ${r.passed ? 'aprobado' : 'no aprobado'}</p>`;
      } catch (e) { notify(e.message === 'auth_required' ? 'Entra para responder' : e.message); }
    });
  });
}

async function fetchLesson(id) {
  const r = await api('/api/courses').catch(() => ({ courses: [] }));
  for (const c of r.courses) {
    const { course } = await api(`/api/courses/${encodeURIComponent(c.slug)}`);
    for (const m of course.modules) for (const l of m.lessons) if (l.id === id) return l;
  }
  throw new Error('lesson_not_found');
}

function viewPanel() {
  if (!state.user) { location.hash = '#/entrar'; return Promise.resolve(); }
  return api('/api/me/enrollments').then(({ enrollments }) => {
    main.innerHTML = `<h1>Mi panel</h1>
      ${enrollments.length ? `<div class="grid">${enrollments.map((e) => `
        <article class="card">
          <h3><a href="#/curso/${esc(e.slug)}">${esc(e.title)}</a></h3>
          <div class="progress"><span style="width:${e.percent}%"></span></div>
          <p class="muted">${e.done}/${e.total} lecciones · ${e.percent}%</p>
        </article>`).join('')}</div>` : '<p class="muted">Aún no tienes inscripciones.</p>'}`;
  });
}

function viewCertificates() {
  if (!state.user) { location.hash = '#/entrar'; return Promise.resolve(); }
  return api('/api/me/certificates').then(({ certificates }) => {
    main.innerHTML = `<h1>Mis certificados</h1>
      ${certificates.length ? `<ul class="lesson">${certificates.map((c) => `<li><span>${esc(c.title)}</span><span class="pill">${esc(c.code)}</span></li>`).join('')}</ul>`
        : '<p class="muted">Completa un curso para obtener tu certificado.</p>'}`;
  });
}

function viewAuth(mode) {
  const isRegister = mode === 'registro';
  main.innerHTML = `<h1>${isRegister ? 'Crear cuenta' : 'Entrar'}</h1>
    <form id="authForm">
      ${isRegister ? '<label for="name">Nombre</label><input id="name" name="name" autocomplete="name" required>' : ''}
      <label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required>
      <label for="password">Contraseña</label><input id="password" name="password" type="password" autocomplete="${isRegister ? 'new-password' : 'current-password'}" minlength="8" required>
      <p><button type="submit">${isRegister ? 'Crear cuenta' : 'Entrar'}</button></p>
      <div id="authError" class="err"></div>
    </form>`;
  $('#authForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    try {
      const r = await api(`/api/auth/${isRegister ? 'register' : 'login'}`, { method: 'POST', body: Object.fromEntries(fd) });
      setSession(r.token, r.user);
      location.hash = '#/panel';
    } catch (e) { $('#authError').textContent = e.message; }
  });
}

async function route() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const parts = hash.split('/').filter(Boolean);
  try {
    if (!parts.length) await viewCourses();
    else if (parts[0] === 'curso') await viewCourse(parts[1]);
    else if (parts[0] === 'leccion') await viewLesson(parts[1]);
    else if (parts[0] === 'panel') await viewPanel();
    else if (parts[0] === 'certificados') await viewCertificates();
    else if (parts[0] === 'entrar') viewAuth('entrar');
    else if (parts[0] === 'registro') viewAuth('registro');
    else { main.innerHTML = '<h1>404</h1><p>Página no encontrada.</p>'; }
  } catch (e) {
    main.innerHTML = `<h1>Error</h1><p class="err">${esc(e.message)}</p>`;
  }
  main.focus();
}

renderSession();
window.addEventListener('hashchange', route);
route();
