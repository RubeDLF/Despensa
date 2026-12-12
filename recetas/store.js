// Capa de datos de Recetas. Usa el MISMO Firebase que Despensa (mismas cuentas y misma sesión):
//   hogar/casa/productos   → los alimentos de Despensa (aquí solo se leen; se escribe únicamente al pulsar acciones explícitas)
//   hogar/casa/recetas     → recetas (nuevas colecciones: no tocan nada de Despensa)
//   hogar/casa/menus       → un documento por semana ("2026-W50")
//   hogar/casa/cocinadas   → historial de recetas preparadas
//   hogar/casa/ajustes/recetas → comensales, compra marcada, enlaces ingrediente→producto
import { firebaseConfig } from "../firebase-config.js";

const SDK = "https://www.gstatic.com/firebasejs/11.0.2";
const HOGAR = "hogar/casa";
export const modoPrueba = !firebaseConfig;

const vacio = () => ({ productos: {}, recetas: {}, menus: {}, cocinadas: [], ajustes: {} });
let estado = vacio();
let listeners = [];
const emitir = () => listeners.forEach((fn) => fn(estado));
export function suscribir(fn) { listeners.push(fn); fn(estado); }

let alFallar = (e) => console.error(e);
export function siFallaEscritura(fn) { alFallar = fn; }
export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ───────────── MODO PRUEBA (localStorage) ───────────── */
function crearLocal() {
  const KEY = "recetas-demo", KEY_DESPENSA = "despensa-demo"; // Despensa en modo prueba usa esta clave
  const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) || def; } catch { return def; } };
  const cargar = () => {
    const r = leer(KEY, { recetas: {}, menus: {}, cocinadas: [], ajustes: {} });
    return { ...vacio(), ...r, productos: leer(KEY_DESPENSA, { productos: {} }).productos || {} };
  };
  const guardar = () => {
    const { productos, ...propios } = estado;
    localStorage.setItem(KEY, JSON.stringify(propios));
    const d = leer(KEY_DESPENSA, { productos: {}, historial: [] }); d.productos = productos;
    localStorage.setItem(KEY_DESPENSA, JSON.stringify(d));
    emitir();
  };
  return {
    async iniciar(onUsuario) { estado = cargar(); onUsuario({ nombre: "Yo" }); emitir(); },
    async entrar() {}, async salir() {},
    async guardarReceta(id, d) { estado.recetas[id] = { ...(estado.recetas[id] || {}), ...d, id }; guardar(); },
    async guardarRecetas(lista) { for (const [id, d] of lista) estado.recetas[id] = { ...(estado.recetas[id] || {}), ...d, id }; guardar(); },
    async borrarReceta(id) { delete estado.recetas[id]; guardar(); },
    async guardarMenu(semana, d) { estado.menus[semana] = { ...(estado.menus[semana] || {}), ...d, id: semana }; guardar(); },
    async anadirCocinada(c) { estado.cocinadas.unshift({ ...c, id: nuevoId() }); guardar(); },
    async borrarCocinada(id) { estado.cocinadas = estado.cocinadas.filter((c) => c.id !== id); guardar(); },
    async guardarAjustes(d) { estado.ajustes = { ...estado.ajustes, ...d }; guardar(); },
    async guardarProducto(id, d) { estado.productos[id] = { ...(estado.productos[id] || {}), ...d, id }; guardar(); },
    async restaurar(copia) {
      estado = { ...estado, recetas: copia.recetas || {}, menus: copia.menus || {}, cocinadas: copia.cocinadas || [], ajustes: copia.ajustes || {} }; guardar();
    },
  };
}

/* ───────────── FIREBASE ───────────── */
function errorDatos(e) {
  console.error(e);
  const t = document.getElementById("toast");
  if (t) {
    t.textContent = e?.code === "permission-denied" ? "⛔ Esta cuenta no tiene permiso." : "⚠️ Error al leer los datos: " + (e?.code || e?.message);
    t.classList.add("ver"); setTimeout(() => t.classList.remove("ver"), 8000);
  }
}

