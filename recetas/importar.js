// Importador de recetas desde PDF. Solo LEE el archivo elegido; no lo modifica ni lo mueve.
// La lógica de reconocimiento (leerPagina) es pura para poder probarla fuera del navegador.
import { parsearIngrediente } from "./ingredientes.js";

const num = (s) => Number(String(s).replace(",", "."));

/** Agrupa fragmentos de texto en líneas (mismo y, columna contigua) */
function lineas(items) {
  const r = [];
  for (const it of [...items].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const l = r.find((l) => Math.abs(l.y - it.y) < 4 && it.x >= l.x1 - 2 && it.x - l.x1 < 40);
    if (l) { l.t += (l.t.endsWith(" ") || it.s.startsWith(" ") ? "" : " ") + it.s.trim(); l.x1 = it.x + it.w; }
    else r.push({ y: it.y, x: it.x, x1: it.x + it.w, t: it.s.trim(), size: it.size });
  }
  return r;
}

/**
 * Interpreta una página. `items`: [{s, x, y (desde arriba), w, size}].
 * Devuelve null si la página no es una receta.
 */
export function leerPagina(items, anchoPagina) {
  items = items.filter((i) => i.s.trim() && i.size > 5);
  const ing = items.find((i) => /^Ingredientes\s*\(/i.test(i.s));
  const prep = ing && items.find((i) => /^Preparaci[oó]n/i.test(i.s) && i.y >= ing.y - 12);
  if (!ing || !prep) return null;
  const cons = items.find((i) => /^Consejo saludable/i.test(i.s));
  const mac = items.find((i) => /^Macronutrientes/i.test(i.s));
  // En un libro la preparación va debajo de los ingredientes; en otro, en una columna al lado.
  const lado = Math.abs(prep.y - ing.y) < 12;
  const corte = lado ? (ing.x + prep.x) / 2 : Infinity;
  const col = (i) => (i.x >= corte ? 1 : 0);
  const cabeceras = [ing, prep, cons, mac].filter(Boolean);
  // Hasta dónde llega la sección que empieza en `h`: la siguiente cabecera de su misma columna
  const fin = (h) => Math.min(1e9, ...cabeceras.filter((c) => c !== h && c.y > h.y + 4 && col(c) === col(h)).map((c) => c.y - 2));
  const zona = (h, extra = () => true) => items.filter((i) => i !== h && col(i) === col(h) && i.y > h.y - 3 && i.y < fin(h) && extra(i));

  // Título: texto grande antes de «Ingredientes»
  const nombre = lineas(items.filter((i) => i.size > 28 && i.y < ing.y)).map((l) => l.t).join(" ").replace(/\s+/g, " ").trim();
  const m = ing.s.match(/\((\d+)/);
  const comensales = m ? Number(m[1]) : 2;

  // Ingredientes (a una o dos columnas de viñetas, con subtítulos «Para la salsa»)
  const zonaIng = zona(ing);
  const x0 = Math.min(...zonaIng.map((i) => i.x), 1e9);
  const cols = [zonaIng.filter((i) => i.x < x0 + 150), zonaIng.filter((i) => i.x >= x0 + 150)];
  const ingredientes = []; let grupo = "";
  for (const c of cols) {
    let prev = null;
    for (const l of lineas(c)) {
      if (l.size > 14.5) { grupo = l.t.replace(/:$/, ""); prev = null; continue; }
      if (prev && l.y - prev.y < 24.5) { prev.t += " " + l.t; prev.y = l.y; continue; }
      prev = { t: l.t, y: l.y, grupo }; ingredientes.push(prev);
    }
  }

  // Pasos numerados
  const zp = zona(prep);
  const nums = zp.filter((i) => /^\d+\.$/.test(i.s.trim()) && i.x < prep.x + 30).sort((a, b) => a.y - b.y);
  const pasos = nums.map((n, k) => {
    const sig = nums[k + 1] ? nums[k + 1].y - 4 : 1e9;
    return lineas(zp.filter((i) => i !== n && i.y >= n.y - 3 && i.y < sig && i.x > n.x + 5)).map((l) => l.t).join(" ").replace(/\s+/g, " ").trim();
  }).filter(Boolean);

  // Macronutrientes
  let nutri = null;
  if (mac) {
    const t = lineas(zona(mac)).map((l) => l.t).join(" ");
    const g = (re) => { const x = t.match(re); return x ? num(x[1]) : null; };
    const k = g(/(\d+[.,]?\d*)\s*kcal/i) ?? g(/Calor[ií]as:?\s*(\d+[.,]?\d*)/i);
    if (k != null) nutri = { kcal: k, prot: g(/Prote[ií]nas:?\s*(\d+[.,]?\d*)/i) ?? 0, gras: g(/Grasas:?\s*(\d+[.,]?\d*)/i) ?? 0, hc: g(/Carbohidratos:?\s*(\d+[.,]?\d*)/i) ?? 0, fibra: null, origen: "libro" };
  }

  // Consejo saludable
  const consejo = cons ? lineas(zona(cons, (i) => i.size > 8)).map((l) => l.t).join(" ").replace(/^Consejo saludable:?\s*/i, "").replace(/\s+/g, " ").trim() : "";

  const avisos = [];
  if (!nombre) avisos.push("Sin título");
  if (ingredientes.length < 2) avisos.push("Pocos ingredientes");
  if (!pasos.length) avisos.push("Sin pasos");
  if (!nutri) avisos.push("Sin datos nutricionales");
  const ings = ingredientes.map((i) => ({ ...parsearIngrediente(i.t), grupo: i.grupo || "" }));
  return { nombre, comensales, ingredientes: ings, pasos, consejo, nutri, avisos };
}

/** Rectángulo (en puntos, desde arriba) de la foto mayor de la página, a partir del PDF */
export function cajaFoto(opList, OPS, altoPagina) {
  const pila = []; let m = [1, 0, 0, 1, 0, 0]; let mejor = null;
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  opList.fnArray.forEach((fn, i) => {
    const a = opList.argsArray[i];
    if (fn === OPS.save) pila.push(m);
    else if (fn === OPS.restore) m = pila.pop() || m;
    else if (fn === OPS.transform) m = mul(m, a);
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageXObjectRepeat) {
      const w = Math.hypot(m[0], m[1]), h = Math.hypot(m[2], m[3]);
      if (w > 120 && h > 80 && w / h < 7 && h / w < 4.5 && (!mejor || w * h > mejor.w * mejor.h))
        mejor = { x: m[4], y: altoPagina - m[5] - h, w, h };
    }
  });
  return mejor;
}

/**
 * Lee un PDF y devuelve las recetas detectadas, con la foto ya recortada (JPEG, data URL).
 * `pdfjs`: la librería ya cargada. `archivo`: File o ArrayBuffer.
 */
export async function leerPDF(pdfjs, archivo, alProgreso = () => {}) {
  const datos = archivo.arrayBuffer ? await archivo.arrayBuffer() : archivo;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(datos) }).promise;
  const fuente = archivo.name || "PDF";
  const recetas = [];
  for (let n = 1; n <= doc.numPages; n++) {
    alProgreso(n, doc.numPages);
    const pag = await doc.getPage(n);
    const vp = pag.getViewport({ scale: 1 });
    const tc = await pag.getTextContent();
    const items = tc.items.map((i) => ({ s: i.str, x: i.transform[4], y: vp.height - i.transform[5], w: i.width, size: Math.abs(i.transform[0]) }));
    const r = leerPagina(items, vp.width);
    if (!r) continue;
    r.pagina = n; r.fuente = fuente;
    try {
      const caja = cajaFoto(await pag.getOperatorList(), pdfjs.OPS, vp.height);
      if (caja && typeof document !== "undefined") r.foto = await recortarFoto(pag, caja);
    } catch (e) { r.avisos.push("Sin foto"); console.warn(e); }
    if (!r.foto) r.avisos.push("Sin foto");
    recetas.push(r);
    pag.cleanup();
  }
  await doc.destroy();
  return recetas;
}

async function recortarFoto(pag, c) {
  const escala = Math.min(1, 720 / c.w) * 1.5;   // se pinta algo más grande y luego se reduce
  const vp = pag.getViewport({ scale: escala });
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.ceil(vp.width); lienzo.height = Math.ceil(vp.height);
  await pag.render({ canvasContext: lienzo.getContext("2d"), viewport: vp }).promise;
  const s = escala, sx = c.x * s, sy = c.y * s, sw = c.w * s, sh = c.h * s;
  const dest = document.createElement("canvas");
  const k = Math.min(1, 720 / sw);
  dest.width = Math.round(sw * k); dest.height = Math.round(sh * k);
  dest.getContext("2d").drawImage(lienzo, sx, sy, sw, sh, 0, 0, dest.width, dest.height);
  lienzo.width = lienzo.height = 1;
  return dest.toDataURL("image/jpeg", 0.72);
}
