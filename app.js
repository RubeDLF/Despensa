import { store, suscribir, modoPrueba, nuevoId, siFallaEscritura } from "./store.js";

/* ───────────── Datos fijos ───────────── */
// Géneros (mismas secciones que la tienda online de Mercadona)
const CATEGORIAS = [
  "Fruta y verdura", "Carne", "Marisco y pescado", "Charcutería y quesos",
  "Huevos, leche y mantequilla", "Postres y yogures", "Panadería y pastelería",
  "Cereales y galletas", "Arroz, legumbres y pasta", "Aceite, especias y salsas",
  "Conservas, caldos y cremas", "Pizzas y platos preparados", "Congelados",
  "Aperitivos", "Azúcar, caramelos y chocolate", "Cacao, café e infusiones",
  "Agua y refrescos", "Zumos", "Bodega", "Bebé", "Limpieza y hogar",
  "Cuidado del cabello", "Cuidado facial y corporal", "Fitoterapia y parafarmacia",
  "Maquillaje", "Mascotas", "Otros",
];
const ICONO = {
  "Fruta y verdura": "🥦", "Carne": "🥩", "Marisco y pescado": "🐟", "Charcutería y quesos": "🧀",
  "Huevos, leche y mantequilla": "🥛", "Postres y yogures": "🍮", "Panadería y pastelería": "🥖",
  "Cereales y galletas": "🥣", "Arroz, legumbres y pasta": "🍝", "Aceite, especias y salsas": "🫒",
  "Conservas, caldos y cremas": "🥫", "Pizzas y platos preparados": "🍕", "Congelados": "🧊",
  "Aperitivos": "🥨", "Azúcar, caramelos y chocolate": "🍫", "Cacao, café e infusiones": "☕",
  "Agua y refrescos": "💧", "Zumos": "🧃", "Bodega": "🍷", "Bebé": "🍼", "Limpieza y hogar": "🧽",
  "Cuidado del cabello": "🧴", "Cuidado facial y corporal": "🧼", "Fitoterapia y parafarmacia": "💊",
  "Maquillaje": "💄", "Mascotas": "🐾", "Otros": "📦",
};
const icono = (c) => ICONO[c] || "📦";

/* ───────────── Utilidades ───────────── */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const euros = (n) => (Number(n) || 0).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const fecha = (t) => new Date(t).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
// H14: plurales correctos ("1 producto", "2 productos")
const pl = (n, uno, varios = uno + "s") => `${n} ${n === 1 ? uno : varios}`;
// H15: formatos del catálogo con coma decimal ("0.5 kg" → "0,5 kg")
const formato = (f) => String(f || "").replace(/(\d)\.(\d)/g, "$1,$2");
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

let toastT;
function aviso(msg, ms = 2800) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("ver");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("ver"), ms);
}

/* H04: ningún fallo al guardar queda en silencio */
function mensajeError(e) {
  const c = e?.code || "";
  if (/permission-denied/.test(c)) return "⛔ No se ha podido guardar: esta cuenta no tiene permiso.";
  if (/unauthenticated/.test(c)) return "⛔ La sesión ha caducado. Sal y vuelve a entrar.";
  return `⚠️ No se ha podido guardar${c ? ` (${c})` : ""}. Inténtalo de nuevo.`;
}
function avisarError(e) { console.error(e); aviso(mensajeError(e), 6000); }
async function accion(fn) { try { await fn(); } catch (e) { avisarError(e); } }
siFallaEscritura(avisarError);

/* ───────────── Estado de la interfaz ───────────── */
let datos = { productos: {}, historial: [] };
let usuario;            // undefined = cargando, null = sin sesión
let pestaña = "casa";
let filtroCasa = "", catCasa = "";
let filtroBus = "", catBus = "";
let catalogo = null;    // { actualizado, productos: [...] }
let catalogoError = false;
let modoPedido = false; // asistente para pasar la cesta a Mercadona
let saltados = [];      // ids que se han dejado para el final
let porMid = new Map(); // id Mercadona → producto del catálogo
// H06: qué grupos ha abierto o plegado cada uno, para conservarlo al redibujar
const desplegado = new Map(); // clave → true/false
const abierto = (k, porDefecto) => (desplegado.has(k) ? desplegado.get(k) : porDefecto);

const lista = () => Object.values(datos.productos);
const enCesta = () => lista().filter((p) => p.enCesta);
const unidades = (p) => Math.max(1, Number(p.cantCesta) || 1);

/* ───────────── Acciones ───────────── */
async function marcarAgotado(id) {
  const p = datos.productos[id]; if (!p) return;
  const cant = Math.max(1, Number(p.cantidad) || 1);
  await store.guardarProducto(id, {
    agotado: true, enCesta: true, cantCesta: p.enCesta ? unidades(p) : cant,
    enCarrito: false, fechaAgotado: Date.now(), porAgotado: usuario?.nombre || "",
  });
  aviso(`⚠️ ${p.nombre} se ha acabado → añadido a la cesta (${p.enCesta ? unidades(p) : cant} ud.)`);
}

async function hayEnCasa(id) {
  const p = datos.productos[id];
  await store.guardarProducto(id, { agotado: false, enCesta: false, enCarrito: false });
  aviso(`↩️ ${p.nombre} vuelve a estar en casa`);
}

async function ponerEnCesta(id, cant) {
  const p = datos.productos[id];
  const n = cant ?? Math.max(1, Number(p.cantidad) || 1);
  await store.guardarProducto(id, { enCesta: true, cantCesta: p.enCesta ? unidades(p) + 1 : n, enCarrito: false });
  aviso(`🧺 ${p.nombre} añadido a la cesta (${p.enCesta ? unidades(p) + 1 : n} ud.)`);
}

