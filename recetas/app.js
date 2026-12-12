import { store, suscribir, modoPrueba, nuevoId, siFallaEscritura } from "./store.js";
import {
  CATEGORIAS, FRANJAS, DIAS, prepararReceta, idReceta, aISO, lunesDe, semanaId, sumarDias, rangoSemana,
} from "./modelo.js";
import {
  norm, parsearIngrediente, sumar, formatoCantidad, textoIngrediente, buscarProducto, enCasa, nadaQueComprar, clave,
} from "./ingredientes.js";

/* ───────────── Utilidades ───────────── */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pl = (n, uno, varios = uno + "s") => `${n} ${n === 1 ? uno : varios}`;
const num1 = (n) => (Math.round(n * 10) / 10).toLocaleString("es-ES", { maximumFractionDigits: 1 });
const CAT_COMPRA = [ // mismo orden que las secciones de Despensa
  "Fruta y verdura", "Carne", "Marisco y pescado", "Charcutería y quesos", "Huevos, leche y mantequilla", "Postres y yogures",
  "Panadería y pastelería", "Cereales y galletas", "Arroz, legumbres y pasta", "Aceite, especias y salsas", "Conservas, caldos y cremas",
  "Pizzas y platos preparados", "Congelados", "Aperitivos", "Azúcar, caramelos y chocolate", "Cacao, café e infusiones",
  "Agua y refrescos", "Zumos", "Bodega", "Limpieza y hogar", "Otros",
];
const ICONO = {
  "Fruta y verdura": "🥦", "Carne": "🥩", "Marisco y pescado": "🐟", "Charcutería y quesos": "🧀", "Huevos, leche y mantequilla": "🥛",
  "Postres y yogures": "🍮", "Panadería y pastelería": "🥖", "Cereales y galletas": "🥣", "Arroz, legumbres y pasta": "🍝",
  "Aceite, especias y salsas": "🫒", "Conservas, caldos y cremas": "🥫", "Congelados": "🧊", "Aperitivos": "🥨",
  "Azúcar, caramelos y chocolate": "🍫", "Otros": "📦",
};
const icono = (c) => ICONO[c] || "📦";

let toastT;
function aviso(msg, ms = 2800) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("ver");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("ver"), ms);
}
function mensajeError(e) {
  const c = e?.code || "";
  if (/permission-denied/.test(c)) return "⛔ No se ha podido guardar: esta cuenta no tiene permiso.";
  if (/unauthenticated/.test(c)) return "⛔ La sesión ha caducado. Sal y vuelve a entrar.";
  if (/resource-exhausted|invalid-argument/.test(c) || /size|large/i.test(e?.message || "")) return "⚠️ No se ha podido guardar: el contenido es demasiado grande.";
  return `⚠️ No se ha podido guardar${c ? ` (${c})` : ""}. Inténtalo de nuevo.`;
}
function avisarError(e) { console.error(e); aviso(mensajeError(e), 6000); }
async function accion(fn) { try { await fn(); } catch (e) { avisarError(e); } }
siFallaEscritura(avisarError);

/* ───────────── Estado ───────────── */
let datos = { productos: {}, recetas: {}, menus: {}, cocinadas: [], ajustes: {} };
let usuario;                 // undefined = cargando, null = sin sesión
let pestaña = "recetas";
let detalleId = null;        // receta abierta
let racionesVista = null;    // comensales mostrados en la ficha
let semanaOff = 0;           // semanas respecto a la actual
let verResumen = false;
let filtros = { q: "", cat: "", fav: false, tiempo: 0, kcal: 0, prot: 0, etiqueta: "", orden: "nombre" };
let busquedaDesp = "";

const recetas = () => Object.values(datos.recetas);
const productos = () => Object.values(datos.productos);
const comensalesBase = () => Number(datos.ajustes?.comensales) || 2;
const enlaces = () => datos.ajustes?.enlaces || {};
const lunesVista = () => lunesDe(new Date(), semanaOff);
const semanaVista = () => semanaId(lunesVista());
const itemsMenu = (id = semanaVista()) => datos.menus[id]?.items || [];
const tiempoTotal = (r) => (Number(r.tPrep) || 0) + (Number(r.tCoc) || 0);

/** Producto de Despensa que corresponde a un ingrediente (con caché por dibujado) */
let cacheProd = new Map();
function prodDe(nombre) {
  const k = clave(nombre);
  if (!cacheProd.has(k)) {
    const e = enlaces()[k];
    cacheProd.set(k, e === "-" ? "-" : buscarProducto(nombre, productos(), enlaces()));
  }
  return cacheProd.get(k);
}
/** "casa" | "cesta" | "falta" | "" para un ingrediente */
function estadoIng(ing) {
  if (nadaQueComprar(ing.nombre)) return "casa";
  const p = prodDe(ing.nombre);
  if (p === "-") return "casa";
  if (!p) return "";
  return enCasa(p) ? "casa" : p.enCesta ? "cesta" : "falta";
}

/* ───────────── Fotos ───────────── */
function foto(r, cls = "foto") {
  return r.foto ? `<img class="${cls}" src="${r.foto}" alt="" loading="lazy" decoding="async">` : `<div class="${cls}">🍽️</div>`;
}
async function reducirImagen(archivo, ancho = 720) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const k = Math.min(1, ancho / img.width);
    const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.75);
  } finally { URL.revokeObjectURL(url); }
}

