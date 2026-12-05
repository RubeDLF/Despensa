// H07 (contraste) y H08 (zonas táctiles de 44 px).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arrancarServidor, abrirNavegador, abrirApp, anadirACasa } from "./utilidades.mjs";

let srv, nav;
before(async () => { srv = await arrancarServidor(); nav = await abrirNavegador(); });
after(async () => { await nav?.close(); srv?.cerrar(); });

// Contraste WCAG entre el color del texto y el fondo efectivo (primer fondo no transparente).
const contraste = (pg, sel) => pg.$eval(sel, (el) => {
  const rgb = (s) => s.match(/[\d.]+/g).map(Number);
  const lum = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  let f = el, fondo;
  while (f) { const c = getComputedStyle(f).backgroundColor; if (rgb(c)[3] !== 0) { fondo = c; break; } f = f.parentElement; }
  const [a, b] = [lum(rgb(getComputedStyle(el).color)), lum(rgb(fondo || "rgb(255,255,255)"))].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
});

test("H07: los botones y etiquetas más usados tienen contraste AA (≥ 4,5:1)", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await anadirACasa(pg, ["leche semidesnatada", "tomate"]);
  assert.ok(await contraste(pg, "[data-acc=agotado]") >= 4.5, "Se acabó");
  await pg.click("[data-acc=agotado] >> nth=0");
  assert.ok(await contraste(pg, ".etq.agot") >= 4.5, "AGOTADO");
  await pg.click("[data-tab=cesta]");
  assert.ok(await contraste(pg, "[data-acc=modo-pedido]") >= 4.5, "Hacer pedido");
  await pg.click("[data-acc=modo-pedido]");
  assert.ok(await contraste(pg, ".tarjeta a.btn") >= 4.5, "Abrir en Mercadona");
  await ctx.close();
});

test("H08: +, −, casilla del carrito y ✕ responden a 44 px aunque se vean más pequeños", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await anadirACasa(pg, ["leche semidesnatada"]);
  await pg.click("[data-acc=agotado]");
  await pg.click("[data-tab=cesta]");
  // Toque 5 px por debajo del "+" visible: suma una unidad
  const mas = await pg.locator("[data-acc=mas]").boundingBox();
  assert.ok(mas.height < 44);
  await pg.mouse.click(mas.x + mas.width / 2, mas.y + mas.height + 5);
  await pg.waitForFunction(() => document.querySelector(".cant span").textContent === "2");
  // Toque 6 px a la izquierda de la casilla: la marca
  const casilla = await pg.locator("[data-acc=carrito]").boundingBox();
  await pg.mouse.click(casilla.x - 6, casilla.y + casilla.height / 2);
  await pg.waitForSelector(".fila.hecho");
  assert.equal(await pg.isChecked("[data-acc=carrito]"), true);
  // ✕ del buscador: toque 6 px por encima
  await pg.click("[data-tab=buscar]");
  await pg.fill("#q-bus", "leche");
  const x = await pg.locator("[data-acc=limpiar]").boundingBox();
  const objetivo = await pg.evaluate(([px, py]) => document.elementFromPoint(px, py)?.closest("[data-acc]")?.dataset.acc, [x.x + x.width / 2, x.y - 6]);
  assert.equal(objetivo, "limpiar");
  await ctx.close();
});