async function quitarDeCesta(id) {
  const p = datos.productos[id];
  await store.guardarProducto(id, { enCesta: false, enCarrito: false, agotado: false });
  aviso(`🗑️ ${p.nombre} quitado de la cesta`);
}

/** Crea (o reutiliza) un producto a partir del catálogo de Mercadona */
async function desdeCatalogo(mid, destino) {
  const c = porMid.get(String(mid)); if (!c) return;
  const existente = lista().find((p) => String(p.mid) === String(mid));
  const id = existente?.id || nuevoId();
  const base = existente || {
    nombre: c.n, categoria: CATEGORIAS.includes(c.c) ? c.c : "Otros", cantidad: 1,
    precio: c.p, formato: c.f, img: c.i, url: c.u, mid: String(c.id), creado: Date.now(),
  };
  if (destino === "casa") {
    await store.guardarProducto(id, { ...base, precio: c.p, enCasa: true });
    aviso(`🏠 ${c.n} guardado en Casa (${base.categoria})`);
  } else {
    const n = existente?.enCesta ? unidades(existente) + 1 : 1;
    await store.guardarProducto(id, { ...base, precio: c.p, enCesta: true, cantCesta: n, enCarrito: false });
    aviso(`🧺 ${c.n} añadido a la cesta (${n} ud.)`);
  }
}

async function pedidoHecho() {
  const enLaCesta = enCesta();
  if (!enLaCesta.length) return;
  const marcados = enLaCesta.filter((p) => p.enCarrito);
  const pendientes = enLaCesta.length - marcados.length;
  let items = enLaCesta;
  if (marcados.length && pendientes) {
    // H11: no dar por comprado lo que no se ha pedido
    const r = await elegir(`Hay ${pendientes} sin marcar como añadido al carrito de Mercadona. ¿Qué quieres guardar en el historial?`, [
      { v: "marcados", t: marcados.length === 1 ? "Solo el marcado" : `Solo los ${marcados.length} marcados` },
      { v: "todos", t: `Todos (${enLaCesta.length})`, cls: "sec" },
      { v: "", t: "Cancelar", cls: "sec" },
    ]);
    if (!r) return;
    if (r === "marcados") items = marcados;
  } else {
    const t = enLaCesta.reduce((s, p) => s + unidades(p) * (Number(p.precio) || 0), 0);
    const ok = await confirmar(`¿Guardar esta cesta de ${pl(enLaCesta.length, "producto")} (${euros(t)}) en el historial y vaciarla?`, "✅ Sí, pedido hecho");
    if (!ok) return;
  }
  const total = items.reduce((s, p) => s + unidades(p) * (Number(p.precio) || 0), 0);
  const ahora = Date.now();
  await store.cerrarCesta(
    {
      fecha: ahora, por: usuario?.nombre || "", total: Math.round(total * 100) / 100,
      items: items.map((p) => ({ id: p.id, nombre: p.nombre, categoria: p.categoria || "Otros", cantidad: unidades(p), precio: Number(p.precio) || 0, img: p.img || "" })),
    },
    items.map((p) => [p.id, { enCesta: false, agotado: false, enCarrito: false, ultimaCompra: ahora }]),
  );
  const quedan = enLaCesta.length - items.length;
  aviso(`🎉 Cesta guardada en el historial (${euros(total)})${quedan ? `. ${quedan} siguen en la cesta` : ""}`);
  return !quedan;
}

async function repetirCesta(hid) {
  const c = datos.historial.find((h) => h.id === hid); if (!c) return;
  let n = 0;
  for (const it of c.items) {
    if (!datos.productos[it.id]) {
      await store.guardarProducto(it.id, { nombre: it.nombre, categoria: it.categoria, precio: it.precio, img: it.img, cantidad: it.cantidad, creado: Date.now() });
    }
    const p = datos.productos[it.id];
    await store.guardarProducto(it.id, { enCesta: true, enCarrito: false, cantCesta: p?.enCesta ? unidades(p) : it.cantidad });
    n++;
  }
  aviso(`🔁 ${pl(n, "producto")} añadido${n === 1 ? "" : "s"} a la cesta`);
}

/* ───────────── Diálogos ───────────── */
function abrirDialogo(d) { d.showModal(); sincronizarAtras(); }
function confirmar(texto, si = "Aceptar") {
  const d = $("#dlg");
  d.innerHTML = `<p style="margin-top:0">${esc(texto)}</p>
    <div class="acciones"><button class="btn sec" value="no">Cancelar</button><button class="btn" value="si">${esc(si)}</button></div>`;
  return new Promise((res) => {
    d.querySelectorAll("button").forEach((b) => (b.onclick = () => { d.close(); res(b.value === "si"); }));
    // Cerrado con Atrás o Esc = Cancelar. Se ignora el cierre de un diálogo anterior que llega
    // tarde (p. ej. la ficha del producto al pulsar Borrar), si este sigue abierto.
    d.onclose = () => { if (!d.open) res(false); };
    abrirDialogo(d);
  });
}
/** Diálogo con varias opciones; devuelve el valor elegido ("" si se cancela). */
function elegir(texto, opciones) {
  const d = $("#dlg");
  d.innerHTML = `<p style="margin-top:0">${esc(texto)}</p>
    <div class="acciones" style="flex-direction:column">${opciones.map((o) => `<button class="btn ${o.cls || ""}" value="${esc(o.v)}">${esc(o.t)}</button>`).join("")}</div>`;
  return new Promise((res) => {
    d.querySelectorAll("button").forEach((b) => (b.onclick = () => { d.close(); res(b.value); }));
    d.onclose = () => { if (!d.open) res(""); };
    abrirDialogo(d);
  });
}

