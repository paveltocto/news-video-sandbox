# Videos en noticias: documento funcional

Dec 7, 2026 · @Pavel Tocto Facundo

Cada noticia puede tener 1 video y cada día simulado reproduce como máximo 1: el seleccionado. Ese video se reproduce solo, con sonido, en la Big Screen, en una fase previa al día que no descuenta tiempo del reloj. En el lobby del estudiante el mismo video se abre solo en el modal de noticias del día, y después queda en Historical News.

## Introducción

**Estado:** diseño acordado, todavía no implementado. Los nombres `NewsVideoPlayer`, `VideoPreloadService`, `AudioActivationModal`, `NewsPrefetch`, `dayVideos`, `TRADING_ROUND_STATUS.VIDEO` y `POST /api/media/videos` son propuestos. Lo que ya existe en el front aparece con su ruta de archivo.

**Origen:** el requisito funcional es el FSD "Carga manual de video noticias SMC". Este documento explica cómo implementarlo. Si algo choca, manda el FSD; las dudas abiertas están en Preguntas abiertas. Desvío acordado con el equipo: el lobby del estudiante también reproduce el video del día (el FSD lo limita a la Big Screen y a Historical News); falta confirmarlo con el PO.

**Alcance:** videos en noticias (newsletters y alertas) cargados desde la Library, el editor de Templates y las competencias en draft o en progreso. El cliente entrega los videos. La aplicación solo los recibe, valida, guarda y sirve: no los genera, no los transcodifica y no usa streaming (HLS/DASH).

**Fuera de alcance:** poster (miniatura), generación de subtítulos o audiodescripción (responsabilidad de quien carga el video) y videos en otros módulos.

### Glosario

| Término | Significado |
| --- | --- |
| Competencia | Evento con un itinerario de trading rounds y knowledge challenges |
| Trading round | Bloque de la competencia dividido en días |
| Día | Unidad de tiempo de un round. Dura `secondsPerDay` (variable, mínimo 60 s) |
| Noticia del día | Objeto `{ day, newsletter: [...], newsAlert: {...} }` |
| Video seleccionado | El video de una noticia elegido con radio button para reproducirse en un día. Máximo 1 por día |
| Fase de video | Tiempo antes de un día en el que se reproduce su video seleccionado. No cuenta dentro de `secondsPerDay` |
| Big Screen | Pantalla grande del evento donde se reproduce el video. Es parte del Competition Board |
| Competition Board | Pantallas grandes del evento. La de noticias es `RightScreen` + `NewsBoard` |
| Portfolio | Vista de cada estudiante en su dispositivo. El estudiante la abre desde el lobby de la competencia (ruta portfolio\_team\_lobby), por eso también se le dice lobby del estudiante (`Portfolio.vue`) |
| Historical News | `HistoricNewsModal` del portfolio, con las noticias de los días ya publicados |
| Library | Biblioteca de noticias reutilizables, de donde salen las noticias de templates y competencias |
| SignalR / WS | Websocket por donde llegan noticias, timeline y precios (`WsCompetitionHub`) |
| Gesto del usuario | Click, tap o tecla en la página. Scroll y hover no cuentan |
| Precarga | Descargar el archivo completo a una caché local antes de mostrarlo |

## Cómo llegan hoy las noticias

Las noticias llegan solo por websocket, nunca por REST. El board y el portfolio leen el mismo estado reactivo, `WsCompetitionHub.newsStatus.newsPerDay`, y cada uno elige qué día mostrar.

### Archivos clave

| Archivo | Rol |
| --- | --- |
| `src/core/utils/ws-competition.js` | Abre la conexión SignalR, registra los handlers (`NewsUpdate`, `NewsNextDay`) y `subscribe()` |
| `src/core/utils/ws-competition-news.js` | Estado `newsStatus` (`isConnected`, `newsPerDay`), `loadNews`, `appendNews`, `getCurrentDayNews` |
| `src/core/utils/ws-competition-timeline.js` | Reloj local de días, suscripción por round y disparo de `getCurrentDayNews()` |
| `src/core/mixins/SignalRMixin.js` | `wsSubscribe()` con flags como `signalRConnectNews` |
| `src/modules/CompetitionBoards/Components/NewsBoard.vue` | Muestra las noticias en la pantalla grande |
| `src/modules/Portfolio/Components/Portfolio.vue` | Abre `NewsModal` y alimenta `HistoricNewsModal` |

### Ciclo de un día

1. La ruta tiene `meta.wsConnected: true`, así que el router abre la conexión. La página llama a `wsSubscribe()` con `signalRConnectNews: true`.
2. Cuando cambia `tradingRound.id`, el front invoca `NewsUnsubscribe(roundAnterior)` y `NewsSubscribe(roundNuevo)`. La suscripción es por round.
3. El servidor responde `NewsUpdate` con todos los días publicados hasta ese momento. `loadNews` **reemplaza** `newsPerDay`.
4. Un `setInterval` de 1 s en el navegador suma `daySeconds`. Al llegar a `secondsPerDay` hace `day += 1`. El cambio de día lo calcula el cliente, no el servidor.
5. Cuando empieza un día (`daySeconds === 0` y round en progreso), `getCurrentDayNews()` invoca `NewsGetNextDay(roundId, day)` solo si ese día no está en la lista.
6. El servidor responde `NewsNextDay` con un solo día. `appendNews` lo **agrega** a la lista.
7. Cada `max(secondsPerDay, 3)` segundos se invoca `TimelineRefresh` para corregir el reloj local. Si el socket se cae, `resync()` vuelve a suscribir y llega otro `NewsUpdate`.

```
entrar en el día 3 -> NewsUpdate  -> [d1, d2, d3]
pasa al día 4      -> NewsNextDay -> [d1, d2, d3, d4]
pasa al día 5      -> NewsNextDay -> [d1, d2, d3, d4, d5]
```

### Qué muestra cada pantalla

|  | Competition Board | Portfolio |
| --- | --- | --- |
| Día que elige | El último elemento de `newsPerDay` | El que cumple `day === tradingRound.day` |
| Cómo lo muestra | Lista fija de newsletters + alerta | `NewsModal` automático + `HistoricNewsModal` con todos los días |
| Filtros | `alertTypeOption` (newsletters, alertas o ambos), leído por REST | No se muestra si está en pausa, si es read-only, o si no es estudiante y la competencia no tiene `digitalNews` |
| Suscripción a noticias | Siempre (`RightScreen`) | No en la vista read-only por QR |

Detalle a tener en cuenta: cuando cambia `newsPerDay`, `setCurrentNews()` del portfolio cierra `HistoricNewsModal` si estaba abierto y abre el modal del día nuevo.

## Decisiones tomadas

Estas decisiones salen del FSD y de lo acordado con el equipo. Si cambia alguna, hay que actualizar las secciones que dependen de ella.

