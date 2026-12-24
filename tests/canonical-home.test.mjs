import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL("../"+p, import.meta.url),"utf8");
test("the root and published landing are the Manos Abiertas institution, not an unrelated JUDAS template",()=>{
 const html=read("index.html");
 assert.equal(html,read("public/index.html"));
 assert.match(html,/Manos Abiertas\s*[-\u2013\u2014]\s*Aprender abre caminos/);
 assert.doesNotMatch(html,/BELENTANI\s*\/\/\s*JUDAS|Neural Terminal OS|Red Glossy Studio/);
 assert.match(html,/href="\.\/curriculum-html\/index\.html"/);
 assert.doesNotMatch(html,/href="\.\/public\/curriculum-html/);
});

test("the learning guide and AI lab are published with the home navigation", async () => {
  const { INSTITUTIONAL_FILES } = await import("../scripts/publish-campus.mjs");
  for (const file of ["guia-web.html", "ai-lab.html", "assets/online-guide.css", "assets/online-guide.js"]) {
    assert.ok(INSTITUTIONAL_FILES.includes(file), file);
    assert.equal(read("public/" + file), read(file), file);
  }
  for (const page of ["guia-web.html", "ai-lab.html"]) {
    assert.ok(read("public/index.html").includes('href="./' + page + '"'));
  }
});