function editar(id, plantilla = {}) {
  const p = id ? datos.productos[id] : { cantidad: 1, enCasa: true, categoria: catCasa || "Otros", ...plantilla };
  const d = $("#dlg");
  d.innerHTML = `
    <h2 style="margin-top:0">${id ? "✏️ Editar producto" : "➕ Nuevo producto"}</h2>
    <form method="dialog" id="f-prod">
      <label>Nombre</label>
      <input class="campo" name="nombre" required value="${esc(p.nombre)}" placeholder="Ej.: Leche semidesnatada">
      <label>Género</label>
      <select class="campo" name="categoria">${CATEGORIAS.map((c) => `<option ${c === p.categoria ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
      <div class="dos">
        <div><label>Cantidad a pedir</label><input class="campo" name="cantidad" type="number" min="1" inputmode="numeric" value="${esc(p.cantidad || 1)}"></div>
        <div><label>Precio unidad (€)</label><input class="campo" name="precio" type="number" min="0" step="0.01" inputmode="decimal" value="${p.precio ?? ""}" placeholder="0,00"></div>
      </div>
      ${p.mid ? `<small class="sub" style="display:block;margin:4px 0 0">${p.precioManual ? "Precio puesto a mano: no se actualiza con Mercadona. " : ""}Déjalo vacío para volver al precio de Mercadona.</small>` : ""}
      <label>Nota</label>
      <input class="campo" name="nota" value="${esc(p.nota)}" placeholder="Ej.: la sin lactosa">
      <label class="casilla"><input type="checkbox" class="check" name="enCasa" ${p.enCasa ? "checked" : ""}> Lo tenemos siempre en casa</label>
      ${id && p.enCesta ? `<button type="button" class="btn sec grande" id="b-quitar">🧺 Quitar de la cesta</button>` : ""}
      <div class="acciones">
        ${id ? `<button type="button" class="btn peligro" id="b-borrar">Borrar</button>` : ""}
        <button type="button" class="btn sec" id="b-cancelar">Cancelar</button>
        <button class="btn" value="ok">Guardar</button>
      </div>
    </form>`;
  d.onclose = null;
  abrirDialogo(d);
  $("#b-cancelar").onclick = () => d.close();
  if (id && p.enCesta) $("#b-quitar").onclick = () => accion(async () => { d.close(); await quitarDeCesta(id); });
  if (id) $("#b-borrar").onclick = () => accion(async () => {
    d.close();
    if (await confirmar(`¿Borrar "${p.nombre}" definitivamente?`, "Borrar")) {
      await store.borrarProducto(id); aviso(`🗑️ ${p.nombre} borrado`);
    }
  });
  $("#f-prod").onsubmit = (e) => accion(async () => {
    e.preventDefault();
    const f = new FormData(e.target);
    const nombre = f.get("nombre").trim(); if (!nombre) return;
    const datosF = {
      nombre, categoria: f.get("categoria"), cantidad: Math.max(1, parseInt(f.get("cantidad")) || 1),
      precio: f.get("precio") === "" ? null : Math.max(0, parseFloat(f.get("precio"))),
      nota: f.get("nota").trim(), enCasa: f.get("enCasa") === "on",
    };
    // H02: un precio cambiado a mano no lo pisa el catálogo; vacío = volver al de Mercadona
    if (p.mid) {
      const deCatalogo = porMid.get(String(p.mid));
      if (datosF.precio === null) { datosF.precioManual = false; if (deCatalogo) datosF.precio = deCatalogo.p; }
      else if (datosF.precio !== (p.precio ?? null)) datosF.precioManual = true;
    }
    const nid = id || nuevoId();
    await store.guardarProducto(nid, id ? datosF : { ...datosF, creado: Date.now() });
    d.close();
    aviso(id ? `💾 ${nombre} actualizado` : `✅ ${nombre} añadido a ${datosF.enCasa ? "Casa" : "tus productos"}`);
  });
}

/* ───────────── Vistas ───────────── */
function imagen(src, cat) {
  if (src) return `<img src="${esc(src)}" alt="" loading="lazy">`;
  return `<img alt="" src="data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><text x='20' y='28' font-size='22' text-anchor='middle'>${icono(cat)}</text></svg>`)}">`;
}

function filaProducto(p, modo) {
  const img = imagen(p.img, p.categoria);
  const precio = p.precio != null && p.precio !== "" ? euros(p.precio) : "";
  if (modo === "casa") {
    const det = [formato(p.formato), precio, p.cantidad > 1 ? `pedir ${p.cantidad}` : "", p.nota].filter(Boolean).map(esc).join(" · ");
    const etq = p.agotado ? `<span class="etq agot">AGOTADO</span>` : p.enCesta ? `<span class="etq cesta">EN CESTA</span>` : "";
    const info = p.agotado && p.porAgotado ? `<div class="det">Marcado por ${esc(p.porAgotado)}</div>` : "";
    return `<div class="fila ${p.agotado ? "agotado" : ""}">
      ${img}
      <div class="info" data-acc="editar" data-id="${p.id}"><div class="nom">${esc(p.nombre)}${etq}</div><div class="det">${det}</div>${info}</div>
      ${p.agotado
        ? `<button class="btn sec peq" data-acc="hay" data-id="${p.id}">↩ Hay</button>`
        : `<button class="btn agot" data-acc="agotado" data-id="${p.id}">Se acabó</button>`}
    </div>`;
  }
  // cesta
  const n = unidades(p);
  const sub = p.precio ? `${euros(p.precio)} × ${n} = <b>${euros(p.precio * n)}</b>` : `<i>sin precio</i>`;
  return `<div class="fila ${p.enCarrito ? "hecho" : ""}">
    <label class="marca"><input type="checkbox" class="check" data-acc="carrito" data-id="${p.id}" ${p.enCarrito ? "checked" : ""} aria-label="Ya en el carrito de Mercadona"></label>
    ${img}
    <div class="info" data-acc="editar" data-id="${p.id}">
      <div class="nom">${esc(p.nombre)}${p.agotado ? `<span class="etq agot">AGOTADO</span>` : ""}</div>
      <div class="det">${sub}${p.url ? ` · <a href="${esc(p.url)}" target="_blank" rel="noopener" data-acc="nada">Ver en Mercadona ↗</a>` : ""}</div>
    </div>
    <div class="cant">
      <button data-acc="menos" data-id="${p.id}" aria-label="Menos">−</button><span>${n}</span><button data-acc="mas" data-id="${p.id}" aria-label="Más">+</button>
    </div>
  </div>`;
}

function agrupar(items, fila, zona) {
  const g = {};
  for (const p of items) (g[p.categoria || "Otros"] ||= []).push(p);
  return Object.keys(g).sort((a, b) => CATEGORIAS.indexOf(a) - CATEGORIAS.indexOf(b)).map((c) => {
    const ps = g[c].sort((a, b) => (b.agotado - a.agotado) || a.nombre.localeCompare(b.nombre, "es"));
    const agot = ps.filter((p) => p.agotado).length;
    const k = `${zona}:${c}`;
    return `<details class="grupo" data-k="${esc(k)}" ${abierto(k, true) ? "open" : ""}><summary><span>${icono(c)} ${esc(c)}</span><span class="n">${agot ? `<span class="etq agot">${agot} agotado${agot > 1 ? "s" : ""}</span> ` : ""}${ps.length}</span></summary>${ps.map(fila).join("")}</details>`;
  }).join("");
}

function vistaCasa() {
  const todos = lista().filter((p) => p.enCasa);
  const cats = [...new Set(todos.map((p) => p.categoria || "Otros"))].sort((a, b) => CATEGORIAS.indexOf(a) - CATEGORIAS.indexOf(b));
  const nAgot = todos.filter((p) => p.agotado).length;
  return `
    <h2>🏠 En casa</h2>
    <p class="sub">${pl(todos.length, "producto")} · ${nAgot ? `<b style="color:var(--aviso)">${pl(nAgot, "agotado")}</b>` : "nada agotado 👍"} · Pulsa <b>Se acabó</b> y pasa a la cesta.</p>
    <div class="fijo">
    <div class="barra">
      ${cajaBusqueda("q-casa", "Buscar en casa por nombre…", filtroCasa)}
      <button class="btn" data-acc="nuevo">＋ Nuevo</button>
    </div>
    ${cats.length > 1 ? `<div class="chips"><button class="chip ${!catCasa ? "on" : ""}" data-acc="cat-casa" data-c="">Todo</button>${cats.map((c) => `<button class="chip ${catCasa === c ? "on" : ""}" data-acc="cat-casa" data-c="${esc(c)}">${icono(c)} ${esc(c)}</button>`).join("")}</div>` : ""}
    <div class="contador" id="contador">${contadorCasa()}</div>
    </div>
    <div id="lista">${listaCasa(todos)}</div>`;
}
// Busca por palabras del nombre, en cualquier orden, sin importar tildes ni mayúsculas
const palabras = (t) => norm(t).split(/\s+/).filter(Boolean);
function filtrarCasa(todos = lista().filter((p) => p.enCasa)) {
  const q = palabras(filtroCasa);
  return todos.filter((p) => (!catCasa || p.categoria === catCasa) && q.every((w) => norm(p.nombre).includes(w)));
}
function contadorCasa() {
  if (!filtroCasa.trim() && !catCasa) return "";
  const todos = lista().filter((p) => p.enCasa); if (!todos.length) return "";
  const n = filtrarCasa(todos).length;
  return `${n} de ${pl(todos.length, "producto")}${filtroCasa.trim() ? ` con «${esc(filtroCasa.trim())}»` : ""}${catCasa ? ` en ${esc(catCasa)}` : ""}`;
}
function cajaBusqueda(id, placeholder, valor) {
  return `<div class="caja-busq"><input class="campo" id="${id}" type="search" enterkeyhint="search" autocomplete="off" placeholder="${esc(placeholder)}" value="${esc(valor)}">
    <button class="limpiar" data-acc="limpiar" data-q="${id}" aria-label="Borrar búsqueda" ${valor ? "" : "hidden"}>✕</button></div>`;
}
function listaCasa(todos = lista().filter((p) => p.enCasa)) {
  if (!todos.length) return `<div class="vacio"><big>🏠</big>Aún no hay productos en casa.<br>Añádelos desde la pestaña <b>🔍 Mercadona</b> o con <b>＋ Nuevo</b>.</div>`;
  const vis = filtrarCasa(todos);
  return vis.length ? agrupar(vis, (p) => filaProducto(p, "casa"), "casa") : `<div class="vacio">Nada coincide con “${esc(filtroCasa)}”.</div>`;
}

function frecuentes() {
  const cuenta = new Map();
  for (const h of datos.historial) for (const it of h.items || []) cuenta.set(it.id, (cuenta.get(it.id) || 0) + 1);
  return [...cuenta.entries()]
    .filter(([id]) => datos.productos[id] && !datos.productos[id].enCesta)
    .sort((a, b) => b[1] - a[1]).slice(0, 10)
    .map(([id, n]) => ({ p: datos.productos[id], n }));
}

function vistaCesta() {
  const items = enCesta();
  const total = items.reduce((s, p) => s + unidades(p) * (Number(p.precio) || 0), 0);
  const uds = items.reduce((s, p) => s + unidades(p), 0);
  const hechos = items.filter((p) => p.enCarrito).length;
  const frec = frecuentes();
  const sinPrecio = items.filter((p) => !p.precio).length;
  return `
    <h2>🧺 Próxima compra</h2>
    <p class="sub">${pl(items.length, "producto")} · ${pl(uds, "unidad", "unidades")}${items.length ? ` · ${hechos}/${items.length} ya en el carrito de Mercadona` : ""}</p>
    ${frec.length ? `<div class="tarjeta" style="padding:10px 12px"><div style="font-weight:600;margin-bottom:8px">⭐ Lo que más compráis</div>
      <div class="chips" style="margin:0">${frec.map(({ p, n }) => `<button class="chip" data-acc="a-cesta" data-id="${p.id}">＋ ${esc(p.nombre)} <small>×${n}</small></button>`).join("")}</div></div>` : ""}
    ${items.length
      ? agrupar(items, (p) => filaProducto(p, "cesta"), "cesta") + `
        <p class="sub" style="margin-top:8px">✔️ Marca la casilla cuando lo añadas al carrito de la web de Mercadona. Pulsa el nombre para editarlo.</p>
        <div class="total"><span>Total estimado${sinPrecio ? ` <small>(${sinPrecio} sin precio)</small>` : ""}</span><b>${euros(total)}</b></div>
        ${hechos < items.length ? `<button class="btn grande" data-acc="modo-pedido" style="background:var(--turquesa)">🛒 Hacer pedido en Mercadona (${items.length - hechos} pendientes)</button>` : ""}
        <button class="btn grande ${hechos < items.length ? "sec" : ""}" data-acc="pedido">✅ Pedido hecho · guardar en historial</button>
        <button class="btn sec grande" data-acc="tab" data-t="buscar">＋ Añadir algo más desde Mercadona</button>`
      : `<div class="vacio"><big>🧺</big>La cesta está vacía.<br>Marca productos como <b>Se acabó</b> en Casa,<br>o añádelos desde <b>🔍 Mercadona</b>.</div>`}`;
}

/* Modo pedido: producto a producto, para añadirlos al carrito de Mercadona */
const urlMercadona = (p) => p.url || `https://tienda.mercadona.es/search-results?query=${encodeURIComponent(p.nombre)}`;
function pendientesPedido() {
  const orden = (p) => CATEGORIAS.indexOf(p.categoria || "Otros");
  return enCesta().filter((p) => !p.enCarrito)
    .sort((a, b) => saltados.indexOf(a.id) - saltados.indexOf(b.id) || orden(a) - orden(b) || a.nombre.localeCompare(b.nombre, "es"));
}
function vistaPedido() {
  const total = enCesta().length;
  const pend = pendientesPedido();
  const hechos = total - pend.length;
  const barra = `<div style="background:var(--borde);border-radius:99px;height:10px;margin:6px 0 14px;overflow:hidden"><div style="width:${total ? (hechos / total) * 100 : 0}%;height:100%;background:linear-gradient(90deg,var(--azul),var(--turquesa))"></div></div>`;
  const cab = `<div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">🛒 Modo pedido</h2><button class="btn sec peq" data-acc="salir-pedido">✕ Salir</button></div>
    <p class="sub" style="margin:8px 0 0">${hechos} de ${total} añadidos al carrito de Mercadona</p>${barra}`;
  if (!pend.length) return cab + `<div class="tarjeta" style="text-align:center">
      <div style="font-size:3rem">🎉</div><h2>¡Todo añadido al carrito!</h2>
      <p class="sub" style="margin:0 0 10px">Termina el pedido en la app de Mercadona y después guarda la cesta.</p>
      <button class="btn grande" data-acc="pedido">✅ Guardar la cesta en el historial</button>
      <button class="btn sec grande" data-acc="salir-pedido">Volver a la cesta</button></div>`;
  const p = pend[0];
  const n = unidades(p);
  return cab + `<div class="tarjeta" style="text-align:center">
      <div style="height:96px;display:flex;align-items:center;justify-content:center">${imagen(p.img, p.categoria).replace("<img", '<img style="width:90px;height:90px;object-fit:contain"')}</div>
      <div class="sub" style="margin:6px 0 2px">${icono(p.categoria)} ${esc(p.categoria || "Otros")}</div>
      <h2 style="font-size:1.3rem;margin:0 0 4px">${esc(p.nombre)}</h2>
      <div class="sub" style="margin:0">${esc(formato(p.formato))}${p.precio ? `${p.formato ? " · " : ""}${euros(p.precio)}/ud.` : ""}</div>
      ${p.nota ? `<div class="sub" style="margin:4px 0 0">📝 ${esc(p.nota)}</div>` : ""}
      <div style="margin:10px auto;display:inline-block;background:var(--cielo);color:var(--azul);border-radius:14px;padding:6px 22px">
        <div style="font-size:.8rem">Pedir</div><div style="font-size:2.2rem;font-weight:800;line-height:1">${n}</div><div style="font-size:.8rem">${n === 1 ? "unidad" : "unidades"}</div></div>
      <a class="btn grande" style="display:block;text-decoration:none;background:var(--turquesa)" href="${esc(urlMercadona(p))}" target="_blank" rel="noopener" data-acc="nada">${p.url ? "Abrir en Mercadona ↗" : "🔍 Buscar en Mercadona ↗"}</a>
      <button class="btn grande" data-acc="pedido-ok" data-id="${p.id}">✔ Añadido, siguiente</button>
      <div style="display:flex;gap:8px;margin-top:8px">
        <button class="btn sec" style="flex:1" data-acc="pedido-saltar" data-id="${p.id}" ${pend.length < 2 ? "disabled" : ""}>⏭ Dejar para el final</button>
        <button class="btn peligro" style="flex:1" data-acc="pedido-quitar" data-id="${p.id}">✕ No lo pido</button>
      </div></div>
    ${pend.length > 1 ? `<p class="sub">Siguiente: ${esc(pend[1].nombre)}${pend.length > 2 ? ` y ${pend.length - 2} más` : ""}</p>` : ""}`;
}

function vistaBuscar() {
  let estadoCat;
  if (catalogoError) estadoCat = `<div class="tarjeta">⚠️ Todavía no hay catálogo de Mercadona descargado. Se genera automáticamente cada semana (ver instrucciones).<br><br>Mientras tanto puedes añadir productos a mano.<br><br><button class="btn" data-acc="nuevo">＋ Añadir a mano</button></div>`;
  else if (!catalogo) estadoCat = `<p class="cargando">Cargando catálogo de Mercadona…</p>`;
  const cats = catalogo ? [...new Set(catalogo.productos.map((p) => p.c))].sort((a, b) => CATEGORIAS.indexOf(a) - CATEGORIAS.indexOf(b)) : [];
  return `
    <h2>🔍 Catálogo de Mercadona</h2>
    ${catalogo ? `<p class="sub">${catalogo.productos.length.toLocaleString("es-ES")} productos · precios del ${esc(new Date(catalogo.actualizado).toLocaleDateString("es-ES"))}${catalogo.ejemplo ? " · <b>catálogo de EJEMPLO</b>" : ""}</p>` : ""}
    ${estadoCat || `
      <div class="fijo">
      <div class="barra">${cajaBusqueda("q-bus", "Buscar por nombre: leche, tomate…", filtroBus)}</div>
      <div class="chips"><button class="chip ${!catBus ? "on" : ""}" data-acc="cat-bus" data-c="">Todo</button>${cats.map((c) => `<button class="chip ${catBus === c ? "on" : ""}" data-acc="cat-bus" data-c="${esc(c)}">${icono(c)} ${esc(c)}</button>`).join("")}</div>
      <div class="contador" id="contador">${contadorBuscar()}</div>
      </div>
      <div id="lista">${listaBuscar()}</div>`}`;
}
function filtrarBus() {
  const q = palabras(filtroBus);
  return catalogo.productos.filter((p) => (!catBus || p.c === catBus) && q.every((w) => p._n.includes(w)));
}
function contadorBuscar() {
  if (!catalogo || (!filtroBus.trim() && !catBus)) return "";
  const n = filtrarBus().length;
  return `${n.toLocaleString("es-ES")} producto${n === 1 ? "" : "s"}${filtroBus.trim() ? ` con «${esc(filtroBus.trim())}»` : ""}${catBus ? ` en ${esc(catBus)}` : ""}${n > 80 ? " · se muestran 80" : ""}`;
}
function listaBuscar() {
  if (!catalogo) return "";
  if (!filtroBus.trim() && !catBus) return `<div class="vacio"><big>🔍</big>Escribe qué buscas o elige un género.</div>`;
  const res = filtrarBus().slice(0, 80);
  if (!res.length) return `<div class="vacio">No se ha encontrado nada. <button class="btn sec peq" data-acc="nuevo-nombre">＋ Añadir “${esc(filtroBus)}” a mano</button></div>`;
  const mios = new Map(lista().filter((p) => p.mid).map((p) => [String(p.mid), p]));
  return `<div class="grupo" style="background:#fff;border-radius:14px;border:1px solid var(--borde)">${res.map((c) => {
    const m = mios.get(String(c.id));
    return `<div class="fila">
      ${imagen(c.i, c.c)}
      <div class="info"><div class="nom">${esc(c.n)}${m?.enCesta ? `<span class="etq cesta">EN CESTA</span>` : ""}</div>
        <div class="det">${esc(formato(c.f))}${c.f ? " · " : ""}<b>${euros(c.p)}</b>${m?.enCasa ? " · 🏠 ya en casa" : ""}</div></div>
      <div style="display:flex;flex-direction:column;gap:6px">
        ${m?.enCasa ? "" : `<button class="btn sec peq" data-acc="cat-a-casa" data-mid="${esc(c.id)}">🏠 Casa</button>`}
        <button class="btn peq" data-acc="cat-a-cesta" data-mid="${esc(c.id)}">🧺 Cesta</button>
      </div></div>`;
  }).join("")}</div>${res.length === 80 ? `<p class="sub" style="margin-top:8px">Se muestran los 80 primeros. Escribe más palabras para afinar.</p>` : ""}`;
}

function vistaHistorial() {
  const h = datos.historial;
  if (!h.length) return `<h2>📚 Cestas anteriores</h2><div class="vacio"><big>📚</big>Aún no hay cestas guardadas.<br>Al terminar un pedido pulsa <b>✅ Pedido hecho</b> en la Cesta.</div>`;
  // Gasto de los últimos 6 meses
  const hoy = new Date(); const meses = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1); meses.push({ y: d.getFullYear(), m: d.getMonth(), t: 0, n: 0 }); }
  for (const c of h) { const d = new Date(c.fecha); const m = meses.find((x) => x.y === d.getFullYear() && x.m === d.getMonth()); if (m) { m.t += c.total || 0; m.n++; } }
  const max = Math.max(1, ...meses.map((m) => m.t));
  const conGasto = meses.filter((m) => m.t > 0);
  const media = conGasto.length ? conGasto.reduce((s, m) => s + m.t, 0) / conGasto.length : 0;
  const esteMes = meses[5];
  return `
    <h2>📚 Gasto y cestas anteriores</h2>
    <div class="tarjeta">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">
        <div><div class="sub" style="margin:0">Este mes</div><b style="font-size:1.3rem">${euros(esteMes.t)}</b> <small class="sub">(${pl(esteMes.n, "pedido")})</small></div>
        <div style="text-align:right"><div class="sub" style="margin:0">Media mensual</div><b style="font-size:1.3rem">${euros(media)}</b></div>
      </div>
      <div class="meses">${meses.map((m) => `<div class="mes"><span class="v">${m.t ? Math.round(m.t) + "€" : ""}</span><div class="barra-m" style="height:${(m.t / max) * 85}%"></div>${MESES[m.m]}</div>`).join("")}</div>
    </div>
    ${h.map((c) => `
      <details class="grupo" data-k="h:${esc(c.id)}" ${abierto(`h:${c.id}`, false) ? "open" : ""}>
        <summary><span>🧺 ${esc(fecha(c.fecha))}<br><small class="n">${pl(c.items?.length || 0, "producto")}${c.por ? ` · ${esc(c.por)}` : ""}</small></span><b>${euros(c.total)}</b></summary>
        ${(c.items || []).map((it) => `<div class="fila"><div class="info"><div class="nom">${icono(it.categoria)} ${esc(it.nombre)}</div><div class="det">${it.cantidad} × ${euros(it.precio)}</div></div><b>${euros(it.cantidad * it.precio)}</b></div>`).join("")}
        <div class="fila" style="gap:8px">
          <button class="btn peq" style="flex:1" data-acc="repetir" data-id="${c.id}">🔁 Repetir esta cesta</button>
          <button class="btn peligro peq toque" data-acc="borrar-cesta" data-id="${c.id}" aria-label="Borrar esta cesta">🗑</button>
        </div>
      </details>`).join("")}`;
}

