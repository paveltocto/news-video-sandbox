# Plan de implementación: videos en noticias (sandbox)

> Guía para Claude Code. Léela completa antes de empezar una fase.
> Fuente funcional: `Videos_en_noticias_documento_funcional.md` (dic 2026, Pavel Tocto Facundo).
> Si algo de este plan choca con el documento funcional, manda el documento; si choca con el FSD, manda el FSD.

## 1. Contexto

- **Qué es:** un sandbox aislado que implementa en el front los videos de noticias del Stock Market Challenge (SMC). No usa backend real ni el repo `ja-smc-front-end`.
- **Cómo:** todo lo externo (SignalR, `POST /api/media/videos`, CDN) pasa por adaptadores inyectables. Hoy son mocks; al integrar se cambian por los reales sin tocar la lógica.
- **Stack:** JavaScript (sin TypeScript), Vue 2.7, `@vue/test-utils` v1, Jest 29 con jsdom, Babel, Playwright 1.63 con Google Chrome (`channel: 'chrome'`), esbuild para los bundles de E2E.
- **Destino final:** el front real usa Vue 2 + Bootstrap-Vue (`b-modal`) y validadores del estilo de Vuelidate (`CustomValidators`). Escribe código fácil de mover a ese repo.

## 2. Estado actual

| Fase | Estado | Archivos |
| --- | --- | --- |
| I0 Contratos, mocks y fakes | ✅ Hecha | `src/contracts/`, `src/mocks/`, `src/fakes/`, `scripts/make-media-fixtures.sh`, `test/fixtures/media/` |
| I1 Constante y validadores | ✅ Hecha | `portable/src/core/utils/news-video/{constants,readVideoMetadata,validators}.js` |
| I2 Componente `NewsVideoField` | ✅ Hecha | `portable/src/modules/News/Components/NewsVideoField.vue`, `e2e/vue-plugin.mjs` |
| I3 Selector por día y Library | ✅ Hecha | `DayVideoSelector`, `NewsVideoFilter`, `NewsVideoPreviewModal`, `NewsVideoPreviewButton` en `portable/src/` |
| R0 Base de portabilidad | ✅ Hecha | `portable/`, `stubs/`, `scripts/check-portable.js`, `e2e/alias-plugin.mjs` |
| R1 Mover lógica de I1 a `portable/` | ✅ Hecha | `portable/src/core/utils/news-video/` |
| R2 Adaptar componentes de I2 e I3 | ✅ Hecha | `portable/src/{core,modules}/`, `portable/INTEGRATION.md` |
| I4 Reproducción | ✅ Hecha | `NewsVideoPlayer`, `playWithFallback`, `soundPreference`, `AudioUnlockService` en `portable/src/` |
| I5 Precarga | ✅ Hecha | `VideoPreloadService`, `videoCacheStore`, `preloadRules` en `portable/src/` |
| R3 Integrar copiando solo lo necesario | ✅ Hecha | `portable/{features.json,patches/,i18n/}`, `scripts/copy-to-front.js`, `scripts/check-patches.js` |
| I6 a I8 | ⏳ Pendientes | ver sección 6 |

Al cerrar I1: 103 pruebas de Jest y 10 de Playwright en verde, 100 % de líneas en `src/news-video/`.

### Piezas existentes que debes reutilizar (no las dupliques)

