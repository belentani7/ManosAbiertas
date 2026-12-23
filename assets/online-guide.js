/* Uses only the module names and published paths present in Manos Abiertas. */
"use strict";
(()=>{
const modules=[
["m01-introduccion-ia","Introducción a la IA","Primeros pasos con la inteligencia artificial, sus posibilidades y límites."],
["m02-herramientas-sin-codigo","Herramientas sin código","Ideas para crear soluciones digitales sin programar."],
["m03-ia-datos","IA y datos","Comprender, ordenar y evaluar información."],
["m04-generacion-contenido","Generación de contenido","Aplicaciones de IA a la creación y la comunicación."],
["m05-automatizacion","Automatización","Conectar tareas y mantener el control de los procesos."],
["m06-educacion-ia","Educación e IA","Aprendizaje y enseñanza con herramientas digitales."],
["m07-proyectos-comunitarios","Proyectos comunitarios","Aplicar la tecnología a necesidades reales."],
["m08-etica-futuro","Ética y futuro","Derechos, responsabilidad y pensamiento crítico."]
];
const byId=id=>document.getElementById(id);
const idioma=byId("idioma"),search=byId("busqueda"),host=byId("catalogo"),status=byId("estado");
const links = [];
function refreshLinks() {
  const language = new Map([
    ["ES", "ES"], ["CA", "CA"], ["PT", "PT"], ["EN", "EN"],
  ]).get(idioma.value) ?? "ES";
  for (const { anchor, base } of links) {
    anchor.href = base + language + ".html";
  }
}
function filter(){const q=String(search.value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();let visible=0;
for(const x of host.querySelectorAll(".module")){const target=String(x.dataset.search).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();x.hidden=!!q&&!target.includes(q);if(!x.hidden)visible++;}
status.textContent=visible+" de "+modules.length+" módulos visibles";
}
for(const [dir,title,description] of modules){
const section=document.createElement("details");section.className="module";section.dataset.search=title+" "+description;
const summary=document.createElement("summary");summary.textContent=title+" · 26 niveles";section.append(summary);
const p=document.createElement("p");p.textContent=description;section.append(p);
const grid=document.createElement("div");grid.className="levels";
for (let level = 0; level < 26; level++) {
  const anchor = document.createElement("a");
  const number = String(level).padStart(2, "0");
  const base = "./curriculum-html/" + dir + "/nivel-" + number + "/nivel-" + number + "-";
  links.push({ anchor, base });
  anchor.textContent = number;
  anchor.setAttribute("aria-label", title + ", nivel " + level);
  grid.append(anchor);
}
section.append(grid);host.append(section);
}
idioma.addEventListener("change",refreshLinks);search.addEventListener("input",filter);
refreshLinks();
filter();
})();