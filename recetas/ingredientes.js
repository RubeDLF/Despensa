// Ingredientes: interpretar el texto, escalar por comensales, sumar duplicados
// y cruzarlos con los productos de Despensa.

export const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

const UNIDADES = {
  g: ["g", "gr", "gramo", "gramos"], kg: ["kg", "kilo", "kilos"], ml: ["ml", "mililitro", "mililitros"],
  cl: ["cl"], l: ["l", "litro", "litros"],
  cda: ["cucharada", "cucharadas", "cda", "cdas"], cdta: ["cucharadita", "cucharaditas", "cdta"],
  cm: ["cm"],
};
const aUnidad = {};
for (const [k, v] of Object.entries(UNIDADES)) for (const a of v) aUnidad[a] = k;
const MEDIDAS_CASERAS = /^(diente|dientes|rama|ramas|ramita|ramitas|hoja|hojas|puñado|puñados|pizca|pizcas|lata|latas|bote|botes|rodaja|rodajas|loncha|lonchas|filete|filetes|trozo|trozos|tallo|tallos|manojo|manojos|sobre|sobres|paquete|paquetes|rebanada|rebanadas|vaso|vasos|taza|tazas|copa|copas|chorrito|chorritos|cabeza|cabezas|ramillete|ramilletes|nuez|barra|barras|tira|tiras)\b/i;

const PALABRAS = { un: 1, una: 1, uno: 1, medio: 0.5, media: 0.5, dos: 2, tres: 3, cuatro: 4 };

function leerNumero(s) {
  s = s.trim();
  if (/^\d+\s+\d+\/\d+$/.test(s)) { const [a, b] = s.split(/\s+/); return Number(a) + leerNumero(b); }
  if (/^\d+\/\d+$/.test(s)) { const [a, b] = s.split("/"); return a / b; }
  if (/^\d+(?:[.,]\d+)?\s*-\s*\d+(?:[.,]\d+)?$/.test(s)) { const [a, b] = s.split("-").map((x) => Number(x.replace(",", "."))); return (a + b) / 2; }
  return Number(s.replace(",", "."));
}

/** "2 pechugas de pollo (400g)" → { texto, cantidad: 400, unidad: "g", nombre: "pechugas de pollo", opcional:false } */
export function parsearIngrediente(texto) {
  const original = String(texto).replace(/\s+/g, " ").trim();
  let t = original;
  const opcional = /opcional/i.test(t);
  t = t.replace(/\(?\s*opcional\s*\)?/i, "").trim();
  // «Zumo de medio limón» → medio limón
  const zumo = t.match(/^(?:zumo|ralladura|cáscara)(?: y ralladura)? de (.+)$/i);
  if (zumo) t = zumo[1];
  // cantidad entre paréntesis en gramos: "2 pechugas de pollo (400g)"
  let enParentesis = null;
  const par = t.match(/\((\d+(?:[.,]\d+)?)\s*(g|kg|ml|l)\)/i);
  if (par) { enParentesis = { cantidad: Number(par[1].replace(",", ".")), unidad: par[2].toLowerCase() }; }
  t = t.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();

  let cantidad = null, unidad = null, resto = t;
  const m = t.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?(?:\s*-\s*\d+(?:[.,]\d+)?)?|un|una|uno|medio|media|dos|tres|cuatro)(?![\wáéíóúñ])\s*(.*)$/i);
  if (m) {
    const n = PALABRAS[m[1].toLowerCase()] ?? leerNumero(m[1]);
    if (Number.isFinite(n)) {
      cantidad = n; resto = m[2];
      const u = resto.match(/^([a-zñ]+)\b\.?\s*(?:de\s+|del\s+)?(.*)$/i);
      if (u && aUnidad[u[1].toLowerCase()]) { unidad = aUnidad[u[1].toLowerCase()]; resto = u[2]; }
      else if (u && MEDIDAS_CASERAS.test(u[1])) { unidad = u[1].toLowerCase().replace(/(?<=[aeiouñ])s$/, ""); resto = u[2]; }  // "dientes" → "diente"
      else unidad = "ud";
    }
  } else {
    // pegado: "400g de pollo", "2cm de jengibre", "200ml de caldo"
    const p = t.match(/^(\d+(?:[.,]\d+)?)(g|gr|kg|ml|cl|l|cm)\b\.?\s*(?:de\s+|del\s+)?(.*)$/i);
    if (p) { cantidad = Number(p[1].replace(",", ".")); unidad = aUnidad[p[2].toLowerCase()]; resto = p[3]; }
  }
  if (cantidad != null && unidad === "ud") {
    const u2 = resto.match(/^(?:de\s+)?(.*)$/i); resto = u2[1];
  }
  // normalizar kg/l/cl a g/ml
  if (unidad === "kg") { cantidad *= 1000; unidad = "g"; }
  if (unidad === "l") { cantidad *= 1000; unidad = "ml"; }
  if (unidad === "cl") { cantidad *= 10; unidad = "ml"; }
  // "2 pechugas de pollo (400g)": el peso real manda sobre las unidades
  if (enParentesis && (unidad === "ud" || cantidad == null)) {
    let c = enParentesis.cantidad, u = enParentesis.unidad;
    if (u === "kg") { c *= 1000; u = "g"; } if (u === "l") { c *= 1000; u = "ml"; }
    cantidad = c; unidad = u;
  }
  let nombre = resto.replace(/^(de|del)\s+/i, "").replace(/\s+/g, " ").trim();
  if (!nombre) nombre = original;
  const libre = cantidad == null;
  return { texto: original, cantidad, unidad, nombre, opcional, libre };
}