/* ───────────── Diálogos ───────────── */
const dlg = () => $("#dlg");
function hoja(html, pleno = false) {
  const d = dlg(); d.className = pleno ? "pleno" : "";
  d.innerHTML = `<div class="hoja">${html}</div>`;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
const cerrar = () => { const d = dlg(); if (d.open) d.close(); };
function confirmar(texto, etiqueta = "Aceptar", peligro = true) {
  return new Promise((ok) => {
    hoja(`<h3>${esc(texto)}</h3><div class="fila-btn"><button class="btn sec" data-acc="no">Cancelar</button><button class="btn ${peligro ? "peligro" : ""}" data-acc="si">${esc(etiqueta)}</button></div>`);
    const d = dlg();
    const h = (e) => {
      const a = e.target.closest("[data-acc]")?.dataset.acc;
      if (a !== "si" && a !== "no") return;
      e.stopPropagation(); d.removeEventListener("click", h, true); d.removeEventListener("close", c); d.close(); ok(a === "si");
    };
    const c = () => { d.removeEventListener("click", h, true); ok(false); };
    d.addEventListener("click", h, true); d.addEventListener("close", c, { once: true });
  });
}

/* ───────────── Vista: RECETAS ───────────── */
function pasaFiltros(r) {
  const f = filtros, n = r.nutri || {};
  if (f.cat && r.categoria !== f.cat) return false;
  if (f.fav && !r.fav) return false;
  if (f.tiempo) { const t = tiempoTotal(r); if (!t || t > f.tiempo) return false; }
  if (f.kcal && !(n.kcal && n.kcal <= f.kcal)) return false;
  if (f.prot && !(n.prot >= f.prot)) return false;
  if (f.etiqueta && !(r.etiquetas || []).includes(f.etiqueta)) return false;
  const q = norm(f.q).split(" ").filter(Boolean);
  if (q.length) {
    const texto = norm([r.nombre, r.categoria, ...(r.etiquetas || []), ...(r.ingredientes || []).map((i) => i.nombre)].join(" "));
    if (!q.every((w) => texto.includes(w))) return false;
  }
  return true;
}
const hayFiltros = () => filtros.fav || filtros.tiempo || filtros.kcal || filtros.prot || filtros.etiqueta;

function vistaRecetas() {
  const todas = recetas();
  let lista = todas.filter(pasaFiltros);
  lista.sort((a, b) => (filtros.orden === "reciente" ? (b.creado || 0) - (a.creado || 0) : a.nombre.localeCompare(b.nombre, "es")));
  const nFiltros = [filtros.fav, filtros.tiempo, filtros.kcal, filtros.prot, filtros.etiqueta].filter(Boolean).length;
  const cuerpo = !todas.length
    ? `<div class="vacio"><big>📖</big><p>Todavía no hay recetas.</p>
        <button class="btn bloque" data-acc="importar">📥 Importar recetas desde PDF</button>
        <div style="height:8px"></div><button class="btn sec bloque" data-acc="nueva">✏️ Escribir una receta</button></div>`
    : !lista.length
      ? `<div class="vacio"><big>🔍</big><p>No hay recetas con esos filtros.</p><button class="btn sec" data-acc="limpiar">Quitar filtros</button></div>`
      : `<p class="sub">${pl(lista.length, "receta")}</p><div class="rejilla">${lista.map(tarjetaReceta).join("")}</div>`;
  return `
    <div class="buscador">
      <input class="campo" id="q" type="search" placeholder="Buscar receta o ingrediente" value="${esc(filtros.q)}" autocomplete="off">
      <div class="chips">
        <button class="chip ${hayFiltros() ? "on" : ""}" data-acc="filtros">⚙︎ Filtros${nFiltros ? ` (${nFiltros})` : ""}</button>
        <button class="chip ${!filtros.cat ? "on" : ""}" data-acc="cat" data-v="">Todas</button>
        ${CATEGORIAS.map((c) => `<button class="chip ${filtros.cat === c ? "on" : ""}" data-acc="cat" data-v="${esc(c)}">${esc(c)}</button>`).join("")}
      </div>
    </div>
    ${cuerpo}
    ${todas.length ? `<div class="fila-btn"><button class="btn sec" data-acc="nueva">✏️ Nueva receta</button><button class="btn sec" data-acc="importar">📥 Importar PDF</button></div>` : ""}`;
}
function metaReceta(r) {
  const n = r.nutri || {}, t = tiempoTotal(r);
  return [n.kcal ? `${Math.round(n.kcal)} kcal` : "", n.prot ? `${Math.round(n.prot)} g prot.` : "", t ? `${r.tEst ? "≈" : ""}${t} min` : ""].filter(Boolean).join(" · ");
}
function tarjetaReceta(r) {
  return `<button class="rec" data-acc="abrir" data-id="${esc(r.id)}">${foto(r)}${r.fav ? `<span class="fav">❤️</span>` : ""}
    <div class="cuerpo"><div class="nom">${esc(r.nombre)}</div><div class="meta">${esc(metaReceta(r))}</div></div></button>`;
}

/* ───────────── Vista: FICHA DE RECETA ───────────── */
function vistaFicha(r) {
  const n = r.nutri || {};
  const rac = racionesVista || r.comensales || 2;
  const f = rac / (r.comensales || 2);
  const hayDesp = productos().length > 0;
  let grupo = null, lis = "";
  for (const ing of r.ingredientes || []) {
    if (ing.grupo && ing.grupo !== grupo) { grupo = ing.grupo; lis += `<li class="grupo"><span class="estado"></span>${esc(grupo)}</li>`; }
    const e = hayDesp ? estadoIng(ing) : "";
    const marca = e === "casa" ? "✅" : e === "cesta" ? "🧺" : e === "falta" ? "➕" : "";
    lis += `<li><span class="estado" title="${e === "casa" ? "Lo tienes en casa" : e === "cesta" ? "Ya está en la cesta" : e === "falta" ? "Te falta" : ""}">${marca}</span><span>${esc(textoIngrediente(ing, f))}${ing.opcional ? " <small class='sub'>(opcional)</small>" : ""}</span></li>`;
  }
  const dat = [r.categoria, r.dificultad, r.tPrep ? `Prep. ${r.tPrep} min` : "", r.tCoc ? `${r.tEst ? "≈" : ""}Cocción ${r.tCoc} min` : ""].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("");
  const cob = n.cobertura;
  const notaNutri = n.origen === "libro"
    ? `Calorías y macros: valores del libro${n.fibra != null ? ". Fibra: estimada a partir de los ingredientes." : "."} Son aproximados.`
    : `Estimación aproximada a partir de los ingredientes${cob != null && cob < 0.8 ? " (no se han reconocido todos)" : ""}.`;
  const cuantos = (r.cocinadas || 0);
  return `
    <div class="barra-ficha">
      <button class="ico" data-acc="volver" aria-label="Volver">←</button>
      <button class="ico" data-acc="fav" data-id="${esc(r.id)}" aria-label="Favorita">${r.fav ? "❤️" : "🤍"}</button>
    </div>
    ${foto(r, "hero")}
    <h1 class="nombre">${esc(r.nombre)}</h1>
    <div class="datos">${dat}</div>
    <div>${(r.etiquetas || []).map((t) => `<span class="etiqueta">${esc(t)}</span>`).join("")}</div>
    <div class="fila-btn"><button class="btn" data-acc="al-menu" data-id="${esc(r.id)}">📅 Añadir al menú</button><button class="btn sec" data-acc="cocinada" data-id="${esc(r.id)}">✔ Cocinada</button></div>
    ${datosCocinada(r.id)}
    <h2>Ingredientes</h2>
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
      <span class="sub">Para</span>
      <span class="stepper"><button data-acc="rac" data-v="-1" aria-label="Menos raciones">−</button><b id="rac">${rac}</b><button data-acc="rac" data-v="1" aria-label="Más raciones">+</button></span>
      <span class="sub">${rac === 1 ? "ración" : "raciones"}</span>
    </div>
    <ul class="ingr">${lis}</ul>
    ${hayDesp ? `<p class="sub">✅ en casa · ➕ te falta · 🧺 ya en la cesta de Despensa</p>` : ""}
    <h2>Elaboración</h2>
    <ol class="pasos">${(r.pasos || []).map((p) => `<li><span>${esc(p)}</span></li>`).join("")}</ol>
    <h2>Nutrición por ración</h2>
    ${n.kcal != null ? `<div class="nutri">
      <div><b>${Math.round(n.kcal)}</b><small>kcal</small></div><div><b>${num1(n.prot)} g</b><small>proteínas</small></div>
      <div><b>${num1(n.hc)} g</b><small>hidratos</small></div><div><b>${num1(n.gras)} g</b><small>grasas</small></div>
      <div><b>${n.fibra != null ? num1(n.fibra) + " g" : "—"}</b><small>fibra</small></div></div>
      <div class="nota">ℹ️ ${esc(notaNutri)}</div>` : `<p class="sub">Sin datos nutricionales.</p>`}
    ${r.consejo ? `<h2>Consejo</h2><div class="consejo">💡 ${esc(r.consejo)}</div>` : ""}
    ${r.fuente ? `<p class="sub" style="margin-top:14px">Origen: ${esc(r.fuente)}</p>` : ""}
    ${cuantos ? `<p class="sub">Cocinada ${pl(cuantos, "vez", "veces")}</p>` : ""}
    <div class="fila-btn" style="margin-top:14px">
      <button class="btn sec" data-acc="editar" data-id="${esc(r.id)}">✏️ Editar</button>
      <button class="btn sec" data-acc="compartir" data-id="${esc(r.id)}">📤 Compartir</button>
      <button class="btn peligro" data-acc="borrar" data-id="${esc(r.id)}">🗑️</button>
    </div>`;
}
function datosCocinada(id) {
  const veces = datos.cocinadas.filter((c) => c.recetaId === id);
  if (!veces.length) return "";
  const d = new Date(veces[0].fecha);
  return `<p class="sub">Última vez: ${d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}</p>`;
}

/* ───────────── Vista: MENÚ SEMANAL ───────────── */
function nutriDia(items) {
  const t = { kcal: 0, prot: 0, hc: 0, gras: 0, fibra: 0, n: 0 };
  for (const it of items) {
    const r = datos.recetas[it.recetaId]; const n = r?.nutri; if (!n || n.kcal == null) continue;
    t.kcal += n.kcal; t.prot += n.prot || 0; t.hc += n.hc || 0; t.gras += n.gras || 0; t.fibra += n.fibra || 0; t.n++;
  }
  return t;
}
function vistaMenu() {
  const lunes = lunesVista(), id = semanaId(lunes), items = itemsMenu(id);
  const hoy = aISO(new Date());
  let resumen = "";
  if (verResumen) {
    const dias = DIAS.map((_, d) => nutriDia(items.filter((i) => i.dia === d))).filter((t) => t.n);
    if (!dias.length) resumen = `<div class="resumen">Añade recetas al menú para ver el resumen nutricional.</div>`;
    else {
      const m = (k) => dias.reduce((s, t) => s + t[k], 0) / dias.length;
      resumen = `<div class="resumen"><b>Media diaria por persona</b> <small>(${pl(dias.length, "día")} con comidas)</small>
        <div class="nutri" style="margin-top:8px"><div><b>${Math.round(m("kcal"))}</b><small>kcal</small></div><div><b>${Math.round(m("prot"))} g</b><small>proteínas</small></div>
        <div><b>${Math.round(m("hc"))} g</b><small>hidratos</small></div><div><b>${Math.round(m("gras"))} g</b><small>grasas</small></div><div><b>${num1(m("fibra"))} g</b><small>fibra</small></div></div>
        <p style="font-size:.78rem;margin:8px 0 0;opacity:.9">Suma de una ración de cada plato. Valores aproximados.</p></div>`;
    }
  }
  const diasHtml = DIAS.map((nombre, d) => {
    const f = sumarDias(lunes, d), delDia = items.filter((i) => i.dia === d), nd = nutriDia(delDia);
    return `<section class="dia ${aISO(f) === hoy ? "hoy" : ""}"><header><b>${nombre} ${f.getDate()}</b><span class="sub">${nd.n ? `${Math.round(nd.kcal)} kcal · ${Math.round(nd.prot)} g prot.` : ""}</span></header>
      ${FRANJAS.map(([fr, ic, et]) => {
        const its = delDia.filter((i) => i.franja === fr);
        return `<div class="franja"><div class="et">${ic} ${et}</div><div class="items">${its.map((it) => {
          const r = datos.recetas[it.recetaId];
          return `<button class="plato" data-acc="plato" data-id="${esc(it.id)}">${r ? foto(r, "miniatura") : `<span class="miniatura">❔</span>`}<span>${esc(r ? r.nombre : "Receta eliminada")} <small>· ${it.raciones} rac.</small></span></button>`;
        }).join("")}</div><button class="mas" data-acc="anadir" data-dia="${d}" data-fr="${fr}" aria-label="Añadir a ${et} del ${nombre}">+</button></div>`;
      }).join("")}</section>`;
  }).join("");
  return `
    <div class="semana"><button class="ico" data-acc="sem" data-v="-1" aria-label="Semana anterior">‹</button>
      <div style="text-align:center"><b>${rangoSemana(lunes)}</b><div class="sub">${semanaOff === 0 ? "Esta semana" : semanaOff === 1 ? "Próxima semana" : semanaOff === -1 ? "Semana pasada" : ""}</div></div>
      <button class="ico" data-acc="sem" data-v="1" aria-label="Semana siguiente">›</button></div>
    <div class="chips"><button class="chip ${verResumen ? "on" : ""}" data-acc="resumen">📊 Resumen nutricional</button>
      ${semanaOff !== 0 ? `<button class="chip" data-acc="hoy">Ir a esta semana</button>` : ""}
      <button class="chip" data-acc="duplicar">📋 Copiar semana anterior</button>
      ${items.length ? `<button class="chip" data-acc="vaciar">🧹 Vaciar semana</button>` : ""}</div>
    ${resumen}${diasHtml}
    ${items.length ? `<button class="btn bloque" data-acc="ir-compra">🧺 Ver lista de la compra de esta semana</button>` : ""}`;
}

/* ───────────── Compra ───────────── */
function calcularCompra() {
  const id = semanaVista(), items = itemsMenu(id);
  const usos = [];
  for (const it of items) {
    const r = datos.recetas[it.recetaId]; if (!r) continue;
    const f = (it.raciones || r.comensales || 2) / (r.comensales || 2);
    for (const ing of r.ingredientes || []) if (!nadaQueComprar(ing.nombre)) usos.push({ ing, factor: f, receta: r.nombre });
  }
  const todos = sumar(usos);
  const marcados = datos.ajustes?.marcados || {};
  const comprar = [], tengo = [];
  for (const e of todos) {
    const p = prodDe(e.nombre);
    e.producto = p && p !== "-" ? p : null;
    e.mkey = id + "|" + e.clave + "|" + (e.libre ? "l" : e.unidad || "u");
    e.hecho = !!marcados[e.mkey];
    e.categoria = e.producto?.categoria && CAT_COMPRA.includes(e.producto.categoria) ? e.producto.categoria : e.categoria;
    if (p === "-" || enCasa(e.producto)) tengo.push(e); else comprar.push(e);
  }
  const extras = (datos.ajustes?.extras || []).map((x) => ({ ...x, hecho: !!marcados["x|" + x.id] }));
  return { id, items, comprar, tengo, extras };
}
function vistaCompra() {
  const lunes = lunesVista(); const c = calcularCompra();
  const aComprar = c.comprar.filter((e) => !e.libre), basicos = c.comprar.filter((e) => e.libre);
  const grupos = new Map();
  const poner = (cat, html) => { if (!grupos.has(cat)) grupos.set(cat, []); grupos.get(cat).push(html); };
  const fila = (e) => `<div class="item ${e.hecho ? "hecho" : ""}"><button class="chk" data-acc="marcar" data-k="${esc(e.mkey)}" aria-label="Marcar como comprado">${e.hecho ? "✅" : "⬜"}</button>
    <button class="info" data-acc="ing" data-k="${esc(e.mkey)}"><span class="nom">${esc(e.nombre)}</span><span class="det">${e.libre ? "Al gusto" : esc(formatoCantidad(e.cantidad, e.unidad, true))}${e.producto ? ` · <span class="pilas">🛒 ${esc(e.producto.nombre)}${e.producto.enCesta ? " (ya en cesta)" : ""}</span>` : ""}</span></button></div>`;
  for (const e of aComprar) poner(e.categoria, fila(e));
  for (const x of c.extras) poner("Añadido a mano", `<div class="item ${x.hecho ? "hecho" : ""}"><button class="chk" data-acc="marcar" data-k="${esc("x|" + x.id)}">${x.hecho ? "✅" : "⬜"}</button><div class="info"><span class="nom">${esc(x.texto)}</span></div><button class="ico" data-acc="quitar-extra" data-id="${esc(x.id)}" aria-label="Quitar">✕</button></div>`);
  const orden = [...CAT_COMPRA, "Añadido a mano"];
  const secciones = [...grupos.entries()].sort((a, b) => orden.indexOf(a[0]) - orden.indexOf(b[0]));
  const paraCesta = aComprar.filter((e) => e.producto && !e.producto.enCesta);
  return `
    <div class="semana"><button class="ico" data-acc="sem" data-v="-1" aria-label="Semana anterior">‹</button>
      <div style="text-align:center"><b>Compra · ${rangoSemana(lunes)}</b><div class="sub">${pl(c.items.length, "plato")} en el menú</div></div>
      <button class="ico" data-acc="sem" data-v="1" aria-label="Semana siguiente">›</button></div>
    ${!c.items.length && !c.extras.length ? `<div class="vacio"><big>🧺</big><p>No hay platos en el menú de esta semana.</p><button class="btn" data-acc="ir-menu">Planificar el menú</button></div>` : `
      <p class="sub">Solo se muestra lo que necesitas comprar: ya se ha restado lo que hay en Despensa.</p>
      ${secciones.length ? secciones.map(([cat, hs]) => `<details class="grupo-compra" open><summary>${icono(cat)} ${esc(cat)} <span class="sub">(${hs.length})</span></summary>${hs.join("")}</details>`).join("") : `<div class="vacio"><big>🎉</big><p>No necesitas comprar nada: lo tienes todo en casa.</p></div>`}
      ${basicos.length ? `<details class="grupo-compra"><summary>🧂 Básicos «al gusto» que no tienes <span class="sub">(${basicos.length})</span></summary>${basicos.map(fila).join("")}</details>` : ""}
      ${c.tengo.length ? `<details class="grupo-compra"><summary>✅ Ya lo tienes en casa <span class="sub">(${c.tengo.length})</span></summary>${c.tengo.map((e) => `<div class="item"><button class="info" data-acc="ing" data-k="${esc(e.mkey)}"><span class="nom">${esc(e.nombre)}</span><span class="det">${e.libre ? "Al gusto" : esc(formatoCantidad(e.cantidad, e.unidad))}${e.producto ? ` · 🛒 ${esc(e.producto.nombre)}` : " · marcado como «ya lo tengo»"}</span></button></div>`).join("")}</details>` : ""}`}
    <h2>Añadir producto</h2>
    <div class="dos" style="grid-template-columns:1fr auto"><input class="campo" id="extra" placeholder="Ej.: papel de cocina" autocomplete="off"><button class="btn" data-acc="extra">Añadir</button></div>
    <div class="fila-btn" style="margin-top:14px">
      <button class="btn" data-acc="enviar-cesta" ${paraCesta.length ? "" : "disabled"}>🛒 Enviar ${paraCesta.length || ""} a la cesta de Despensa</button>
      <button class="btn sec" data-acc="copiar">📋 Copiar</button></div>
    ${paraCesta.length < aComprar.length && aComprar.length ? `<p class="sub">Los ${aComprar.length - paraCesta.length} productos sin pareja en Despensa (o ya en su cesta) no se envían. Toca un producto para enlazarlo con uno de Despensa.</p>` : ""}`;
}

/* ───────────── Vista: DESPENSA ───────────── */
function puedoCocinar() {
  const res = [];
  for (const r of recetas()) {
    const clave_ = (r.ingredientes || []).filter((i) => !i.opcional && !nadaQueComprar(i.nombre) && !i.libre);
    if (clave_.length < 2) continue;
    const faltan = clave_.filter((i) => estadoIng(i) !== "casa");
    res.push({ r, tengo: clave_.length - faltan.length, total: clave_.length, faltan });
  }
  return res.filter((x) => x.tengo > 0).sort((a, b) => b.tengo / b.total - a.tengo / a.total || a.faltan.length - b.faltan.length).slice(0, 8);
}
function vistaDespensa() {
  const ps = productos();
  if (!ps.length) return `<div class="vacio"><big>🏠</big><p>${modoPrueba ? "Estás en modo prueba: aquí aparecerán los productos de Despensa cuando uses el mismo Firebase." : "Despensa todavía no tiene productos (o aún se están cargando)."}</p><a class="btn" href="../" style="display:inline-block;text-decoration:none">Abrir Despensa</a></div>`;
  const q = norm(busquedaDesp).split(" ").filter(Boolean);
  const vis = ps.filter((p) => q.every((w) => norm(p.nombre).includes(w)));
  const casa = vis.filter((p) => enCasa(p)), ago = vis.filter((p) => p.agotado), cesta = vis.filter((p) => p.enCesta && !p.agotado);
  const fila = (p, et, cl = "") => `<div class="prod"><span class="ic">${icono(p.categoria)}</span><span class="nom">${esc(p.nombre)}</span><span class="pastilla ${cl}">${et}</span></div>`;
  const sugerencias = puedoCocinar();
  return `
    <div class="contadores"><div><b>${ps.filter(enCasa).length}</b><small>en casa</small></div><div><b>${ps.filter((p) => p.agotado).length}</b><small>agotados</small></div><div><b>${ps.filter((p) => p.enCesta).length}</b><small>en la cesta</small></div></div>
    ${recetas().length ? `<h2>🍳 ¿Qué puedo cocinar?</h2>${sugerencias.length ? sugerencias.map((s) => `<button class="opcion" data-acc="abrir" data-id="${esc(s.r.id)}">${s.r.foto ? `<img src="${s.r.foto}" alt="">` : `<span class="miniatura">🍽️</span>`}<span><b style="font-size:.92rem">${esc(s.r.nombre)}</b><br><small class="sub">Tienes ${s.tengo} de ${s.total}${s.faltan.length && s.faltan.length <= 3 ? " · falta: " + esc(s.faltan.map((i) => i.nombre).join(", ")) : ""}</small></span></button>`).join("") : `<p class="sub">Aún no coincide ninguna receta con lo que hay en casa.</p>`}` : ""}
    <h2>Tu despensa</h2>
    <input class="campo" id="qd" type="search" placeholder="Buscar en Despensa" value="${esc(busquedaDesp)}" autocomplete="off">
    ${ago.length ? `<h2>⚠️ Agotados</h2>${ago.map((p) => fila(p, "agotado", "ag")).join("")}` : ""}
    ${cesta.length ? `<h2>🧺 En la cesta</h2>${cesta.map((p) => fila(p, "en cesta", "ag")).join("")}` : ""}
    <h2>🏠 En casa <span class="sub">(${casa.length})</span></h2>${casa.map((p) => fila(p, "en casa")).join("") || `<p class="sub">Nada.</p>`}
    <p class="sub" style="margin-top:14px">Los datos vienen de tu app Despensa, que solo sabe si un producto está en casa o agotado (no guarda gramos). Para gestionarlos, <a href="../">abre Despensa</a>.</p>`;
}

/* ───────────── Dibujado ───────────── */
const TITULOS = { recetas: "🍽️ Recetas", menu: "📅 Menú semanal", compra: "🧺 Lista de la compra", despensa: "🏠 Despensa" };
function dibujar() {
  const app = $("#app");
  if (usuario === undefined) return;
  if (usuario === null) { vistaEntrar(); return; }
  cacheProd = new Map();
  $("#tabs").hidden = false; $("#btn-ajustes").hidden = false;
  const y = app.scrollTop;
  const activo = document.activeElement?.id, selIni = document.activeElement?.selectionStart;
  const r = detalleId ? datos.recetas[detalleId] : null;
  if (detalleId && !r) detalleId = null;
  let html;
  if (r) { html = vistaFicha(r); $("#titulo").textContent = "🍽️ Receta"; }
  else {
    html = { recetas: vistaRecetas, menu: vistaMenu, compra: vistaCompra, despensa: vistaDespensa }[pestaña]();
    $("#titulo").textContent = TITULOS[pestaña];
  }
  app.innerHTML = html;
  app.scrollTop = y;
  document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === pestaña && !detalleId));
  const nCompra = pendientesCompra();
  const bd = $("#badge"); bd.hidden = !nCompra; bd.textContent = nCompra;
  if (activo && $("#" + activo)) { const el = $("#" + activo); el.focus(); try { el.setSelectionRange(selIni, selIni); } catch {} }
}
function pendientesCompra() {
  try { const c = calcularCompra(); return c.comprar.filter((e) => !e.hecho && !e.libre).length; } catch { return 0; }
}
function vistaEntrar() {
  $("#tabs").hidden = true; $("#btn-ajustes").hidden = true;
  $("#app").innerHTML = `<div class="tarjeta" style="margin-top:30px"><h2 style="margin-top:0">Entrar</h2>
    <p class="sub">Usa la misma cuenta que en Despensa.</p>
    <form id="f-entrar"><label>Correo</label><input class="campo" name="email" type="email" autocomplete="username" required>
    <label>Contraseña</label><input class="campo" name="clave" type="password" autocomplete="current-password" required>
    <p id="err-entrar" class="sub" style="color:var(--rojo)"></p><button class="btn bloque">Entrar</button></form></div>`;
}

