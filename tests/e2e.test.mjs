// Pruebas de los flujos principales (modo prueba, móvil emulado).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arrancarServidor, abrirNavegador, abrirApp, anadirACasa, textoAviso } from "./utilidades.mjs";

let srv, nav;
before(async () => { srv = await arrancarServidor(); nav = await abrirNavegador(); });
after(async () => { await nav?.close(); srv?.cerrar(); });

test("arranca sin errores y muestra Casa", async () => {
  const { ctx, errores, pg } = await abrirApp(nav, srv.url);
  assert.equal(await pg.isVisible("#tabs"), true);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("búsqueda en Mercadona por varias palabras en cualquier orden", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await pg.click("[data-tab=buscar]");
  await pg.fill("#q-bus", "semidesnatada leche");
  assert.match(await pg.textContent("#contador"), /productos? con «semidesnatada leche»/);
  assert.match(await pg.textContent("#lista"), /Leche semidesnatada/i);
  await pg.click("[data-acc=limpiar]");
  assert.equal(await pg.inputValue("#q-bus"), "");
  await ctx.close();
});

test("marcar agotado lo pasa a la cesta y avisa", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await anadirACasa(pg, ["leche semidesnatada"]);
  await pg.click("[data-acc=agotado] >> nth=0");
  assert.match(await textoAviso(pg), /se ha acabado → añadido a la cesta/);
  assert.equal(await pg.textContent("#badge"), "1");
  await ctx.close();
});

test("modo pedido completo y pedido hecho guardan la cesta en el historial", async () => {
  const { ctx, pg } = await abrirApp(nav, srv.url);
  await anadirACasa(pg, ["leche semidesnatada", "tomate"]);
  await pg.click("[data-acc=agotado] >> nth=0");
  await pg.click("[data-acc=agotado] >> nth=0");
  await pg.click("[data-tab=cesta]");
  await pg.click("[data-acc=modo-pedido]");
  await pg.click("[data-acc=pedido-ok]");
  await pg.click("[data-acc=pedido-ok]");
  await pg.waitForSelector("text=¡Todo añadido al carrito!");
  await pg.click(".tarjeta [data-acc=pedido]");
  await pg.click("dialog button[value=si]");
  await pg.waitForSelector("text=Próxima compra");
  assert.equal(await pg.isVisible("#badge"), false);
  await pg.click("[data-tab=historial]");
  assert.match(await pg.textContent("#app"), /2 productos/);
  await ctx.close();
});

test("H21: barra de estado sólida y pestañas pegadas al borde inferior", async () => {
  for (const dispositivo of ["iPhone 13", "Pixel 7"]) {
    const { ctx, pg } = await abrirApp(nav, srv.url, { dispositivo });
    const estilo = await pg.getAttribute("meta[name=apple-mobile-web-app-status-bar-style]", "content");
    assert.notEqual(estilo, "black-translucent"); // con la barra translúcida iOS dejaba una franja abajo
    const tabs = await pg.locator("#tabs").boundingBox();
    const alto = await pg.evaluate(() => innerHeight);
    assert.ok(Math.abs(tabs.y + tabs.height - alto) <= 1, `${dispositivo}: pestañas a ${tabs.y + tabs.height}px, pantalla ${alto}px`);
    await ctx.close();
  }
});

test("ninguna pantalla se desplaza hacia los lados (texto largo en los botones)", async () => {
  for (const dispositivo of ["iPhone SE", "Pixel 7"]) {
    const { ctx, pg } = await abrirApp(nav, srv.url, { dispositivo });
    await anadirACasa(pg, ["leche semidesnatada", "tomate"]);
    await pg.click("[data-acc=agotado] >> nth=0");
    await pg.click("[data-acc=agotado] >> nth=0");
    for (const tab of ["casa", "cesta", "buscar", "historial"]) {
      await pg.click(`[data-tab=${tab}]`);
      const [sw, cw] = await pg.$eval("#app", (m) => [m.scrollWidth, m.clientWidth]);
      assert.ok(sw <= cw, `${dispositivo} · ${tab}: contenido de ${sw}px en ${cw}px`);
      const bw = await pg.$$eval("#app .btn", (bs) => bs.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent.trim()));
      assert.deepEqual(bw, [], `${dispositivo} · ${tab}: botones con texto cortado`);
    }
    await ctx.close();
  }
});