- `src/contracts/types.js`: `ROUND_STATUS`, `HUB_EVENTS`, `HUB_METHODS`, `VIDEO_ERROR_KEYS` y typedefs JSDoc de los DTOs.
- `src/contracts/fixtures/index.js`: `makeVideo`, `makeNews`, `selectedVideoDay4`, `roundPayload`, `uploadResponse`.
- `src/mocks/rules.js`: `effectiveDaySeconds`, `prefetchLeadSeconds`, `reevaluateSelection`, `hasValidVideo`.
- `src/mocks/MockCompetitionServer.js`: reloj de servidor, fase de video, `NewsPrefetch` con `lead`, selección, bloqueo (`lockAt`), historial y reconexión. Edición con `addNews`, `removeNews`, `setNewsVideo`, `selectVideo`, `reorderNews`; errores con `ServerError.key`.
- `src/mocks/MockCompetitionHub.js`: API `on`/`off`/`invoke` como SignalR; `eventsOf(evento)` para asserts; `disconnect()` para simular caídas.
- `src/mocks/MockMediaApi.js`: `upload(file, { onUploadProgress, signal })`, `failNext(key|'network')`, errores `MediaUploadError.key`. El "backend" valida con `file.meta`.
- `src/fakes/FakeVideoElement.js`: medios declarados con `file.fakeMedia` o `FakeVideoElement.media`, `autoplayPolicy` (`allow`, `muted-only`, `block`), `userGesture`, `finish()`, `instances`, `reset()`.
- `src/fakes/FakeCacheStorage.js`: rechaza 206, cuota con `QuotaExceededError`, relleno de respuestas opacas, `makeFakeResponse`, `evictAll()`.
- `src/fakes/browserStubs.js`: `installObjectURL`, `stubConnection`, `stubStorageEstimate`, `stubUserActivation`, `stubVisibility`, `stubOnline`, `makeFakeFile` (tamaño falso sin reservar memoria).
- `portable/src/core/utils/news-video/validators.js`: `validateNewsVideoFile`.
- `src/i18n/messages.es.js`: textos del sandbox para `$t`; se construye desde `portable/i18n/news-video.json`, donde van las claves nuevas.
- `e2e/server.mjs`: "CDN" local con CORS, Range (206), ETag y `Cache-Control: immutable` en `/media/`.
- `e2e/build.mjs`: empaqueta cada `e2e/entries/x.entry.js` en `e2e/.dist/x.js`.

## 3. Forma de trabajo (obligatoria)

1. **Una fase por vez.** Al terminar una fase, detente y presenta un resumen para revisión. No empieces la siguiente sin aprobación explícita.
2. **Test primero cuando se pueda:** escribe las pruebas de los criterios de aceptación y luego el código.
3. **Cierre de fase:** `npm test` y `npm run e2e` en verde, `check:portable`, `check:patches` y `lint` sin problemas, cobertura de líneas ≥ 90 % en el código de producción nuevo (`portable/src/**`), README actualizado (tabla de fases y decisiones).
4. **Resumen para revisión:** qué se hizo, decisiones tomadas, desvíos del plan, dudas abiertas y conteo de pruebas.
5. **Nada de red real:** sin backend, sin CDN externas. Los E2E usan solo `e2e/server.mjs`.
6. **No toques I0 e I1** salvo para corregir un bug; si lo haces, dilo en el resumen.
7. **Sin commits:** los cambios quedan sin confirmar para que Pavel los revise; el commit lo hace Pavel o lo pide.

## 3b. Código copiable al front (manda sobre las secciones 4 y 6)

Todo el código de producción vive en `portable/src/`, con las **mismas rutas que en `ja-smc-front-end`**:
al integrar se copia encima de su `src/`.

| Carpeta en `portable/src/` | Contenido |
| --- | --- |
| `core/utils/news-video/` | constantes, validadores, reglas, lógica pura |
| `core/components/news-video/` | componentes compartidos (modal de preview, player) |
| `core/services/news-video/` | precarga y caché |
| `modules/News/Components/` | `NewsVideoField`, `DayVideoSelector`, filtro de Library |
| `modules/News/Services/` | `NewsVideoService.js` (adaptador real con `@/http`) |
| `modules/News/Mixins/`, `core/mixins/news-video/` | mixins que reducen las ediciones en el front |

- Solo archivos nuevos; imports solo a archivos portables, paquetes del front o `@/http`,
  `@/core/components` y `@/core/mixins` (simulados en `stubs/`). Lo comprueba `npm run check:portable`.
- Mocks, fakes, stubs y pruebas no se copian.
- Componentes como en el front: Bootstrap-Vue, `CustomModal`, `$t()`, Stylus, ESLint + Prettier.
- Los cambios a archivos existentes del front van como parches en `portable/patches/` y se explican en
  `portable/INTEGRATION.md`.

**Regla para I6 a I8: cada función se puede integrar sola.**
- Entrega su entrada en `portable/features.json`, su parche (si toca el front) y sus claves en
  `portable/i18n/news-video.json`.
