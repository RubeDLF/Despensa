// Pruebas de la lógica de Recetas (sin navegador): ingredientes, nutrición, semanas e importador.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parsearIngrediente, sumar, clave, aisle, coincidencia, buscarProducto, enCasa, formatoCantidad, textoIngrediente, nadaQueComprar } from "../recetas/ingredientes.js";
import { estimar, completarNutricion } from "../recetas/nutricion.js";
import { semanaId, lunesDe, rangoSemana, prepararReceta, idReceta, tiempoEstimado, etiquetasAuto } from "../recetas/modelo.js";
import { leerPagina } from "../recetas/importar.js";

test("interpreta cantidades y unidades", () => {
  const p = (t) => { const i = parsearIngrediente(t); return [i.cantidad, i.unidad, clave(i.nombre)]; };
  assert.deepEqual(p("2 pechugas de pollo (400g)"), [400, "g", "pechuga pollo"]);
  assert.deepEqual(p("500g de contramuslos de pollo deshuesados"), [500, "g", "contramuslo pollo"]);
  assert.deepEqual(p("1 kg de patatas"), [1000, "g", "patata"]);
  assert.deepEqual(p("1/2 cucharadita de pimienta negra"), [0.5, "cdta", "pimienta negra"]);
  assert.deepEqual(p("Zumo de medio limón"), [0.5, "ud", "limon"]);
  assert.deepEqual(p("8-10 hojas de salvia fresca"), [9, "hoja", "salvia"]);
  assert.equal(textoIngrediente(parsearIngrediente("3 dientes de ajo"), 1), "3 dientes de ajo");
  assert.equal(textoIngrediente(parsearIngrediente("1 diente de ajo"), 2), "2 dientes de ajo");
  assert.deepEqual(p("2cm de jengibre fresco rallado"), [2, "cm", "jengibre"]);
  assert.deepEqual(p("200ml de caldo vegetal"), [200, "ml", "caldo vegetal"]);
  const libre = parsearIngrediente("Sal marina al gusto");
  assert.equal(libre.cantidad, null); assert.equal(libre.libre, true);
  assert.equal(parsearIngrediente("200g de verduras (opcional)").opcional, true);
});

test("suma ingredientes repetidos y escala por comensales", () => {
  const a = parsearIngrediente("2 pechugas de pollo (400g)"), b = parsearIngrediente("300g de pechuga de pollo");
  const s = sumar([{ ing: a, factor: 2, receta: "A" }, { ing: b, factor: 1, receta: "B" }, { ing: parsearIngrediente("Sal al gusto"), factor: 1, receta: "A" }, { ing: parsearIngrediente("1 cucharadita de sal"), factor: 1, receta: "B" }]);
  const pollo = s.find((e) => e.clave === "pechuga pollo");
  assert.equal(pollo.cantidad, 1100); assert.deepEqual(pollo.recetas.sort(), ["A", "B"]);
  assert.equal(s.filter((e) => e.clave === "sal").length, 1, "la sal «al gusto» se funde con la que tiene cantidad");
  assert.equal(formatoCantidad(1100, "g"), "1,1 kg");
  assert.equal(textoIngrediente(a, 1.5), "600 g de pechugas de pollo");
});

test("cruza ingredientes con productos de Despensa", () => {
  assert.ok(coincidencia("pechugas de pollo", "Pechuga de pollo fileteada Hacendado") > 0);
  assert.equal(coincidencia("tomates cherry", "Tomate rama"), 0);
  const ps = [{ id: "1", nombre: "Aceite de oliva 0,4º Hacendado", enCasa: true }, { id: "2", nombre: "Arroz redondo", agotado: true, enCasa: true }];
  assert.equal(buscarProducto("aceite de oliva virgen extra", ps).id, "1");
  assert.equal(enCasa(ps[0]), true); assert.equal(enCasa(ps[1]), false);
  assert.equal(buscarProducto("arroz", ps, { arroz: "1" }).id, "1", "un enlace manual manda");
  assert.equal(aisle("limones"), "Fruta y verdura"); assert.equal(aisle("pechuga de pollo"), "Carne");
  assert.equal(nadaQueComprar("agua"), true);
});