| Tema | Decisión |
| --- | --- |
| Videos por noticia | Máximo 1 |
| Videos por día | Varias noticias del día pueden tener video. Se selecciona 1 para reproducir (radio button); por defecto, la primera noticia con video |
| Formato | MP4 con video H.264. Audio AAC cuando tiene audio (pendiente de confirmar) |
| Tamaño máximo | 25 MB = 26.214.400 bytes (1 MB = 1.048.576 bytes, igual que `CustomValidators.maxFileSize`) |
| Resolución máxima | 1920 × 1080 |
| Duración máxima | 15 s (tolerancia de 0,5 s pendiente de confirmar) |
| Guía para el cliente | Recomendado 720p a 4-5 Mbps (unos 8-9 MB) |
| Subida | Endpoint propio para el video, separado del guardado de la noticia |
| Dónde hay autoplay | En la Big Screen y en el lobby del estudiante (portfolio) |
| Cuándo se reproduce | En una fase de video antes del día, fuera de `secondsPerDay`. Después del video se muestran las noticias escritas y arranca el reloj |
| Portfolio | En el lobby, `NewsModal` se abre al empezar la fase de video con el video del día; las noticias escritas aparecen en el mismo modal al terminar. Después queda en Historical News. Desvío del FSD 6.5, pendiente de confirmar con el PO |
| Activación de audio | Big Screen: modal "Activar audio" una vez por carga de página, con el flag de kiosko como respaldo. Lobby: intenta con sonido; si el navegador lo bloquea, arranca silenciado con "Activar sonido" |
| Precarga del día siguiente | En la Big Screen y en el portfolio, con el evento `NewsPrefetch` |
| Anticipación de la precarga | `lead = min(30 s, 50% de la duración efectiva del día en curso)`, incluida su excepción de `dayExceptions` si la tiene. Con días de 60 s o más da 30 s |
| Edición con la competencia en curso | Solo días futuros, sin pausar. Un día se bloquea cuando empieza su video |
| Noticias escritas | Máximo 4 por día, sin cambios. El video seleccionado puede ser de una noticia en la posición 5 o más |
| Historial | Se guarda qué video se usó en cada día terminado |
| Duración mínima de un día | 60 s (valor para dimensionar) |
| Poster | No por ahora. El DTO trae `posterUrl: null` para agregarlo sin romper el contrato |
| Subtítulos y accesibilidad del contenido | Responsabilidad de quien carga el video (subtítulos dentro del video). La plataforma no los genera ni los valida |
| Riesgo aceptado | Con DevTools se puede ver el video del día siguiente hasta 30 s antes |

## Validación, subida y almacenamiento

El front valida para dar feedback inmediato; el backend es la fuente de verdad y nunca confía en el front.

### Por qué solo MP4 + H.264 + AAC

Es la única combinación que reproducen todos los navegadores, incluido Safari en iOS. Se rechaza HEVC/H.265 (Chrome y Firefox en Windows no siempre lo reproducen), VP9, AV1, WebM y MOV (el iPhone suele exportar MOV con HEVC).

### Qué valida cada lado

| Validación | Frontend | Backend |
| --- | --- | --- |
| Extensión y tipo | `.mp4` y `video/mp4` (`accept` + `CustomValidators.fileType`) | Magic bytes: caja `ftyp` del MP4 (la "firma válida del contenedor" del FSD), no la extensión |
| Tamaño ≤ 26.214.400 bytes (25 MB) | `CustomValidators.maxFileSize(25)`, antes de subir | Límite de tamaño del request + verificación del stream |
| Duración ≤ 15 s | Validador asíncrono: `<video>` con `URL.createObjectURL(file)`, lee `duration` en `loadedmetadata` | Lee la caja `mvhd` |
| Resolución ≤ 1920 × 1080 | `videoWidth` / `videoHeight` del mismo `<video>` | Lee la caja `tkhd` |
| Códec H.264 (+ AAC si tiene audio) | Parcial: si `loadedmetadata` falla, el navegador no puede reproducirlo y se rechaza | Fuente de verdad: cajas `stsd` (`avc1` / `mp4a`) |
| Archivo íntegro | No | Si el parseo falla, se rechaza |
| Tiene audio | No | Existencia de pista `mp4a` → campo `hasAudio` |

Leer metadatos con un parser MP4 o `ffprobe` no es procesar el video: no se modifica ni se transcodifica nada.

### Mensajes de error

Si un archivo falla cualquier validación, no se sube ni se asocia a la noticia, y se muestra el mensaje del FSD. Los textos van como claves de traducción, igual que el resto de la app.

| Falla | Mensaje (FSD) | Clave de backend propuesta |
| --- | --- | --- |
| Formato | Formato de archivo no válido (debe ser MP4). | `beErrorInvalidVideoFormat` |
| Códec | El video no tiene la codificación requerida (H.264). | `beErrorInvalidVideoCodec` |
| Duración | El video supera la duración máxima permitida (máximo 15 segundos). | `beErrorVideoTooLong` |
| Tamaño | El video supera el peso permitido (máximo 25 MB). | `beErrorVideoTooLarge` |
| Resolución | El video supera la resolución permitida (máximo 1080p). | `beErrorVideoResolution` |

El mensaje se anuncia con `aria-live` para lectores de pantalla (ver Accesibilidad de la plataforma).

### Constante y validadores en el front

```js
// src/core/utils/constants.js
NEWS_VIDEO: {
  name: 'NewsVideo',
  maxSizeInMbs: 30,
  maxDurationSec: 15,
  maxWidth: 1920,
  maxHeight: 1080,
  mimeType: ['video/mp4'],
  accept: ['.mp4']
}
```

- No reutilizar `FILE_TYPE.VIDEO`: es de recursos y permite 100 MB.
- Agregar en `src/core/utils/custom-validators.js` los validadores asíncronos `videoDuration` y `videoPlayable`, siguiendo el patrón de `fileDimensions`.

### Formulario y flujo de subida

El componente de carga está en el formulario de noticias de la Library, del editor de Templates y del editor de noticias de competencias (draft o en progreso, con las restricciones de Edición con la competencia en curso).

| Acción | Qué hace |
| --- | --- |
| Subir video | Asocia un archivo local a la noticia |
| Preview | Reproduce el video asociado dentro del formulario |
| Subir nuevo video | Reemplaza el archivo por otro que pase las validaciones |
| Eliminar video | Quita el archivo sin tocar la noticia, su fecha ni su efecto económico |

Subir, reemplazar o eliminar puede cambiar la selección del día: el backend aplica la Reevaluación automática.

1. El usuario elige el archivo. El front valida tamaño, tipo, duración y resolución.
2. El front sube el video a `POST /api/media/videos` (multipart, como hoy `NewsServices.saveNews`) y muestra el progreso con `onUploadProgress` de axios.
3. El backend valida y guarda. Responde:

```json
{
  "mediaId": "…",
  "url": "https://cdn…/videos/<hash>.mp4",
  "sizeBytes": 8734120,
  "durationMs": 14800,
  "width": 1280,
  "height": 720,
  "hasAudio": true
}
```

4. Al guardar la noticia, el formulario envía `videoMediaId` (o `null` para eliminar el video).
5. Los DTOs de noticia devuelven `video: { url, sizeBytes, durationMs, width, height, hasAudio, posterUrl: null }`. Sirve para el Preview y para el formulario.
6. Los payloads de `NewsUpdate` y `NewsNextDay` llevan el video seleccionado al nivel del día, en `selectedVideo` (ver Modelo de datos).

Ventajas de separar la subida: progreso real, reintento solo del video, no se vuelve a subir si el formulario falla por otra razón, y errores aislados. Agregar claves como `beErrorInvalidVideoCodec` y `beErrorVideoTooLong` a `FILE_UPLOAD_ERRORS` en `src/core/services/ErrorHandler.js`.

Si en el futuro crece el volumen, se puede cambiar a subida directa al storage con URL prefirmada y un `POST /finalize` que valide. El contrato con el front casi no cambia.

### Almacenamiento y servido (backend)