- En cada archivo del front quedan como máximo unas pocas líneas; la lógica va en archivos nuevos
  (componente envoltorio, mixin o servicio).
- En I6, el handler `NewsPrefetch` y la fase de video van en archivos nuevos que el front solo invoca.
- Antes de cerrar la fase: ensayar copia + parche + `lint`, formato y `build` sobre una copia temporal
  del front.

**Fases:** R1 mueve la lógica de I1 y saca `hasValidVideo` y las claves de error de mocks y contratos.
R2 adapta I2 e I3, crea `NewsVideoService.js` y `INTEGRATION.md`, y se verifica copiando el front a una
carpeta temporal para correr `build` y `lint` (nunca sobre el repo real). Después siguen I4 a I8.

**A tener en cuenta del front** (reproducido en `stubs/http.js`):
- `@/http` solo resuelve respuestas con estado `200`: el backend no debe responder `201` en la subida.
- Sin respuesta (red caída o cancelación) rechaza con `TypeError`.
- axios 0.21.4 no soporta `signal`: el adaptador usa `CancelToken`.

## 4. Convenciones de código

- **Estructura:** código de producción en `portable/src/` (ver 3b). Mocks y fakes en `src/mocks/` y `src/fakes/`.
- **Pruebas:** unitarias en `test/unit/`, integración en `test/integration/`, E2E en `e2e/specs/` con páginas en `e2e/pages/` y entries en `e2e/entries/`.
- **Inyección de dependencias:** todo lo del navegador o de la red entra por opciones o props, con valores por defecto reales: `createVideo`, `fetch`, `caches`, `storage` (localStorage), `now`, `random`, `MediaApi`, hub, `resolveSrc`. Así se prueba con fakes y se integra sin cambios.
- **Vue 2.7 Options API** (igual que el front real). Con Bootstrap-Vue y `CustomModal`, como el front; los textos visibles pasan por `$t(key)`.
- **Timers:** usa `setTimeout`/`setInterval` (compatibles con `jest.useFakeTimers()`). Para microtareas en fakes usa `Promise.resolve().then`.
- **Nombres:** los del documento (`NewsVideoPlayer`, `VideoPreloadService`, `AudioActivationModal`, `NewsPrefetch`, `dayVideos`, `isVideoPhase`, etc.).
- **Accesibilidad:** progreso con `role="progressbar"` y `aria-valuenow`; errores con `aria-describedby` + `aria-live`; radios agrupados en `fieldset` + `legend`; controles con nombre accesible y operables con teclado; modales con foco al abrir, foco atrapado y devuelto al cerrar.
- **Comentarios y textos en español.**

## 5. Valores por defecto aprobados

| Tema | Valor | Dónde vive |
| --- | --- | --- |
| Tamaño máximo | 25 MB = 26.214.400 bytes | `NEWS_VIDEO.maxSizeBytes` |
| Tolerancia de duración | 0 s | `NEWS_VIDEO.durationToleranceSec` |
| Video vertical 1080×1920 | Se rechaza | `NEWS_VIDEO.allowPortrait` |
| Bloqueo del día | Al empezar su video | `MockCompetitionServer({ lockAt: 'videoStart' })` |
| Video que arranca tarde | Se corta cuando arranca el reloj del día | opción `latePolicy: 'cut'` en I4/I6 |
| Mercado durante la fase | Cerrado (trading bloqueado) | `isTradingBlocked` en I6 |
| Prioridad P0 | Big Screen **y** portfolio (corrige la contradicción del doc) | I5 |
| Sonido en el lobby | Intenta con sonido; fallback de 3 niveles | I4 |
| Pausa del director en plena fase | El video sigue; la fase se congela (configurable) | I6, opción `pausePolicy` |

Cada valor pendiente del documento debe quedar como opción configurable, no fijo en el código.

## 6. Fases pendientes

### I2. Componente de carga `NewsVideoField`

**Depende de:** I0, I1.

**Preparación:** agrega a la config de Jest `moduleFileExtensions: ['js', 'json', 'vue']` y `transform: { '^.+\\.vue$': '@vue/vue2-jest', '^.+\\.js$': 'babel-jest' }`. Para el E2E, empaqueta el componente con esbuild (plugin de Vue 2 o un render function) o una página que monte Vue 2 desde `node_modules/vue/dist/vue.js` servido por `e2e/server.mjs` (agrega la ruta).

