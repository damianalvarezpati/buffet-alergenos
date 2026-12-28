// Pruebas de las reglas de quién puede qué (src/lib/roles.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { cabeOtraPersona, perfilesQuePuedeDar, puede, puedeEditarElemento, type Perfil } from "../src/lib/roles";

const hotel = (perfil: Perfil, puedeInvitar = false) => ({ rol: "hotel" as const, perfil, puedeInvitar, hotelId: 1 });
const admin = { rol: "admin" as const, perfil: "responsable" as const, puedeInvitar: false, hotelId: null, puedeVerificarAdmin: true };

test("el administrador puede todo", () => {
  for (const a of ["ver", "ocultar", "crear", "verificar", "portada", "invitar"] as const) assert.equal(puede(admin, a), true, a);
});

test("un administrador sin la casilla de verificar no verifica", () => {
  assert.equal(puede({ ...admin, puedeVerificarAdmin: false }, "verificar"), false);
});

test("Responsable crea, verifica y cambia la portada, pero no invita si no se le da permiso", () => {
  const r = hotel("responsable");
  assert.equal(puede(r, "crear"), true);
  assert.equal(puede(r, "verificar"), true);
  assert.equal(puede(r, "portada"), true);
  assert.equal(puede(r, "invitar"), false);
  assert.equal(puede(hotel("responsable", true), "invitar"), true);
});

test("Cocina solo ve y oculta; Consulta solo ve", () => {
  assert.equal(puede(hotel("cocina"), "ocultar"), true);
  assert.equal(puede(hotel("cocina"), "crear"), false);
  assert.equal(puede(hotel("cocina"), "verificar"), false);
  assert.equal(puede(hotel("consulta"), "ver"), true);
  assert.equal(puede(hotel("consulta"), "ocultar"), false);
});

test("un perfil desconocido no puede nada", () => {
  assert.equal(puede({ rol: "hotel", perfil: "jefe" as Perfil, puedeInvitar: false }, "ver"), false);
});

test("lo de la central no lo edita un hotel salvo con permiso por elemento", () => {
  const r = hotel("responsable");
  assert.equal(puedeEditarElemento(r, { hotelId: null }, false), false);
  assert.equal(puedeEditarElemento(r, { hotelId: null }, true), true);
  assert.equal(puedeEditarElemento(hotel("cocina"), { hotelId: null }, true), false);
});

test("lo propio lo edita el Responsable de ese hotel y nadie de otro hotel", () => {
  assert.equal(puedeEditarElemento(hotel("responsable"), { hotelId: 1 }, false), true);
  assert.equal(puedeEditarElemento(hotel("responsable"), { hotelId: 2 }, false), false);
  assert.equal(puedeEditarElemento(hotel("responsable"), { hotelId: 2 }, true), false);
  assert.equal(puedeEditarElemento(hotel("consulta"), { hotelId: 1 }, false), false);
  assert.equal(puedeEditarElemento(admin, { hotelId: 2 }, false), true);
});

test("tope de personas", () => {
  assert.equal(cabeOtraPersona(2, 3), true);
  assert.equal(cabeOtraPersona(3, 3), false);
  assert.equal(cabeOtraPersona(0, 0), false);
});

test("quien invita no da más permisos de los que tiene", () => {
  assert.deepEqual(perfilesQuePuedeDar(hotel("responsable", true)), ["responsable", "cocina", "consulta"]);
  assert.deepEqual(perfilesQuePuedeDar(hotel("cocina", true)), ["cocina", "consulta"]);
  assert.deepEqual(perfilesQuePuedeDar(hotel("responsable", false)), []);
  assert.deepEqual(perfilesQuePuedeDar(admin), ["responsable", "cocina", "consulta"]);
});
