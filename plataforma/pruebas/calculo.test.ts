// Pruebas de los cálculos críticos: alérgenos y valores nutricionales.
// Ejecutar con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularPlato, factor, leerRacion, nutricionDe, unirAlergenos, type ArticuloCalculo } from "../src/lib/calculo";

const base: ArticuloCalculo = {
  alergenos: {}, nutricion: { kcal: 100 }, nutricionPor: "g100", gramaje: null,
  carneOPescado: false, cerdo: false, otroOrigenAnimal: false, verificado: true,
};

test("factor: por 100 g", () => {
  assert.equal(factor(base, { cantidad: 30, unidad: "g" }), 0.3);
  assert.equal(factor({ ...base, gramaje: 60 }, { cantidad: 2, unidad: "ud" }), 1.2);
  assert.equal(factor(base, { cantidad: 1, unidad: "ud" }), null); // sin gramaje no se sabe
});

test("factor: por unidad", () => {
  const ud = { ...base, nutricionPor: "ud" as const };
  assert.equal(factor(ud, { cantidad: 2, unidad: "ud" }), 2);
  assert.equal(factor({ ...ud, gramaje: 50 }, { cantidad: 100, unidad: "g" }), 2);
  assert.equal(factor(ud, { cantidad: 100, unidad: "g" }), null);
});

test("contiene gana a trazas al unir alérgenos", () => {
  assert.deepEqual(unirAlergenos([{ gluten: "T", huevo: "X" }, { gluten: "X", soja: "T" }]), { gluten: "X", huevo: "X", soja: "T" });
});

test("plato: suma nutrición, une alérgenos y dietas", () => {
  const harina: ArticuloCalculo = { ...base, alergenos: { gluten: "X" }, nutricion: { kcal: 350, proteinas: 10 } };
  const huevo: ArticuloCalculo = { ...base, alergenos: { huevo: "X" }, nutricionPor: "ud", nutricion: { kcal: 80 }, gramaje: 55, otroOrigenAnimal: false, verificado: false };
  const p = calcularPlato([{ articulo: harina, cantidad: 50, unidad: "g" }, { articulo: huevo, cantidad: 2, unidad: "ud" }]);
  assert.deepEqual(p.alergenos, { gluten: "X", huevo: "X" });
  assert.equal(p.nutricion?.kcal, 175 + 160);
  assert.equal(p.nutricion?.proteinas, 5);
  assert.equal(p.verificado, false);
});

test("plato: si un ingrediente no se puede calcular, la nutrición queda sin calcular", () => {
  const p = calcularPlato([{ articulo: base, cantidad: 1, unidad: "ud" }]);
  assert.equal(p.nutricion, null);
});

test("nutricionDe por ración", () => {
  assert.deepEqual(nutricionDe({ ...base, nutricion: { kcal: 200, sal: 1 } }, { cantidad: 30, unidad: "g" }), { kcal: 60, sal: 0.3 });
});

test("leer textos de ración del Excel", () => {
  assert.deepEqual(leerRacion("30 g"), { cantidad: 30, unidad: "g", gramaje: null, peso: 30 });
  assert.deepEqual(leerRacion("1 taza (200 ml)"), { cantidad: 200, unidad: "ml", gramaje: null, peso: 200 });
  assert.deepEqual(leerRacion("2 uds (80 g)"), { cantidad: 2, unidad: "ud", gramaje: 40, peso: 80 });
  assert.deepEqual(leerRacion("1 ud (60 g)"), { cantidad: 1, unidad: "ud", gramaje: 60, peso: 60 });
  assert.deepEqual(leerRacion("2 huevos"), { cantidad: 2, unidad: "ud", gramaje: null, peso: null });
  assert.deepEqual(leerRacion("1 rodaja"), { cantidad: 1, unidad: "ud", gramaje: null, peso: null });
  assert.deepEqual(leerRacion("1 porción (80 g)"), { cantidad: 80, unidad: "g", gramaje: null, peso: 80 });
  assert.equal(leerRacion(""), null);
});