**Alcance**
- `src/news-video/components/NewsVideoField.vue` con las acciones Subir, Preview, Subir nuevo y Eliminar.
- Props: `value` (el `video` actual del DTO o `null`), `mediaApi` (inyectado), `disabled` (día bloqueado), `t`.
- Emite `input` con `{ videoMediaId, video }` al subir y `{ videoMediaId: null, video: null }` al eliminar (compatible con `v-model`).
- Valida con `validateNewsVideoFile` antes de subir; muestra el progreso de `onUploadProgress`; permite cancelar (`AbortController`) y reintentar solo el video.
- Errores del front y del backend se muestran con `translate(key)`.
- Preview con `<video controls>` y object URL del archivo local (o `value.url` si ya existía), revocado al cambiar o desmontar.

**Criterios de aceptación**
- Un archivo inválido nunca llama a `mediaApi.upload`.
- El progreso va de 0 a 100 y se refleja en `aria-valuenow`.
- Al reemplazar, el video anterior se mantiene hasta que el nuevo termina de subir; si la subida nueva falla, sigue el anterior.
- Eliminar emite `null` y no toca otros campos.
- Un error de red permite reintentar sin volver a elegir el archivo.
- Con `disabled`, todos los controles quedan deshabilitados.
- Todo se opera con teclado; el input tiene label visible; el error está asociado con `aria-describedby` y se anuncia con `aria-live`.

**Pruebas**
- Unitarias (VTU + `FakeVideoElement` + `MockMediaApi` + fake timers): estados vacío, validando, subiendo, listo, error y deshabilitado; cancelación; reintento; revocación de object URLs.
- Integración: un `NewsFormDemo.vue` de prueba con el campo; al guardar, el payload trae `videoMediaId` (o `null`).
- E2E (Chrome): elegir `invalid-h264-720p-20s.mp4` muestra el mensaje y no hay request; elegir `valid-h264-aac-720p-10s.mp4` muestra el progreso, luego el Preview reproducible.

### I3. Selector de video por día y Library (parcial)

**Depende de:** I0.

**Alcance**
- `DayVideoSelector.vue`: `fieldset` + `legend` ("Video del día N"); un radio por noticia con video válido (`hasValidVideo`); botón Preview por noticia.
- Props: `day`, `news` (en orden del listado), `selectedVideoNewsId` (lo que devuelve el servidor), `locked`, `t`. Emite `select(newsId)`.
- **El front no reimplementa la reevaluación:** muestra lo que devuelve el servidor. Si `selectedVideoNewsId` viene `null` y hay videos, marca visualmente la primera noticia con video y emite `select` una vez.
- `NewsVideoPreviewModal.vue` reutilizable (lo usan I2, I3 y la Library).
- Library: toggle "Con video" (filtro en el cliente sobre datos mock; al integrar pasa a ser parámetro del backend) y Preview desde el listado sin abrir el formulario.

**Criterios de aceptación**
- Radios excluyentes dentro del día e independientes entre días.
- Noticias sin video o con `video.valid === false` no tienen radio.
- Con `locked`, radios y Preview deshabilitados para editar (el Preview puede seguir disponible solo para ver).
- Navegable con flechas y Tab.

**Pruebas**
- Unitarias de render, selección, teclado y bloqueo.
- Integración con `MockCompetitionServer`: borrar la noticia seleccionada, quitar su video, reordenar, agregar; la UI refleja la selección que devuelve el servidor. Editar un día bloqueado muestra el mensaje de `beErrorNewsDayLocked`.

### I4. Reproducción

**I4a. Lógica sin UI** (depende de I0)
- `playWithFallback(video, wantSound)` → `'sound' | 'muted' | 'blocked'`, exactamente como el documento: un error que no es `NotAllowedError` se propaga.
- `AudioUnlockService`: escucha el primer `pointerdown`/`keydown` en `document` (`once`, `capture`) y marca `unlocked`. Solo es una pista para la UI.
- `soundPreference`: `newsVideoSound` en `sessionStorage` (`'on'`/`'off'`), `wantSound = pref !== 'off'`.