- **Nombre opaco e inmutable** (hash del contenido o GUID). Si el video cambia, cambia la URL, y nunca hay que invalidar caché.
- **Headers:** `Content-Type: video/mp4`, `Cache-Control: public, max-age=31536000, immutable`, `Accept-Ranges: bytes`, `ETag`.
- **CORS** para los orígenes del front. Es obligatorio: la precarga usa `fetch()` y sin CORS no puede leer el archivo.
- **CDN** delante del storage: muchos dispositivos piden el mismo archivo en el mismo segundo.
- **Nunca exponer la URL de una noticia futura** fuera de `NewsPrefetch`.
- **Limpieza:** un job borra el media huérfano o el de noticias eliminadas.

## Selección del video por día

Cada noticia puede tener 1 video, pero cada día reproduce solo el seleccionado. El backend guarda y reevalúa la selección; el front muestra los radio buttons y refleja lo que devuelve el backend.

### Reglas

- Cada noticia con un video válido muestra un radio button. Los radios son excluyentes dentro del día e independientes entre días.
- Por defecto se selecciona la primera noticia con video válido, según el orden del listado del día.
- La selección se mantiene al guardar, cerrar, recargar y volver a editar el template o la competencia.
- Los videos no seleccionados siguen asociados a su noticia y se pueden seleccionar después, si el día todavía se puede editar.
- Solo los videos subidos y validados se pueden seleccionar.

### Reevaluación automática (backend)

| Escenario | Resultado |
| --- | --- |
| Se elimina la noticia seleccionada | Se selecciona la primera noticia restante con video válido |
| Se elimina el video de la noticia seleccionada | Se selecciona la primera noticia restante con video válido |
| Se elimina una noticia o un video no seleccionado | Se conserva la selección |
| Se agregan noticias con video | Se conserva la selección |
| Se cambia el orden de las noticias | Se conserva la selección, si sigue siendo válida |
| Se reemplaza el video seleccionado | La noticia sigue seleccionada si el archivo nuevo pasa las validaciones antes de que empiece el día |
| No había selección y se agrega un video válido | Esa noticia queda seleccionada |
| No quedan noticias con video | El día queda sin video |

### Modelo de datos

- El día del template y el día de la competencia guardan `selectedVideoNewsId` (`null` si no hay). Al crear una competencia desde un template, se copia.
- En los payloads del websocket, el video va al nivel del día y no dentro de `newsletter`. La noticia seleccionada puede estar en la posición 5 o más y no mostrarse como noticia escrita.

```json
{
  "day": 4,
  "newsletter": [ … ],
  "newsAlert": { … },
  "selectedVideo": {
    "newsId": 812,
    "url": "https://cdn…/videos/<hash>.mp4",
    "sizeBytes": 8734120,
    "durationMs": 10000,
    "width": 1280,
    "height": 720,
    "hasAudio": true,
    "posterUrl": null
  }
}
```

- Historial: cuando un día se bloquea, el backend guarda la selección usada. Historical News muestra esa.

### Library

- Filtro "Con video" en el listado de noticias.
- Preview desde el listado, sin abrir el formulario. Disponible para cualquier video válido, seleccionado o no.

### Edición con la competencia en curso

Todo lo que se puede hacer en Templates se puede hacer en una competencia activa, sin pausarla, solo en días futuros.

| Estado del día | ¿Se puede editar noticias, videos y selección? |
| --- | --- |
| Futuro, su video todavía no empezó | Sí |
| Su video ya empezó | No |
| En ejecución | No |
| Terminado | No |

- El día se bloquea cuando empieza su fase de video. Si no tiene video, al empezar el día.
- Los cambios en días futuros no afectan el reloj, las transacciones, los precios ni el día en curso.
- El backend rechaza la edición de un día bloqueado (error nuevo, p. ej. `beErrorNewsDayLocked`). El front deshabilita los controles de esos días.
- Si el cambio llega después de que se emitió `NewsPrefetch` para ese día, el servidor vuelve a emitir `NewsPrefetch` con el video nuevo (ver Precarga). Alternativa pendiente de decidir: bloquear el día al emitir la precarga.

## Fase de video en el timeline

Si un día tiene video seleccionado, antes de arrancar su reloj hay una fase de video que dura lo que el video. Así el participante conserva todo `secondsPerDay` para operar.

| Etapa (día de 30 s, video de 10 s) | Duración |
| --- | --- |
| Fase de video | 10 s |
| Día simulado (reloj corriendo) | 30 s |
| Total | 40 s |

### Flujo

1. El payload del round trae `dayVideos: [{ day, durationMs }]`, sin URLs. Si cambia la selección o el video de un día futuro, el servidor reenvía `TradingRoundUpdate` con la lista actualizada.
2. Termina el día N. El reloj local ve que el día N+1 está en `dayVideos`: se detiene, pasa a `day = N+1` con `daySeconds = 0` y entra en el estado `VIDEO` durante `durationMs`. El servidor hace la misma cuenta y bloquea la edición de ese día.
3. Durante la fase el mercado no opera (pendiente de confirmar). La Big Screen y el lobby del estudiante reproducen el video; las demás pantallas del board muestran "Video de noticias en curso".
4. Al terminar la fase: estado `IN_PROGRESS`, se piden las noticias, acciones y leaderboard del día N+1, se muestran las noticias escritas (máximo 4) y arranca el reloj desde 0.
5. Si el día no tiene video seleccionado, no hay fase y todo sigue como hoy.
6. Quien entra o se reconecta durante la fase recibe `status: VIDEO` y `videoPhaseRemainingMs`, y el servidor le reenvía `NewsPrefetch` con la URL del video.

**Por qué una lista y no un evento del servidor:** hoy el cambio de día lo calcula el navegador, sin esperar al servidor. Con un evento al terminar el día, el reloj seguiría corriendo hasta que llegue el mensaje y habría que corregirlo después. Con `dayVideos` todas las pantallas cortan en el mismo instante, igual que hoy cambian de día, y `TimelineRefresh` corrige como siempre.

### Relación con la spec de duración variable

La spec "Variable Day Duration Within a Trading Round Lap" agrega `dayExceptions` por lap para cambiar `secondsPerDay` en días concretos. No se usa para los videos, porque sumar el video al día (60 + 10 = 70 s) no cumple el FSD:

- El reloj y el mercado correrían durante el video, y el Timer mostraría 70 s.
- Cambia la duración configurada del día, que el FSD pide no tocar. Si el motor de precios avanza por segundo, cambian los precios.
- La selección y el video cambian en vivo, así que las excepciones dejarían de ser configuración fija del lap.

`dayExceptions` puede existir para su propósito original (días con otra duración), sin relación con los videos.

### Cambios en el front

Todo vive en `src/core/utils/ws-competition-timeline.js` y reutiliza el patrón del countdown de inicio de round: `startCountdown(ms)`, luego `setStatus(...)` y luego `startDayCount()`.

**Payload del round** (`TradingRoundUpdate`, `TradingRoundStart`, `TimelineRefresh`):

```json
{
  "roundId": 123, "status": 2, "currentDay": 3, "currentDaySeconds": 41, "secondsPerDay": 60,
  "dayVideos": [ { "day": 4, "durationMs": 10000 }, { "day": 6, "durationMs": 14800 } ],
  "videoPhaseRemainingMs": 0
}
```

