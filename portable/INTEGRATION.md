# Integración en `ja-smc-front-end`

Cada función se integra por separado: se copian solo sus archivos, se aplica su parche (si tiene)
y se cargan sus claves de traducción. Las diferencias con el plan que ya existe en el front están en
[docs/DIFERENCIAS_FRONT.md](../docs/DIFERENCIAS_FRONT.md).

## Pasos

Desde el sandbox:

```bash
node scripts/copy-to-front.js upload              # muestra archivos, parche y claves; no copia
node scripts/copy-to-front.js upload --apply      # copia
```

Después, desde el repo del front:

```bash
git apply --3way <sandbox>/portable/patches/upload.patch   # el script imprime la ruta completa
yarn lint --no-fix && yarn format:check && yarn build
```

- Se pueden pedir varias funciones (`upload library`) o `all`. Por defecto el destino es
  `../ja-smc-front-end`; se cambia con `--front=<carpeta>` o `FRONT_DIR`.
- El script nunca sobrescribe un archivo distinto. Para actualizar una función ya integrada hay que
  comparar y copiar a mano los archivos marcados como `distinto`.
- `git apply --3way` deja los cambios agregados al índice de git; sin `--3way` quedan sin agregar.
- Los parches se generaron sobre `staging` (`07fe4d8e`). `npm run check:patches` avisa si el front
  cambió y ya no se aplican (solo lee).
- No requiere paquetes nuevos.

## Resumen

| Función | Parche | Archivos del front que toca | Se ve en la app |
| --- | --- | --- | --- |
| `upload` | `upload.patch` | `NewsForm.vue` | Sí |
| `library` | `library.patch` | `ListNewsPage.vue` | Sí |
| `preload` | `preload.patch` | `RightScreen.vue`, `PortfolioPage.vue`, `SessionManager.js` | No: no descarga nada hasta I6 |
| `day-selector` | — | ninguno | No: falta que el backend entregue la selección |
| `player` | — | ninguno | No: se monta en I7 |
| `audio-unlock` | — | ninguno | No: se usa en I7 |

Las tres últimas se pueden dejar sin copiar hasta que se vayan a montar.

## `upload`: video en el formulario de noticias

Competencia, Timeline y Templates reutilizan el `NewsForm` de News: esta función cubre los cuatro
formularios. El video aplica a newsletters y alertas.

El parche:

- agrega `<news-video-section ref="newsVideo" :news="news" :disabled="loading" />` después del
  archivo de la newsletter;
- no guarda mientras hay una subida en curso (`submit` y `saveAs`);
- agrega `videoMediaId` al envío con `appendNewsVideo`.

`NewsVideoSection` guarda `video` y `videoMediaId` dentro de `this.news`, que el formulario ya
vigila: subir o eliminar el video marca cambios sin guardar. No hay que tocar `initFormData`.

**Backend necesario**

- `POST api/media/videos`, campo multipart `file`. Responde **200** (no 201: `@/http` solo resuelve
  el 200) con `{ mediaId, url, sizeBytes, durationMs, width, height, hasAudio }`.
- Valida otra vez formato, códec, duración (15 s), tamaño (25 MB) y resolución (1920×1080).
- Errores: la clave `beError*` como `["beError..."]`, `{ detail }`, `{ errorCode }` o `{ messages }`.
- Al crear o editar una noticia: `videoMediaId` ausente = sin cambios; vacío = eliminar.
- El DTO de noticia devuelve `video: { url, ... }`.
- Por definir: si "Guardar como" copia el video cuando no se envía `videoMediaId`.

**Opcional:** para traducir estos errores fuera del componente, en `src/core/services/ErrorHandler.js`
agregar `...VIDEO_FILE_UPLOAD_ERRORS` (de `@/core/utils/news-video/errorKeys`) a
`FILE_UPLOAD_ERRORS`. Hoy `ErrorHandlerService` no se usa en ningún lado.

## `library`: filtro "Con video" y Preview

