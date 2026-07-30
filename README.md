# Países, PIB y Registro de Acciones — Evaluación Final Módulo 7

## Autor/a
> ✏️ **Fernanda Aracelly Núñez Yáñez**

## URL del repositorio
> ✏️ https://github.com/LuxannaRay/paises-pib-cursor.**
## Objetivo de la aplicación
Aplicación full stack que administra información de países, su PIB (2019 y 2020) y un
registro de acciones realizadas sobre la tabla `paises` (inserciones y eliminaciones).
El backend está construido con Node.js, Express y el driver `pg` (sin ORM), usando
**`pg-cursor`** para leer la lista de países en bloques desde la base de datos, y
transacciones (`BEGIN`/`COMMIT`/`ROLLBACK`) para que las operaciones de creación y
eliminación —que afectan varias tablas a la vez— se confirmen o reviertan todas juntas.

---

## Estructura del proyecto

```
proyecto-paises-cursor/
├── backend/
│   ├── server.js        -> rutas GET (cursor), POST y DELETE (transaccionales)
│   ├── db.js              -> pool de conexión pg
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── index.html         -> lista paginada + formularios agregar/eliminar
│   ├── css/style.css
│   └── js/
│       ├── config.js
│       └── app.js
└── sql/
    └── schema.sql         -> script provisto por la actividad (tablas + datos)
```

> Nota: el script `sql/schema.sql` es el mismo que se entregó en la actividad
> (`complemento evaluacion final módulo 7 JS.sql`); solo se corrigió la
> codificación de caracteres para que "España" se vea correctamente en vez de
> aparecer con símbolos corruptos.

---

## PARTE A — Crear la base de datos

1. Abre **pgAdmin**, conéctate a tu servidor local de PostgreSQL.
2. Crea una base de datos nueva llamada `paises_db` (clic derecho en
   "Databases" → Create → Database).
3. Abre el **Query Tool** sobre esa base de datos.
4. Abre `sql/schema.sql` de este proyecto, copia todo su contenido y pégalo
   en el Query Tool.
5. Ejecuta el script (▶ o F5). Esto crea las 3 tablas del diagrama
   (`paises`, `paises_pib`, `paises_data_web`) con sus datos de prueba.

---

## PARTE B — Configurar y correr el backend (Windows)

1. Abre **PowerShell** y entra a la carpeta del backend (recuerda escribir
   `cd` antes de la ruta):
   ```powershell
   cd "ruta\donde\descomprimiste\proyecto-paises-cursor\backend"
   ```
2. Instala las dependencias:
   ```powershell
   npm install
   ```
3. Copia el archivo de ejemplo y renómbralo a `.env`:
   ```powershell
   copy .env.example .env
   ```
4. Abre `.env` con el Bloc de notas y completa tus datos reales:
   ```
   PORT=3000
   DB_NAME=paises_db
   DB_USER=postgres
   DB_PASSWORD=tu_password_real
   DB_HOST=localhost
   DB_PORT=5432
   ```
5. Levanta el servidor:
   ```powershell
   npm start
   ```
6. Debe aparecer:
   ```
   Servidor escuchando en http://localhost:3000
   ```
7. Prueba en el navegador: `http://localhost:3000/paises?limit=5` → debe
   devolver un JSON con `ok: true`, 5 países y un `sessionId`.

> Si PowerShell bloquea la ejecución de scripts npm, corre una vez:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` y confirma con "S".

---

## PARTE C — Correr el frontend

1. Ve a la carpeta `frontend/`.
2. Doble clic en `index.html` para abrirlo en el navegador.
3. El backend ya tiene `cors` habilitado, así que funciona directo.

---

## PARTE D — Probar la aplicación

### Listar países (cursor en bloques)
1. Elige 5, 10 o 20 en "Registros a ver".
2. Presiona **"Ver lista"** → carga el primer bloque desde el backend
   (abre un cursor nuevo en el servidor).
3. Presiona **"Siguiente ▶"** para seguir leyendo el próximo bloque del
   mismo cursor, sin repetir países. Cuando ya no queden más, el botón se
   deshabilita y aparece "No hay más países para mostrar."

### Agregar país
1. Completa el formulario "Agregar país" (nombre, continente, población,
   PIB 2019, PIB 2020).
2. Al enviar, el backend inserta en `paises`, `paises_pib` y
   `paises_data_web` (acción = 1) dentro de una misma transacción. Si el
   país ya existe, verás un mensaje de error y no se inserta nada.

### Eliminar país
1. Escribe el nombre exacto de un país existente y presiona "Eliminar
   país".
2. El backend borra de `paises_pib` y `paises` e inserta en
   `paises_data_web` (acción = 0), todo en una transacción.
3. **Detalle importante:** los países que vienen precargados en el script
   (`Luxemburgo`, `Suiza`, `Noruega`, `Estados Unidos`, `Holanda`,
   `Finlandia`) ya tienen una fila en `paises_data_web` con acción = 1.
   Como esa tabla tiene `nombre_pais` como llave primaria, intentar
   eliminar uno de esos países fallará (no se puede insertar dos veces la
   misma llave primaria) y verás el mensaje de error correspondiente, sin
   que el país se borre — es un buen caso para probar que el `ROLLBACK`
   funciona. Para probar una eliminación exitosa, primero agrega un país
   nuevo y luego elimínalo.

---

## Resumen de endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/paises?limit=&sessionId=` | Lista países en bloques (pg-cursor) |
| POST | `/paises` | Agrega un país (transacción) |
| DELETE | `/paises/:nombre` | Elimina un país (transacción) |

**Body esperado para POST /paises:**
```json
{
  "nombre": "Portugal",
  "continente": "Europa",
  "poblacion": 10300000,
  "pib_2019": 23440,
  "pib_2020": 21610
}
```

---

## Publicar en GitHub (para la entrega)

1. Entra a [github.com](https://github.com) con tu cuenta.
2. Crea un repositorio nuevo, **público**.
3. Sube todas las carpetas (`backend/`, `frontend/`, `sql/`, `README.md`)
   usando "uploading an existing file" desde la interfaz web.
4. **No subas tu `.env` real** (con tu password), solo `.env.example`.
5. Completa arriba en este mismo README los campos **Autor/a** y **URL del
   repositorio** antes de subirlo (o edítalos directamente en GitHub
   después de subir).
