(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const modules = window.studyModules;
  if (!modules?.length) {
    $('notice').textContent = 'No se pudo cargar el índice. Puedes abrir el catálogo original.';
    return;
  }
  const lessons = modules.flatMap((m, i) => m.lessons.map(row => ({
    ...row, module: m, number: i + 1, id: m.dir + '/' + row.level
  })));
  const storage = 'manos-abiertas.plan.v1';
  const blank = () => ({ done: {}, saved: {}, last: '', language: 'ES', target: '2' });
  const warn = () => $('notice').textContent = 'Guardado local no disponible. Descarga el plan para conservar una copia.';
  const state = blank();
  try {
    const data = JSON.parse(localStorage.getItem(storage));
    if (data) {
      for (const { id } of lessons) {
        if (Number.isFinite(data.done?.[id])) state.done[id] = data.done[id];
        if (data.saved?.[id]) state.saved[id] = true;
        if (data.last === id) state.last = id;
      }
      if (['PT','EN','CA','ES'].includes(data.language)) state.language = data.language;
      if (['1','2','3','5','7'].includes(data.target)) state.target = data.target;
    }
  } catch { warn(); }
  function save() {
    try { localStorage.setItem(storage, JSON.stringify(state)); } catch { warn(); }
  }
  const title = l => l.module.titles[state.language].replace(/^[^:]+:\s*/, '');
  const goal = l => l.goals[state.language];
  const label = l => 'M' + l.number + ' · Nivel ' + l.level;
  const path = l => './curriculum-html/' + l.module.dir + '/nivel-' + l.level +
    '/nivel-' + l.level + '-' + state.language + '.html';
  const clean = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const element = (tag, text, cls = '') => {
    const e = document.createElement(tag);
    e.textContent = text;
    e.className = cls;
    return e;
  };
  let page = 0, current, request;
  const size = 6;
  function choices() {
    $('target').value = state.target;
    $('language').value = state.language;
    const value = $('module').value;
    $('module').options.length = 1;
    for (const m of modules) {
      const completed = m.lessons.filter(l => state.done[m.dir + '/' + l.level]).length;
      $('module').add(new Option(m.titles[state.language] + ' (' + completed + '/' + m.lessons.length + ')', m.dir));
    }
    $('module').value = value;
  }
  function link(a, l) {
    a.href = path(l);
    a.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      read(l);
    };
  }
  function summary() {
    const complete = Object.values(state.done);
    $('progress').max = lessons.length;
    $('progress').value = complete.length;
    $('score').textContent = complete.length + ' de ' + lessons.length + ' niveles';
    $('percentage').textContent = Math.floor(100 * complete.length / lessons.length) + ' %';
    const monday = new Date();
    monday.setHours(0,0,0,0);
    monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
    const week = complete.filter(t => t >= monday && t <= Date.now()).length;
    $('week').textContent = 'Desde el lunes · ' + week + ' de ' + state.target +
      (week >= Number(state.target) ? ' · Meta conseguida' : '');
    const last = lessons.findIndex(l => l.id === state.last);
    const pending = l => !state.done[l.id];
    const next = lessons.slice(Math.max(last, 0)).find(pending) || lessons.find(pending);
    const chosen = next || lessons[0];
    $('goal').textContent = goal(chosen);
    $('goal').lang = state.language.toLowerCase();
    $('resume').textContent = (!next ? 'Repasar' : last < 0 ? 'Empezar' : 'Continuar') + ' · ' + label(chosen) + ' →';
    link($('resume'), chosen);
  }
  function toggle(l, key) {
    if (state[key][l.id]) delete state[key][l.id];
    else state[key][l.id] = key === 'saved' ? true : Date.now();
    save();
    render();
  }
  function marker(l, key) {
    const saved = key === 'saved';
    const marked = Boolean(state[key][l.id]);
    const b = element('button', saved ? marked ? '★ Guardado' : '☆ Guardar' : marked ? '✓ Hecho' : 'Completar');
    b.setAttribute('aria-pressed', String(marked));
    b.setAttribute('aria-label', b.textContent + ' · ' + label(l));
    b.id = key + '-' + l.number + '-' + l.level;
    b.onclick = () => {
      toggle(l, key);
      ($(b.id) || $('catalog')).focus({preventScroll:true});
    };
    return b;
  }
  function card(l) {
    const item = element('article', '', 'card');
    const top = element('div', '', 'between');
    top.append(element('small', label(l)), marker(l, 'saved'));
    const heading = element('h3', goal(l));
    const category = element('p', title(l));
    heading.lang = category.lang = state.language.toLowerCase();
    const row = element('div', '', 'between');
    const open = element('a', 'Leer →');
    open.setAttribute('aria-label', 'Leer ' + label(l));
    link(open, l);
    row.append(open, marker(l, 'done'));
    item.append(top, heading, category, row);
    return item;
  }
  function render() {
    summary();
    choices();
    const terms = clean($('search').value).split(/\s+/);
    const status = $('status').value;
    const results = lessons.filter(l => {
      if ($('module').value && $('module').value !== l.module.dir) return false;
      if (status === 'todo' ? state.done[l.id] : status !== 'all' && !state[status][l.id]) return false;
      const index = clean([title(l), goal(l), label(l)].join(' '));
      return terms.every(t => index.includes(t));
    });
    const pages = Math.ceil(results.length / size);
    page = Math.max(0, Math.min(page, pages - 1));
    $('count').textContent = results.length ? results.length + (results.length === 1 ? ' nivel' : ' niveles') : 'Sin resultados. Prueba a quitar los filtros.';
    $('cards').replaceChildren(...results.slice(page * size, (page + 1) * size).map(card));
    $('prev').disabled = page === 0;
    $('next').disabled = page + 1 >= pages;
    $('page').textContent = pages ? (page + 1) + ' / ' + pages : '';
  }
  // Import only the static lesson text and table structure, without site navigation or scripts.
  function copyLesson(node) {
    if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.data);
    const tag = node.localName;
    if (!['h3','h4','p','ul','ol','li','div','table','thead','tbody','tr','th','td','strong','em','br','code','pre','span','a'].includes(tag)) return '';
    const e = document.createElement(tag === 'a' ? 'span' : tag);
    if (node.classList.contains('table-scroll')) {
      e.className = 'table-scroll'; e.tabIndex = 0;
    }
    if (tag === 'th') e.scope = 'col';
    for (const child of node.childNodes) e.append(copyLesson(child));
    return e;
  }
  function updateReader() {
    const done = Boolean(state.done[current.id]);
    $('finish').textContent = done ? '✓ Completado' : 'Completar nivel';
    $('finish').setAttribute('aria-pressed', String(done));
    $('forward').disabled = current === lessons.at(-1);
  }
  async function read(l) {
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    current = l;
    $('where').textContent = label(l);
    $('heading').textContent = goal(l);
    $('body').textContent = 'Abriendo la lectura…';
    $('body').parentNode.lang = state.language.toLowerCase();
    $('source').href = path(l);
    $('finish').disabled = true;
    updateReader();
    if (!$('reader').open) $('reader').showModal();
    $('body').parentNode.scrollTop = 0;
    try {
      const res = await fetch(path(l), { signal });
      if (!res.ok) throw Error();
      const html = await res.text();
      if (signal.aborted) return;
      const body = new DOMParser().parseFromString(html, 'text/html').querySelector('.lesson-content');
      if (!body?.textContent.trim()) throw Error();
      $('body').replaceChildren(copyLesson(body));
      $('finish').disabled = false;
      state.last = l.id; save(); summary();
    } catch {
      if (!signal.aborted) $('body').textContent = 'La lectura no se ha cargado. Prueba el enlace Original o vuelve a intentarlo con conexión.';
    }
  }
  $('reader').onclose = () => {
    request?.abort();
    $('body').replaceChildren();
    if (!document.activeElement || document.activeElement === document.body) $('resume').focus({preventScroll:true});
  };
  $('close').onclick = () => $('reader').close();
  $('finish').onclick = () => { toggle(current, 'done'); updateReader(); };
  $('forward').onclick = () => read(lessons[lessons.indexOf(current) + 1]);
  $('target').onchange = e => { state.target = e.target.value; save(); summary(); };
  function filter() { page = 0; render(); }
  $('language').onchange = e => { state.language = e.target.value; save(); render(); };
  $('module').onchange = $('status').onchange = $('search').oninput = filter;
  $('clear').onclick = () => {
    $('search').value = $('module').value = ''; $('status').value = 'all'; filter();
  };
  function move(step) { page += step; render(); $('catalog').focus(); $('catalog').scrollIntoView(); }
  $('prev').onclick = () => move(-1);
  $('next').onclick = () => move(1);
  $('reset').onclick = () => {
    if (!confirm('¿Borrar el avance, la meta y los guardados de este plan de IA en este navegador?')) return;
    Object.assign(state, blank());
    try { localStorage.removeItem(storage); } catch { warn(); }
    $('clear').click();
  };
  $('export').onclick = () => {
    const rows = ['Manos Abiertas · Plan de IA', $('score').textContent, $('week').textContent, ''];
    for (const l of lessons) {
      const date = state.done[l.id];
      rows.push((date ? '[x] ' + new Date(date).toLocaleDateString('es') : '[ ]') +
        (state.saved[l.id] ? ' ★ ' : ' ') + label(l) + ' · ' + title(l), goal(l), new URL(path(l), location.href).href, '');
    }
    const a = element('a', '');
    a.href = URL.createObjectURL(new Blob([rows.join('\n')], {type:'text/plain;charset=utf-8'}));
    a.download = 'manos-abiertas-mi-plan.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  render();
})();
