// Flujos de la app Recetas en un iPhone emulado, en modo prueba (sin Firebase ni internet).
// Las recetas y productos de las pruebas son inventados.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { arrancarServidor, abrirNavegador } from "./utilidades.mjs";
import { prepararReceta } from "../recetas/modelo.js";
import { parsearIngrediente } from "../recetas/ingredientes.js";

const { devices } = createRequire(import.meta.url)("playwright");
let srv, nav;
before(async () => { srv = await arrancarServidor(); nav = await abrirNavegador(); });
after(async () => { await nav?.close(); srv?.cerrar(); });

const receta = (nombre, ings, pasos, nutri, extra = {}) =>
  prepararReceta({ nombre, comensales: 2, ingredientes: ings.map(parsearIngrediente), pasos, nutri: nutri && { ...nutri, origen: "libro" }, ...extra });
const RECETAS = {
  r1: { ...receta("Pollo al limón", ["2 pechugas de pollo (400g)", "2 limones (zumo)", "1 cucharada de aceite de oliva", "Sal al gusto"], ["Hornea 25 minutos."], { kcal: 220, prot: 38, gras: 7, hc: 3 }), id: "r1" },
  r2: { ...receta("Arroz con verduras", ["200g de arroz", "1 calabacín", "1 cucharada de aceite de oliva", "Sal al gusto"], ["Cuece 18 minutos."], { kcal: 410, prot: 9, gras: 8, hc: 70 }), id: "r2" },
};
const PRODUCTOS = {
  p1: { id: "p1", nombre: "Aceite de oliva 0,4º Hacendado", categoria: "Aceite, especias y salsas", enCasa: true, cantidad: 1 },
  p2: { id: "p2", nombre: "Pechuga de pollo fileteada", categoria: "Carne", enCasa: true, agotado: true, enCesta: true, cantidad: 1 },
  p3: { id: "p3", nombre: "Arroz redondo Hacendado", categoria: "Arroz, legumbres y pasta", enCasa: true, cantidad: 1 },
};

async function abrir({ sembrar = true } = {}) {
  const url = srv.url + "recetas/";
  const ctx = await nav.newContext({ ...devices["iPhone 13"], serviceWorkers: "block", acceptDownloads: true });
  await ctx.route("**/*", (r) => (r.request().url().startsWith(srv.url) ? r.fallback() : r.abort()));
  await ctx.route("**/firebase-config.js", (r) => r.fulfill({ contentType: "text/javascript", body: "export const firebaseConfig = null;" }));
  if (sembrar) await ctx.addInitScript(([rs, ps]) => {
    if (localStorage.getItem("recetas-demo")) return;
    localStorage.setItem("recetas-demo", JSON.stringify({ recetas: rs, menus: {}, cocinadas: [], ajustes: {} }));
    localStorage.setItem("despensa-demo", JSON.stringify({ productos: ps, historial: [] }));
  }, [RECETAS, PRODUCTOS]);
  const pg = await ctx.newPage();
  const errores = []; pg.on("pageerror", (e) => errores.push(e.message));
  await pg.goto(url); await pg.waitForSelector("#tabs:not([hidden])");
  return { pg, ctx, errores };
}
const despensa = (pg) => pg.evaluate(() => JSON.parse(localStorage.getItem("despensa-demo")).productos);

