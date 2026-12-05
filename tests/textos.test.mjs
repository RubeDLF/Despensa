// H14 y H15: plurales correctos y coma decimal en los formatos.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arrancarServidor, abrirNavegador, abrirApp, anadirACasa } from "./utilidades.mjs";

let srv, nav;
before(async () => { srv = await arrancarServidor(); nav = await abrirNavegador(); });
after(async () => { await nav?.close(); srv?.cerrar(); });

test("singular con 1 y coma decimal en los formatos", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await pg.click("[data-tab=buscar]");
  await pg.fill("#q-bus", "macarron hacendado");
  const lista = await pg.textContent("#lista");
  assert.match(lista, /\d,\d+ kg/);
  assert.doesNotMatch(lista, /\d\.\d+ kg/);
  await pg.click("[data-tab=casa]");
  await anadirACasa(pg, ["macarron hacendado"]);
  await pg.click("[data-acc=agotado] >> nth=0");
  const sub = await pg.textContent("#app .sub");
  assert.match(sub, /^1 producto · 1 agotado ·/);
  await pg.click("[data-tab=cesta]");
  assert.match(await pg.textContent("#app .sub"), /^1 producto · 1 unidad/);
  await ctx.close();
});
