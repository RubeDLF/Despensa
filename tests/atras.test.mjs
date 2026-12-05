// H05: el botón o gesto Atrás retrocede dentro de la app y, desde Casa, sale de ella.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arrancarServidor, abrirNavegador, abrirApp, anadirACasa } from "./utilidades.mjs";

let srv, nav;
before(async () => { srv = await arrancarServidor(); nav = await abrirNavegador(); });
after(async () => { await nav?.close(); srv?.cerrar(); });

const atras = (pg) => pg.goBack({ waitUntil: "commit" }).catch(() => {});
const titulo = (pg) => pg.textContent("#app h2");

test("H05: Atrás cierra el diálogo, sale del modo pedido y vuelve a Casa", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await anadirACasa(pg, ["leche semidesnatada"]);
  await pg.click("[data-acc=agotado]");

  // Diálogo abierto → Atrás lo cierra y seguimos en Casa
  await pg.click("[data-acc=nuevo]");
  assert.equal(await pg.isVisible("dialog#dlg"), true);
  await atras(pg);
  await pg.waitForFunction(() => !document.getElementById("dlg").open);
  assert.match(await titulo(pg), /En casa/);

  // Cesta → modo pedido → Atrás vuelve a la cesta → Atrás vuelve a Casa
  await pg.click("[data-tab=cesta]");
  await pg.click("[data-acc=modo-pedido]");
  await pg.waitForSelector("text=Modo pedido");
  await atras(pg);
  await pg.waitForSelector("text=Próxima compra");
  await atras(pg);
  await pg.waitForSelector("text=En casa");
  assert.ok(pg.url().startsWith(srv.url), "sigue dentro de la app");
  await ctx.close();
});

test("H05: desde Casa, Atrás sale de la app (también tras pasar por otras pestañas)", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url, { antes: () => {} });
  // Página anterior a la app, para comprobar que Atrás sale de ella
  await pg.goto("about:blank");
  await pg.goto(srv.url);
  await pg.waitForSelector("text=En casa");
  await pg.click("[data-tab=historial]");
  await pg.click("[data-tab=buscar]");
  await pg.click("[data-tab=casa]");    // de vuelta a Casa con las pestañas
  await pg.waitForTimeout(200);
  await atras(pg);
  await pg.waitForURL("about:blank");
  await ctx.close();
});

test("H05: Cancelar un diálogo con Atrás no ejecuta la acción", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await anadirACasa(pg, ["leche semidesnatada"]);
  await pg.click("[data-acc=agotado]");
  await pg.click("[data-tab=cesta]");
  await pg.click("[data-acc=menos]");   // con 1 unidad pregunta si se quita
  await pg.waitForSelector("dialog[open]");
  await atras(pg);
  await pg.waitForFunction(() => !document.getElementById("dlg").open);
  assert.equal(await pg.textContent("#badge"), "1"); // sigue en la cesta
  await atras(pg);
  await pg.waitForSelector("text=En casa");
  await ctx.close();
});
