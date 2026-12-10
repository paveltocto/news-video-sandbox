/**
 * Agrega el video al FormData de la noticia solo si cambió:
 * sin `videoMediaId` no se envía; `null` viaja vacío (= eliminar).
 */
export function appendNewsVideo(formData, news) {
  if (news.videoMediaId !== undefined) formData.append('videoMediaId', news.videoMediaId || '')
  return formData
}