**Estado:** `TRADING_ROUND_STATUS.VIDEO` nuevo en `src/core/utils/constants.js` (valor a acordar con backend), `timelineStatus.isVideoPhase` y `timelineStatus.videoPhase = { day, remainingMs }`, con su rama en `setStatus()`. `startVideoPhase(ms)` es una copia de `startCountdown` que activa `isVideoPhase` y descuenta `remainingMs`.

**Cambio de día en `startDayCount`:**

```js
dayTimer = setInterval(() => {
  const round = timelineStatus.tradingRound
  round.daySeconds += 1
  if (round.daySeconds >= round.secondsPerDay) { // >= en vez de ===
    round.daySeconds = 0
    round.day += 1
    const video = round.dayVideos?.find(v => v.day === round.day)
    if (video && round.day <= round.numberOfDays) {
      clearInterval(dayTimer)
      dayTimer = null // el reloj se detiene
      startVideoPhase(video.durationMs).then(() => {
        setStatus(Constants.TRADING_ROUND_STATUS.IN_PROGRESS)
        startDayCount() // arranca el día N+1 desde 0
      })
      return
    }
  }
  // ... resto igual (laps, fin del round)
}, 1000)
```

**`loadTradingRound`:** guarda `round.dayVideos` en `timelineStatus.tradingRound`. Si llega `status: VIDEO`, hace `await startVideoPhase(round.videoPhaseRemainingMs)` en lugar del countdown. Así funcionan la reconexión y las correcciones de `TimelineRefresh` en plena fase.

**Noticias sin cambios:** el watcher `tradingRoundInProgress` usa la clave `${day}|${isInProgress}` y solo pide noticias si `isInProgress && daySeconds === 0`. Durante la fase `isInProgress` es `false`, así que las noticias, acciones y leaderboard del día N+1 se piden recién al terminar el video. Ese es el orden del FSD sin lógica extra.

**Qué muestra cada pantalla con `isVideoPhase`:**

| Pantalla | Durante la fase |
| --- | --- |
| Big Screen (la del video) | `NewsVideoPlayer` toma de la caché el video que llegó con `NewsPrefetch` para el día N+1 y lo reproduce con sonido |
| Otras pantallas del board | "Video de noticias en curso" con `videoPhase.remainingMs` |
| Portfolio | Abre `NewsModal` con el video desde la caché (autoplay, con sonido si el navegador lo permite) y deshabilita el trading. Las noticias escritas aparecen en el mismo modal al terminar la fase |
| Timer | `secondsPerDay` completo, quieto (`daySeconds` en 0) |

**Ejemplo (días de 60 s, el día 4 tiene un video de 10 s):**

```
t=0     empieza el día 3                    IN_PROGRESS
t=30    NewsPrefetch(día 4) -> Big Screen y lobby descargan el video
t=60    daySeconds llega a 60 -> day=4, el reloj se detiene
        dayVideos tiene el día 4 -> VIDEO, remainingMs=10000
        Big Screen: play() con sonido. Lobby: NewsModal con el video, trading bloqueado
t=70    termina la fase -> IN_PROGRESS, daySeconds=0
        el watcher pide NewsGetNextDay(4), acciones y leaderboard
        el board muestra las noticias escritas; en el lobby aparecen en el mismo NewsModal
t=130   termina el día 4 (60 s completos de trading)
```

**Flags existentes que hay que tocar:**

- `isTradingRound` en `ws-competition-timeline.js` es `isInProgress || isPaused || isCountdown`: sumar `isVideoPhase`, o las pantallas creen que no hay round activo.
- `src/modules/Portfolio/Components/Portfolio.vue` bloquea el trading con `isPaused || isCountdown`: sumar `isVideoPhase`.
- `Timeline.vue` y `TimelineQuick.vue` deshabilitan los controles del director durante el countdown: decidir si también durante la fase.
- El `<video>` de la Big Screen no debe volver a montarse con cada `TimelineRefresh` (`loadTradingRound` llama a `resetTimers()`): usar el día como `key`, no el estado.
- `Portfolio.vue` abre `NewsModal` también cuando `isVideoPhase` pasa a `true` (hoy lo abre `setCurrentNews()` al cambiar `newsPerDay`). Cuando llegan las noticias escritas, el modal no se cierra ni se vuelve a abrir: solo se completa.

## Precarga

La Big Screen y el portfolio precargan: descargan completo el video seleccionado del día siguiente unos 30 s antes de que termine el día. En la Big Screen, así la fase de video arranca sin espera. En el lobby del estudiante, así el video arranca en NewsModal al empezar la fase y después queda en caché para Historical News.

### Por qué la decide el servidor

Una noticia mueve precios: verla antes da ventaja para operar. Por eso el front nunca conoce URLs de días futuros por su cuenta. El servidor conoce el `secondsPerDay` real de cada día (puede cambiar por lap dentro del round) y su reloj no se desfasa como el del navegador.

### El evento `NewsPrefetch`

- Cuando faltan `lead` segundos para terminar el día, el servidor emite **una vez** `NewsPrefetch(roundId, day + 1, video)` con el video seleccionado del día siguiente.
- `lead = min(30 s, 50% de la duración efectiva del día en curso)`, con el máximo configurable por competencia.
  - **Duración efectiva:** el `secondsPerDay` real del día que está terminando. Si ese día tiene una excepción en `dayExceptions` (spec "Variable Day Duration Within a Trading Round Lap"), se usa la excepción, no el valor por defecto del lap. Es el mismo dato que el servidor ya usa para avanzar los días.
  - **Ejemplos:** día de 45 s por excepción → 22,5 s; día de 60 s → 30 s; día de 300 s → 30 s.
  - **Por qué no el 50% puro:** la descarga depende del peso del archivo y de la red, no de cuánto dura el día. Con un día de 300 s, el 50% daría 150 s de anticipación y ampliaría la ventana en la que el video se puede ver antes de publicarse, cuando la descarga necesita unos segundos.
  - El cálculo lo hace el servidor al decidir cuándo emitir `NewsPrefetch`. El front no calcula la ventana.
- Lleva solo la URL y los metadatos del video, sin título ni texto de la noticia.
- Lo usan la Big Screen y el portfolio, así que va a todo el grupo del round. El portfolio no lo muestra hasta que empieza la fase de video de ese día.
- **Día 1:** el servidor lo emite al empezar el countdown del round.
- **Entrada tarde o reconexión:** si el cliente se suscribe dentro de la ventana de `lead` o durante la fase de video, el servidor le reenvía el `NewsPrefetch` pendiente. Durante la fase se descarga con prioridad P0.
- **Cambio dentro de la ventana:** si antes de que empiece la fase de video se reemplaza el video o cambia la selección, el servidor emite otro `NewsPrefetch` para el mismo día. El front cancela la descarga anterior de ese día.
- **Pausa en la ventana:** la descarga sigue; las URLs ya llegaron.

**Contrato de NewsPrefetch (propuesto).** Es un evento servidor → cliente, no una invocación: el cliente no envía nada y no hay respuesta ni confirmación. Basta con estar suscrito al round con `NewsSubscribe(roundId)`.

| Parámetro | Tipo | Contenido |
| --- | --- | --- |
| `roundId` | Mismo tipo que en `NewsSubscribe` | Round al que pertenece el día. El front ignora el evento si no coincide con `tradingRound.id` |
| `day` | Entero | Día cuyo video se reproduce en la próxima fase de video: día actual + 1 (1 cuando se emite en el countdown) |
| `video` | Objeto | El `selectedVideo` de ese día: `newsId`, `url`, `sizeBytes`, `durationMs`, `width`, `height`, `hasAudio`, `posterUrl: null` |