/* ───────────── Normalización de nombres ───────────── */
const VACIAS = new Set(["de", "del", "la", "el", "los", "las", "y", "o", "en", "al", "un", "una", "con", "para", "sin", "a", "su", "se"]);
const ADJETIVOS = new Set(["fresco", "fresca", "frescos", "frescas", "natural", "virgen", "extra", "marina", "molida", "molido", "recien", "picado", "picada", "picados", "picadas", "laminado", "laminada", "laminados", "laminadas", "rallado", "rallada", "ralladas", "rallados", "troceado", "troceada", "cortado", "cortada", "cortadas", "cortados", "maduro", "madura", "maduros", "maduras", "mediano", "mediana", "medianos", "medianas", "grande", "grandes", "pequeno", "pequena", "pequenos", "pequenas", "crudo", "cruda", "cocido", "cocida", "machacado", "machacada", "tostado", "tostada", "tostadas", "tostados", "partido", "partidos", "partida", "partidas", "deshuesado", "deshuesados", "deshuesada", "decorar", "servir", "gusto", "opcional", "bien", "pelado", "pelada", "pelados", "peladas", "fino", "fina", "finas", "finos", "entero", "entera", "enteros", "enteras", "firme", "limpio", "limpia", "congelado", "congelada", "congelados", "congeladas", "ecologico", "ecologica", "natural", "juliana", "cubos", "tiras", "lonchas", "trozos"]);

