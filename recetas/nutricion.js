// Estimación nutricional por ingredientes (valores medios por 100 g, orientativos).
// Se usa para la fibra y para recetas nuevas que no traen datos. Siempre se marca como "aproximado".
import { norm } from "./ingredientes.js";

// [patrón sobre el nombre sin tildes, kcal, proteínas, grasas, hidratos, fibra, gramos por unidad]
const T = [
  [/pechuga|pavo/, 110, 23, 1.5, 0, 0, 200], [/contramuslo|muslo|pollo/, 140, 19, 7, 0, 0, 150],
  [/ternera|vacuno/, 150, 20, 8, 0, 0], [/cerdo|lomo/, 150, 21, 7, 0, 0], [/carne picada|albondiga/, 200, 18, 14, 0, 0],
  [/gamba|langostino/, 85, 18, 1, 0, 0], [/salmon/, 200, 20, 13, 0, 0], [/atun/, 130, 25, 3, 0, 0], [/merluza|bacalao|pescado/, 80, 17, 1, 0, 0],
  [/huevo/, 143, 12.5, 10, 1, 0, 60],
  [/leche de coco/, 180, 1.8, 18, 3, 0], [/bebida de avena|leche de avena/, 45, 1, 1.5, 7, 0.5], [/leche de almendra|bebida de almendra/, 25, 0.8, 1.5, 1, 0.3], [/leche/, 45, 3.3, 1.6, 4.8, 0],
  [/yogur griego/, 100, 9, 5, 4, 0], [/yogur/, 60, 4, 3, 4, 0], [/parmesano/, 400, 35, 28, 0, 0], [/feta/, 260, 14, 21, 4, 0], [/queso de cabra|cabra/, 300, 20, 24, 1, 0],
  [/ricotta|requeson/, 170, 11, 13, 3, 0], [/mozzarella/, 250, 18, 18, 2, 0], [/queso/, 330, 22, 26, 1, 0], [/ghee/, 900, 0, 100, 0, 0], [/mantequilla/, 740, 0.6, 82, 0, 0],
  [/aceite/, 900, 0, 100, 0, 0],
  [/pasta de (garbanzo|lenteja)|(penne|fusilli|macarron|espagueti|espiral)\w* de (garbanzo|lenteja)|garbanzos? .*pasta/, 340, 22, 5, 50, 10], [/pasta integral|espagueti integral/, 350, 13, 2.5, 66, 8],
  [/konjac/, 10, 0, 0, 3, 3], [/fideo.*arroz|pasta de arroz|fettuccine de arroz|espagueti.* arroz|arroz integral.*(fettuccine|espagueti)/, 360, 7, 1, 80, 2],
  [/arroz basmati|arroz integral|arroz/, 360, 7, 1, 79, 1.5], [/pasta|espagueti|penne|fusilli|macarron|tallarin|fettuccine|linguine|lasana|canelon/, 350, 12, 1.5, 72, 3],
  [/quinoa/, 370, 14, 6, 64, 7], [/avena/, 380, 13, 7, 60, 10], [/harina/, 360, 7, 1, 78, 2.5], [/cuscus/, 360, 12, 1.8, 73, 5], [/trigo sarraceno/, 340, 13, 3.4, 71, 10],
  [/garbanzos? cocido|garbanzos? de bote/, 120, 8, 2.5, 18, 6], [/lenteja|garbanzo/, 350, 22, 3, 52, 12], [/alubia|judia blanca|frijol/, 330, 22, 1.5, 50, 15],
  [/tomate triturado|tomate frito|salsa de tomate|pure de tomate/, 40, 1.5, 1, 6, 1.5, 0], [/tomate cherry|cherry/, 20, 0.9, 0.2, 3.5, 1.2, 15], [/tomate/, 20, 0.9, 0.2, 3.5, 1.2, 120],
  [/cebolleta|chalota/, 40, 1.5, 0.1, 8, 2, 30], [/cebolla/, 40, 1, 0.1, 9, 1.7, 120], [/ajo/, 150, 6, 0.5, 30, 2, 4], [/puerro/, 30, 2, 0.3, 5, 2, 150], [/zanahoria/, 40, 0.9, 0.2, 9, 2.8, 80],
  [/calabacin/, 17, 1.2, 0.3, 3, 1, 250], [/calabaza/, 26, 1, 0.1, 6, 0.5], [/berenjena/, 25, 1, 0.2, 5, 3, 250], [/pimiento/, 25, 1, 0.3, 5, 2, 150],
  [/espinaca/, 23, 2.9, 0.4, 3.6, 2.2], [/rucula/, 25, 2.6, 0.7, 3.7, 1.6], [/lechuga|canonigo/, 15, 1.4, 0.2, 2.2, 1.3, 200], [/champinon|seta/, 25, 3, 0.3, 3, 1],
  [/mijo/, 360, 11, 4, 73, 8.5], [/teff/, 360, 13, 2.4, 73, 8], [/nabo|daikon|rabano/, 20, 0.8, 0.1, 4, 1.5, 200],
  [/boniato|batata/, 86, 1.6, 0.1, 20, 3, 250], [/patata/, 77, 2, 0.1, 17, 2, 200], [/brocoli/, 34, 2.8, 0.4, 7, 2.6], [/coliflor/, 25, 2, 0.3, 5, 2], [/pepino/, 15, 0.7, 0.1, 3.6, 0.5, 200],
  [/aguacate/, 160, 2, 15, 9, 7, 150], [/limon|lima/, 29, 1, 0.3, 9, 2.8, 80], [/manzana/, 52, 0.3, 0.2, 14, 2.4, 180], [/platano/, 90, 1, 0.3, 23, 2.6, 120],
  [/col|repollo|lombarda/, 25, 1.3, 0.1, 6, 2.5], [/remolacha/, 43, 1.6, 0, 10, 2.8], [/apio/, 16, 0.7, 0.2, 3, 1.6], [/guisante/, 80, 5, 0.4, 14, 5], [/judia verde/, 30, 1.8, 0.2, 5, 3],
  [/jengibre/, 80, 1.8, 0.8, 18, 2], [/perejil|cilantro|albahaca|menta|eneldo|cebollino|salvia|romero|tomillo|hierba|laurel|oregano fresco/, 40, 3, 0.8, 6, 3],
  [/almendra/, 600, 21, 52, 6, 12], [/nuez|nueces/, 650, 15, 65, 7, 7], [/anacardo/, 550, 18, 44, 30, 3], [/crema de cacahuete|mantequilla de cacahuete/, 600, 25, 50, 20, 6], [/cacahuete/, 590, 26, 50, 16, 8],
  [/sesamo|tahini/, 570, 18, 50, 23, 12], [/chia|lino/, 490, 17, 31, 8, 34], [/pipas|semillas de calabaza/, 560, 30, 46, 5, 6], [/pinon/, 670, 14, 68, 13, 4], [/avellana/, 630, 15, 61, 17, 10], [/pistacho/, 560, 20, 45, 28, 10],
  [/miel|sirope/, 300, 0.3, 0, 80, 0], [/datil/, 280, 2.5, 0.2, 75, 7], [/caldo/, 5, 0.5, 0.2, 0.5, 0], [/vino/, 80, 0, 0, 2.5, 0],
  [/hummus/, 170, 8, 10, 14, 6], [/tofu/, 120, 12, 7, 2, 1], [/levadura nutricional/, 350, 50, 5, 30, 20], [/tamari|soja/, 60, 10, 0, 5, 0.8], [/mostaza/, 70, 4, 4, 6, 3],
  [/pasta de curry|curry/, 100, 3, 5, 12, 5], [/curcuma|comino|pimenton|canela|nuez moscada|garam|cardamomo|especia|chile|guindilla|ajo en polvo|cebolla en polvo|oregano/, 300, 12, 10, 50, 30],
  [/pan |pan$|wrap|tortilla de trigo/, 260, 9, 3, 50, 3, 40],
  [/alga|kelp/, 45, 1.5, 0.5, 10, 5],
];
// Cosas que no aportan nutrientes apreciables (se dan por reconocidas)
const NEUTRO = /^(sal|sal marina|pimienta|agua|vinagre|hielo|pimienta negra|sal y pimienta)\b|\bsal\b|pimienta|vinagre|\bagua\b/;