```js
// ws-competition.js
connection.on('NewsPrefetch', (roundId, day, video) => {
  // video = { newsId: 812, url, sizeBytes: 8734120, durationMs: 10000,
  //           width: 1280, height: 720, hasAudio: true, posterUrl: null }
  if (!VideoPreloadService.isEnabled) return // Big Screen y portfolio (no read-only)
  if (`${roundId}` !== `${currentRoundId}`) return
  VideoPreloadService.enqueue(video.url, 'P2', video.sizeBytes, { day })
})
```

Si el día siguiente no tiene un video confirmado (subido, validado y seleccionado), el servidor no emite el evento. Si llega un segundo `NewsPrefetch` para el mismo `day`, `enqueue` cancela la descarga anterior de ese día. El handler no retorna nada; su único efecto es encolar la descarga.

### Mecanismo en el front: `VideoPreloadService`

```
enqueue(url, priority, sizeBytes)
  -> cola por prioridad -> máx. N descargas simultáneas -> fetch(url)
  -> Response guardada en Cache Storage ('smc-news-videos-v1')

getPlayableSrc(url)
  -> caches.match(url) -> blob -> URL.createObjectURL -> <video src>
  -> si no está: espera la descarga en curso o usa el fallback
```

El servicio separa descargar de reproducir. `enqueue` lo disparan los eventos del websocket y solo deja el archivo en disco. `getPlayableSrc` lo llama `NewsVideoPlayer` al montarse para saber qué poner en `video.src`.

**Precarga (`enqueue`):**

1. `NewsPrefetch` → P2 (Big Screen y portfolio); `NewsPrefetch` reenviado durante la fase o `NewsUpdate` con el video del día en curso → P0, si no estaba (Big Screen y lobby). Historical News → P3 (portfolio), solo los que no estén ya en caché.
2. La cola toma la de mayor prioridad (máx. N a la vez) y hace `fetch(url, { signal })`.
3. Si `res.ok`, `cache.put(url, res)` en `'smc-news-videos-v1'`.
4. Un `Map` url → promesa evita descargar dos veces el mismo archivo.

**Qué se guarda:** no es un blob. Cache Storage guarda pares Request → Response: la respuesta HTTP completa (status, headers y body en disco), tal como llega del `fetch`. El blob se crea recién al reproducir, así que solo pasa a memoria el video que está en pantalla.

```js
// enqueue: guardar
const res = await fetch(url, { signal })
if (res.ok) await cache.put(url, res)

// getPlayableSrc: leer
const cached = await caches.match(url)
const blob = await cached.blob()
video.src = URL.createObjectURL(blob)
```

**`getPlayableSrc(url)` devuelve:**

- En caché: un blob URL. Arranca al instante, sin red.
- Descargando: espera esa promesa y devuelve el blob URL.
- Ni una ni otra: la URL remota (fallback) y cancela la descarga de la cola.

Al desmontar, el player llama a `URL.revokeObjectURL`. Dos cuidados: `cache.put` rechaza respuestas 206 (rango parcial), así que el `fetch` debe pedir el archivo entero y recibir 200; y la respuesta debe ser CORS, no opaca, para poder leer el blob.

Puntos de integración:

- `ws-competition.js`: handler nuevo `NewsPrefetch` (encola P2). La fase de video no necesita handler propio: llega en el payload del round (ver Fase de video en el timeline).
- `ws-competition-news.js`: `loadNews` y `appendNews` encolan con P0 el `selectedVideo` del día en curso, solo en la Big Screen.
- Watcher de `tradingRound.id` en `ws-competition-timeline.js`: aborta con `AbortController` las descargas del round anterior.
- `VideoPreloadService.isEnabled` se activa en la página de la Big Screen y en el portfolio del estudiante (no en la vista read-only por QR), con un flag de `SignalRMixin` como los `signalRConnect*`.

Como se descarga el archivo entero antes de reproducir, no importa si el MP4 tiene el índice (`moov`) al principio o al final. No hace falta pedir un export "fast start".

### Prioridades

| Prioridad | Qué | Cuándo | Dónde |
| --- | --- | --- | --- |
| P0 | Video del día cuya fase está por empezar o en curso | `NewsPrefetch` reenviado al entrar durante la fase, o `NewsUpdate` | Big Screen y portfolio |
| P2 | Video del día siguiente | `NewsPrefetch` | Big Screen y portfolio |
| P3 | Videos seleccionados de días anteriores | Al abrir Historical News: la página visible | Portfolio |

Una descarga en curso no se cancela por otra de mayor prioridad, salvo que sea del mismo día con otro video. Ante un error de red hay 2 reintentos (1 s y 3 s); después queda en fallback.

### Descargas simultáneas y conexión

| Contexto | Máx. simultáneas | Notas |
| --- | --- | --- |
| Big Screen | 3 | Equipo fijo, buena red |
| Portfolio | 1 | NewsPrefetch (P2) con jitter de 0 a 3 s; P3 al abrir Historical News |

- En el portfolio, con conexión lenta (`navigator.connection.effectiveType` `2g` / `slow-2g`) o `saveData`, no se precarga con NewsPrefetch ni al abrir Historical News. En la fase de video se usa la URL remota; si no llega a tiempo, se muestra Play. `navigator.connection` solo existe en Chromium.
- **Offline:** se pausa la cola y se reanuda con el evento `online`. Reutilizar el handler que ya existe en `ws-competition.js`.
- **Pestaña oculta:** no se inician descargas P3.

### Caché en disco

- Cache Storage (`caches`, cache `smc-news-videos-v1`): guarda en disco, no en RAM. Funciona sin service worker, solo en HTTPS, y sobrevive a recargas.
- La cuota del navegador no sirve como límite. Es por origen, compartida con IndexedDB, y muy alta: Chrome, Edge y Safari 17+ permiten cerca del 60% del disco; Firefox, el menor entre 10% del disco y 10 GB. En incógnito es mucho menor. Si el disco se llena, el navegador borra el origen completo.
- Tope propio por pantalla, el que se alcance primero:
  - Board: 200 MB o 6 videos.
  - Portfolio y lobby: 150 MB o 4 videos (día en curso, día siguiente y la página visible del histórico).
- Cache Storage no informa el tamaño de cada entrada. El servicio lleva un índice en `localStorage` (`smc-news-videos-index`) con `url`, `sizeBytes`, `roundId`, `day` y `lastUsedAt`. Si el índice falta o no coincide con `cache.keys()`, se vacía la caché.
- Antes de guardar, si el video nuevo supera el tope, se borra por LRU: primero el histórico, después los rounds anteriores. Nunca se borra el video del día en curso ni el del día siguiente. Si aun así no entra, no se guarda y se usa la URL remota.
- También se consulta `navigator.storage.estimate()`: si `quota - usage` es menor que el tamaño del video más 50 MB de margen, no se guarda.
- Si `cache.put` lanza `QuotaExceededError`, se aplica la misma limpieza y el video se reproduce desde la URL remota.
- Solo se guardan respuestas 200 con CORS. Chrome cuenta cada respuesta opaca con un relleno de varios MB, que gastaría cuota sin control.
- Se vacía al cambiar de competencia (`subscribe` con otro `competitionId`) y al cerrar sesión.
- Las URLs inmutables evitan contenido viejo.

