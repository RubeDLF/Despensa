// Reglas del modelo de receta: etiquetas, tiempos y semanas.
import { norm } from "./ingredientes.js";
import { completarNutricion } from "./nutricion.js";

export const CATEGORIAS = ["Desayunos", "Comidas", "Cenas", "Aperitivos", "Postres", "Salsas", "Otros"];
export const FRANJAS = [["desayuno", "🌅", "Desayuno"], ["comida", "🍝", "Comida"], ["merienda", "🍎", "Merienda"], ["cena", "🌙", "Cena"]];
export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

const ANIMAL = /\b(pollo|pechuga|contramuslo|muslo|pavo|ternera|cerdo|lomo|jamon|bacon|chorizo|carne|cordero|conejo|albondiga|salmon|atun|merluza|bacalao|gamba|langostino|pescado|anchoa|sardina|mejillon|calamar|pulpo|marisco)\w*/;
const LACTEO_HUEVO = /\b(huevo|leche de (vaca)?$|queso|parmesano|mozzarella|feta|ricotta|yogur|mantequilla|ghee|nata|miel|requeson)\w*/;

/** Etiquetas deducidas de los datos (se pueden editar a mano) */
export function etiquetasAuto(r) {
  const t = new Set(), n = r.nutri || {};
  const ings = (r.ingredientes || []).map((i) => norm(i.nombre));
  if (ings.length && !ings.some((x) => ANIMAL.test(x))) {
    t.add("vegetariana");
    if (!ings.some((x) => LACTEO_HUEVO.test(x) && !/leche de (coco|avena|almendra)|bebida/.test(x))) t.add("vegana");
  }
  if (n.prot >= 30 || (n.kcal && (n.prot * 4) / n.kcal >= 0.28)) t.add("alta en proteínas");
  if (n.kcal && n.kcal <= 300) t.add("baja en calorías");
  if (n.fibra >= 8) t.add("rica en fibra");
  const tiempo = (r.tPrep || 0) + (r.tCoc || 0);
  if (tiempo && tiempo <= 30) t.add("rápida");
  t.add("saludable");
  return [...t];
}

/** Tiempo aproximado a partir de lo que dicen los pasos («hornea 25-30 minutos») */
export function tiempoEstimado(pasos) {
  let min = 0;
  for (const p of pasos || []) {
    for (const m of String(p).matchAll(/(\d+)(?:\s*(?:-|a|–)\s*(\d+))?\s*(minutos?|min\b|horas?|h\b)/gi)) {
      const v = Number(m[2] || m[1]) * (/^h/i.test(m[3]) ? 60 : 1);
      // marinar o refrigerar horas no es tiempo de cocina activo
      if (!/marin|refriger|reposo|noche/i.test(p) || v <= 60) min += v;
    }
  }
  return min > 0 ? Math.min(min, 240) : null;
}

/** Documento completo de receta a partir de lo leído de un PDF o del formulario */
export function prepararReceta(r, extra = {}) {
  const base = {
    nombre: r.nombre, categoria: r.categoria || "Comidas", comensales: r.comensales || 2,
    ingredientes: r.ingredientes || [], pasos: r.pasos || [], consejo: r.consejo || "",
    tPrep: r.tPrep ?? null, tCoc: r.tCoc ?? null, dificultad: r.dificultad || "",
    fuente: r.fuente || "", foto: r.foto || "", fav: !!r.fav, creado: r.creado || Date.now(),
  };
  if (base.tCoc == null && base.tPrep == null) { const e = tiempoEstimado(base.pasos); if (e) { base.tCoc = e; base.tEst = true; } }
  base.nutri = completarNutricion({ ...base, nutri: r.nutri });
  base.etiquetas = r.etiquetas?.length ? r.etiquetas : etiquetasAuto(base);
  return { ...base, ...extra };
}

/** id estable: importar dos veces el mismo libro no duplica */
export function idReceta(nombre) {
  let h = 5381; const s = norm(nombre);
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return "r" + h.toString(36);
}

/* ───────────── Semanas (lunes a domingo) ───────────── */
export const aISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function lunesDe(d = new Date(), semanas = 0) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7) + semanas * 7);
  return x;
}
/** Identificador de semana ISO, p. ej. "2026-W50" */
export function semanaId(lunes) {
  const j = new Date(lunes); j.setDate(j.getDate() + 3);               // el jueves decide el año ISO
  const ene4 = new Date(j.getFullYear(), 0, 4);
  const n = 1 + Math.round(((j - ene4) / 864e5 - 3 + ((ene4.getDay() + 6) % 7)) / 7);
  return `${j.getFullYear()}-W${String(n).padStart(2, "0")}`;
}
export const sumarDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const rangoSemana = (lunes) => {
  const f = sumarDias(lunes, 6);
  return lunes.getMonth() === f.getMonth() ? `${lunes.getDate()}–${f.getDate()} ${MES[f.getMonth()]}` : `${lunes.getDate()} ${MES[lunes.getMonth()]} – ${f.getDate()} ${MES[f.getMonth()]}`;
};