function vistaLogin() {
  return `<div class="login tarjeta">
    <div style="font-size:3rem">🛒</div>
    <h2>Entrar</h2>
    <p class="sub" style="margin:0 0 14px">Solo para las dos personas de casa.</p>
    <form id="f-login">
      <input class="campo" name="email" type="email" autocomplete="username" placeholder="Correo" required>
      <input class="campo" name="clave" type="password" autocomplete="current-password" placeholder="Contraseña" required>
      <p class="error" id="err"></p>
      <button class="btn grande">Entrar</button>
    </form></div>`;
}

/* ───────────── Render ───────────── */
function render() {
  const main = $("#app");
  $("#tabs").hidden = !usuario;
  $("#btn-salir").hidden = !usuario || modoPrueba;
  if (usuario === undefined) { main.innerHTML = `<p class="cargando">Cargando…</p>`; return; }
  if (!usuario) {
    main.innerHTML = vistaLogin();
    $("#f-login").onsubmit = async (e) => {
      e.preventDefault(); const f = new FormData(e.target);
      try { await store.entrar(f.get("email").trim(), f.get("clave")); }
      catch (err) {
        const c = err?.code || "";
        $("#err").textContent =
          /invalid-credential|wrong-password|user-not-found|invalid-email/.test(c) ? "Correo o contraseña incorrectos." :
          /too-many-requests/.test(c) ? "Demasiados intentos. Espera unos minutos." :
          /network/.test(c) ? "Sin conexión a internet. Inténtalo de nuevo." :
          /unauthorized-domain|operation-not-allowed/.test(c) ? "Falta configurar Firebase (" + c + ")." :
          "No se pudo entrar (" + (c || err?.message) + ").";
      }
    };
    return;
  }
  // Conservar el foco del buscador mientras llegan cambios del otro móvil
  const act = document.activeElement; const foco = act?.id; const pos = act?.selectionStart;
  const demo = modoPrueba ? `<div class="aviso-demo">🧪 Modo prueba: los datos se guardan solo en este móvil. Configura Firebase para compartir.</div>` : "";
  const vista = pestaña === "cesta" && modoPedido ? vistaPedido : { casa: vistaCasa, cesta: vistaCesta, buscar: vistaBuscar, historial: vistaHistorial }[pestaña];
  main.innerHTML = demo + vista();
  if (foco) { const el = document.getElementById(foco); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch {} } }
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === pestaña));
  const n = enCesta().length; const bd = $("#badge"); bd.hidden = !n; bd.textContent = n;
  sincronizarAtras();
}