**Qué se guarda en Cache Storage:** solo los archivos de video, una entrada por video en `smc-news-videos-v1`.

| Parte | Contenido | Ejemplo |
| --- | --- | --- |
| Clave | URL del video (GET) | `https://cdn.../news-videos/8f3a2c...e1.mp4` |
| Cuerpo | Bytes del MP4 completo | Hasta 25 MB |
| Headers | Los que mandó la CDN | `Content-Type: video/mp4`, `Content-Length: 9437184` |

No guarda el texto de la noticia, su efecto económico ni datos del usuario. Como la URL es inmutable, si la entrada existe es el archivo correcto.

**Qué se guarda en localStorage:** una sola clave, `smc-news-videos-index`, de alrededor de 1 KB (el límite de `localStorage` es unos 5 MB por sitio).

```json
{
  "version": 1,
  "competitionId": 8264,
  "entries": {
    "https://cdn.../8f3a2c...e1.mp4": {
      "sizeBytes": 9437184,
      "roundId": 512,
      "day": 3,
      "kind": "next",
      "lastUsedAt": 1765200000000
    },
    "https://cdn.../4b7d90...a2.mp4": {
      "sizeBytes": 20971520,
      "roundId": 511,
      "day": 5,
      "kind": "historic",
      "lastUsedAt": 1765190000000
    }
  }
}
```

| Campo | Uso |
| --- | --- |
| `version` | Si cambia el formato, se descarta el índice y se vacía la caché |
| `competitionId` | Si no coincide con la competencia actual, se vacía todo |
| `sizeBytes` | Sumar lo ocupado y compararlo con el tope. Sale de `NewsPrefetch` o de `blob.size` |
| `roundId` y `day` | Saber si el video es del día en curso, del siguiente o de un round anterior |
| `kind` | `current`, `next` o `historic`: define el orden de borrado |
| `lastUsedAt` | Se actualiza al reproducir. Entre videos del mismo tipo se borra primero el que lleva más tiempo sin usarse |

**Por qué en dos lugares:** Cache Storage sirve para archivos grandes pero no informa el tamaño de cada entrada; `localStorage` es instantáneo pero no sirve para archivos grandes. Al arrancar se comparan: si una URL está en uno y no en el otro, se vacía la caché y se empieza de cero.

**No se guardan** tokens ni datos de sesión, textos de noticias, datos económicos ni URLs de días futuros que el servidor no haya mandado en `NewsPrefetch`.

**Dos pestañas en el mismo navegador** (board y portfolio) comparten índice y caché, y una puede pisar lo que escribió la otra. La comparación al arrancar lo corrige; en el peor caso se vuelve a descargar un video. Alternativa: un índice por pantalla (`smc-news-videos-index-board` y `smc-news-videos-index-portfolio`).

**Diagrama de flujo de la precarga y el borrado:**

&#91;embedded content: precarga y borrado de videos · 6 decisiones, 3 puntos de borrado\]

Solo los recuadros marcados como «Borra videos de la caché» eliminan videos. El vaciado completo pasa al arrancar, si el índice no coincide con la caché, y al cambiar de competencia o cerrar sesión. La limpieza por LRU pasa antes de guardar, cuando no hay espacio, y después de un QuotaExceededError. Si el navegador desaloja el origen por falta de disco, el índice deja de coincidir con la caché y se detecta en el siguiente arranque.

### Memoria

- Solo se crea el blob (`createObjectURL`) del video montado en pantalla.
- Al desmontar el `<video>` se llama a `URL.revokeObjectURL`.
- En `HistoricNewsModal` se revoca al cambiar de página.

### Ancho de banda

La Big Screen y todos los portfolios bajan el video del día siguiente a la vez, en los 30 s de `lead`:

| Video | Por dispositivo |
| --- | --- |
| 9 MB (720p recomendado) | \~2,4 Mbps |
| 25 MB (máximo) | \~6,7 Mbps |

Con 100 portfolios en la misma Wi-Fi, el pico ronda 240 Mbps con videos de 9 MB y 670 Mbps con 25 MB. Para repartirlo: jitter de 0 a 3 s antes de iniciar P2, 1 descarga a la vez por portfolio y sin precarga con conexión lenta. La CDN no alivia la Wi-Fi del lugar: por eso se recomienda 720p al cliente.

### Fallback si la descarga no terminó

Se asigna `video.src` a la URL remota (descarga HTTP normal del archivo, no streaming) y se cancela la descarga de la cola para no bajar el archivo dos veces. Mientras tanto se muestra un placeholder con el título, un indicador de carga y `aspect-ratio` calculado con `width` / `height` del DTO.

En la Big Screen la fase de video dura `durationMs` según el servidor. Si el video arranca tarde, se corta cuando arranca el reloj del día (pendiente de confirmar si se prefiere dejarlo terminar).

## Reproducción y audio

En la Big Screen el video se reproduce solo y con sonido durante la fase de video. En el lobby del estudiante también arranca solo, dentro de NewsModal, al empezar la fase; después se puede volver a ver desde Historical News. Como el navegador puede bloquear el audio automático, la Big Screen combina configuración del equipo, un modal de activación y un fallback de 3 niveles.

### La regla del navegador

Los navegadores no reproducen audio automáticamente si el usuario no hizo antes un gesto (click, tap o tecla) en esa página.

- El gesto vale para toda la pestaña mientras no se recargue. La app es una SPA, así que un click en el login sigue valiendo en el portfolio.
- Se pierde al recargar, al abrir un link directo en otra pestaña o cuando el celular descarta la pestaña.
- Sin sonido (`muted` + `playsinline`) el autoplay casi siempre se permite. Excepción: iOS en modo de bajo consumo.
- Safari en iOS es el más estricto: ni siquiera un gesto previo garantiza el audio.

| Navegador | Autoplay sin sonido | Autoplay con sonido |
| --- | --- | --- |
| Chrome / Edge | Siempre | Después de un gesto en la página |
| Firefox | Siempre | Bloqueado por defecto; se permite después de un gesto |
| Safari macOS | Siempre | Bloqueado por defecto (configurable por sitio) |
| Safari iOS | Sí, salvo modo de bajo consumo | No garantizado |

En código, la señal es la promesa de `video.play()`: si se rechaza con `NotAllowedError`, el navegador bloqueó.

### Piezas

| Pieza | Qué hace |
| --- | --- |
| `NewsVideoPlayer.vue` | Renderiza el `<video>` con el blob de la caché y aplica el fallback. Se usa en la Big Screen, en el NewsModal del lobby y en Historical News |
| `AudioActivationModal` | Big Screen. Modal "Activa el audio para escuchar los videos de noticias durante esta sesión" con el botón "Activar audio" |
| `AudioUnlockService` | Escucha el primer `pointerdown` / `keydown` en `document` (`once`, `capture`) y marca `unlocked = true`. Es solo una pista para la UI |
| Prop `audioEnabled` | Solo `true` en la pantalla de la Big Screen que reproduce con sonido |

### Fallback de 3 niveles

```js
async function playWithFallback(video, wantSound) {
  video.muted = !wantSound
  try {
    await video.play()
    return wantSound ? 'sound' : 'muted'
  } catch (e) {
    if (e.name !== 'NotAllowedError') throw e
  }
  if (wantSound) {
    video.muted = true
    try {
      await video.play()
      return 'muted'
    } catch (e) {
      if (e.name !== 'NotAllowedError') throw e
    }
  }
  return 'blocked'
}
```

