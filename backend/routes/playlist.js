/* SIGA — routes/playlist.js (validaciones + borrado lógico) */
const { crearRouterPareja } = require('../utils/crudPareja');
const V = require('../utils/validaciones');

module.exports = crearRouterPareja({
  tabla: 'playlist',
  columnas: ['titulo', 'artista', 'enlace', 'frase'],
  seleccion: 'id, titulo, artista, enlace, frase, usuario_id',
  orden: 'id ASC',
  validar: (b) => V.primero(
    V.requerido(b.titulo, 'El título de la canción', { min: 1, max: 200 }),
    V.opcionalMax(b.artista, 'El artista', 200),
    V.urlOpcional(b.enlace, 'El enlace'),
    V.opcionalMax(b.enlace, 'El enlace', 500),
    V.opcionalMax(b.frase, 'La frase', 1000)
  ),
  normalizar: (b) => ({
    titulo: V.texto(b.titulo),
    artista: V.texto(b.artista) || null,
    enlace: V.texto(b.enlace) || null,
    frase: V.texto(b.frase) || null
  })
});
