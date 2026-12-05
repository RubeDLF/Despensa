# 🛒 Nuestra Despensa

App de la compra para dos personas: se marcan los productos agotados en casa, pasan a la cesta y luego se hace el pedido en la web de Mercadona. Es gratis, privada y funciona en Android y iPhone.

## Qué hace
- **🏠 Casa**: tus productos habituales, ordenados por género. Al pulsar **Se acabó**, el producto pasa a la cesta con la cantidad habitual.
- **🧺 Cesta**: la próxima compra, con cantidades (+/−), precio y total estimado. Tiene una casilla para marcar lo que ya está en el carrito de la web de Mercadona y la sección **⭐ Lo que más compráis**.
- **🔍 Mercadona**: busca en el catálogo de Mercadona y añade productos a Casa o a la Cesta.
- **📚 Historial**: las cestas anteriores, el gasto del mes y la media mensual. Cualquier cesta se puede **repetir**.
- Cada vez que añades algo aparece un mensaje en pantalla.
- Funciona sin cobertura y se sincroniza al recuperarla.

## Puesta en marcha (unos 20 minutos, todo gratis)

### 1. Base de datos privada (Firebase, plan gratuito Spark)
1. Entra en https://console.firebase.google.com y pulsa **Crear proyecto**. Llámalo, por ejemplo, `nuestra-despensa` y desactiva Analytics.
2. En **Authentication → Sign-in method**, activa **Correo electrónico/contraseña**.
3. En **Authentication → Users → Añadir usuario**, crea las **dos cuentas**: la tuya y la de la otra persona.
4. En **Firestore Database → Crear base de datos**, elige la región `eur3 (Europa)` y el **modo de producción**.
5. En **Firestore → Reglas**, pega el contenido de `firestore.rules` y **cambia los dos correos por los vuestros**. Pulsa Publicar.
   Con estas reglas, nadie más que esas dos cuentas puede ver ni tocar los datos.
6. Ve a ⚙️ **Configuración del proyecto → Tus apps → Web (</>)**, registra la app y copia el objeto `firebaseConfig` en el archivo `firebase-config.js`.

### 2. Alojamiento gratuito (GitHub Pages)
1. Crea una cuenta en https://github.com y un repositorio nuevo (por ejemplo, `despensa`).
2. Sube todos los archivos de esta carpeta.
3. En **Settings → Pages**, elige *Deploy from a branch*, la rama `main` y la carpeta `/ (root)`.
4. La app quedará en `https://TU-USUARIO.github.io/despensa/`.

> El repositorio gratuito es público: se puede ver el código, pero **no vuestros datos**, que están protegidos por el usuario, la contraseña y las reglas de Firestore.

### 3. Catálogo de Mercadona (automático cada lunes)
- El archivo `catalogo.json` que viene incluido es solo de **EJEMPLO** (14 productos).
- En GitHub, ve a **Actions → Actualizar catálogo de Mercadona → Run workflow** para descargar el catálogo real. Después se actualiza solo cada lunes.
- El almacén configurado es `bcn1` (zona de Barcelona, que incluye Viladecans). Para cambiarlo, ve a **Settings → Secrets and variables → Actions → Variables** y crea `MERCADONA_ALMACEN` con otro valor.
- ⚠️ Mercadona no tiene una API oficial. Si cambian su web, la actualización puede fallar, pero la app sigue funcionando con el último catálogo descargado y siempre se pueden añadir productos a mano.

### 4. Instalar en los móviles
- **Android (Chrome)**: abre la dirección de la app, entra en el menú ⋮ y pulsa **Instalar aplicación** (o *Añadir a pantalla de inicio*).
- **iPhone (Safari)**: abre la dirección de la app, pulsa el botón Compartir ⬆️ y elige **Añadir a pantalla de inicio**.
- Cada persona entra con su correo y su contraseña. La sesión se queda guardada.

## Coste
0 €. El plan Spark de Firebase permite 50.000 lecturas y 20.000 escrituras al día, muy por encima de lo que gastan dos personas. GitHub Pages y GitHub Actions son gratis.
