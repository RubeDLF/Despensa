// H11: "Pedido hecho" no da por comprado lo que no se marcó en el carrito.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arrancarServidor, abrirNavegador, abrirApp, anadirACasa } from "./utilidades.mjs";

let srv, nav;
before(async () => { srv = await arrancarServidor(); nav = await abrirNavegador(); });
after(async () => { await nav?.close(); srv?.cerrar(); });

async function prepararCesta(pg) {
  await anadirACasa(pg, ["leche semidesnatada", "tomate", "macarron"]);
  for (let i = 0; i < 3; i++) await pg.click("[data-acc=agotado] >> nth=0");
  await pg.click("[data-tab=cesta]");
  await pg.click("[data-acc=carrito] >> nth=0"); // solo uno marcado como añadido al carrito
}

test("guardar solo los marcados deja el resto en la cesta", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await prepararCesta(pg);
  await pg.click("[data-acc=pedido]");
  await pg.click("dialog button[value=marcados]");
  await pg.waitForFunction(() => document.querySelector("#badge").textContent === "2");
  await pg.click("[data-tab=historial]");
  assert.match(await pg.textContent("#app"), /1 producto/);
  await ctx.close();
});

test("guardar todos vacía la cesta; cancelar no cambia nada", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await prepararCesta(pg);
  await pg.click("[data-acc=pedido]");
  await pg.click("dialog button[value='']");
  assert.equal(await pg.textContent("#badge"), "3");
  await pg.click("[data-acc=pedido]");
  await pg.click("dialog button[value=todos]");
  await pg.waitForFunction(() => document.querySelector("#badge").hidden);
  await ctx.close();
});
