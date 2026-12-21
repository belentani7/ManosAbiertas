import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAMPUS_DIRECTORIES, INSTITUTIONAL_FILES } from '../../scripts/publish-campus.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const read=path=>readFileSync(resolve(root,path),'utf8');

test('restored web guide uses 8 real modules, 26 levels and 4 languages',()=>{
 const js=read('assets/online-guide.js');
 const modules=[...js.matchAll(/\["(m0[1-8]-[^"]+)"/g)].map(m=>m[1]);
 assert.equal(modules.length,8);
 assert.equal(new Set(modules).size,8);
 for(const module of modules)for(let level=0;level<26;level++){
   const n=String(level).padStart(2,'0');
   for(const lang of ['ES','PT','CA','EN']){
     const path=resolve(root,'public/contenido/curriculum',module,'nivel-'+n,'nivel-'+n+'-'+lang+'.md');
     assert.ok(existsSync(path),path);
     assert.ok(readFileSync(path,'utf8').trim().length>0,path);
   }
 }
 assert.match(js,/level<26/);
 assert.match(read('guia-web.html'),/curriculum-html\/index\.html/);
 assert.match(read('index.html'),/href="\.\/guia-web\.html"/);
});

test('both recovered modules are published and reachable',()=>{
 for(const file of ['guia-web.html','assets/online-guide.css','assets/online-guide.js']){
   assert.ok(INSTITUTIONAL_FILES.includes(file),file);
   assert.ok(existsSync(resolve(root,file)),file);
 }
 assert.ok(CAMPUS_DIRECTORIES.includes('escudo'));
 assert.match(read('campus/index.html'),/href="escudo\/index\.html"/);
 for(const file of ['index.html','core.mjs','recovery.mjs']){
   assert.ok(existsSync(resolve(root,'campus/escudo',file)));
   assert.ok(read('campus/sw.js').includes('./escudo/'+file),file);
 }
});
