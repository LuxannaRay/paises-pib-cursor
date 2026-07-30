let sessionIdActual = null;

const cuerpoTabla = document.getElementById('cuerpo-tabla');
const estadoLista = document.getElementById('estado-lista');
const btnSiguiente = document.getElementById('btn-siguiente');
const selectLimite = document.getElementById('limite');

function formatearNumero(valor) {
  if (valor === null || valor === undefined) return '—';
  return Number(valor).toLocaleString('es-CL');
}

function pintarFilas(paises) {
  paises.forEach((p) => {
    const fila = document.createElement('tr');
    fila.innerHTML = `
      <td>${p.nombre}</td>
      <td>${p.continente ?? '—'}</td>
      <td>${formatearNumero(p.poblacion)}</td>
      <td>${formatearNumero(p.pib_2019)}</td>
      <td>${formatearNumero(p.pib_2020)}</td>
    `;
    cuerpoTabla.appendChild(fila);
  });
}

async function cargarBloque(reiniciar) {
  const limite = parseInt(selectLimite.value, 10);

  if (reiniciar) {
    sessionIdActual = null;
    cuerpoTabla.innerHTML = '';
  }

  estadoLista.innerHTML = '<div class="mensaje info">Cargando...</div>';
  btnSiguiente.disabled = true;

  try {
    const params = new URLSearchParams({ limit: limite });
    if (sessionIdActual) params.set('sessionId', sessionIdActual);

    const resp = await fetch(`${API_URL}/paises?${params.toString()}`);
    const json = await resp.json();

    if (!json.ok) {
      estadoLista.innerHTML = `<div class="mensaje error">⚠️ ${json.mensaje}</div>`;
      return;
    }

    pintarFilas(json.data);
    sessionIdActual = json.sessionId;

    if (json.data.length === 0 && cuerpoTabla.children.length === 0) {
      estadoLista.innerHTML = '<div class="mensaje info">No hay países registrados.</div>';
    } else if (!json.hayMas) {
      estadoLista.innerHTML = '<div class="mensaje info">No hay más países para mostrar.</div>';
      btnSiguiente.disabled = true;
    } else {
      estadoLista.innerHTML = '';
      btnSiguiente.disabled = false;
    }
  } catch (error) {
    estadoLista.innerHTML = '<div class="mensaje error">Error de conexión con el servidor.</div>';
    console.error(error);
  }
}

document.getElementById('btn-ver-lista').addEventListener('click', () => cargarBloque(true));
btnSiguiente.addEventListener('click', () => cargarBloque(false));

// ============================================================
// Agregar país
// ============================================================
document.getElementById('form-agregar').addEventListener('submit', async (e) => {
  e.preventDefault();
  const resultado = document.getElementById('resultado-agregar');
  resultado.innerHTML = '';

  const body = {
    nombre: document.getElementById('nombre').value.trim(),
    continente: document.getElementById('continente').value.trim(),
    poblacion: parseInt(document.getElementById('poblacion').value, 10),
    pib_2019: parseInt(document.getElementById('pib_2019').value, 10),
    pib_2020: parseInt(document.getElementById('pib_2020').value, 10)
  };

  try {
    const resp = await fetch(`${API_URL}/paises`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await resp.json();

    if (resp.status === 201) {
      resultado.innerHTML = `<div class="mensaje exito">✅ ${data.mensaje}</div>`;
      e.target.reset();
      cargarBloque(true);
    } else {
      resultado.innerHTML = `<div class="mensaje error">⚠️ ${data.mensaje}</div>`;
    }
  } catch (error) {
    resultado.innerHTML = '<div class="mensaje error">Error de conexión con el servidor.</div>';
    console.error(error);
  }
});

// ============================================================
// Eliminar país
// ============================================================
document.getElementById('form-eliminar').addEventListener('submit', async (e) => {
  e.preventDefault();
  const resultado = document.getElementById('resultado-eliminar');
  resultado.innerHTML = '';

  const nombre = document.getElementById('nombre-eliminar').value.trim();

  try {
    const resp = await fetch(`${API_URL}/paises/${encodeURIComponent(nombre)}`, {
      method: 'DELETE'
    });
    const data = await resp.json();

    if (resp.status === 200) {
      resultado.innerHTML = `<div class="mensaje exito">✅ ${data.mensaje}</div>`;
      e.target.reset();
      cargarBloque(true);
    } else {
      resultado.innerHTML = `<div class="mensaje error">⚠️ ${data.mensaje}</div>`;
    }
  } catch (error) {
    resultado.innerHTML = '<div class="mensaje error">Error de conexión con el servidor.</div>';
    console.error(error);
  }
});
