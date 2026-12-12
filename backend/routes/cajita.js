/* SIGA — routes/cajita.js (validaciones + borrado lógico) */
const { crearRouterPareja } = require('../utils/crudPareja');
const V = require('../utils/validaciones');

const TIPOS = ['carta', 'juego', 'mensaje', 'bitacora', 'otro', 'musica', 'recuerdo', 'detalle', 'general'];

module.exports = crearRouterPareja({
  tabla: 'cajita',
  columnas: ['titulo', 'tipo', 'descripcion', 'enlace', 'fecha'],
  seleccion: 'id, titulo, tipo, descripcion, enlace, fecha',
  orden: 'fecha DESC, id DESC',
  validar: (b) => V.primero(
    V.requerido(b.titulo, 'El título', { min: 2, max: 200 }),
    V.texto(b.tipo) ? V.enLista(b.tipo, TIPOS, 'El tipo de detalle') : null,
    V.opcionalMax(b.descripcion, 'La descripción', 2000),
    V.texto(b.enlace) ? null : 'El enlace es obligatorio.',
    V.urlOpcional(b.enlace, 'El enlace'),
    V.opcionalMax(b.enlace, 'El enlace', 500),
    V.fechaOpcional(b.fecha, 'La fecha')
  ),
  normalizar: (b) => ({
    titulo: V.texto(b.titulo),
    tipo: V.texto(b.tipo) || 'otro',
    descripcion: V.texto(b.descripcion) || null,
    enlace: V.texto(b.enlace),
    fecha: V.texto(b.fecha) || null
  })
});
