// ─────────────────────────────────────────────────────────────
//  CONFIGURACIÓN DE FIREBASE
//  Mientras esto valga `null`, la app funciona en MODO PRUEBA:
//  guarda los datos solo en este móvil y no sincroniza.
//
//  Para activar la sincronización entre los dos móviles, pega aquí
//  el objeto que te da Firebase (Configuración del proyecto → Tus apps → Web).
//  Estos datos NO son secretos: la privacidad la dan las reglas de Firestore.
// ─────────────────────────────────────────────────────────────
export const firebaseConfig = {
  apiKey: "AIzaSyA8dGu49E6rbMaxzPEBbe7YAA1kiK84huY",
  authDomain: "nuestra-despensa-86e2a.firebaseapp.com",
  projectId: "nuestra-despensa-86e2a",
  storageBucket: "nuestra-despensa-86e2a.firebasestorage.app",
  messagingSenderId: "769643267674",
  appId: "1:769643267674:web:3add5f71b8d35e74577a63"
};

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
