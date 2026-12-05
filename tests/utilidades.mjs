// Utilidades para las pruebas: servidor estático y navegador en "modo prueba"
// (sin Firebase: los datos se guardan en el propio navegador).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const RAIZ = new URL("..", import.meta.url).pathname;
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png" };

export async function arrancarServidor() {
  const srv = createServer(async (req, res) => {
    let ruta = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (ruta.endsWith("/")) ruta += "index.html";
    try {
      const datos = await readFile(join(RAIZ, ruta));
      res.writeHead(200, { "content-type": TIPOS[extname(ruta)] || "application/octet-stream" });
      res.end(datos);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${srv.address().port}/`, cerrar: () => srv.close() };
}

export async function abrirNavegador() { return chromium.launch(); }

/** Abre la app en un móvil emulado, en modo prueba y sin acceso a internet. */
export async function abrirApp(navegador, url, { dispositivo = "Pixel 7", antes } = {}) {
  const ctx = await navegador.newContext({ ...devices[dispositivo], serviceWorkers: "block" });
  await ctx.route("**/*", (r) => (r.request().url().startsWith(url) ? r.fallback() : r.abort()));
  await ctx.route("**/firebase-config.js", (r) => r.fulfill({ contentType: "text/javascript", body: "export const firebaseConfig = null;" }));
  if (antes) await ctx.addInitScript(antes);
  const pg = await ctx.newPage();
  const errores = [];
  pg.on("pageerror", (e) => errores.push(e.message));
  await pg.goto(url);
  await pg.waitForSelector("text=En casa");
  return { pg, ctx, errores };
}

/** Añade productos del catálogo a Casa buscando por texto (el primero de cada búsqueda). */
export async function anadirACasa(pg, busquedas) {
  await pg.click("[data-tab=buscar]");
  await pg.waitForSelector("#q-bus");
  for (const q of busquedas) {
    await pg.fill("#q-bus", q);
    await pg.click("[data-acc=cat-a-casa] >> nth=0");
  }
  await pg.click("[data-tab=casa]");
}

export const textoAviso = (pg) => pg.textContent("#toast");
