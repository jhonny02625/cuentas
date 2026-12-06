# Cuentas del Negocio

**Dirección de la app:** https://jhonny02625.github.io/cuentas/

App para el celular que sirve para anotar las **ventas** (efectivo o Nequi), los **gastos** y ver si el negocio está dejando **ganancia** o **pérdida**.

- Gratis: no usa servidores de pago, ni cuentas, ni suscripciones.
- Funciona **sin internet** después de abrirla la primera vez.
- Los datos se guardan **solo en el celular** donde se usa.

---

## Cómo se usa (para el día a día)

### 🛒 Vender
1. Toca los productos que vendiste (2 tintos = tocar 2 veces el tinto).
2. Abajo aparece el total. Toca **💵 Efectivo** o **📱 Nequi** según cómo te pagaron.
3. Si te equivocaste, toca **Deshacer** en el mensaje que sale arriba, o el **−** al lado del producto antes de cobrar.
4. Para algo que no está en la lista (o un precio distinto), usa **✏️ Otro valor**.

### 💸 Gastos
Cada vez que pagues algo del negocio: escoge en qué (mercancía, café, vasos, gas, transporte…), escribe cuánto (o usa los botones +$1.000, +$5.000…), cómo pagaste y toca **Guardar gasto**.

> Importante: anotar **todos** los gastos, también los pequeños (pasajes, vasos, azúcar). Si no, la app muestra más ganancia de la real.

### 📅 Mi día
- Cuánto vendiste (efectivo y Nequi por separado), cuánto gastaste y si el día dio ganancia o pérdida.
- **Cuadre de caja:** escribe con cuánto sencillo (base) saliste y la app te dice cuánto efectivo deberías tener al final del día. Lo de Nequi se compara con la app de Nequi.
- Lista de todo lo anotado; con 🗑️ se borra algo mal anotado.

### 📊 Informe
Resumen de los últimos 7 días, este mes, el mes pasado o cualquier mes: total vendido, total gastado, **ganancia del periodo**, promedio por día, gráfica de cada día, en qué se fue la plata y qué productos se venden más.

> Un día en que se compra mercancía puede salir en pérdida, porque esa mercancía se vende en varios días. **Lo que dice si el negocio sirve es el resultado del mes.**

### ⚙️ Ajustes
- Cambiar nombres, precios y dibujos de los productos, agregar productos nuevos (ej. "Cajetilla", "Chicle") o quitarlos.
- **"A mí me cuesta"** (opcional): lo que cuesta cada unidad. Con eso el informe muestra cuánto deja cada producto.
- **Copia de seguridad:** guarda un archivo con todas las cuentas. Recomendado **una vez por semana**, enviándolo por WhatsApp (a uno mismo o al esposo) o a Drive. Con **Recuperar desde una copia** se cargan las cuentas en un celular nuevo.
- **Exportar para Excel:** archivo `.csv` con todos los movimientos.

---

## Cómo ponerla en el celular (una sola vez)

La app necesita estar publicada en una dirección web (gratis) para poder instalarla en el celular.

### Opción A — GitHub Pages (gratis, recomendada)
1. Crear una cuenta gratis en https://github.com.
2. Crear un repositorio nuevo **público** (ej. `cuentas`).
3. En el repositorio: **Add file → Upload files** y subir **todo el contenido** de esta carpeta (`index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest` y la carpeta `icons`).
4. **Settings → Pages →** en *Branch* escoger `main` y `/ (root)` → **Save**.
5. En 1–2 minutos queda en `https://TU-USUARIO.github.io/cuentas/`.

El repositorio público solo tiene el programa, **no las cuentas**: los datos de ventas y gastos nunca salen del celular.

### Opción B — Netlify Drop
Entrar a https://app.netlify.com/drop, crear una cuenta gratis y arrastrar la carpeta `cuentas-negocio`. Da una dirección tipo `https://algo.netlify.app`.

### Instalar en el celular de ella
1. Abrir la dirección en **Chrome** (Android) o **Safari** (iPhone).
2. Android: menú **⋮ → Agregar a la pantalla principal / Instalar app**.
   iPhone: botón **Compartir → Agregar a inicio**.
3. Queda un ícono café con el signo **$**. Desde ahí se abre como una app normal, sin internet.

---

## Cosas a tener en cuenta
- **No borrar los datos de Chrome** ("Borrar datos de navegación → Cookies y datos de sitios") en ese celular, porque ahí están las cuentas. Por eso es importante la copia semanal.
- Las cuentas son de **un solo celular**. Si los dos quieren anotar, hay que usar uno solo para el negocio.
- Para cambiar la app más adelante: modificar los archivos, subir el número de versión en `sw.js` (`cuentas-negocio-v1` → `v2`) y volver a subirlos. El celular toma la nueva versión la segunda vez que se abra con internet.

## Probarla en este computador
```powershell
python -m http.server 8123 --directory cuentas-negocio
```
y abrir http://localhost:8123
