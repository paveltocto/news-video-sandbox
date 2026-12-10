# Integración en `ja-smc-front-end`

## 1. Copiar

Desde el sandbox: `cp -R portable/src/ ../ja-smc-front-end/src/`. Solo agrega archivos
(`npm run check:portable` lo comprueba). No requiere paquetes nuevos.

## 2. Formulario de noticias (`src/modules/News/Components/NewsForm.vue`)

El video aplica a newsletters y alertas. El mismo formulario sirve a Library, Templates y competencias.

Template, justo después del `</b-form-group>` con `id="newsFile"`:

```html
    <news-video-field
      :value="video"
      :disabled="loading"
      @input="onVideo"
      @busy="videoBusy = $event"
    />
```

Import y registro:

```js
import NewsVideoField from './NewsVideoField'
// components: { ..., NewsVideoField }
```

En `data()`:

```js
      video: null,
      videoMediaId: undefined, // undefined = sin cambios; null = eliminar
      videoBusy: false,
```

En `methods`:

```js
    onVideo({ videoMediaId, video }) {
      this.videoMediaId = videoMediaId
      this.video = video
    },
```

Al final de `initFormData()`:

```js
      this.video = this.newsObj.video || null
      this.videoMediaId = undefined
```

Al principio de `submit()` y de `saveAs()`, para no guardar a mitad de una subida:

```js
      if (this.videoBusy) return
```

En `saveNews()` y `saveAs()`, antes de `Utils.getFormData(news)`:

```js
        // getFormData convierte null en '' (= eliminar el video).
        if (this.videoMediaId !== undefined) news.videoMediaId = this.videoMediaId
```

Pendiente: cambiar solo el video no marca el formulario como modificado (`FormDirtyStateMixin`).

## 3. Library (`src/modules/News/Pages/ListNewsPage.vue`)

```js
import NewsVideoFilter from '../Components/NewsVideoFilter'
import NewsVideoPreviewButton from '@/core/components/news-video/NewsVideoPreviewButton'
// components: { ..., NewsVideoFilter, NewsVideoPreviewButton }
// data(): onlyWithVideo: false
```

Después del `<div class="col-lg-12 search-bar">...</div>`:

```html
        <div class="col-lg-12">
          <news-video-filter v-model="onlyWithVideo" @input="changePage(1)" />
        </div>
```

Dentro de `<b-td class="content-btn-actions">`, antes del botón de ver:

```html
                  <news-video-preview-button :news="news" />
```

En `loadList()`:

```js
      const params = { ...this.tableParams, pageSize: this.pageSize }
      if (this.onlyWithVideo) params.hasVideo = true
```

## 4. Selector de video por día

`DayVideoSelector` va en el editor de noticias por día, cuando el backend entregue la selección:

```html
<day-video-selector
  :day="day"
  :news="newsOfDay"
  :selected-video-news-id="selectedVideoNewsId"
  :locked="isDayLocked"
  @select="selectVideo"
/>
```

`selectVideo(newsId)` guarda en el backend y refresca `selectedVideoNewsId` con su respuesta.

## 5. Errores (`src/core/services/ErrorHandler.js`)

Los componentes traducen la clave directamente. Para el resto de la app, agregar a `FILE_UPLOAD_ERRORS`:

```js
  InvalidVideoFormat: 'beErrorInvalidVideoFormat',
  InvalidVideoCodec: 'beErrorInvalidVideoCodec',
  VideoTooLong: 'beErrorVideoTooLong',
  VideoTooLarge: 'beErrorVideoTooLarge',
  VideoResolution: 'beErrorVideoResolution',
```

## 6. Claves del servicio de traducciones