test("arranca sin errores con las cuatro pestañas y la biblioteca", async () => {
  const { pg, ctx, errores } = await abrir();
  assert.equal(await pg.locator(".tabs button").count(), 4);
  assert.equal(await pg.locator(".rec").count(), 2);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("buscador por nombre, ingrediente y categoría; favoritas", async () => {
  const { pg, ctx } = await abrir();
  await pg.fill("#q", "calabacin");
  assert.equal(await pg.locator(".rec").count(), 1);
  assert.match(await pg.textContent(".rec"), /Arroz con verduras/);
  await pg.fill("#q", "");
  await pg.click(".chip[data-acc=cat][data-v=Cenas]");
  assert.match(await pg.textContent("#app"), /No hay recetas con esos filtros/);
  await pg.click("[data-acc=limpiar]");
  await pg.click(".rec >> nth=0"); await pg.click("[data-acc=fav]"); await pg.click("[data-acc=volver]");
  await pg.click("[data-acc=filtros]"); await pg.click("[data-acc=filtro][data-k=fav]"); await pg.click("#dlg [data-acc=cerrar]");
  assert.equal(await pg.locator(".rec").count(), 1);
  await ctx.close();
});

test("ficha: ajusta cantidades a los comensales y muestra lo que hay en Despensa", async () => {
  const { pg, ctx } = await abrir();
  await pg.click(".rec:has-text('Pollo al limón')");
  assert.match(await pg.textContent(".ingr"), /400 g de pechugas de pollo/);
  await pg.click("[data-acc=rac][data-v='1']"); await pg.click("[data-acc=rac][data-v='1']");   // 2 → 4 raciones
  assert.match(await pg.textContent(".ingr"), /800 g de pechugas de pollo/);
  assert.match(await pg.textContent(".ingr li:has-text('aceite')"), /✅/);                        // aceite en casa
  assert.match(await pg.textContent(".ingr li:has-text('pechuga')"), /🧺/);                       // pollo agotado y ya en la cesta
  assert.match(await pg.textContent(".nutri"), /220/);
  assert.match(await pg.textContent(".nota"), /valores del libro/i);
  await ctx.close();
});

test("menú → lista de la compra resta lo que hay en Despensa y se envía a su cesta", async () => {
  const { pg, ctx } = await abrir();
  await pg.click(".rec:has-text('Arroz con verduras')"); await pg.click("[data-acc=al-menu]");
  await pg.click("[data-acc=confirmar-menu]");
  await pg.click("[data-acc=volver]");
  await pg.click(".rec:has-text('Pollo al limón')"); await pg.click("[data-acc=al-menu]");
  await pg.click("[data-acc=confirmar-menu]");
  await pg.click("[data-tab=menu]");
  assert.equal(await pg.locator(".plato").count(), 2);
  assert.match(await pg.textContent(".resumen, #app"), /kcal/);
  await pg.click("[data-tab=compra]");
  const comprar = await pg.textContent("#app");
  assert.match(comprar, /calabacín/i);                 // no está en Despensa → hay que comprarlo
  assert.match(comprar, /limon|limón/i);
  const antes = await pg.locator("details.grupo-compra[open] .item .nom").allTextContents();
  assert.ok(!antes.some((t) => /arroz/i.test(t)), "el arroz está en casa y no debe pedirse");
  assert.ok(!antes.some((t) => /aceite/i.test(t)), "el aceite está en casa y no debe pedirse");
  // El pollo está agotado y ya en la cesta de Despensa: se pide pero no se vuelve a enviar
  assert.ok(antes.some((t) => /pechuga/i.test(t)));
  // «Ya lo tengo» saca el limón de la lista
  await pg.click(".item:has-text('limones') .info, .item:has-text('limón') .info"); await pg.click("[data-acc=ya-tengo]");
  assert.ok(!(await pg.locator("details.grupo-compra[open] .item .nom").allTextContents()).some((t) => /lim/i.test(t)));
  // marcar como comprado
  await pg.click(".item:has-text('calabac') .chk");
  assert.match(await pg.innerHTML(".item.hecho"), /calabac/i);
  await ctx.close();
});

test("enviar a la cesta de Despensa marca solo productos que existen allí", async () => {
  const { pg, ctx } = await abrir();
  // Un producto de Despensa que coincide con un ingrediente que falta
  await pg.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("despensa-demo"));
    d.productos.p9 = { id: "p9", nombre: "Calabacín", categoria: "Fruta y verdura", enCasa: true, agotado: true, cantidad: 2 };
    localStorage.setItem("despensa-demo", JSON.stringify(d));
  });
  await pg.reload(); await pg.waitForSelector("#tabs:not([hidden])");
  await pg.click(".rec:has-text('Arroz con verduras')"); await pg.click("[data-acc=al-menu]"); await pg.click("[data-acc=confirmar-menu]");
  await pg.click("[data-tab=compra]");
  await pg.click("[data-acc=enviar-cesta]");
  const p = await despensa(pg);
  assert.equal(p.p9.enCesta, true); assert.equal(p.p9.cantCesta, 2);
  assert.equal(p.p3.enCesta, undefined, "lo que ya hay en casa no se toca");
  await ctx.close();
});

test("cocinada anota el historial y ofrece marcar agotados en Despensa", async () => {
  const { pg, ctx } = await abrir();
  await pg.click(".rec:has-text('Arroz con verduras')"); await pg.click("[data-acc=cocinada]");
  await pg.waitForSelector("#dlg [data-cand]");
  await pg.check("#dlg [data-cand]:nth-of-type(1)", { force: true }).catch(() => {});
  await pg.locator("#dlg [data-cand]").first().check();
  await pg.click("[data-acc=agotar]");
  const p = await despensa(pg);
  assert.ok(Object.values(p).some((x) => x.agotado && x.enCesta && /Arroz|Aceite/.test(x.nombre)));
  assert.match(await pg.textContent("#app"), /Cocinada 1 vez/);
  await ctx.close();
});

