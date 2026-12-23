import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("the guide links all 832 lessons using only supported language codes", () => {
  const anchors = [];
  const controls = {
    idioma: { value: "ES" }, busqueda: { value: "" }, catalogo: {}, estado: {},
  };
  for (const control of Object.values(controls)) {
    control.addEventListener = (name, handler) => { control[name] = handler; };
    control.querySelectorAll = () => [];
    control.append = () => {};
  }
  const document = {
    getElementById: id => controls[id],
    createElement(tag) {
      const node = { dataset: {}, append() {}, setAttribute() {} };
      if (tag === "a") anchors.push(node);
      return node;
    },
  };
  const root = new URL("../../", import.meta.url);
  runInNewContext(readFileSync(new URL("assets/online-guide.js", root), "utf8"), { document });
  assert.equal(anchors.length, 208);
  const initial = anchors.map(a => a.href);
  const paths = new Set();
  for (const code of ["ES", "PT", "EN", "CA"]) {
    controls.idioma.value = code;
    controls.idioma.change();
    for (const { href } of anchors) {
      assert.ok(href.endsWith("-" + code + ".html"));
      assert.ok(existsSync(new URL(href, root)), href);
      paths.add(href);
    }
  }
  assert.equal(paths.size, 832);
  controls.idioma.value = "unsupported";
  controls.idioma.change();
  assert.deepEqual(anchors.map(a => a.href), initial);
});