/* ───────────── Navegación ───────────── */
function abrirFicha(id) {
  detalleId = id; racionesVista = null;
  history.pushState({ ficha: id }, "");
  dibujar(); $("#app").scrollTop = 0;
}
function cerrarFicha(desdeAtras) {
  if (!detalleId) return;
  detalleId = null;
  if (!desdeAtras && history.state?.ficha) history.back();
  dibujar();
}
window.addEventListener("popstate", () => { cerrar(); if (detalleId) { detalleId = null; dibujar(); } });
function irA(t) { detalleId = null; pestaña = t; dibujar(); $("#app").scrollTop = 0; }

/* ───────────── Menú: operaciones ───────────── */
async function guardarItems(items, id = semanaVista(), lunes = lunesVista()) {
  await store.guardarMenu(id, { lunes: aISO(lunes), items });
}
function selectorReceta({ titulo, alElegir }) {
  const todas = recetas().sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  window.__elegir = alElegir;
  const pintar = (q = "") => {
    const w = norm(q).split(" ").filter(Boolean);
    const l = todas.filter((r) => w.every((x) => norm(r.nombre + " " + (r.ingredientes || []).map((i) => i.nombre).join(" ")).includes(x)));
    $("#lista-rec").innerHTML = l.map((r) => `<button class="opcion" data-acc="elegir-receta" data-id="${esc(r.id)}">${r.foto ? `<img src="${r.foto}" alt="">` : `<span class="miniatura">🍽️</span>`}<span><b style="font-size:.92rem">${esc(r.nombre)}</b><br><small class="sub">${esc(metaReceta(r))}</small></span></button>`).join("") || `<p class="sub">Sin resultados.</p>`;
  };
  hoja(`<h3>${esc(titulo)}</h3><input class="campo" id="q-sel" type="search" placeholder="Buscar receta o ingrediente" autocomplete="off"><div class="lista-sel" id="lista-rec"></div><button class="btn sec bloque" data-acc="cerrar">Cancelar</button>`);
  pintar();
  $("#q-sel").addEventListener("input", (e) => pintar(e.target.value));
}
const opcionesDia = (sel) => DIAS.map((d, i) => `<option value="${i}" ${i === sel ? "selected" : ""}>${d} ${sumarDias(lunesVista(), i).getDate()}</option>`).join("");
const opcionesFranja = (sel) => FRANJAS.map(([f, ic, et]) => `<option value="${f}" ${f === sel ? "selected" : ""}>${ic} ${et}</option>`).join("");