/* ───────────── Botón Atrás (H05) ─────────────
   Mientras no se está en la pantalla inicial (Casa, sin diálogo ni modo pedido) se deja una
   entrada de más en el historial del navegador. Atrás la consume y la app retrocede un paso:
   cierra el diálogo, sale del modo pedido o vuelve a Casa. En Casa, Atrás cierra la app. */
let guardia = false;     // hay una entrada de más en el historial
let ignorarPop = false;  // el próximo "popstate" lo ha provocado la propia app
const enInicio = () => !$("#dlg").open && pestaña === "casa";
function sincronizarAtras() {
  if (!usuario) return;
  if (!enInicio() && !guardia) { history.pushState({ despensa: 1 }, ""); guardia = true; }
  else if (enInicio() && guardia) { guardia = false; ignorarPop = true; history.back(); }
}
function retroceder() {
  const d = $("#dlg");
  if (d.open) { d.close(); return; }
  if (pestaña === "cesta" && modoPedido) { modoPedido = false; arriba(); render(); return; }
  if (pestaña !== "casa") { pestaña = "casa"; arriba(); render(); }
}
addEventListener("popstate", () => {
  if (ignorarPop) { ignorarPop = false; return; }
  guardia = false;
  retroceder();
  sincronizarAtras();
});
$("#dlg").addEventListener("close", () => setTimeout(sincronizarAtras));

