// Reglas de video de noticias que también necesita el front.

/** Solo los videos subidos y validados se pueden ver y seleccionar. */
export function hasValidVideo(news) {
  return Boolean(news && news.video && news.video.valid !== false)
}