function hojaAlMenu(id) {
  const r = datos.recetas[id];
  const hoyDia = (new Date().getDay() + 6) % 7;
  hoja(`<h3>Añadir al menú</h3><p class="sub">${esc(r.nombre)}</p>
    <label>Semana</label><select class="campo" id="m-sem">${[0, 1, 2].map((o) => `<option value="${o}" ${o === Math.max(0, semanaOff) ? "selected" : ""}>${rangoSemana(lunesDe(new Date(), o))}${o === 0 ? " (esta semana)" : ""}</option>`).join("")}</select>
    <div class="dos"><div><label>Día</label><select class="campo" id="m-dia">${opcionesDia(semanaOff === 0 ? hoyDia : 0)}</select></div>
    <div><label>Comida</label><select class="campo" id="m-fr">${opcionesFranja(r.categoria === "Desayunos" ? "desayuno" : r.categoria === "Cenas" ? "cena" : r.categoria === "Aperitivos" ? "merienda" : "comida")}</select></div></div>
    <label>Raciones</label><span class="stepper"><button data-acc="st" data-t="m-rac" data-v="-1">−</button><b id="m-rac">${comensalesBase()}</b><button data-acc="st" data-t="m-rac" data-v="1">+</button></span>
    <div class="fila-btn" style="margin-top:16px"><button class="btn sec" data-acc="cerrar">Cancelar</button><button class="btn" data-acc="confirmar-menu" data-id="${esc(id)}">Añadir</button></div>`);
}
function hojaPlato(itemId) {
  const it = itemsMenu().find((i) => i.id === itemId); if (!it) return;
  const r = datos.recetas[it.recetaId];
  hoja(`<h3>${esc(r ? r.nombre : "Receta eliminada")}</h3>
    <label>Raciones</label><span class="stepper"><button data-acc="st" data-t="p-rac" data-v="-1">−</button><b id="p-rac">${it.raciones}</b><button data-acc="st" data-t="p-rac" data-v="1">+</button></span>
    <label>Mover a</label><div class="dos"><select class="campo" id="p-dia">${opcionesDia(it.dia)}</select><select class="campo" id="p-fr">${opcionesFranja(it.franja)}</select></div>
    <div class="fila-btn"><button class="btn" data-acc="guardar-plato" data-id="${esc(itemId)}">Guardar cambios</button></div>
    <div class="fila-btn">${r ? `<button class="btn sec" data-acc="abrir" data-id="${esc(r.id)}">Ver receta</button>` : ""}<button class="btn sec" data-acc="sustituir" data-id="${esc(itemId)}">🔄 Sustituir</button><button class="btn peligro" data-acc="quitar-plato" data-id="${esc(itemId)}">Quitar</button></div>`);
}

