import test from "node:test";
import assert from "node:assert/strict";
import { falta, motivosValidos, type ProductoPorValidar } from "../src/lib/validar";

const p: ProductoPorValidar = { nombre: "Pan", fabricante: " ", formato: "", alergenos: {}, nutricion: { kcal: 0 }, por: "g100", foto: "", ingredientes: "", web: "", fuente: "", pais: "" };

test("sabe qué datos faltan", () => {
  assert.equal(falta(p, "nombre"), false);
  assert.equal(falta(p, "fabricante"), true);
  assert.equal(falta(p, "alergenos"), true);
  assert.equal(falta(p, "nutricion"), false);
  assert.equal(falta(p, "foto"), true);
});
test("solo admite motivos conocidos y sin repetir", () => {
  assert.deepEqual(motivosValidos(["falta:foto", "falta:foto", "mal:nombre", "otro", 3, "entero"]), ["falta:foto", "mal:nombre", "entero"]);
  assert.deepEqual(motivosValidos("x"), []);
});
