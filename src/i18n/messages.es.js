// Textos en español para el sandbox. La fuente es portable/i18n/news-video.json, que es lo que
// se carga en el servicio remoto de traducciones del front.
import keys from '../../portable/i18n/news-video.json'

export const MESSAGES_ES = Object.freeze({
  ...Object.fromEntries(Object.entries(keys).map(([key, text]) => [key, text.es])),

  // Claves que el front ya tiene y usa CustomModal.
  genericModalTitle: 'Diálogo',
  modalClose: 'Cerrar'
})