/* ───────────── Cocinada y Despensa ───────────── */
async function marcarCocinada(id) {
  const r = datos.recetas[id];
  await store.anadirCocinada({ recetaId: id, nombre: r.nombre, fecha: Date.now(), raciones: racionesVista || r.comensales });
  await store.guardarReceta(id, { cocinadas: (r.cocinadas || 0) + 1 });
  aviso(`✔ ${r.nombre} anotada en el historial`);
  // Despensa solo guarda "en casa / agotado": se ofrece marcar lo que se haya acabado
  const cand = [];
  const vistos = new Set();
  for (const ing of r.ingredientes || []) {
    const p = prodDe(ing.nombre);
    if (p && p !== "-" && enCasa(p) && !vistos.has(p.id)) { vistos.add(p.id); cand.push(p); }
  }
  if (!cand.length) return;
  window.__cand = cand;
  hoja(`<h3>¿Se ha acabado algo?</h3><p class="sub">Despensa no guarda cantidades, solo si un producto está en casa o agotado. Marca lo que se haya terminado al cocinar y pasará a la cesta.</p>
    <div class="lista-sel">${cand.map((p, i) => `<label class="opcion" style="margin:0"><input type="checkbox" data-cand="${i}" style="width:24px;height:24px"><span>${icono(p.categoria)} ${esc(p.nombre)}</span></label>`).join("")}</div>
    <div class="fila-btn"><button class="btn sec" data-acc="cerrar">No, nada</button><button class="btn" data-acc="agotar">Marcar agotados</button></div>`);
}
async function agotarSeleccion() {
  const sel = [...dlg().querySelectorAll("[data-cand]:checked")].map((c) => window.__cand[Number(c.dataset.cand)]);
  cerrar();
  for (const p of sel) {
    const cant = Math.max(1, Number(p.cantidad) || 1);
    await store.guardarProducto(p.id, { agotado: true, enCesta: true, cantCesta: cant, enCarrito: false, fechaAgotado: Date.now(), porAgotado: usuario?.nombre || "" });
  }
  if (sel.length) aviso(`⚠️ ${pl(sel.length, "producto")} marcado${sel.length === 1 ? "" : "s"} como agotado${sel.length === 1 ? "" : "s"} → a la cesta de Despensa`);
}
async function enviarACesta() {
  const c = calcularCompra();
  const l = c.comprar.filter((e) => !e.libre && e.producto && !e.producto.enCesta);
  for (const e of l) {
    const p = e.producto;
    await store.guardarProducto(p.id, { enCesta: true, cantCesta: Math.max(1, Number(p.cantidad) || 1), enCarrito: false });
  }
  aviso(`🛒 ${pl(l.length, "producto")} enviado${l.length === 1 ? "" : "s"} a la cesta de Despensa`);
}