El parche usa `newsVideoListMixin`, que registra los dos componentes, guarda el estado del filtro y
vuelve a la página 1 al cambiarlo. Con el filtro activo, `loadList` envía `hasVideo: true`.

**Backend necesario:** parámetro `hasVideo` en el listado (nombre propuesto) y `video` en el DTO.

## `preload`: precarga del video del día siguiente

El parche agrega `videoPreloadMixin` a la Big Screen (`profile: 'board'`) y al portfolio
(`profile: 'portfolio'`, solo estudiantes y no en la vista de solo lectura), y vacía la caché al
cerrar sesión. El mixin usa `competitionId` y `timelineStatus` de la página, avisa el día en curso y
cancela las descargas al cambiar de round; no hay que tocar `ws-competition-timeline.js`.

**Todavía no descarga nada:** quien encola es el handler de `NewsPrefetch`, que llega en I6.

**Requisitos**

- La CDN permite CORS en `/news-videos/` y responde 200 al pedido sin `Range`. El tope de espacio usa
  `sizeBytes` del evento (o `Content-Length`).
- Cache Storage solo existe en HTTPS o `localhost`; sin él se usa la URL remota.
- Sin `setCurrentDay` (lo llama el mixin), lo encolado como P0 o P2 no se borra nunca de la caché.

**Pendiente de I5:** medir la primera descarga en Safari para detectar red lenta, y logs de depuración
detrás de un flag.

## `day-selector`: radios del video de cada día

```html
<day-video-selector
  :day="day"
  :news="newsOfDay"
  :selected-video-news-id="selectedVideoNewsId"
  :locked="isDayLocked"
  @select="selectVideo"
/>
```

- `selectVideo(newsId)` guarda en el backend y refresca `selectedVideoNewsId` con su respuesta.
- **Atención:** si `selectedVideoNewsId` es `null` y hay videos, emite `select` al mostrarse (salvo
  en días bloqueados). Es decir, abrir la pantalla escribe en el backend.
- Las noticias con `video.valid === false` no tienen radio.

## `player`: reproductor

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

- `video`: `{ url, durationMs, width, height, hasAudio }`.
- `key` = día: cada instancia reproduce un solo video.
- `resolveSrc` es opcional (por defecto, la URL remota). Con la precarga:
  `VideoPreloadService.getPlayableSrc`. Si devuelve un blob URL, el player lo revoca al desmontarse.
- Pantallas del board que no deben sonar: `:audio-enabled="false"`.
- Historical News: sin `autoplay` y con `controls`.
- Eventos: `state` (`sound` | `muted` | `blocked`), `ended`, `cut`, `error`.

## `audio-unlock`: primer gesto del usuario

`audioUnlockService.start()` se llama al arrancar la pantalla que muestre el modal "Activar audio" (I7).

## Traducciones

La única fuente es [i18n/news-video.json](i18n/news-video.json) (`clave → { es, en }`). El script
imprime solo las claves de las funciones pedidas; hay que cargarlas en el servicio de traducciones.

## Lo que el front ya tiene y el código usa

- `@/http`, `CustomModal`, `CustomModalMixin`, `TableMixin` (`changePage`) y Bootstrap-Vue.
- `CustomModal` usa las claves `genericModalTitle`, `modalClose`, `buttonCancel`, `buttonOk`, y las
  clases `common-btn`, `common-label`, `common-check-btn`, `common-close-button`, `c-modal-title` y
  `sr-only`. Todas existen en el front.
- Las pruebas del sandbox usan un `http` simplificado (`stubs/http.js`): no replica el cierre de
  sesión ante un 401 ni las cabeceras de autenticación. Conviene probar la subida con el real.
- `NewsVideoService` fija `Content-Type: multipart/form-data;`, igual que `NewsServices`.
- `NewsVideoPreviewModal` vuelve a habilitar Escape, que `CustomModal` desactiva.

## Verificación hecha

Sobre una copia del front (nunca sobre el repo real), cada función por separado y todas juntas:
copia, parche, ESLint, Prettier y build de producción sin errores. No se probó en ejecución contra
un backend.
