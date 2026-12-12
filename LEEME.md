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

---

# 🍽️ Nuestras Recetas (carpeta `recetas/`)

Segunda app del "ecosistema": biblioteca de recetas, menú semanal, lista de la compra y vista de Despensa. Vive en `https://TU-USUARIO.github.io/despensa/recetas/` y **comparte con Despensa el mismo Firebase, las mismas cuentas y la misma sesión** (no hay que volver a entrar). No hace falta cambiar las reglas de Firestore: ya cubren `hogar/casa/**`.

## Qué hace
- **📖 Recetas**: buscador (nombre, ingrediente, etiqueta), categorías, filtros (favoritas, tiempo, calorías, proteínas, etiqueta), ficha con cantidades que se ajustan a los comensales, nutrición por ración, compartir y copia de seguridad.
- **📅 Menú**: semana de lunes a domingo con desayuno, comida, merienda y cena. Se pueden mover, sustituir y quitar platos, cambiar raciones, copiar la semana anterior y ver el resumen nutricional.
- **🧺 Compra**: suma y unifica los ingredientes del menú, ajusta a las raciones, **resta lo que Despensa dice que hay en casa**, agrupa por sección y permite marcar lo comprado o añadir productos a mano. «Enviar a la cesta de Despensa» marca en Despensa los productos que ya existen allí (no crea duplicados).
- **🏠 Despensa**: lo que hay en casa y «¿Qué puedo cocinar?» con esos productos.

## Cómo se conecta con Despensa (y sus límites)
Despensa solo guarda si un producto está **en casa o agotado**: no guarda gramos ni caducidades. Por eso:
- Para comprobar si tienes un ingrediente se compara su nombre con los productos de Despensa. Si la pareja no es correcta, toca el producto en la lista de la compra y usa **Enlazar** o **Ya lo tengo**.
- Al pulsar **Cocinada** se anota en el historial y se ofrece marcar como agotados los productos que se hayan acabado (pasan a la cesta de Despensa).
- Recetas no modifica el código ni los datos de Despensa salvo esas dos acciones explícitas, que usan los mismos campos que usa Despensa.

## Importar las recetas de PDF
Ajustes ⚙️ → o el botón **Importar PDF** en Recetas. El archivo se elige con el selector de Archivos del iPhone y **solo se lee**: no se modifica ni se mueve. Las recetas y las fotos se guardan **únicamente en tu Firebase privado**, nunca en este repositorio público. Se muestra una pantalla de revisión antes de guardar; volver a importar el mismo libro actualiza las recetas sin duplicarlas.
Los datos nutricionales de los libros se conservan como vienen (la fibra y las recetas escritas a mano se estiman por ingredientes y se marcan como aproximadas).
