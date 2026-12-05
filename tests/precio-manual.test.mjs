// H02: el precio editado a mano no se pierde al volver a abrir la app.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arrancarServidor, abrirNavegador, abrirApp, anadirACasa } from "./utilidades.mjs";

let srv, nav;
before(async () => { srv = await arrancarServidor(); nav = await abrirNavegador(); });
after(async () => { await nav?.close(); srv?.cerrar(); });

async function editarPrecio(pg, valor) {
  await pg.click("[data-acc=editar] >> nth=0");
  await pg.fill("dialog [name=precio]", valor);
  await pg.click("dialog button[value=ok]");
  // Espera a que el diálogo se cierre del todo (incluida su entrada del botón Atrás, H05)
  await pg.waitForFunction(() => !document.getElementById("dlg").open && history.state === null);
}

test("el precio editado se mantiene tras reabrir y vacío vuelve al de Mercadona", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await anadirACasa(pg, ["leche semidesnatada hacendado"]);
  const original = await pg.textContent(".fila .det");
  await editarPrecio(pg, "9.99");
  await pg.reload(); await pg.waitForSelector("text=En casa"); await pg.waitForTimeout(800); // el catálogo carga y actualiza precios
  assert.match(await pg.textContent(".fila .det"), /9,99/);
  await editarPrecio(pg, "");
  await pg.reload(); await pg.waitForSelector("text=En casa"); await pg.waitForTimeout(800);
  assert.equal(await pg.textContent(".fila .det"), original);
  await ctx.close();
});
