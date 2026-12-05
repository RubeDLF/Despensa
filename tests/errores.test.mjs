// H04: si guardar falla, el usuario recibe un aviso (antes el fallo era silencioso).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arrancarServidor, abrirNavegador, abrirApp, anadirACasa, textoAviso } from "./utilidades.mjs";

let srv, nav;
before(async () => { srv = await arrancarServidor(); nav = await abrirNavegador(); });
after(async () => { await nav?.close(); srv?.cerrar(); });

test("un fallo al guardar muestra un aviso de error", async () => {
  const { ctx, pg, errores } = await abrirApp(nav, srv.url);
  await anadirACasa(pg, ["tomate"]);
  // A partir de aquí, guardar falla (como si el servidor rechazara la escritura)
  await pg.evaluate(() => { Storage.prototype.setItem = () => { throw Object.assign(new Error("fallo simulado"), { code: "permission-denied" }); }; });
  await pg.click("[data-acc=agotado] >> nth=0");
  assert.match(await textoAviso(pg), /No se ha podido guardar/);
  assert.deepEqual(errores, []); // sin errores sin capturar
  await ctx.close();
});