export function stem(w) {
  if (w.length <= 3) return w;
  if (/[lnrzd]es$/.test(w) && w.length > 4) return w.slice(0, -2);
  if (w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

/** Palabras que identifican un ingrediente: "pechugas de pollo" → ["pechuga","pollo"] */
const memoNucleo = new Map();
export function nucleo(nombre) {
  const k = String(nombre);
  let r = memoNucleo.get(k);
  if (!r) { r = calcularNucleo(k); if (memoNucleo.size > 5000) memoNucleo.clear(); memoNucleo.set(k, r); }
  return r;
}
function calcularNucleo(nombre) {
  const base = norm(String(nombre).replace(/\([^)]*\)/g, " ")).split(/[,;]| para | según | al gusto/)[0];
  return base.split(/[^a-z0-9ñ]+/).filter((w) => w && !VACIAS.has(w) && !ADJETIVOS.has(w)).map(stem);
}
export const clave = (nombre) => nucleo(nombre).join(" ") || norm(nombre);

/** Aisle del supermercado (mismos nombres que usa Despensa) */
const AISLES = [
  ["Conservas, caldos y cremas", /\bcaldo\b/],
  ["Aceite, especias y salsas", /\bpolvo\b|\bsalsa\b|\bpasta curry\b/],
  ["Fruta y verdura", /\b(limon|lima|naranja|manzana|platano|aguacate|tomate|cherry|cebolla|cebolleta|chalota|ajo|puerro|zanahoria|calabacin|calabaza|berenjena|pimiento|espinaca|rucula|lechuga|pepino|champinon|seta|boniato|patata|brocoli|coliflor|apio|jengibre|perejil|cilantro|albahaca|romero|tomillo|menta|salvia|eneldo|oregano fresco|esparrago|judia verde|guisante|maiz|col|repollo|remolacha|rabano|nabo|fresa|arandano|frambuesa|uva|pera|melocoton|mango|pina|kiwi|granada|cebollino|acelga|canonigo|brote|germinado|hierbabuena|laurel fresco|alcachofa|endibia|calabacita|hinojo)\b/],
  ["Carne", /\b(pollo|pechuga|contramuslo|muslo|pavo|ternera|cerdo|lomo|solomillo|carne|cordero|conejo|hamburguesa|picada)\b/],
  ["Marisco y pescado", /\b(gamba|langostino|salmon|atun|merluza|bacalao|pescado|mejillon|calamar|sepia|pulpo|sardina|anchoa|lubina|dorada|almeja|marisco|trucha|caballa)\b/],
  ["Charcutería y quesos", /\b(queso|parmesano|mozzarella|feta|ricotta|jamon|pavo cocido|bacon|chorizo|requeson|burrata|cabra)\b/],
  ["Huevos, leche y mantequilla", /\b(huevo|leche|mantequilla|nata|yogur|kefir|bebida de avena|bebida vegetal|leche de coco|crema de leche)\b/],
  ["Arroz, legumbres y pasta", /\b(arroz|lenteja|garbanzo|alubia|judia|pasta|espagueti|fideo|penne|fettuccine|macarron|tallarin|quinoa|cuscus|konjac|noodle|noodles|canelon|lasana|fusilli|tagliatelle|bulgur|mijo|trigo sarraceno|soja texturizada)\b/],
  ["Aceite, especias y salsas", /\b(aceite|vinagre|sal|pimienta|comino|curcuma|pimenton|oregano|canela|nuez moscada|curry|tamari|soja|salsa|mostaza|miel|sirope|pasta de curry|especia|laurel|clavo|cardamomo|azafran|ajo en polvo|cebolla en polvo|guindilla|chile|tahini|sesamo|vainilla|levadura|mayonesa|ketchup|sriracha|harissa)\b/],
  ["Conservas, caldos y cremas", /\b(caldo|tomate triturado|tomate frito|atun en lata|conserva|lata|crema de cacahuete|crema de almendra|leche de coco|pure|aceituna|alcaparra|encurtido|pepinillo|garbanzos cocidos)\b/],
  ["Congelados", /\b(congelado)\b/],
  ["Panadería y pastelería", /\b(pan|tortilla de trigo|wrap|harina|pan rallado|masa|tostada|biscote|pita|tortita)\b/],
  ["Cereales y galletas", /\b(avena|copos|muesli|granola|cereal|galleta)\b/],
  ["Azúcar, caramelos y chocolate", /\b(azucar|chocolate|cacao|stevia|eritritol|panela)\b/],
  ["Aperitivos", /\b(almendra|nuez|cacahuete|anacardo|pistacho|avellana|pipa|semilla|chia|lino|calabaza tostada|fruto seco|pinon|datil|pasa)\b/],
];
export function aisle(nombre) {
  const n = nucleo(nombre).join(" ");
  for (const [cat, re] of AISLES) if (re.test(n)) return cat;
  return "Otros";
}
/** Ingredientes que nunca se compran (agua del grifo) */
export const nadaQueComprar = (nombre) => /^(agua|agua (caliente|fria|templada|hirviendo)|hielo)$/.test(clave(nombre));

/* ───────────── Escalado y suma ───────────── */
export function escalar(ing, factor) {
  if (ing.cantidad == null) return ing;
  return { ...ing, cantidad: ing.cantidad * factor };
}

const grupoUnidad = (u) => (u === "g" ? "peso" : u === "ml" ? "vol" : u || "libre");

/**
 * Suma ingredientes de varias recetas.
 * `usos`: [{ing, factor, receta}] → lista unificada [{clave, nombre, cantidad, unidad, libre, categoria, recetas}]
 */
export function sumar(usos) {
  const mapa = new Map();
  for (const { ing, factor, receta } of usos) {
    const c = clave(ing.nombre);
    const gu = ing.cantidad == null ? "libre" : grupoUnidad(ing.unidad);
    const k = c + "|" + gu;
    let e = mapa.get(k);
    if (!e) { e = { clave: c, nombre: ing.nombre, cantidad: ing.cantidad == null ? null : 0, unidad: ing.unidad, libre: ing.cantidad == null, categoria: aisle(ing.nombre), recetas: new Set(), opcional: true }; mapa.set(k, e); }
    if (ing.cantidad != null) e.cantidad += ing.cantidad * (factor ?? 1);
    if (!ing.opcional) e.opcional = false;
    if (receta) e.recetas.add(receta);
  }
  const r = [...mapa.values()];
  // lo "al gusto" se funde con el mismo ingrediente que sí tiene cantidad
  const conCantidad = new Set(r.filter((e) => !e.libre).map((e) => e.clave));
  return r.filter((e) => !(e.libre && conCantidad.has(e.clave))).map((e) => ({ ...e, recetas: [...e.recetas] }));
}

const nf = (n) => (Math.round(n * 10) / 10).toLocaleString("es-ES", { maximumFractionDigits: 1 });
const SING = { ud: "ud.", g: "g", ml: "ml", cda: "cda.", cdta: "cdta.", cm: "cm" };
export function formatoCantidad(cantidad, unidad, comprar = false) {
  if (cantidad == null) return "";
  if (comprar && unidad === "ud") cantidad = Math.ceil(cantidad - 1e-9);   // no se compra medio huevo
  if (unidad === "g" && cantidad >= 1000) return `${nf(cantidad / 1000)} kg`;
  if (unidad === "ml" && cantidad >= 1000) return `${nf(cantidad / 1000)} l`;
  if (unidad === "g" || unidad === "ml") return `${nf(Math.round(cantidad / 5) * 5 || cantidad)} ${unidad}`;
  const n = unidad === "ud" ? nf(Math.round(cantidad * 2) / 2) : nf(cantidad);
  const u = SING[unidad] || (Number(n.replace(",", ".")) === 1 ? unidad : unidad + (/[aeiou]$/.test(unidad) ? "s" : "es"));
  return `${n} ${u}`;
}
export const textoIngrediente = (ing, factor = 1) => {
  if (ing.cantidad == null) return ing.texto || ing.nombre;
  // «2 cebollas», pero «2 cda. de aceite» y «400 g de pollo»
  const c = formatoCantidad(ing.cantidad * factor, ing.unidad);
  return ing.unidad === "ud" ? `${c.replace(/ ud\.$/, "")} ${ing.nombre}` : `${c} de ${ing.nombre}`;
};

/* ───────────── Cruce con Despensa ───────────── */
/** ¿El producto de Despensa corresponde a este ingrediente? Devuelve puntuación 0–1 */
export function coincidencia(nombreIngrediente, nombreProducto) {
  const a = nucleo(nombreIngrediente);
  if (!a.length) return 0;
  const b = new Set(nucleo(nombreProducto));
  const hay = a.filter((w) => b.has(w)).length;
  if (hay < a.length) return 0;
  return a.length / Math.max(a.length, Math.min(b.size, a.length + 2));
}

/** Mejor producto de Despensa para un ingrediente (o null). `enlaces`: {clave: productoId} elegidos a mano */
export function buscarProducto(nombreIngrediente, productos, enlaces = {}) {
  const k = clave(nombreIngrediente);
  if (enlaces[k] && productos.find((p) => p.id === enlaces[k])) return productos.find((p) => p.id === enlaces[k]);
  let mejor = null, ptos = 0;
  for (const p of productos) {
    const s = coincidencia(nombreIngrediente, p.nombre);
    // si hay empate, gana el que está en casa
    const bonus = s && p.enCasa && !p.agotado ? 0.01 : 0;
    if (s + bonus > ptos) { ptos = s + bonus; mejor = p; }
  }
  return mejor;
}
export const enCasa = (p) => !!p && !!p.enCasa && !p.agotado && !p.enCesta;
