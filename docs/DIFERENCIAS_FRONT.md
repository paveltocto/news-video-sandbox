# Diferencias entre el sandbox y el plan del front

Compara el código de este sandbox con `ja-smc-front-end/docs/plan-videos-noticias.md`. Sirve para
acordar con el equipo antes de integrar; el repositorio del front no se modificó.

## Hay que corregir en el plan del front y en el backend

| Tema | Plan del front | Correcto |
| --- | --- | --- |
| Tamaño máximo | 30 MB (31.457.280 bytes) | **25 MB** (26.214.400 bytes), confirmado |

El plan del front menciona 30 MB en la validación, el mensaje de `beErrorVideoTooLarge`, el límite del
request, el ancho de banda estimado y el checklist de montaje.

## Decisiones del sandbox que se apartan del plan

| Tema | Plan del front | Sandbox | Motivo |
| --- | --- | --- | --- |
| Constante y validadores | Editar `constants.js` y `custom-validators.js` | Archivos nuevos en `core/utils/news-video/` | Cero ediciones en esos archivos |
| Componentes base | Reutilizar `FileInput` y `VideoPlayerModal` | Componentes propios | `FileInput` no tiene progreso ni cancelación; `VideoPlayerModal` repite en bucle y espera otro DTO |
| Servicio de precarga | `core/services/VideoPreloadService.js` | `core/services/news-video/` | Todo lo del video queda agrupado |
| Activar la precarga | Flag `signalRPreloadVideos` en `SignalRMixin` y `abortRound` en `ws-competition-timeline.js` | `videoPreloadMixin` en cada página | No toca ninguno de esos dos archivos |

Consecuencia de la última fila: el round anterior solo se cancela mientras la página está abierta. Al
salir de ella la precarga se apaga entera.

## Del plan del front que todavía no está en el sandbox

| Tema | Estado |
| --- | --- |
| Medir la primera descarga en Safari y pasar a modo lento por debajo de unos 2 Mbps | Pendiente de I5, por decidir |
| Logs de depuración por descarga detrás de un flag | Pendiente de I5 |
| Handler `NewsPrefetch`, fase de video y encolado P0 en `loadNews` / `appendNews` | I6 |

## Por confirmar con backend

- El sandbox acepta un campo opcional `video.valid` en el DTO (`false` = no se puede seleccionar). El
  DTO del plan del front no lo tiene.
- Nombre del parámetro del filtro de la Library (`hasVideo` es una propuesta).