| Clave | es | en |
| --- | --- | --- |
| `newsVideoLabel` | Video de la noticia | News video |
| `newsVideoHint` | MP4 (H.264/AAC), máximo 15 s, 25 MB y 1920×1080. | MP4 (H.264/AAC), up to 15 s, 25 MB and 1920×1080. |
| `newsVideoReplace` | Subir nuevo | Upload new |
| `newsVideoPreview` | Preview | Preview |
| `newsVideoRemove` | Eliminar | Remove |
| `newsVideoCancel` | Cancelar | Cancel |
| `newsVideoRetry` | Reintentar | Retry |
| `newsVideoValidating` | Validando video… | Validating video… |
| `newsVideoUploading` | Subiendo video… | Uploading video… |
| `newsVideoUploadNetworkError` | No se pudo subir el video por un error de red. Puedes reintentar. | The video could not be uploaded due to a network error. You can retry. |
| `newsVideoUploadCanceled` | Subida cancelada. | Upload canceled. |
| `newsVideoUploadFailed` | No se pudo subir el video. | The video could not be uploaded. |
| `newsVideoDayLegend` | Video del día {day} | Video for day {day} |
| `newsVideoDayEmpty` | Ninguna noticia de este día tiene un video válido. | No news on this day has a valid video. |
| `newsVideoLockedHint` | Este día ya empezó: el video ya no se puede cambiar. | This day has already started: the video can no longer be changed. |
| `newsVideoPreviewTitle` | Preview del video | Video preview |
| `newsVideoLibraryFilter` | Con video | With video |
| `newsVideoPlay` | Reproducir | Play |
| `newsVideoUnmute` | Activar sonido | Turn sound on |
| `newsVideoMute` | Silenciar | Mute |
| `newsVideoLoading` | Cargando video… | Loading video… |
| `newsVideoPlayError` | No se pudo reproducir el video. | The video could not be played. |
| `beErrorInvalidVideoFormat` | Formato de archivo no válido (debe ser MP4). | Invalid file format (it must be MP4). |
| `beErrorInvalidVideoCodec` | El video no tiene la codificación requerida (H.264). | The video does not use the required encoding (H.264). |
| `beErrorVideoTooLong` | El video supera la duración máxima permitida (máximo 15 segundos). | The video exceeds the maximum duration (15 seconds). |
| `beErrorVideoTooLarge` | El video supera el peso permitido (máximo 25 MB). | The video exceeds the maximum size (25 MB). |
| `beErrorVideoResolution` | El video supera la resolución permitida (máximo 1080p). | The video exceeds the maximum resolution (1080p). |
| `beErrorNewsDayLocked` | Este día ya empezó y no se puede editar. | This day has already started and cannot be edited. |

## 7. Contrato pendiente con backend

- `POST api/media/videos`, campo multipart `file`; responde **200** (no 201) con
  `{ mediaId, url, sizeBytes, durationMs, width, height, hasAudio }`.
- Errores: la clave `beError*` como `["beError..."]`, `{ detail }`, `{ errorCode }` o `{ messages }`.
- Noticia (crear/editar): `videoMediaId` ausente = sin cambios, vacío = eliminar.
- "Guardar como": definir si la copia hereda el video cuando no se envía `videoMediaId`.
- DTO de noticia (formulario y listado): `video: { url, ... }`.
- Listado: parámetro `hasVideo` (nombre propuesto).

## 8. Reproductor (`NewsVideoPlayer`)

`src/core/components/news-video/NewsVideoPlayer.vue` no necesita cambios en archivos existentes todavía:
se monta en la Big Screen, `NewsModal` e Historical News (fase I7).

```vue
<news-video-player
  :key="day"
  :video="selectedVideo"
  :title="newsTitle"
  :resolve-src="resolveSrc"
  autoplay
  :start-at-ms="selectedVideo.durationMs - remainingMs"
  :phase-ends-at="phaseEndsAt"
/>
```

- `key` = día: cada instancia reproduce un solo video.
- `resolveSrc` es opcional (por defecto, la URL remota); con la precarga (I5) será `getPlayableSrc`.
  Si devuelve un blob URL, el player lo revoca al desmontarse.
- En las pantallas del board que no deben sonar: `:audio-enabled="false"`.
- Historical News: sin `autoplay` y con `controls`.
- `audioUnlockService.start()` (`core/services/news-video/AudioUnlockService.js`) se llama al arrancar la
  pantalla que muestre el modal "Activar audio" (I7).
- Eventos: `state` (`sound` | `muted` | `blocked`), `ended`, `cut`, `error`.

## 9. Precarga (`VideoPreloadService`)

`src/core/services/news-video/VideoPreloadService.js`. Cambios en archivos existentes:

```js
import { VideoPreloadService } from '@/core/services/news-video/VideoPreloadService'

// Big Screen y portfolio del estudiante (no la vista read-only), con un flag en `SignalRMixin`
VideoPreloadService.enable({ profile: 'board', competitionId }) // o 'portfolio'

// ws-competition-timeline.js
VideoPreloadService.setCurrentDay(tradingRound.id, day) // en cada cambio de día
VideoPreloadService.abortRound(previousRoundId) // watcher de tradingRound.id

// logout
VideoPreloadService.clear()
```

- Player: `:resolve-src="VideoPreloadService.getPlayableSrc"`.
- El handler de `NewsPrefetch` llega en I6 y encola con `{ roundId, day }`.
- Sin `setCurrentDay`, lo encolado como P0 o P2 no se borra nunca de la caché.
- Un cambio de competencia vacía la caché al llamar `enable` con otro `competitionId`.
- La CDN debe permitir CORS en `/news-videos/` y responder 200 al pedido sin `Range`.
  Para el tope, `sizeBytes` sale del evento (o de `Content-Length`).
- Cache Storage solo existe en contextos seguros (HTTPS o `localhost`); sin él se usa la URL remota.