/* ───────────── Eventos ───────────── */
function arriba() { $("#app").scrollTop = 0; }
// En iPhone, al cerrar el teclado la página puede quedarse desplazada: se recoloca.
document.addEventListener("focusout", () => setTimeout(() => window.scrollTo(0, 0), 50));

document.addEventListener("click", (e) => accion(() => alPulsar(e)));
// H06: recordar cada grupo abierto o plegado ("toggle" no sube por el documento: se captura)
document.addEventListener("toggle", (e) => {
  const k = e.target.dataset?.k; if (k) desplegado.set(k, e.target.open);
}, true);
async function alPulsar(e) {
  const t = e.target.closest("[data-acc],[data-tab]"); if (!t) return;
  if (t.dataset.tab) { pestaña = t.dataset.tab; arriba(); render(); return; }
  const { acc, id } = t.dataset;
  const p = datos.productos[id];
  switch (acc) {
    case "nada": return;
    case "limpiar": { const q = t.dataset.q; const inp = document.getElementById(q); inp.value = ""; actualizarBusqueda(q, ""); inp.focus(); return; }
    case "tab": pestaña = t.dataset.t; arriba(); render(); return;
    case "agotado": return marcarAgotado(id);
    case "hay": return hayEnCasa(id);
    case "editar": return editar(id);
    case "nuevo": return editar(null);
    case "nuevo-nombre": return editar(null, { nombre: filtroBus });
    case "a-cesta": return ponerEnCesta(id);
    case "mas": return store.guardarProducto(id, { cantCesta: unidades(p) + 1 });
    case "menos":
      if (unidades(p) <= 1) { if (await confirmar(`¿Quitar ${p.nombre} de la cesta?`, "Quitar")) quitarDeCesta(id); return; }
      return store.guardarProducto(id, { cantCesta: unidades(p) - 1 });
    case "carrito": return store.guardarProducto(id, { enCarrito: t.checked });
    case "pedido": if (await pedidoHecho()) { modoPedido = false; render(); } return;
    case "modo-pedido": modoPedido = true; saltados = []; arriba(); render(); return;
    case "salir-pedido": modoPedido = false; render(); return;
    case "pedido-ok":
      saltados = saltados.filter((x) => x !== id);
      await store.guardarProducto(id, { enCarrito: true });
      aviso(`✔ ${p.nombre} × ${unidades(p)} añadido al carrito`); arriba(); return;
    case "pedido-saltar": saltados = [...saltados.filter((x) => x !== id), id]; render(); return;
    case "pedido-quitar":
      if (await confirmar(`¿Quitar ${p.nombre} de esta compra?`, "Quitar")) quitarDeCesta(id);
      return;
    case "repetir": return repetirCesta(id);
    case "borrar-cesta":
      if (await confirmar("¿Borrar esta cesta del historial?", "Borrar")) { await store.borrarCesta(id); aviso("🗑️ Cesta borrada"); }
      return;
    case "cat-casa": catCasa = t.dataset.c; render(); return;
    case "cat-bus": catBus = t.dataset.c; render(); return;
    case "cat-a-casa": return desdeCatalogo(t.dataset.mid, "casa");
    case "cat-a-cesta": return desdeCatalogo(t.dataset.mid, "cesta");
  }
}
function actualizarBusqueda(id, valor) {
  if (id === "q-casa") filtroCasa = valor; else filtroBus = valor;
  $("#lista").innerHTML = id === "q-casa" ? listaCasa() : listaBuscar();
  $("#contador").innerHTML = id === "q-casa" ? contadorCasa() : contadorBuscar();
  const x = document.querySelector(`[data-q="${id}"]`); if (x) x.hidden = !valor;
  arriba();
}
document.addEventListener("input", (e) => {
  if (e.target.id === "q-casa" || e.target.id === "q-bus") actualizarBusqueda(e.target.id, e.target.value);
});
$("#btn-salir").onclick = () => accion(async () => { if (await confirmar("¿Cerrar sesión en este móvil?", "Salir")) await store.salir(); });

