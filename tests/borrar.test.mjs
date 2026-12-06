// Borrar un producto desde su ficha (también si está en la cesta).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arrancarServidor, abrirNavegador, abrirApp, anadirACasa } from "./utilidades.mjs";

let srv, nav;
before(async () => { srv = await arrancarServidor(); nav = await abrirNavegador(); });
after(async () => { await nav?.close(); srv?.cerrar(); });

test("Editar → Borrar → confirmar borra el producto de la cesta", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await anadirACasa(pg, ["leche semidesnatada"]);
  await pg.click("[data-acc=agotado]");
  await pg.click("[data-tab=cesta]");
  await pg.click(".info[data-acc=editar]");
  await pg.click("#b-borrar");
  await pg.waitForSelector("dialog[open] button[value=si]");
  await pg.waitForTimeout(100);
  assert.equal(await pg.isVisible("dialog[open]"), true, "la confirmación sigue abierta");
  await pg.click("dialog button[value=si]");
  await pg.waitForSelector("text=La cesta está vacía");
  assert.equal(await pg.isVisible("#badge"), false);
  await ctx.close();
});

test("Quitar con − y confirmar lo saca de la cesta", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await anadirACasa(pg, ["leche semidesnatada"]);
  await pg.click("[data-acc=agotado]");
  await pg.click("[data-tab=cesta]");
  await pg.click("[data-acc=menos]");
  await pg.click("dialog button[value=si]");
  await pg.waitForSelector("text=La cesta está vacía");
  await ctx.close();
});