**I4b. `NewsVideoPlayer.vue`** (depende de I4a; usa la interfaz de `getPlayableSrc` de I5, que en I4 se inyecta como `resolveSrc`)
- Props: `video` (`selectedVideo`), `resolveSrc(url) → Promise<string>`, `autoplay`, `audioEnabled`, `wantSound`, `startAtMs`, `phaseEndsAt` u opción `latePolicy`, `t`.
- Placeholder con título, indicador de carga y `aspect-ratio: width / height` mientras resuelve el src.
- Estados: `sound` (normal), `muted` (botón "Activar sonido"; el click hace `muted = false` y guarda `'on'`), `blocked` (primer frame + botón grande de Play).
- Silenciar manualmente guarda `'off'`. Con `hasAudio: false` no aparece "Activar sonido".
- Sin loop: al terminar queda en el último frame.
- Si `play()` no arrancó y la pestaña estaba oculta, reintenta en `visibilitychange` mientras dure la fase.
- `currentTime = startAtMs / 1000` para sincronizarse al entrar tarde.
- Revoca el blob URL al desmontar (exactamente una vez). El padre usa el día como `key`.

**Criterios de aceptación:** la tabla de 3 niveles del documento; todas las reglas anteriores.

**Pruebas**
- Unitarias de `playWithFallback` con todas las combinaciones de `autoplayPolicy`, `userGesture` y `wantSound`; errores ajenos se propagan.
- Unitarias de `AudioUnlockService` y `soundPreference`.
- VTU del player con `FakeVideoElement` e `installObjectURL`.
- E2E (Chrome real, sin backend, con `/media/` de `e2e/server.mjs`):
  - sin flag de autoplay ni gesto → silenciado con "Activar sonido";
  - con un click previo en la página → con sonido;
  - con `--autoplay-policy=no-user-gesture-required` (proyecto Playwright aparte con `launchOptions.args`) → con sonido sin gesto;
  - "Activar sonido" quita el `muted`.
  Para saber si suena, lee `video.muted` y `!video.paused`.

### I5. `VideoPreloadService`

**Depende de:** I0. Divide en tres sub-entregas, con revisión al final de I5 completa.

**I5a. Cola**
- `enqueue(url, priority, sizeBytes, meta)` con prioridades `P0`, `P2`, `P3`; máximo de descargas simultáneas configurable (Big Screen 3, portfolio 1).
- Deduplicación con `Map` url → promesa.
- Una descarga en curso no se interrumpe por otra de mayor prioridad, salvo que sea **del mismo día con otro video** (se cancela la anterior).
- 2 reintentos ante error de red (1 s y 3 s); después, fallback.
- `abortRound(roundId)`, `abortAll()`, `isEnabled`.
- `getPlayableSrc(url)`: en caché → blob URL; descargando → espera y devuelve blob URL; ninguno → URL remota y cancela lo que esté en cola para esa url.
- Inyectables: `fetch`, `caches`, `storage`, `now`, `random`, `setTimeout`.

**I5b. Persistencia**
- Cache Storage `smc-news-videos-v1`; `fetch` sin header Range; solo se guardan respuestas `200` no opacas.
- Índice `smc-news-videos-index` en localStorage: `{ version, competitionId, entries: { url: { sizeBytes, roundId, day, kind, lastUsedAt } } }`.
- Al arrancar compara índice y `cache.keys()`; si no coinciden, vacía todo.
- Topes: Big Screen 200 MB o 6 videos; portfolio 150 MB o 4.
- LRU antes de guardar: primero `historic`, después rounds anteriores; nunca `current` ni `next`. Si aun así no entra, no guarda y usa la URL remota.
- `navigator.storage.estimate()`: si `quota - usage < sizeBytes + 50 MB`, no guarda.
- `QuotaExceededError` → misma limpieza y URL remota.
- `clear()` para el cambio de competencia y el logout; `lastUsedAt` se actualiza al reproducir.

**I5c. Políticas de red**
- Jitter aleatorio de 0 a 3 s antes de iniciar un P2 en el portfolio.
- Portfolio con `effectiveType` `2g`/`slow-2g` o `saveData`: sin precarga P2 ni P3 (sin `navigator.connection`, se precarga).
- Offline: la cola se pausa; se reanuda con el evento `online`.
- Pestaña oculta: no inicia descargas P3.

