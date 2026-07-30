import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import Cursor from 'pg-cursor';
import { randomUUID } from 'crypto';
import pool from './db.js';

const app = express();
app.use(cors());
app.use(express.json());

// ============================================================
// Manejo de sesiones de cursor (lectura en bloques)
// Cada sesión guarda el cliente de pg y el cursor abiertos
// mientras el usuario sigue pidiendo "más" resultados.
// ============================================================
const sesiones = new Map();

function leerCursor(cursor, cantidad) {
  return new Promise((resolve, reject) => {
    cursor.read(cantidad, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

async function cerrarSesion(sessionId) {
  const sesion = sesiones.get(sessionId);
  if (!sesion) return;
  await new Promise((resolve) => sesion.cursor.close(() => resolve()));
  sesion.client.release();
  sesiones.delete(sessionId);
}

// ============================================================
// GET /paises -> lista países en bloques usando pg-cursor
// Query params:
//   limit      -> tamaño del bloque (5, 10 o 20)
//   sessionId  -> id de la sesión de cursor ya abierta (opcional)
// Si no se envía sessionId (o no existe), se abre un cursor nuevo
// desde el principio. Si se envía uno válido, se sigue leyendo
// desde donde quedó.
// ============================================================
app.get('/paises', async (req, res) => {
  const limit = parseInt(req.query.limit, 10) || 10;
  let sessionId = req.query.sessionId;

  try {
    let sesion = sessionId ? sesiones.get(sessionId) : null;

    if (!sesion) {
      const client = await pool.connect();
      const texto = `
        SELECT p.nombre, p.continente, p.poblacion, pp.pib_2019, pp.pib_2020
        FROM paises p
        LEFT JOIN paises_pib pp ON pp.nombre = p.nombre
        ORDER BY p.nombre ASC
      `;
      const cursor = client.query(new Cursor(texto));
      sessionId = randomUUID();
      sesion = { client, cursor };
      sesiones.set(sessionId, sesion);
    }

    const filas = await leerCursor(sesion.cursor, limit);
    const hayMas = filas.length === limit;

    if (!hayMas) {
      await cerrarSesion(sessionId);
    }

    res.status(200).json({
      ok: true,
      sessionId: hayMas ? sessionId : null,
      data: filas,
      hayMas
    });
  } catch (error) {
    console.error(error);
    if (sessionId) await cerrarSesion(sessionId).catch(() => {});
    res.status(500).json({ ok: false, mensaje: 'Error al obtener la lista de países' });
  }
});

// ============================================================
// POST /paises -> agrega un país a "paises" y "paises_pib",
// y luego intenta registrar la acción en "paises_data_web"
// (accion = 1). Todo dentro de una misma transacción.
// Body: { nombre, continente, poblacion, pib_2019, pib_2020 }
// ============================================================
app.post('/paises', async (req, res) => {
  const { nombre, continente, poblacion, pib_2019, pib_2020 } = req.body;

  if (!nombre || !continente || poblacion == null || pib_2019 == null || pib_2020 == null) {
    return res.status(400).json({
      ok: false,
      mensaje: 'Debe indicar nombre, continente, poblacion, pib_2019 y pib_2020'
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query({
      text: 'INSERT INTO paises (nombre, continente, poblacion) VALUES ($1, $2, $3)',
      values: [nombre, continente, poblacion]
    });

    await client.query({
      text: 'INSERT INTO paises_pib (nombre, pib_2019, pib_2020) VALUES ($1, $2, $3)',
      values: [nombre, pib_2019, pib_2020]
    });

    // Registro de la acción (accion = 1 -> inserción). Si esto falla,
    // se revierte también la inserción del país (transacción completa).
    await client.query({
      text: 'INSERT INTO paises_data_web (nombre_pais, accion) VALUES ($1, 1)',
      values: [nombre]
    });

    await client.query('COMMIT');

    res.status(201).json({
      ok: true,
      mensaje: 'País agregado correctamente',
      data: { nombre, continente, poblacion, pib_2019, pib_2020 }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(error);

    if (error.code === '23505') {
      return res.status(409).json({ ok: false, mensaje: `El país "${nombre}" ya existe` });
    }

    res.status(500).json({ ok: false, mensaje: 'Error al agregar el país, se revirtió la operación' });
  } finally {
    client.release();
  }
});

// ============================================================
// DELETE /paises/:nombre -> elimina un país de "paises" y
// "paises_pib", y luego intenta registrar la acción en
// "paises_data_web" (accion = 0). Todo en una transacción.
// ============================================================
app.delete('/paises/:nombre', async (req, res) => {
  const { nombre } = req.params;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Se borra primero paises_pib por la llave foránea hacia paises
    await client.query({
      text: 'DELETE FROM paises_pib WHERE nombre = $1',
      values: [nombre]
    });

    const resultadoDelete = await client.query({
      text: 'DELETE FROM paises WHERE nombre = $1',
      values: [nombre]
    });

    if (resultadoDelete.rowCount === 0) {
      throw { codigo: 404, mensaje: `No existe un país llamado "${nombre}"` };
    }

    // Registro de la acción (accion = 0 -> eliminación)
    await client.query({
      text: 'INSERT INTO paises_data_web (nombre_pais, accion) VALUES ($1, 0)',
      values: [nombre]
    });

    await client.query('COMMIT');

    res.status(200).json({ ok: true, mensaje: `País "${nombre}" eliminado correctamente` });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(error);

    if (error.code === '23505') {
      return res.status(409).json({
        ok: false,
        mensaje: `Ya existe un registro de acciones para "${nombre}" en paises_data_web; no se pudo completar la eliminación`
      });
    }

    const codigo = error.codigo || 500;
    const mensaje = error.mensaje || 'Error al eliminar el país, se revirtió la operación';
    res.status(codigo).json({ ok: false, mensaje });
  } finally {
    client.release();
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor escuchando en http://localhost:${PORT}`);
});