test("pestaña Despensa: contadores y sugerencias con lo que hay en casa", async () => {
  const { pg, ctx } = await abrir();
  await pg.click("[data-tab=despensa]");
  assert.match(await pg.textContent(".contadores"), /2\s*en casa/);
  assert.match(await pg.textContent("#app"), /Qué puedo cocinar/);
  assert.match(await pg.textContent("#app"), /Arroz con verduras/);
  await ctx.close();
});

test("crear, editar y borrar una receta a mano", async () => {
  const { pg, ctx } = await abrir({ sembrar: false });
  assert.match(await pg.textContent("#app"), /Todavía no hay recetas/);
  await pg.click("[data-acc=nueva]");
  await pg.fill("#f-nombre", "Tortilla francesa"); await pg.fill("#f-ing", "# Base\n3 huevos\n1 cucharadita de aceite de oliva\nSal al gusto");
  await pg.fill("#f-pasos", "1. Bate los huevos\n2. Cuaja en la sartén"); await pg.fill("#f-prep", "5"); await pg.fill("#f-coc", "5");
  await pg.click("[data-acc=guardar-receta]");
  assert.match(await pg.textContent("h1.nombre"), /Tortilla francesa/);
  assert.match(await pg.textContent(".datos"), /Prep\. 5 min/);
  assert.match(await pg.textContent(".nutri"), /kcal/);
  assert.match(await pg.textContent(".nota"), /aproximada/i);
  assert.match(await pg.textContent(".etiqueta >> nth=0"), /vegetariana|rápida|saludable/);
  await pg.click("[data-acc=editar]"); await pg.fill("#f-nombre", "Tortilla francesa clásica"); await pg.click("[data-acc=guardar-receta]");
  assert.match(await pg.textContent("h1.nombre"), /clásica/);
  assert.equal(await pg.locator(".rec").count(), 0);       // estamos en la ficha
  await pg.click("[data-acc=borrar]"); await pg.click("#dlg [data-acc=si]");
  assert.match(await pg.textContent("#app"), /Todavía no hay recetas/);
  await ctx.close();
});

test("copia de seguridad: guardar y restaurar", async () => {
  const { pg, ctx } = await abrir();
  await pg.click("#btn-ajustes");
  const [descarga] = await Promise.all([pg.waitForEvent("download"), pg.click("[data-acc=exportar]")]);
  const ruta = await descarga.path();
  const { readFile } = await import("node:fs/promises");
  const copia = JSON.parse(await readFile(ruta, "utf8"));
  assert.equal(copia.app, "nuestras-recetas"); assert.equal(Object.keys(copia.recetas).length, 2);
  await pg.click("#dlg [data-acc=cerrar]");
  // se borra todo y se restaura
  await pg.evaluate(() => localStorage.setItem("recetas-demo", JSON.stringify({ recetas: {}, menus: {}, cocinadas: [], ajustes: {} })));
  await pg.reload(); await pg.waitForSelector("#tabs:not([hidden])");
  assert.equal(await pg.locator(".rec").count(), 0);
  await pg.click("#btn-ajustes");
  await pg.setInputFiles("#f-copia", ruta);
  await pg.click("#dlg [data-acc=si]");
  await pg.waitForSelector(".rec");
  assert.equal(await pg.locator(".rec").count(), 2);
  await ctx.close();
});

test("el menú permite mover, sustituir, copiar la semana anterior y quitar platos", async () => {
  const { pg, ctx } = await abrir();
  await pg.click("[data-tab=menu]");
  await pg.click("[data-acc=anadir][data-dia='0'][data-fr=comida]"); await pg.click("#dlg [data-id=r1]");
  assert.equal(await pg.locator(".plato").count(), 1);
  await pg.click(".plato"); await pg.selectOption("#p-dia", "2"); await pg.click("[data-acc=guardar-plato]");
  assert.match(await pg.textContent(".dia:nth-of-type(3)"), /Pollo al limón/);
  await pg.click(".plato"); await pg.click("[data-acc=sustituir]"); await pg.click("#dlg [data-id=r2]");
  assert.match(await pg.textContent(".plato"), /Arroz con verduras/);
  await pg.click("[data-acc=sem][data-v='1']");
  assert.equal(await pg.locator(".plato").count(), 0);
  await pg.click("[data-acc=sem][data-v='-1']");               // vuelve a la semana con platos
  await pg.click("[data-acc=sem][data-v='1']"); await pg.click("[data-acc=sem][data-v='-1']");
  await pg.click("[data-acc=sem][data-v='1']");
  // en la semana siguiente se copia la anterior
  await pg.click("[data-acc=duplicar]");
  assert.equal(await pg.locator(".plato").count(), 1);
  await pg.click(".plato"); await pg.click("[data-acc=quitar-plato]");
  assert.equal(await pg.locator(".plato").count(), 0);
  await ctx.close();
});