**Criterios de aceptación:** todas las reglas anteriores; nunca se supera el máximo de simultáneas; un segundo `NewsPrefetch` del mismo día cancela la descarga anterior.

**Pruebas**
- Unitarias con fake timers, `jest.fn` como `fetch`, `FakeCacheStorage` y un localStorage limpio: una prueba por regla.
- Integración: `MockCompetitionServer` + hub + servicio: el `NewsPrefetch` deja el video en caché; al empezar la fase `getPlayableSrc` devuelve un blob sin llamar a `fetch` de nuevo; un cambio de round aborta descargas.
- E2E (Chrome): la precarga real contra `e2e/server.mjs` guarda en Cache Storage (`caches.match` desde la página); verifica que la respuesta es 200 con CORS y que `blob.size` coincide con el archivo.

### I6. Reloj con fase de video y handler `NewsPrefetch` (lógica pura)

**Depende de:** I0.

**Alcance**
- `portable/src/core/utils/news-video/dayClock.js`: reducer puro `dayClock(state, event) → { state, effects }` con eventos `tick` (1 s), `phaseTick(ms)`, `phaseEnd`, `load(payload)` (TradingRoundUpdate/Start/TimelineRefresh), `pause`, `resume`.
  - Replica `startDayCount` del front: al llegar a `secondsPerDay` (comparando con `>=`) avanza el día; si el día nuevo está en `dayVideos` y `day <= numberOfDays`, pasa a `VIDEO` con `remainingMs = durationMs` y emite el efecto `startVideoPhase`; al terminar vuelve a `IN_PROGRESS` con `daySeconds = 0` y emite `fetchDayData(day)`.
  - Respeta `dayExceptions` para la duración efectiva.
  - `load` con `status: VIDEO` reconstruye la fase con `videoPhaseRemainingMs`.
  - Un `load` en plena fase corrige `remainingMs` sin reiniciar la fase (el `key` del player no cambia).
- Predicados: `isVideoPhase`, `isTradingRound` (`isInProgress || isPaused || isCountdown || isVideoPhase`), `isTradingBlocked` (`isPaused || isCountdown || isVideoPhase`), `shouldFetchNews(prevKey, state)` que simula la clave `${day}|${isInProgress}` del watcher.
- `createNewsPrefetchHandler({ service, getRoundId, isEnabled, priority })`: ignora otro `roundId` y encola con P2 (o P0 si llega durante la fase de ese día).
- `portable/src/core/services/news-video/timelineAdapter.js`: conecta el reducer a timers reales y a un hub; es lo que se integrará en `ws-competition-timeline.js`.

**Criterios de aceptación**
- Reproduce el ejemplo del documento: t=0 día 3; t=30 prefetch; t=60 fase; t=70 noticias y reloj desde 0; t=130 fin del día 4.
- Un día sin video se comporta igual que hoy.
- `fetchDayData` se emite solo cuando termina la fase.
- Pausa en plena fase según `pausePolicy`.

**Pruebas**
- Unitarias del reducer: tabla de casos por evento.
- Integración: `timelineAdapter` + `MockCompetitionServer` con fake timers; el reloj local y el del servidor cortan en el mismo instante; reconexión a mitad de la fase; reemplazo del video dentro de la ventana (llega otro `NewsPrefetch` y otro `dayVideos`).

### I7. Piezas de pantalla

**Depende de:** I4b, I6 (y I5 para Historical News).

**Alcance**
- `AudioActivationModal.vue` (Big Screen): texto "Activa el audio para escuchar los videos de noticias durante esta sesión" y botón "Activar audio". Aparece una vez por carga de página si `hasPendingVideos`; no pausa nada; el click cuenta como gesto (`AudioUnlockService`).
- `VideoPhaseNotice.vue`: "Video de noticias en curso" con cuenta regresiva de `remainingMs` (para las otras pantallas del board).
- `NewsModalVideoSection.vue` (lobby): se abre al empezar la fase con el player en autoplay; las noticias escritas aparecen debajo al terminar la fase **sin desmontar ni reabrir** el modal; respeta `soundPreference`; `startAtMs = durationMs - remainingMs` al entrar tarde.
- `HistoricNewsVideoItem.vue`: sin autoplay, con controles; al abrir la página encola P3 los `selectedVideo` visibles; revoca blobs al cambiar de página; un cambio de día **no** cierra el modal (corrige el comportamiento actual de `setCurrentNews()`).

