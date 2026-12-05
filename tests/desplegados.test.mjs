// H06: los grupos abiertos o plegados no cambian al llegar datos nuevos.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arrancarServidor, abrirNavegador, abrirApp, anadirACasa } from "./utilidades.mjs";

let srv, nav;
before(async () => { srv = await arrancarServidor(); nav = await abrirNavegador(); });
after(async () => { await nav?.close(); srv?.cerrar(); });

const abiertoEl = (pg, sel) => pg.$eval(sel, (d) => d.open);

test("H06: un género plegado en Casa sigue plegado tras un cambio", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await anadirACasa(pg, ["leche semidesnatada", "tomate"]);
  const grupos = await pg.$$eval("details.grupo", (ds) => ds.map((d) => d.dataset.k));
  assert.equal(grupos.length, 2);
  await pg.click(`details[data-k="${grupos[0]}"] > summary`); // plegar el primero
  assert.equal(await abiertoEl(pg, `details[data-k="${grupos[0]}"]`), false);
  await pg.click(`details[data-k="${grupos[1]}"] [data-acc=agotado]`); // cambio de datos → se redibuja
  await pg.waitForSelector(`details[data-k="${grupos[1]}"] [data-acc=hay]`);
  assert.equal(await abiertoEl(pg, `details[data-k="${grupos[0]}"]`), false);
  assert.equal(await abiertoEl(pg, `details[data-k="${grupos[1]}"]`), true);
  await ctx.close();
});

test("H06: una cesta abierta en el Historial no se cierra al llegar datos", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await anadirACasa(pg, ["leche semidesnatada"]);
  await pg.click("[data-acc=agotado] >> nth=0");
  await pg.click("[data-tab=cesta]");
  await pg.click("[data-acc=pedido]");
  await pg.click("dialog button[value=si]");
  await pg.click("[data-tab=historial]");
  await pg.click("details.grupo > summary");
  assert.equal(await abiertoEl(pg, "details.grupo"), true);
  await pg.click("[data-acc=repetir]"); // escribe datos → se redibuja la pantalla
  await pg.waitForFunction(() => document.getElementById("badge").textContent === "1");
  assert.equal(await abiertoEl(pg, "details.grupo"), true);
  await ctx.close();
});