| Resultado | UI |
| --- | --- |
| `sound` | Reproducción normal |
| `muted` | Se ve sin sonido + botón "Activar sonido". El click es un gesto: `video.muted = false` funciona |
| `blocked` | Primer frame + botón grande de Play |

&#91;embedded content: fallback de autoplay · 2 intentos, 3 resultados\]

Solo el último nivel exige un toque antes de ver el video; en los otros dos el video siempre arranca solo.

Otros detalles:

- Chrome posterga el autoplay en pestañas ocultas. Si el video no se reprodujo, se reintenta en `visibilitychange` mientras dure la fase.
- `navigator.userActivation.hasBeenActive` sirve como pista para mostrar avisos. La verdad la da `play()`.
- El video se reproduce una vez y queda en el último frame hasta que se muestran las noticias escritas. Sin loop.
- Si `hasAudio` es `false`, no se muestra "Activar sonido".

### Flujo en el lobby del estudiante

El lobby del estudiante (ruta `portfolio_team_lobby`: `PortfolioPage` con `isStudent` y sin read-only) muestra las noticias de cada día en `NewsModal`. Si el día tiene video, el modal se abre al empezar la fase de video: primero el video y después las noticias escritas.

1. Unos 30 s antes de terminar el día llega `NewsPrefetch`. Después del jitter (0 a 3 s), el video se descarga a la caché.
2. Termina el día y el timeline entra en la fase de video. `Portfolio.vue` abre `NewsModal` con `NewsVideoPlayer` y deshabilita el trading.
3. El video arranca solo con `playWithFallback(video, wantSound)`. Casi siempre suena, porque el estudiante ya tocó la pantalla para entrar al lobby. Si el navegador lo bloquea (recarga, Safari iOS), arranca silenciado con "Activar sonido"; en un iPhone en bajo consumo, con Play.
4. Al terminar la fase llegan las noticias del día (`NewsNextDay`) y aparecen en el mismo modal, debajo del video, sin cerrarlo ni reabrirlo.
5. El estudiante cierra el modal cuando quiere. El video queda disponible en Historical News.

- **Día sin video seleccionado:** `NewsModal` se abre como hoy, al arrancar el reloj.
- **Preferencia de sonido:** si el estudiante silencia el video, se guarda `newsVideoSound = 'off'` en `sessionStorage` y los videos siguientes arrancan silenciados. "Activar sonido" la vuelve a `'on'`. `wantSound = (newsVideoSound !== 'off')`.
- **Entrada tarde o reconexión en plena fase:** el servidor reenvía `NewsPrefetch` y se descarga con P0. El video arranca en `video.currentTime = (durationMs - remainingMs) / 1000` para seguir sincronizado con la Big Screen.
- Siguen las condiciones actuales de `NewsModal`: no en pausa, solo estudiante, no read-only.
- **Sonido en la sala:** si los estudiantes están junto a la Big Screen, muchos dispositivos con sonido generan eco. Está en Preguntas abiertas.

### Reproducción en Historical News (portfolio)

En Historical News no hay autoplay. El estudiante abre Historical News y toca Play en el video de un día. Ese toque es un gesto, así que el audio funciona siempre, incluso en Safari iOS.

1. Al abrir `HistoricNewsModal`, se encolan con P3 los `selectedVideo` de la página visible.
2. Cada día con `selectedVideo` muestra su video con controles, en un modal que reutiliza `NewsModal` si es viable.
3. Al tocar Play, `NewsVideoPlayer` usa `getPlayableSrc`: el blob si ya bajó, la URL remota si no.
4. Al cambiar de página o cerrar el modal, se revoca el blob.

- Solo se ven los videos seleccionados de cada día. Los no seleccionados no están disponibles para el estudiante.
- Ver o no el video no afecta el reloj, las transacciones ni el simulador.
- Hoy `setCurrentNews()` de `Portfolio.vue` cierra `HistoricNewsModal` cuando cambia `newsPerDay`. Si el estudiante está viendo un video al empezar un día, se corta. Hay que cambiar ese comportamiento.

### Flujo en la Big Screen

Los equipos del board son del evento, así que el audio se asegura con configuración más el modal que pide el FSD.

**Preparación (al montar el evento):**

1. Chrome/Edge en modo kiosko con `--autoplay-policy=no-user-gesture-required`, o la política de empresa `AutoplayAllowlist` con el dominio del board.
2. Al abrir la pantalla, si la competencia activa tiene videos seleccionados pendientes, aparece el modal con el botón "Activar audio". El toque del operador es el gesto que habilita el sonido.
3. El modal aparece una vez por carga de página y vuelve si se recarga o se reabre el navegador y quedan videos pendientes. No pausa la competencia ni el mercado.

**Durante el evento:**

1. Unos 30 s antes de terminar el día llega `NewsPrefetch` y se descarga el video.
2. Termina el día: el reloj local ve el día siguiente en `dayVideos` y entra en la fase de video (estado `VIDEO`).
3. `NewsVideoPlayer` con `audioEnabled = true` reproduce una vez con sonido. Las demás pantallas muestran "Video de noticias en curso".
4. Al terminar la fase, `NewsBoard` muestra las noticias escritas y arranca el reloj.

- Solo una pantalla reproduce con sonido. Si otra muestra el video, va silenciada para evitar eco.
- `resync()` no recarga la página, así que el toque del operador vale todo el evento. Solo se pierde si se reinicia el navegador.
- Para saber si hay videos pendientes, el backend debe informarlo (p. ej. `hasPendingVideos` en el payload del timeline).

### Errores comunes

- Llamar a `play()` sin manejar la promesa: el video queda negro sin aviso.
- Asumir que scroll o hover desbloquean el audio.
- Probar solo en Chrome de escritorio con la app ya abierta: casi siempre hubo un click antes.
- Activar sonido en más de una pantalla del board.
- Usar la URL remota en vez del blob de la caché: se pierde la precarga.
- Arrancar el reloj del día al empezar el video: la fase de video no cuenta dentro de `secondsPerDay`.

## Accesibilidad de la plataforma

El contenido del video (subtítulos, audiodescripción, contraste, destellos) es responsabilidad de quien lo carga, y la plataforma no lo valida. La plataforma sí garantiza la accesibilidad de sus propios controles:

| Control | Qué cumplir |
| --- | --- |
| Componente de carga | Label visible; progreso con `role="progressbar"` y `aria-valuenow` |
| Radio buttons de selección | Agrupados por día en `fieldset` + `legend` ("Video del día 4"); navegables con teclado |
| Controles de reproducción | Nombre accesible ("Reproducir", "Activar sonido"); operables con teclado |
| Modales (Preview, Historical News, Activar audio) | Foco al abrir, foco atrapado y devuelto al disparador al cerrar. `b-modal` de Bootstrap-Vue ya lo hace |
| Mensajes de validación | Asociados al campo con `aria-describedby` y anunciados con `aria-live` |

## Cambios por capa

### Backend