**Criterios y pruebas**
- VTU de cada pieza con props mock y fakes; accesibilidad de la sección 4.
- Integración: al llegar `NewsNextDay`, la sección del lobby se completa sin volver a montar el player (verifica que la instancia del `<video>` es la misma).

### I8. Arnés de simulación y E2E de punta a punta

**Depende de:** todo lo anterior.

**Alcance**
- `e2e/pages/simulator.html` + `e2e/entries/simulator.entry.js`: monta en el navegador `MockCompetitionServer` + un hub por pantalla + `VideoPreloadService` + `timelineAdapter` + dos pantallas mock (Big Screen y lobby) lado a lado.
- Panel de control: duración del día, video por día (de `/media/`), arrancar, pausar, reconectar el lobby, simular red lenta (el servidor E2E acepta `?delay=ms`, agrégalo), reemplazar el video del día siguiente.
- Útil también como demo manual: `node e2e/build.mjs && node e2e/server.mjs` y abrir `/pages/simulator.html`.

**E2E (Playwright, Chrome)** — escenarios de "Cómo probar" que no necesitan backend:
- Fase de video: día corto (p. ej. 20 s) con video de 5 s → 5 s de video con el reloj quieto, después el día completo.
- Precarga: el request del video ocurre antes de la fase; al empezar la fase no hay request nuevo (`page.on('request')`).
- Cambio dentro de la ventana: reemplazar el video → se reproduce el nuevo.
- Board sin configurar y sin toque → silenciado con "Activar sonido"; tocando "Activar audio" → con sonido; con el flag de autoplay → con sonido.
- Lobby recargado sin tocar → silenciado; lobby en plena fase → arranca en el segundo correcto (tolerancia ±0,5 s).
- Cambio de día con Historical News abierto → no se cierra.
- Cambio de competencia → Cache Storage vacía y descargas abortadas.

Usa días cortos en el arnés para que la suite completa tarde menos de 2 minutos.

## 7. Fuera del sandbox (para la integración posterior)

**Repo del front:** registrar el handler en `ws-competition.js`; reemplazar `startDayCount` por el adaptador en `ws-competition-timeline.js`; sumar `isVideoPhase` a `isTradingRound` y al bloqueo de trading de `Portfolio.vue`; montar las piezas en `Portfolio.vue`, `NewsBoard` y `RightScreen`; flag en `SignalRMixin`; `PrintNewsPage` solo con texto; `clear()` de la caché en el logout; claves en `FILE_UPLOAD_ERRORS`; `TRADING_ROUND_STATUS.VIDEO`.

**Backend:** todo el bloque "Backend" del documento. Usa `src/mocks/rules.js` y `test/integration/mockServer.test.js` como especificación ejecutable.

## 8. Inconsistencias del documento ya resueltas en el sandbox

1. `maxSizeInMbs: 30` en el ejemplo → se usa 25 MB.
2. `NEWS_VIDEO` vs `FILE_TYPE.NEWS_VIDEO` → en el sandbox es `NEWS_VIDEO`; al integrar, seguir la convención del repo.
3. P0 "solo Big Screen" vs "Big Screen y portfolio" → ambos (el lobby lo necesita al entrar tarde).
4. Videos verticales no definidos → se rechazan, configurable.

## 9. Comandos

```bash
npm install
npm run fixtures   # regenera los MP4 de prueba (ffmpeg con libx264, libx265 y aac)
npm test           # Jest
npm run coverage
npm run e2e        # Playwright en Google Chrome
npm run check:portable && npm run check:patches
npm run test:all
```

## 10. Cómo arrancar cada sesión

1. Lee este archivo y el `README.md`.
2. Corre `npm run test:all` y confirma que todo está en verde antes de tocar nada.
3. Toma la primera fase pendiente de la sección 2, trabájala según la sección 3 y detente para revisión.
4. Al terminar, actualiza la tabla de la sección 2 de este archivo y la del README.