test("estima nutrientes a partir de ingredientes y conserva los del libro", () => {
  const ings = ["200g de pechuga de pollo", "1 cucharada de aceite de oliva"].map(parsearIngrediente);
  const e = estimar(ings, 2);
  assert.ok(e.kcal > 150 && e.kcal < 300, "kcal " + e.kcal);
  assert.ok(e.cobertura > 0.9);
  const libro = completarNutricion({ ingredientes: ings, comensales: 2, nutri: { kcal: 220, prot: 38, gras: 7, hc: 3, origen: "libro" } });
  assert.equal(libro.kcal, 220); assert.equal(libro.origen, "libro"); assert.equal(libro.fibraEstimada, true);
});

test("semanas ISO, tiempos y etiquetas", () => {
  assert.equal(semanaId(new Date(2026, 11, 7)), "2026-W50");
  assert.equal(semanaId(lunesDe(new Date(2026, 11, 13))), "2026-W50", "el domingo pertenece a la semana del lunes anterior");
  assert.equal(semanaId(new Date(2026, 0, 1)), "2026-W01");
  assert.equal(rangoSemana(lunesDe(new Date(2026, 11, 12))), "7–13 dic");
  assert.equal(tiempoEstimado(["Hornea 25-30 minutos", "Cocina 3-4 minutos"]), 34);
  const r = prepararReceta({ nombre: "Ensalada", comensales: 2, ingredientes: ["200g de espinacas", "1 aguacate"].map(parsearIngrediente), pasos: ["Mezcla."], nutri: { kcal: 250, prot: 31, gras: 10, hc: 5, origen: "libro" } });
  assert.ok(r.etiquetas.includes("vegetariana") && r.etiquetas.includes("vegana") && r.etiquetas.includes("alta en proteínas") && r.etiquetas.includes("baja en calorías"));
  assert.equal(idReceta("Pollo al Limón"), idReceta("pollo al limon"), "el id no depende de mayúsculas ni tildes");
});

test("el importador reconoce una página de receta (maquetación en una columna)", () => {
  const t = (s, x, y, size = 13.5) => ({ s, x, y, w: s.length * 6, size });
  const items = [
    t("Pollo al limón", 47, 68, 33.8), t("Ingredientes (2 raciones)", 47, 202, 20.3),
    t("2 pechugas de pollo (400g)", 84, 256), t("3 dientes de ajo", 84, 282), t("1 cucharada de aceite de oliva", 335, 256), t("Sal marina al gusto", 335, 282),
    t("200g de arroz con una línea muy larga que", 84, 308), t("continúa aquí", 84, 330),
    t("Preparación", 47, 380, 20.3),
    t("1.", 47, 420), t("Precalienta el horno a 180°C.", 69, 420), t("2.", 47, 446), t("Hornea 25 minutos", 69, 446), t("y sirve.", 69, 468),
    t("Macronutrientes por ración:", 47, 500), t("220 kcal | Proteínas: 38g | Grasas: 7g | Carbohidratos: 3g", 249, 500),
    t("Consejo saludable:", 91, 560), t("Usa un cuchillo", 225, 560), t("para comprobarlo.", 91, 582),
  ];
  const r = leerPagina(items, 900);
  assert.equal(r.nombre, "Pollo al limón"); assert.equal(r.comensales, 2);
  assert.equal(r.ingredientes.length, 5);
  assert.match(r.ingredientes[2].texto, /arroz con una línea muy larga que continúa aquí/);
  assert.deepEqual(r.pasos, ["Precalienta el horno a 180°C.", "Hornea 25 minutos y sirve."]);
  assert.deepEqual([r.nutri.kcal, r.nutri.prot, r.nutri.gras, r.nutri.hc], [220, 38, 7, 3]);
  assert.match(r.consejo, /^Usa un cuchillo/);
  assert.deepEqual(r.avisos, []);
  assert.equal(leerPagina([t("Capítulo 1", 47, 68, 33.8)], 900), null, "una página sin ingredientes no es receta");
});
