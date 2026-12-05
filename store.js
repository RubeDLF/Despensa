// Capa de datos: Firebase (sincronizado entre los dos móviles) o local (modo prueba).
import { firebaseConfig } from "./firebase-config.js";

const SDK = "https://www.gstatic.com/firebasejs/11.0.2";
const HOGAR = "hogar/casa"; // todos los datos cuelgan de este documento

export const modoPrueba = !firebaseConfig;

let listeners = [];
let estado = { productos: {}, historial: [] };
const emitir = () => listeners.forEach((fn) => fn(estado));

export function suscribir(fn) { listeners.push(fn); fn(estado); }

// H04: a quien avisar si una escritura falla después (p. ej. el servidor la rechaza)
let alFallarEscritura = (e) => console.error(e);
export function siFallaEscritura(fn) { alFallarEscritura = fn; }

export const nuevoId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ───────────── MODO PRUEBA (localStorage) ───────────── */
function crearLocal() {
  const KEY = "despensa-demo";
  const cargar = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || { productos: {}, historial: [] }; }
    catch { return { productos: {}, historial: [] }; }
  };
  const guardar = () => { localStorage.setItem(KEY, JSON.stringify(estado)); emitir(); };
  return {
    async iniciar(onUsuario) { estado = cargar(); onUsuario({ nombre: "Yo" }); emitir(); },
    async entrar() {}, async salir() {},
    async guardarProducto(id, datos) { estado.productos[id] = { ...(estado.productos[id] || {}), ...datos, id }; guardar(); },
    async borrarProducto(id) { delete estado.productos[id]; guardar(); },
    async cerrarCesta(cesta, cambios) {
      estado.historial.unshift({ ...cesta, id: nuevoId() });
      for (const [id, d] of cambios) estado.productos[id] = { ...estado.productos[id], ...d };
      guardar();
    },
    async borrarCesta(id) { estado.historial = estado.historial.filter((c) => c.id !== id); guardar(); },
  };
}

/* ───────────── FIREBASE ───────────── */
// Si las reglas no dejan leer (correo que no está en la lista), se avisa en pantalla.
function errorDatos(e) {
  console.error(e);
  const t = document.getElementById("toast");
  if (t) {
    t.textContent = e?.code === "permission-denied"
      ? "⛔ Esta cuenta no tiene permiso. Revisa los correos en las reglas de Firestore."
      : "⚠️ Error al leer los datos: " + (e?.code || e?.message);
    t.classList.add("ver"); setTimeout(() => t.classList.remove("ver"), 8000);
  }
}

function crearFirebase() {
  let fs, auth, db;
  // H03: no se espera a la confirmación del servidor. Firestore aplica el cambio al momento
  // en el móvil (también sin cobertura) y lo sube cuando hay conexión; si falla, se avisa.
  const escribir = (promesa) => { promesa.catch((e) => alFallarEscritura(e)); };
  return {
    async iniciar(onUsuario) {
      const [{ initializeApp }, a, f] = await Promise.all([
        import(`${SDK}/firebase-app.js`),
        import(`${SDK}/firebase-auth.js`),
        import(`${SDK}/firebase-firestore.js`),
      ]);
      fs = f; auth = a;
      const app = initializeApp(firebaseConfig);
      db = f.initializeFirestore(app, {
        // Caché local: la app funciona sin cobertura y se sincroniza después.
        localCache: f.persistentLocalCache({ tabManager: f.persistentMultipleTabManager() }),
      });
      const au = a.getAuth(app);
      await a.setPersistence(au, a.browserLocalPersistence);
      let unsub = [];
      a.onAuthStateChanged(au, (user) => {
        unsub.forEach((u) => u()); unsub = [];
        if (!user) { estado = { productos: {}, historial: [] }; onUsuario(null); return; }
        onUsuario({ nombre: user.displayName || user.email.split("@")[0] });
        unsub.push(f.onSnapshot(f.collection(db, HOGAR, "productos"), (snap) => {
          const p = {}; snap.forEach((d) => (p[d.id] = { ...d.data(), id: d.id }));
          estado = { ...estado, productos: p }; emitir();
        }, errorDatos));
        unsub.push(f.onSnapshot(
          f.query(f.collection(db, HOGAR, "historial"), f.orderBy("fecha", "desc"), f.limit(100)),
          (snap) => { estado = { ...estado, historial: snap.docs.map((d) => ({ ...d.data(), id: d.id })) }; emitir(); },
          errorDatos));
      });
      this._auth = au;
    },
    async entrar(email, clave) { await auth.signInWithEmailAndPassword(this._auth, email, clave); },
    async salir() { await auth.signOut(this._auth); },
    async guardarProducto(id, datos) {
      escribir(fs.setDoc(fs.doc(db, HOGAR, "productos", id), { ...datos, id }, { merge: true }));
    },
    async borrarProducto(id) { escribir(fs.deleteDoc(fs.doc(db, HOGAR, "productos", id))); },
    async cerrarCesta(cesta, cambios) {
      const b = fs.writeBatch(db);
      b.set(fs.doc(db, HOGAR, "historial", nuevoId()), cesta);
      for (const [id, d] of cambios) b.set(fs.doc(db, HOGAR, "productos", id), d, { merge: true });
      escribir(b.commit());
    },
    async borrarCesta(id) { escribir(fs.deleteDoc(fs.doc(db, HOGAR, "historial", id))); },
  };
}

export const store = modoPrueba ? crearLocal() : crearFirebase();