/* ───────────── Catálogo de Mercadona ───────────── */
async function cargarCatalogo() {
  try {
    const r = await fetch("catalogo.json", { cache: "no-cache" });
    if (!r.ok) throw new Error(r.status);
    const c = await r.json();
    if (!c.productos?.length) throw new Error("vacío");
    for (const p of c.productos) p._n = norm(p.n);
    catalogo = c; porMid = new Map(c.productos.map((p) => [String(p.id), p]));
    actualizarPrecios();
  } catch (e) { console.warn("Sin catálogo", e); catalogoError = true; }
  if (pestaña === "buscar") render();
}
// Mantiene al día el precio de los productos guardados que vienen de Mercadona
let preciosHechos = false;
function actualizarPrecios() {
  if (preciosHechos || !catalogo || !usuario || !lista().length) return;
  preciosHechos = true;
  for (const p of lista()) {
    const c = p.mid && porMid.get(String(p.mid));
    if (!c) continue;
    const cambios = {};
    if (!p.precioManual && c.p !== p.precio) cambios.precio = c.p; // H02: respeta el precio puesto a mano
    if (c.f !== p.formato) cambios.formato = c.f;
    if (c.i !== p.img) cambios.img = c.i;
    if (Object.keys(cambios).length) store.guardarProducto(p.id, cambios);
  }
}

/* ───────────── Arranque ───────────── */
suscribir((d) => { datos = d; actualizarPrecios(); render(); });
store.iniciar((u) => { usuario = u; render(); }).catch((e) => {
  $("#app").innerHTML = `<div class="tarjeta">❌ No se pudo conectar: ${esc(e.message)}</div>`;
});
cargarCatalogo();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