const PESO = { cda: 12, cdta: 4, diente: 4, dientes: 4, hoja: 0.5, hojas: 0.5, rama: 3, ramas: 3, ramita: 3, ramitas: 3, "puñado": 30, "puñados": 30, pizca: 0.5, lata: 400, rodaja: 20, rodajas: 20, loncha: 15, lonchas: 15, tallo: 40, tallos: 40, vaso: 200, taza: 240, chorrito: 5, cabeza: 50, ramillete: 20, filete: 150, filetes: 150, trozo: 50, trozos: 50 };

export function gramosDe(ing) {
  if (ing.cantidad == null) return null;
  const n = norm(ing.nombre);
  if (ing.unidad === "g" || ing.unidad === "ml") return ing.cantidad;
  if (ing.unidad === "cm") return ing.cantidad * 8;
  if (PESO[ing.unidad]) return ing.cantidad * PESO[ing.unidad];
  if (ing.unidad === "ud" || !ing.unidad) {
    const fila = T.find((f) => f[0].test(n));
    return ing.cantidad * ((fila && fila[6]) || 100);
  }
  return null;
}

/** Nutrientes por ración. `cobertura` = proporción del peso con datos conocidos (0–1) */
export function estimar(ingredientes, comensales) {
  let k = 0, p = 0, g = 0, h = 0, f = 0, conocido = 0, total = 0;
  for (const ing of ingredientes) {
    const n = norm(ing.nombre);
    const gr = gramosDe(ing);
    if (gr == null || ing.opcional) continue;
    if (NEUTRO.test(n)) continue;
    total += gr;
    const fila = T.find((x) => x[0].test(n));
    if (!fila) continue;
    conocido += gr;
    const r = gr / 100;
    k += fila[1] * r; p += fila[2] * r; g += fila[3] * r; h += fila[4] * r; f += fila[5] * r;
  }
  const c = Math.max(1, Number(comensales) || 1);
  const redondear = (x) => Math.round(x / c * 10) / 10;
  return { kcal: Math.round(k / c), prot: redondear(p), gras: redondear(g), hc: redondear(h), fibra: redondear(f), cobertura: total ? conocido / total : 0 };
}

/** Completa una receta: conserva los datos del libro y añade la fibra estimada */
export function completarNutricion(receta) {
  const e = estimar(receta.ingredientes || [], receta.comensales);
  const n = receta.nutri;
  if (n && n.origen === "libro") return { ...n, fibra: e.cobertura >= 0.6 ? e.fibra : null, fibraEstimada: true, cobertura: e.cobertura };
  return { kcal: e.kcal, prot: Math.round(e.prot), gras: Math.round(e.gras), hc: Math.round(e.hc), fibra: e.fibra, origen: "estimado", cobertura: e.cobertura };
}
