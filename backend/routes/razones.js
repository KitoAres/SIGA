/* SIGA — routes/razones.js (validaciones + borrado lógico) */
const { crearRouterPareja } = require('../utils/crudPareja');
const V = require('../utils/validaciones');

module.exports = crearRouterPareja({
  tabla: 'razones',
  columnas: ['texto'],
  seleccion: 'id, texto, usuario_id',
  orden: 'id ASC',
  validar: (b) => V.requerido(b.texto, 'La razón', { min: 3, max: 1000 }),
  normalizar: (b) => ({ texto: V.texto(b.texto) })
});