- [ ] `POST /api/media/videos`: validación por magic bytes, tamaño (25 MB), duración, códec, resolución y `hasAudio`
- [ ] Guardado con nombre inmutable, headers de caché, CORS y CDN
- [ ] `videoMediaId` en la noticia y `video { … }` en sus DTOs
- [ ] `selectedVideoNewsId` por día en templates y competencias, con la reevaluación automática y la copia al crear la competencia
- [ ] `selectedVideo` al nivel del día en `NewsUpdate` y `NewsNextDay`, y copia histórica al bloquear el día
- [ ] Filtro "con video" en el listado de la Library
- [ ] Bloqueo de edición por día (`beErrorNewsDayLocked`)
- [ ] Fase de video: `dayVideos` y `videoPhaseRemainingMs` en `TradingRoundUpdate` / `TradingRoundStart` / `TimelineRefresh`, estado `VIDEO`, reloj y mercado detenidos durante `durationMs`, y reenvío de `NewsPrefetch` a quien se suscribe durante la fase
- [ ] Evento `NewsPrefetch` con `lead` configurable, emisión en el countdown del día 1, reenvío al suscribirse dentro de la ventana y reemisión si cambia el video
- [ ] `hasPendingVideos` para el modal de audio
- [ ] Job de limpieza de media huérfano
- [ ] Errores de validación con las claves de Mensajes de error

### Frontend

- [ ] `FILE_TYPE.NEWS_VIDEO` (25 MB) en `constants.js` y validadores `videoDuration` / `videoPlayable`
- [ ] Componente de carga con Subir, Preview, Subir nuevo y Eliminar, con barra de progreso, en `NewsForm.vue` y en los formularios de Templates y Timeline
- [ ] Radio buttons de selección por día y controles deshabilitados en días bloqueados
- [ ] Library: filtro "Con video" y Preview desde el listado
- [ ] Fase de video en `ws-competition-timeline.js`: estado nuevo, `startDayCount` detenido y `>=` en el cambio de día
- [ ] `VideoPreloadService`: cola, prioridades, Cache Storage y abort por round; P2 en la Big Screen y el portfolio, P0 solo en la Big Screen, P3 en el portfolio
- [ ] Handler `NewsPrefetch` en `ws-competition.js`, y `isVideoPhase` en `isTradingRound`, en el bloqueo de trading de `Portfolio.vue` y en los controles de Timeline
- [ ] `NewsVideoPlayer.vue` con fallback y placeholder
- [ ] Big Screen: `AudioActivationModal`, prop `audioEnabled`, reproducción en la fase y noticias escritas después
- [ ] Historical News: reproducción manual, y que no se cierre al cambiar de día
- [ ] Limpieza de caché al cambiar de competencia y al cerrar sesión
- [ ] Impresión (`PrintNewsPage`): mostrar solo el texto de la noticia
- [ ] Lobby del estudiante: `NewsModal` abierto en la fase con `NewsVideoPlayer`, noticias escritas en el mismo modal, sincronización al entrar tarde y preferencia de sonido

### Operación del evento

- [ ] Checklist de montaje: autoplay habilitado en los equipos del board (flag de kiosko o `AutoplayAllowlist`)
- [ ] Comunicar al cliente la guía de export: MP4 H.264 + AAC, 720p, 4-5 Mbps, máximo 15 s y 25 MB, subtítulos dentro del video y sin destellos

## Cómo probar

| Escenario | Cómo reproducirlo | Resultado esperado |
| --- | --- | --- |
| Validación en front | Subir un MOV, un MP4 de 20 s y uno de 35 MB | Rechazo inmediato con el mensaje del FSD |
| Validación en back | Renombrar un HEVC a `.mp4` y subirlo | Rechazo con el mensaje de códec |
| Selección por defecto | Agregar 3 noticias con video a un día | Queda seleccionada la primera |
| Reevaluación | Borrar la noticia seleccionada | Pasa a la primera noticia con video que quede |
| Bloqueo | Editar un día durante su fase de video | Controles deshabilitados; el backend rechaza |
| Fase de video | Día de 60 s con video de 10 s | 10 s de video con el reloj quieto, después 60 s de día |
| Precarga | DevTools > Network en la Big Screen y en un portfolio | Descarga unos 30 s antes; al empezar la fase no hay request nueva |
| Cambio en la ventana | Reemplazar el video del día siguiente cuando faltan 15 s | Llega otro `NewsPrefetch` y se reproduce el video nuevo |
| Board configurado | Chrome con el flag de autoplay, sin tocar el modal | Video con sonido |
| Board sin configurar | Chrome normal, tocar "Activar audio" | Video con sonido |
| Board sin configurar ni toque | Chrome normal, no tocar el modal | Video silenciado + "Activar sonido" |
| Historical News | iPhone real, tocar Play | Video con sonido |
| Cambio de día con Historical News abierto | Ver un video justo al cambiar el día | El modal no se cierra |
| Cambio de competencia | Entrar a otra competencia | Caché vacía, descargas anteriores abortadas |
| Lobby con video | Entrar al lobby tocando la pantalla y esperar un día con video | NewsModal se abre con el video sonando; al terminar la fase aparecen las noticias en el mismo modal |
| Lobby recargado | Recargar el lobby con F5 y no tocar nada | Video silenciado con "Activar sonido" |
| Lobby en plena fase | Entrar al lobby a mitad de un video | El video arranca en el segundo que va la Big Screen |

## Riesgos

- **Filtración anticipada (aceptado):** con DevTools se puede ver el video del día siguiente hasta 30 s antes, también desde el portfolio. Red del evento: con muchos portfolios en la misma Wi-Fi el pico de la precarga puede saturarla; falta conocer cuántos dispositivos y qué conexión tienen los lugares típicos.
- **Video tarde en la Big Screen:** si la descarga no terminó, el video puede arrancar tarde y cortarse al empezar el reloj.
- **Cambios a último momento:** un video reemplazado pocos segundos antes de su fase puede no estar precargado.
- **Motor de precios:** confirmar con backend que la fase de video no altera precios ni eventos económicos.
- **Backend no revisado:** la parte de backend es propuesta; no se verificó contra su código. Tampoco se confirmó qué días incluye hoy `NewsUpdate` ni si `NewsNextDay` responde solo a quien lo pidió o a todo el grupo.
- **Comportamiento actual del board:** `NewsBoard` muestra el último elemento de `newsPerDay` en lugar de buscar el día actual. Si el orden no es cronológico, el board y el portfolio podrían mostrar días distintos.

## Preguntas abiertas

- [ ] ¿Historical News incluye el día en curso?
- [ ] ¿En qué pantalla del board se reproduce el video (`RightScreen`, `MainScreen` o pantalla completa) y qué muestran las demás?
- [ ] ¿El mercado está cerrado durante la fase de video? ¿Qué muestra el Timer?
- [ ] ¿El día se bloquea al empezar su video (FSD) o al emitirse `NewsPrefetch`?
- [ ] En la tabla 5.2 del FSD, ¿"día posterior al actual en reproducción" significa el día siguiente cuando su video ya empezó?
- [ ] Si el board muestra solo alertas (`alertTypeOption`), ¿se reproduce igual el video?
- [ ] ¿Se acepta 0,5 s de tolerancia en la duración? ¿Se exige AAC o se aceptan videos sin audio?
- [ ] ¿El modal "Activar audio" se oculta solo si nadie lo toca?
- [ ] Si el video arranca tarde, ¿se corta al empezar el reloj o termina?
- [ ] ¿Los estudiantes están en la misma sala que la Big Screen o también hay remotos? Si están en la sala, ¿el video del lobby arranca silenciado por defecto para evitar eco?
- [ ] Si el director pausa en plena fase de video, ¿el video sigue y la fase se congela, o se pausan los dos?
- [ ] ¿El PO aprueba que el lobby del estudiante reproduzca el video del día (desvío del FSD 6.2 y 6.5)?
