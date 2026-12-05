// Descarga el catálogo público de la tienda online de Mercadona y lo guarda
// en catalogo.json (solo los datos que usa la app). Lo ejecuta GitHub Actions
// cada semana, gratis. Uso manual:  node scripts/actualizar-catalogo.mjs
//
// AVISO: Mercadona no tiene una API oficial. Si cambian su web, este script
// puede dejar de funcionar; la app sigue funcionando con el último catálogo.
import { writeFile } from "node:fs/promises";

const ALMACEN = process.env.MERCADONA_ALMACEN || "bcn1"; // almacén de Mercadona (bcn1 = zona Barcelona)
const BASE = "https://tienda.mercadona.es/api";
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function json(url, intentos = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(`${url}?lang=es&wh=${ALMACEN}`, { headers: { Accept: "application/json" } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (i >= intentos) throw new Error(`${url}: ${e.message}`);
      await espera(2000 * i);
    }
  }
}

const raiz = await json(`${BASE}/categories/`);
const productos = new Map();
for (const cat of raiz.results || []) {
  for (const sub of cat.categories || []) {
    const det = await json(`${BASE}/categories/${sub.id}/`);
    for (const grupo of det.categories || []) {
      for (const p of grupo.products || []) {
        const pi = p.price_instructions || {};
        const precio = parseFloat(pi.unit_price);
        if (!p.id || !p.display_name || Number.isNaN(precio)) continue;
        const formato = [p.packaging, pi.unit_size && pi.size_format ? `${pi.unit_size} ${pi.size_format}` : ""]
          .filter(Boolean).join(" ");
        productos.set(String(p.id), {
          id: String(p.id), n: p.display_name, c: cat.name, s: sub.name,
          p: precio, f: formato, i: p.thumbnail || "", u: p.share_url || "",
        });
      }
    }
    await espera(250); // ser amables con su servidor
  }
}

if (productos.size < 200) throw new Error(`Solo ${productos.size} productos: no se sobrescribe el catálogo.`);
await writeFile("catalogo.json", JSON.stringify({
  actualizado: new Date().toISOString(), almacen: ALMACEN, productos: [...productos.values()],
}));
console.log(`Catálogo guardado: ${productos.size} productos (almacén ${ALMACEN}).`);