function crearFirebase() {
  let fs, auth, db;
  const escribir = (p) => { p.catch((e) => alFallar(e)); };
  const ref = (...ruta) => fs.doc(db, HOGAR, ...ruta);
  const lotes = async (ops) => {          // lotes pequeños: las fotos pesan y Firestore limita cada lote
    for (let i = 0; i < ops.length; i += 15) {
      const b = fs.writeBatch(db);
      ops.slice(i, i + 15).forEach((o) => o(b));
      // sin conexión, el lote queda en la caché local y se sube después: no se espera más de 8 s
      await Promise.race([b.commit().catch((e) => alFallar(e)), new Promise((r) => setTimeout(r, 8000))]);
    }
  };
  return {
    async iniciar(onUsuario) {
      const [{ initializeApp, getApps, getApp }, a, f] = await Promise.all([
        import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-firestore.js`),
      ]);
      fs = f; auth = a;
      const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
      db = f.initializeFirestore(app, { localCache: f.persistentLocalCache({ tabManager: f.persistentMultipleTabManager() }) });
      const au = a.getAuth(app);
      await a.setPersistence(au, a.browserLocalPersistence);
      let unsub = [];
      const col = (nombre, clave, extra) => unsub.push(f.onSnapshot(f.collection(db, HOGAR, nombre), (snap) => {
        if (extra) { estado = { ...estado, [clave]: extra(snap) }; }
        else { const o = {}; snap.forEach((d) => (o[d.id] = { ...d.data(), id: d.id })); estado = { ...estado, [clave]: o }; }
        emitir();
      }, errorDatos));
      a.onAuthStateChanged(au, (user) => {
        unsub.forEach((u) => u()); unsub = [];
        if (!user) { estado = vacio(); onUsuario(null); return; }
        onUsuario({ nombre: user.displayName || user.email.split("@")[0] });
        col("productos", "productos"); col("recetas", "recetas"); col("menus", "menus");
        col("cocinadas", "cocinadas", (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id })).sort((x, y) => (y.fecha || 0) - (x.fecha || 0)).slice(0, 300));
        unsub.push(f.onSnapshot(ref("ajustes", "recetas"), (d) => { estado = { ...estado, ajustes: d.exists() ? d.data() : {} }; emitir(); }, errorDatos));
      });
      this._auth = au;
    },
    async entrar(email, clave) { await auth.signInWithEmailAndPassword(this._auth, email, clave); },
    async salir() { await auth.signOut(this._auth); },
    async guardarReceta(id, d) { escribir(fs.setDoc(ref("recetas", id), { ...d, id }, { merge: true })); },
    async guardarRecetas(lista) { await lotes(lista.map(([id, d]) => (b) => b.set(ref("recetas", id), { ...d, id }, { merge: true }))); },
    async borrarReceta(id) { escribir(fs.deleteDoc(ref("recetas", id))); },
    async guardarMenu(semana, d) { escribir(fs.setDoc(ref("menus", semana), { ...d, id: semana }, { merge: true })); },
    async anadirCocinada(c) { escribir(fs.setDoc(ref("cocinadas", nuevoId()), c)); },
    async borrarCocinada(id) { escribir(fs.deleteDoc(ref("cocinadas", id))); },
    async guardarAjustes(d) { escribir(fs.setDoc(ref("ajustes", "recetas"), d, { merge: true })); },
    // Despensa: mismas escrituras que hace su propia app (merge de campos sueltos, nunca se sobrescribe el producto entero)
    async guardarProducto(id, d) { escribir(fs.setDoc(ref("productos", id), { ...d, id }, { merge: true })); },
    async restaurar(copia) {
      const ops = [];
      for (const [id, r] of Object.entries(copia.recetas || {})) ops.push((b) => b.set(ref("recetas", id), r));
      for (const [id, m] of Object.entries(copia.menus || {})) ops.push((b) => b.set(ref("menus", id), m));
      for (const c of copia.cocinadas || []) ops.push((b) => b.set(ref("cocinadas", c.id || nuevoId()), c));
      if (copia.ajustes) ops.push((b) => b.set(ref("ajustes", "recetas"), copia.ajustes));
      await lotes(ops);
    },
  };
}

export const store = modoPrueba ? crearLocal() : crearFirebase();