/* ───────────── Formulario de receta ───────────── */
function ingredientesATexto(lista) {
  let g = null; const l = [];
  for (const i of lista || []) { if ((i.grupo || "") !== (g || "")) { g = i.grupo || ""; if (g) l.push("# " + g); } l.push(i.texto || i.nombre); }
  return l.join("\n");
}
function hojaReceta(id) {
  const r = id ? datos.recetas[id] : { nombre: "", categoria: "Comidas", comensales: comensalesBase(), ingredientes: [], pasos: [], etiquetas: [], nutri: null };
  const n = r.nutri?.origen === "manual" ? r.nutri : {};
  window.__fotoForm = r.foto || "";
  hoja(`<h3>${id ? "Editar receta" : "Nueva receta"}</h3>
    <label>Nombre</label><input class="campo" id="f-nombre" value="${esc(r.nombre)}">
    <div class="dos"><div><label>Categoría</label><select class="campo" id="f-cat">${CATEGORIAS.map((c) => `<option ${c === r.categoria ? "selected" : ""}>${c}</option>`).join("")}</select></div>
    <div><label>Comensales</label><input class="campo" id="f-com" type="number" min="1" inputmode="numeric" value="${r.comensales || 2}"></div></div>
    <div class="tres"><div><label>Prep. (min)</label><input class="campo" id="f-prep" type="number" min="0" inputmode="numeric" value="${r.tPrep ?? ""}"></div>
    <div><label>Cocción (min)</label><input class="campo" id="f-coc" type="number" min="0" inputmode="numeric" value="${r.tCoc ?? ""}"></div>
    <div><label>Dificultad</label><select class="campo" id="f-dif">${["", "Fácil", "Media", "Difícil"].map((d) => `<option ${d === (r.dificultad || "") ? "selected" : ""}>${d}</option>`).join("")}</select></div></div>
    <label>Fotografía</label><input class="campo" id="f-foto" type="file" accept="image/*"><div id="f-prev">${r.foto ? `<img src="${r.foto}" alt="" style="width:100%;max-height:160px;object-fit:cover;border-radius:12px;margin-top:6px">` : ""}</div>
    <label>Ingredientes (uno por línea; usa «# Para la salsa» para crear grupos)</label>
    <textarea class="campo" id="f-ing" placeholder="2 pechugas de pollo (400 g)&#10;1 cucharada de aceite de oliva&#10;Sal al gusto">${esc(ingredientesATexto(r.ingredientes))}</textarea>
    <label>Elaboración (un paso por línea)</label><textarea class="campo" id="f-pasos">${esc((r.pasos || []).join("\n"))}</textarea>
    <label>Etiquetas (separadas por comas; vacío = automáticas)</label><input class="campo" id="f-tags" value="${esc((r.etiquetas || []).join(", "))}">
    <label>Nutrición por ración (vacío = se estima con los ingredientes)</label>
    <div class="tres"><input class="campo" id="f-kcal" inputmode="decimal" placeholder="kcal" value="${n.kcal ?? ""}"><input class="campo" id="f-prot" inputmode="decimal" placeholder="Prot. g" value="${n.prot ?? ""}"><input class="campo" id="f-hc" inputmode="decimal" placeholder="Hidr. g" value="${n.hc ?? ""}"></div>
    <div class="dos" style="margin-top:8px"><input class="campo" id="f-gras" inputmode="decimal" placeholder="Grasas g" value="${n.gras ?? ""}"><input class="campo" id="f-fib" inputmode="decimal" placeholder="Fibra g" value="${n.fibra ?? ""}"></div>
    <label>Consejo (opcional)</label><textarea class="campo" id="f-cons" style="min-height:70px">${esc(r.consejo || "")}</textarea>
    <div class="fila-btn" style="margin-top:16px"><button class="btn sec" data-acc="cerrar">Cancelar</button><button class="btn" data-acc="guardar-receta" data-id="${esc(id || "")}">Guardar</button></div>`, true);
}
async function guardarFormulario(id) {
  const v = (s) => $("#dlg " + s).value.trim();
  const nombre = v("#f-nombre");
  if (!nombre) { aviso("Escribe el nombre de la receta"); return; }
  let grupo = ""; const ingredientes = [];
  for (const l of v("#f-ing").split("\n").map((x) => x.trim()).filter(Boolean)) {
    if (l.startsWith("#")) { grupo = l.replace(/^#+\s*/, "").replace(/:$/, ""); continue; }
    ingredientes.push({ ...parsearIngrediente(l), grupo });
  }
  if (ingredientes.length < 1) { aviso("Añade al menos un ingrediente"); return; }
  const pasos = v("#f-pasos").split("\n").map((x) => x.trim().replace(/^\d+[.)]\s*/, "")).filter(Boolean);
  const nn = (s) => { const x = v(s).replace(",", "."); return x === "" ? null : Number(x); };
  const kcal = nn("#f-kcal");
  const previa = id ? datos.recetas[id] : null;
  const tags = v("#f-tags").split(",").map((x) => x.trim()).filter(Boolean);
  const base = {
    ...(previa || {}), nombre, categoria: $("#dlg #f-cat").value, comensales: Math.max(1, Number(v("#f-com")) || 2),
    tPrep: nn("#f-prep"), tCoc: nn("#f-coc"), tEst: false, dificultad: $("#dlg #f-dif").value, ingredientes, pasos, consejo: v("#f-cons"),
    foto: window.__fotoForm || "", etiquetas: tags,
    nutri: kcal != null ? { kcal, prot: nn("#f-prot") ?? 0, hc: nn("#f-hc") ?? 0, gras: nn("#f-gras") ?? 0, fibra: nn("#f-fib"), origen: "manual" } : null,
  };
  const doc = prepararReceta(base);
  const nuevo = id || idReceta(nombre) + (datos.recetas[idReceta(nombre)] ? nuevoId().slice(-3) : "");
  await store.guardarReceta(nuevo, doc);
  cerrar(); aviso("✔ Receta guardada");
  if (!id) abrirFicha(nuevo); else dibujar();
}

/* ───────────── Importar PDF ───────────── */
let imp = { lista: [], leyendo: false, progreso: "", guardando: false };
function hojaImportar() {
  imp = { lista: [], leyendo: false, progreso: "", guardando: false };
  pintarImportar();
}
function pintarImportar() {
  const l = imp.lista;
  const sel = l.filter((x) => x.marca).length;
  hoja(`<h3>📥 Importar recetas desde PDF</h3>
    <p class="sub">Elige los PDF desde la app Archivos. Solo se leen: los originales no se tocan ni se mueven. Las recetas y fotos se guardan únicamente en tu base de datos privada.</p>
    <input class="campo" id="f-pdf" type="file" accept="application/pdf,.pdf" multiple ${imp.leyendo || imp.guardando ? "disabled" : ""}>
    ${imp.leyendo ? `<p class="sub">Leyendo… ${esc(imp.progreso)}</p><div class="progreso"><i style="width:${imp.pct || 0}%"></i></div>` : ""}
    ${l.length ? `<h2>Revisión: ${pl(l.length, "receta")} encontrada${l.length === 1 ? "" : "s"}</h2>
      <div class="dos" style="grid-template-columns:1fr auto"><select class="campo" id="imp-cat">${CATEGORIAS.map((c) => `<option ${c === "Comidas" ? "selected" : ""}>${c}</option>`).join("")}</select><button class="btn sec" data-acc="imp-cat-todas">Categoría a todas</button></div>
      <div class="chips" style="margin-top:6px"><button class="chip" data-acc="imp-todas" data-v="1">Marcar todas</button><button class="chip" data-acc="imp-todas" data-v="0">Quitar todas</button></div>
      <div class="lista-sel" style="max-height:42vh">${l.map((x, i) => `<div class="revision"><input type="checkbox" data-imp="${i}" ${x.marca ? "checked" : ""} aria-label="Importar ${esc(x.r.nombre)}">
        ${x.r.foto ? `<img src="${x.r.foto}" alt="">` : `<img alt="">`}<div style="flex:1;min-width:0"><b style="font-size:.9rem">${esc(x.r.nombre)}</b><br><small class="sub">${x.r.ingredientes.length} ingr. · ${x.r.pasos.length} pasos${x.r.nutri ? ` · ${x.r.nutri.kcal} kcal` : ""}</small>
        ${x.dup ? `<br><small style="color:var(--aviso)">Ya existe (se actualizará si la marcas)</small>` : ""}${x.r.avisos.length ? `<br><small style="color:var(--aviso)">⚠ ${esc(x.r.avisos.join(", "))}</small>` : ""}
        <br><select class="campo" data-impcat="${i}" style="min-height:34px;padding:4px 8px;margin-top:4px;width:auto">${CATEGORIAS.map((c) => `<option ${c === x.cat ? "selected" : ""}>${c}</option>`).join("")}</select></div></div>`).join("")}</div>
      ${imp.guardando ? `<p class="sub">Guardando… ${esc(imp.progreso)}</p><div class="progreso"><i style="width:${imp.pct || 0}%"></i></div>` : ""}
      <div class="fila-btn"><button class="btn sec" data-acc="cerrar">Cancelar</button><button class="btn" data-acc="imp-guardar" ${sel && !imp.guardando ? "" : "disabled"}>Guardar ${sel}</button></div>`
      : `<div class="fila-btn"><button class="btn sec" data-acc="cerrar">Cerrar</button></div>`}`, true);
}
async function leerPDFs(archivos) {
  imp.leyendo = true; imp.pct = 0; pintarImportar();
  try {
    const pdfjs = await import("./vendor/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdf.worker.min.mjs", import.meta.url).href;
    const { leerPDF } = await import("./importar.js");
    for (const [k, f] of [...archivos].entries()) {
      const rs = await leerPDF(pdfjs, f, (n, t) => { imp.progreso = `${f.name} · página ${n} de ${t}`; imp.pct = Math.round(((k + n / t) / archivos.length) * 100); const b = $("#dlg .progreso i"); if (b) b.style.width = imp.pct + "%"; });
      for (const r of rs) {
        const id = idReceta(r.nombre);
        if (imp.lista.some((x) => x.id === id)) continue;
        imp.lista.push({ r, id, marca: true, cat: "Comidas", dup: !!datos.recetas[id] });
      }
    }
    if (!imp.lista.length) aviso("No he encontrado recetas en ese PDF (esperaba «Ingredientes» y «Preparación»).", 5000);
  } catch (e) { console.error(e); aviso("⚠️ No se pudo leer el PDF: " + (e?.message || e), 6000); }
  imp.leyendo = false; pintarImportar();
}
async function guardarImportadas() {
  const sel = imp.lista.filter((x) => x.marca);
  if (!sel.length) return;
  imp.guardando = true; imp.pct = 0; imp.progreso = `0 de ${sel.length}`; pintarImportar();
  const TRAMO = 15; let hechos = 0;
  try {
    for (let i = 0; i < sel.length; i += TRAMO) {
      const tramo = sel.slice(i, i + TRAMO);
      await store.guardarRecetas(tramo.map((x) => {
        const prev = datos.recetas[x.id];
        return [x.id, prepararReceta({ ...x.r, categoria: x.cat, fav: prev?.fav, creado: prev?.creado }, { cocinadas: prev?.cocinadas || 0 })];
      }));
      hechos += tramo.length; imp.progreso = `${hechos} de ${sel.length}`; imp.pct = Math.round(hechos / sel.length * 100);
      const b = $("#dlg .progreso i"); if (b) b.style.width = imp.pct + "%";
    }
    cerrar(); aviso(`✔ ${pl(sel.length, "receta")} importada${sel.length === 1 ? "" : "s"}`, 4000);
  } catch (e) { avisarError(e); }
  imp.guardando = false;
}

/* ───────────── Ajustes, copia de seguridad, compartir ───────────── */
function hojaAjustes() {
  hoja(`<h3>⚙️ Ajustes</h3>
    <p class="sub">Sesión: ${esc(usuario?.nombre || "")}${modoPrueba ? " · <b>modo prueba</b> (datos solo en este navegador)" : ""}</p>
    <label>Comensales habituales (para el menú nuevo)</label><span class="stepper"><button data-acc="st" data-t="aj-com" data-v="-1">−</button><b id="aj-com">${comensalesBase()}</b><button data-acc="st" data-t="aj-com" data-v="1">+</button></span>
    <h2>Copia de seguridad</h2>
    <p class="sub">Guarda todas tus recetas, menús e historial en un archivo. Úsalo para recuperar los datos si algo falla.</p>
    <div class="fila-btn"><button class="btn sec" data-acc="exportar">⬇️ Guardar copia</button><button class="btn sec" data-acc="restaurar">⬆️ Restaurar</button></div>
    <input type="file" id="f-copia" accept="application/json,.json" hidden>
    <div class="fila-btn" style="margin-top:20px"><button class="btn sec" data-acc="cerrar">Cerrar</button><button class="btn peligro" data-acc="salir">Salir</button></div>`);
}
async function exportarCopia() {
  const copia = { app: "nuestras-recetas", version: 1, fecha: new Date().toISOString(), recetas: datos.recetas, menus: datos.menus, cocinadas: datos.cocinadas, ajustes: datos.ajustes };
  const nombre = `recetas-copia-${aISO(new Date())}.json`;
  const blob = new Blob([JSON.stringify(copia)], { type: "application/json" });
  const archivo = new File([blob], nombre, { type: "application/json" });
  try {
    if (navigator.canShare?.({ files: [archivo] })) { await navigator.share({ files: [archivo], title: nombre }); return; }
  } catch (e) { if (e?.name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  aviso("⬇️ Copia guardada");
}
async function restaurarCopia(archivo) {
  let c;
  try { c = JSON.parse(await archivo.text()); } catch { aviso("⚠️ Ese archivo no es una copia válida"); return; }
  if (c.app !== "nuestras-recetas" || !c.recetas) { aviso("⚠️ Ese archivo no es una copia de Recetas"); return; }
  if (!(await confirmar(`¿Restaurar ${pl(Object.keys(c.recetas).length, "receta")} y ${pl(Object.keys(c.menus || {}).length, "semana")} de menú? Se sustituirán los que tengan el mismo identificador.`, "Restaurar", false))) return;
  await accion(() => store.restaurar(c)); cerrar(); aviso("✔ Copia restaurada");
}
function textoReceta(r) {
  const f = 1;
  return [`${r.nombre}`, `Para ${r.comensales} ${r.comensales === 1 ? "persona" : "personas"}`, "", "Ingredientes:", ...(r.ingredientes || []).map((i) => "• " + textoIngrediente(i, f)), "", "Preparación:", ...(r.pasos || []).map((p, i) => `${i + 1}. ${p}`),
    r.nutri?.kcal ? `\nPor ración (aprox.): ${Math.round(r.nutri.kcal)} kcal · ${num1(r.nutri.prot)} g proteínas · ${num1(r.nutri.hc)} g hidratos · ${num1(r.nutri.gras)} g grasas` : ""].join("\n");
}
async function compartirTexto(titulo, texto) {
  try { if (navigator.share) { await navigator.share({ title: titulo, text: texto }); return; } } catch (e) { if (e?.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(texto); aviso("📋 Copiado al portapapeles"); } catch { aviso("No se pudo copiar"); }
}

/* ───────────── Hojas de filtros e ingredientes ───────────── */
function hojaFiltros() {
  const opt = (clave_, valores, etq) => valores.map(([v, t]) => `<button class="chip ${filtros[clave_] === v ? "on" : ""}" data-acc="filtro" data-k="${clave_}" data-v="${v}">${t}</button>`).join("");
  const etiquetas = [...new Set(recetas().flatMap((r) => r.etiquetas || []))].sort();
  hoja(`<h3>Filtros</h3>
    <div class="chips" style="flex-wrap:wrap"><button class="chip ${filtros.fav ? "on" : ""}" data-acc="filtro" data-k="fav" data-v="${filtros.fav ? "" : "1"}">❤️ Solo favoritas</button></div>
    <label>Tiempo total máximo (solo recetas con tiempo)</label><div class="chips" style="flex-wrap:wrap">${opt("tiempo", [[0, "Cualquiera"], [20, "≤ 20 min"], [30, "≤ 30 min"], [45, "≤ 45 min"], [60, "≤ 1 h"]])}</div>
    <label>Calorías por ración</label><div class="chips" style="flex-wrap:wrap">${opt("kcal", [[0, "Cualquiera"], [300, "≤ 300"], [400, "≤ 400"], [500, "≤ 500"]])}</div>
    <label>Proteínas por ración</label><div class="chips" style="flex-wrap:wrap">${opt("prot", [[0, "Cualquiera"], [20, "≥ 20 g"], [30, "≥ 30 g"], [40, "≥ 40 g"]])}</div>
    ${etiquetas.length ? `<label>Etiqueta</label><div class="chips" style="flex-wrap:wrap"><button class="chip ${!filtros.etiqueta ? "on" : ""}" data-acc="filtro" data-k="etiqueta" data-v="">Todas</button>${etiquetas.map((t) => `<button class="chip ${filtros.etiqueta === t ? "on" : ""}" data-acc="filtro" data-k="etiqueta" data-v="${esc(t)}">${esc(t)}</button>`).join("")}</div>` : ""}
    <label>Ordenar</label><div class="chips">${opt("orden", [["nombre", "A–Z"], ["reciente", "Más recientes"]])}</div>
    <div class="fila-btn" style="margin-top:14px"><button class="btn sec" data-acc="limpiar">Quitar filtros</button><button class="btn" data-acc="cerrar">Ver resultados</button></div>`);
}
function hojaIngrediente(mkey) {
  const c = calcularCompra();
  const e = [...c.comprar, ...c.tengo].find((x) => x.mkey === mkey); if (!e) return;
  window.__ingK = e.clave;
  hoja(`<h3>${esc(e.nombre)}</h3><p class="sub">${e.libre ? "Al gusto" : esc(formatoCantidad(e.cantidad, e.unidad))} · ${esc(e.recetas.join(", "))}</p>
    ${e.producto ? `<p>🛒 Pareja en Despensa: <b>${esc(e.producto.nombre)}</b> ${enCasa(e.producto) ? "(en casa)" : e.producto.enCesta ? "(en la cesta)" : "(no lo tienes)"}</p>` : `<p class="sub">No hay ningún producto de Despensa asociado.</p>`}
    <div class="fila-btn" style="flex-direction:column"><button class="btn sec" data-acc="ya-tengo">✅ Ya lo tengo en casa</button>
    <button class="btn sec" data-acc="enlazar">🔗 Enlazar con un producto de Despensa</button>
    ${enlaces()[e.clave] ? `<button class="btn sec" data-acc="desenlazar">Quitar enlace manual</button>` : ""}<button class="btn" data-acc="cerrar">Cerrar</button></div>`);
}
function hojaEnlazar() {
  const ps = productos().sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const pintar = (q = "") => {
    const w = norm(q).split(" ").filter(Boolean);
    $("#lista-prod").innerHTML = ps.filter((p) => w.every((x) => norm(p.nombre).includes(x))).slice(0, 60).map((p) => `<button class="opcion" data-acc="elegir-prod" data-id="${esc(p.id)}"><span>${icono(p.categoria)}</span><span>${esc(p.nombre)}</span></button>`).join("") || `<p class="sub">Sin resultados.</p>`;
  };
  hoja(`<h3>Enlazar con Despensa</h3><input class="campo" id="q-prod" type="search" placeholder="Buscar producto" autocomplete="off"><div class="lista-sel" id="lista-prod"></div><button class="btn sec bloque" data-acc="cerrar">Cancelar</button>`);
  pintar(); $("#q-prod").addEventListener("input", (e) => pintar(e.target.value));
}
async function fijarEnlace(valor) {
  const k = window.__ingK; if (!k) return;
  const nuevo = { ...enlaces(), [k]: valor };
  await accion(() => store.guardarAjustes({ enlaces: nuevo }));
}

/* ───────────── Acciones (eventos) ───────────── */
const pasos = (el, v, min = 1, max = 30) => { const b = el; b.textContent = Math.min(max, Math.max(min, Number(b.textContent) + Number(v))); };
async function clic(e) {
  const t = e.target.closest("[data-acc]"); if (!t) return;
  const a = t.dataset.acc, id = t.dataset.id;
  switch (a) {
    case "cerrar": return cerrar();
    case "abrir": cerrar(); return abrirFicha(id);
    case "volver": return cerrarFicha();
    case "cat": filtros.cat = t.dataset.v; return dibujar();
    case "filtros": return hojaFiltros();
    case "filtro": { const k = t.dataset.k; const v = t.dataset.v; filtros[k] = k === "fav" ? !!v : k === "etiqueta" || k === "orden" ? v : Number(v); hojaFiltros(); return dibujar(); }
    case "limpiar": filtros = { ...filtros, fav: false, tiempo: 0, kcal: 0, prot: 0, etiqueta: "", q: "", cat: "" }; cerrar(); return dibujar();
    case "fav": return accion(() => store.guardarReceta(id, { fav: !datos.recetas[id].fav }));
    case "rac": { racionesVista = Math.min(30, Math.max(1, (racionesVista || datos.recetas[detalleId].comensales || 2) + Number(t.dataset.v))); return dibujar(); }
    case "st": return pasos($("#" + t.dataset.t), t.dataset.v);
    case "nueva": return hojaReceta();
    case "editar": return hojaReceta(id);
    case "guardar-receta": return accion(() => guardarFormulario(id));
    case "borrar": if (await confirmar(`¿Eliminar «${datos.recetas[id].nombre}»? También se quitará de los menús.`, "Eliminar")) {
      await accion(async () => {
        for (const [sid, m] of Object.entries(datos.menus)) if ((m.items || []).some((i) => i.recetaId === id)) await store.guardarMenu(sid, { items: m.items.filter((i) => i.recetaId !== id) });
        await store.borrarReceta(id);
      });
      cerrarFicha(); aviso("🗑️ Receta eliminada");
    } return;
    case "compartir": return compartirTexto(datos.recetas[id].nombre, textoReceta(datos.recetas[id]));
    case "cocinada": return accion(() => marcarCocinada(id));
    case "al-menu": return hojaAlMenu(id);
    case "confirmar-menu": {
      const sem = Number($("#m-sem").value); const lunes = lunesDe(new Date(), sem), sid = semanaId(lunes);
      const items = [...itemsMenu(sid), { id: nuevoId(), dia: Number($("#m-dia").value), franja: $("#m-fr").value, recetaId: id, raciones: Number($("#m-rac").textContent) }];
      await accion(() => guardarItems(items, sid, lunes)); cerrar(); semanaOff = sem; aviso("📅 Añadido al menú");
      return;
    }
    case "anadir": {
      const dia = Number(t.dataset.dia), franja = t.dataset.fr;
      if (!recetas().length) return aviso("Primero importa o crea alguna receta");
      return selectorReceta({ titulo: `${DIAS[dia]} · ${FRANJAS.find((f) => f[0] === franja)[2]}`, alElegir: async (rid) => {
        const r = datos.recetas[rid];
        await accion(() => guardarItems([...itemsMenu(), { id: nuevoId(), dia, franja, recetaId: rid, raciones: comensalesBase() }]));
        cerrar(); aviso(`📅 ${r.nombre} añadida`);
      } });
    }
    case "elegir-receta": return window.__elegir(id);
    case "plato": return hojaPlato(id);
    case "guardar-plato": {
      const its = itemsMenu().map((i) => i.id === id ? { ...i, raciones: Number($("#p-rac").textContent), dia: Number($("#p-dia").value), franja: $("#p-fr").value } : i);
      await accion(() => guardarItems(its)); cerrar(); return aviso("✔ Plato actualizado");
    }
    case "quitar-plato": await accion(() => guardarItems(itemsMenu().filter((i) => i.id !== id))); cerrar(); return aviso("Plato quitado del menú");
    case "sustituir": return selectorReceta({ titulo: "Sustituir por…", alElegir: async (rid) => {
      await accion(() => guardarItems(itemsMenu().map((i) => i.id === id ? { ...i, recetaId: rid } : i))); cerrar(); aviso("🔄 Plato sustituido");
    } });
    case "sem": semanaOff += Number(t.dataset.v); return dibujar();
    case "hoy": semanaOff = 0; return dibujar();
    case "resumen": verResumen = !verResumen; return dibujar();
    case "duplicar": {
      const prev = itemsMenu(semanaId(lunesDe(new Date(), semanaOff - 1)));
      if (!prev.length) return aviso("La semana anterior no tiene menú");
      if (itemsMenu().length && !(await confirmar("Esta semana ya tiene platos. ¿Sustituirlos por los de la semana anterior?", "Sustituir"))) return;
      await accion(() => guardarItems(prev.map((i) => ({ ...i, id: nuevoId() })))); return aviso("📋 Menú copiado de la semana anterior");
    }
    case "vaciar": if (await confirmar("¿Quitar todos los platos de esta semana?", "Vaciar")) await accion(() => guardarItems([])); return;
    case "ir-compra": return irA("compra");
    case "ir-menu": return irA("menu");
    case "marcar": { const k = t.dataset.k; const m = { ...(datos.ajustes?.marcados || {}) }; m[k] = !m[k]; return accion(() => store.guardarAjustes({ marcados: m })); }
    case "ing": return hojaIngrediente(t.dataset.k);
    case "ya-tengo": await fijarEnlace("-"); cerrar(); return aviso("✅ Se considerará que lo tienes");
    case "desenlazar": await fijarEnlace(null); cerrar(); return;
    case "enlazar": return hojaEnlazar();
    case "elegir-prod": await fijarEnlace(id); cerrar(); return aviso("🔗 Enlazado con Despensa");
    case "extra": { const i = $("#extra"); const texto = i.value.trim(); if (!texto) return; return accion(() => store.guardarAjustes({ extras: [...(datos.ajustes?.extras || []), { id: nuevoId(), texto }] })); }
    case "quitar-extra": return accion(() => store.guardarAjustes({ extras: (datos.ajustes?.extras || []).filter((x) => x.id !== id) }));
    case "enviar-cesta": return accion(enviarACesta);
    case "copiar": { const c = calcularCompra(); const l = c.comprar.filter((x) => !x.hecho); return compartirTexto("Lista de la compra", ["Lista de la compra", ...l.map((x) => `• ${x.nombre}${x.libre ? "" : " — " + formatoCantidad(x.cantidad, x.unidad)}`), ...c.extras.filter((x) => !x.hecho).map((x) => "• " + x.texto)].join("\n")); }
    case "agotar": return accion(agotarSeleccion);
    case "importar": return hojaImportar();
    case "imp-todas": imp.lista.forEach((x) => (x.marca = t.dataset.v === "1")); return pintarImportar();
    case "imp-cat-todas": { const c = $("#imp-cat").value; imp.lista.forEach((x) => (x.cat = c)); return pintarImportar(); }
    case "imp-guardar": return guardarImportadas();
    case "ajustes": return hojaAjustes();
    case "exportar": return exportarCopia();
    case "restaurar": return $("#f-copia").click();
    case "salir": cerrar(); return store.salir();
  }
}
document.addEventListener("click", clic);
document.addEventListener("input", (e) => {
  if (e.target.id === "q") { filtros.q = e.target.value; dibujar(); }
  else if (e.target.id === "qd") { busquedaDesp = e.target.value; dibujar(); }
});
document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.id === "f-foto" && t.files[0]) { try { window.__fotoForm = await reducirImagen(t.files[0]); $("#f-prev").innerHTML = `<img src="${window.__fotoForm}" alt="" style="width:100%;max-height:160px;object-fit:cover;border-radius:12px;margin-top:6px">`; } catch { aviso("No se pudo leer esa imagen"); } }
  else if (t.id === "f-pdf" && t.files.length) leerPDFs(t.files);
  else if (t.dataset.imp != null) { imp.lista[t.dataset.imp].marca = t.checked; pintarImportar(); }
  else if (t.dataset.impcat != null) imp.lista[t.dataset.impcat].cat = t.value;
  else if (t.id === "f-copia" && t.files[0]) restaurarCopia(t.files[0]);
  else if (t.id === "aj-com") return;
});
document.addEventListener("submit", async (e) => {
  if (e.target.id !== "f-entrar") return;
  e.preventDefault();
  const f = new FormData(e.target);
  try { await store.entrar(f.get("email"), f.get("clave")); } catch { $("#err-entrar").textContent = "Correo o contraseña incorrectos."; }
});
$("#tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) irA(b.dataset.tab); });
$("#btn-ajustes").addEventListener("click", hojaAjustes);
// el stepper de ajustes guarda al cerrar
dlg().addEventListener("close", () => {
  const c = $("#aj-com");
  if (c && Number(c.textContent) !== comensalesBase()) store.guardarAjustes({ comensales: Number(c.textContent) }).catch?.(avisarError);
});

/* ───────────── Arranque ───────────── */
suscribir((e) => { datos = e; dibujar(); });
store.iniciar((u) => { usuario = u; dibujar(); }).catch((e) => { console.error(e); usuario = null; dibujar(); });
if ("serviceWorker" in navigator && !modoPrueba) navigator.serviceWorker.register("sw.js").catch(() => {});
