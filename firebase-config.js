// ─────────────────────────────────────────────────────────────
//  CONFIGURACIÓN DE FIREBASE
//  Mientras esto valga `null`, la app funciona en MODO PRUEBA:
//  guarda los datos solo en este móvil y no sincroniza.
//
//  Para activar la sincronización entre los dos móviles, pega aquí
//  el objeto que te da Firebase (Configuración del proyecto → Tus apps → Web).
//  Estos datos NO son secretos: la privacidad la dan las reglas de Firestore.
// ─────────────────────────────────────────────────────────────
export const firebaseConfig = null;

/* Ejemplo de cómo debe quedar:
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "nuestra-despensa-xxxx.firebaseapp.com",
  projectId: "nuestra-despensa-xxxx",
  storageBucket: "nuestra-despensa-xxxx.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
*/
