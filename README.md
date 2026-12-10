# Sandbox: videos en noticias (SMC)

Implementación aislada, por fases, del documento funcional "Videos en noticias".
No depende del backend ni del repo `ja-smc-front-end`: todo lo externo pasa por adaptadores
que hoy son mocks y al integrar se cambian por los reales.

## Requisitos

- Node 20+ (probado con 22)
- Google Chrome (los E2E usan `channel: 'chrome'`, porque el Chromium de Playwright no trae H.264/AAC)
- ffmpeg con libx264, libx265 y aac (solo para regenerar los videos de prueba)

## Comandos

```bash
npm install
npm run fixtures   # genera test/fixtures/media/*.mp4 (si no están)
npm test           # Jest: unitarias + integración
npm run coverage
npm run e2e        # Playwright en Chrome real
npm run check:portable  # ¿se puede copiar portable/src sobre el front?
npm run lint            # reglas ESLint + Prettier del front
npm run test:all        # check:portable + lint + Jest + E2E
```

## Estructura

```
portable/src/       código que se copia al front, con sus mismas rutas (ver portable/README.md)
stubs/              archivos y plugins que el front ya tiene (@/http, CustomModal, Bootstrap-Vue, i18n)
src/
  contracts/        tipos JSDoc, nombres de eventos, claves de error y fixtures del documento
  mocks/            backend simulado: reglas puras, MockCompetitionServer, MockCompetitionHub, MockMediaApi
  fakes/            APIs del navegador para jsdom: <video>, Cache Storage, navigator.*, object URLs
  i18n/             textos en español del sandbox
test/
  unit/             reglas, validadores, metadatos, mocks y fakes
  integration/      servidor simulado de punta a punta, flujo validación -> subida -> mensaje,
                    NewsFormDemo.vue (formulario de prueba con NewsVideoField)
  fixtures/media/   MP4 de prueba (scripts/make-media-fixtures.sh)
e2e/
  server.mjs        "CDN" local con CORS, Range, ETag y Cache-Control immutable
  vue-plugin.mjs    plugin de esbuild para .vue (Vue 2.7)
  support/          adaptadores solo de prueba (xhrMediaApi: POST real a /api/media/videos)
  entries/ pages/   páginas que cargan el código real empaquetado con esbuild
  specs/            pruebas Playwright
```

## Fases

| Fase | Estado | Contenido |
| --- | --- | --- |
| I0 | ✅ | Contratos, fixtures, servidor/hub/API simulados, fakes de navegador, MP4 de prueba |
| I1 | ✅ | `NEWS_VIDEO`, `readVideoMetadata`, validadores, mensajes del FSD |
| I2 | ✅ | Componente de carga `NewsVideoField` (+ `uiMessages.js`) |
| I3 | ✅ | Selector de video por día, modal de preview reutilizable y Library parcial |
| R0 | ✅ | Base de portabilidad: `portable/`, `stubs/`, alias `@`, `check:portable`, lint |
| R1 | ✅ | Mover la lógica de I1 a `portable/` |
| R2 | ✅ | Adaptar I2 e I3 al front, `NewsVideoService` e `INTEGRATION.md` |
| I4 | ✅ | `playWithFallback`, `AudioUnlockService`, preferencia de sonido, `NewsVideoPlayer` |
| I5 | ✅ | `VideoPreloadService` (cola, caché, políticas de red) |
| I6 | ⏳ | Reloj con fase de video y handler `NewsPrefetch` |
| I7 | ⏳ | Modal de audio, aviso de fase, video en NewsModal e Historical News |
| I8 | ⏳ | Arnés de simulación y E2E de punta a punta |

## Valores por defecto adoptados (preguntas abiertas del documento)

| Tema | Valor | Dónde se cambia |
| --- | --- | --- |
| Tolerancia de duración | 0 s | `NEWS_VIDEO.durationToleranceSec` |
| Video vertical 1080×1920 | Se rechaza | `NEWS_VIDEO.allowPortrait` |
| Bloqueo del día | Al empezar su video | `MockCompetitionServer({ lockAt })` |
| Video que arranca tarde | Se corta al arrancar el reloj | prop `latePolicy` de `NewsVideoPlayer` (`cut`/`finish`) |
| Mercado durante la fase | Cerrado | I6 |

## Decisiones de implementación

- **Tamaño máximo 25 MB:** el documento tenía `maxSizeInMbs: 30` en el ejemplo de la constante; se usa 25.
- **Reproducible = `loadeddata`, no `loadedmetadata`:** se espera el primer frame decodificado.
  Así el front rechaza un HEVC que el navegador no decodifica aunque pueda leer el contenedor.
  Verificado en Chrome Linux. En equipos que sí decodifican HEVC, lo rechaza el backend.
- **No reproducible -> mensaje de códec:** archivo corrupto o códec no soportado muestran
  "El video no tiene la codificación requerida (H.264)."
- **MIME vacío con `.mp4` se acepta:** algunos Windows no informan el tipo; el backend revisa la firma.
- **Una sola lectura por archivo:** `videoPlayable`, `videoDuration` y `videoResolution` comparten
  los metadatos (`WeakMap`), así el `<video>` oculto se crea una vez.
- **`NewsVideoField` (I2):** `value` es el `video` del DTO y `input` emite `{ videoMediaId, video }`
  (`{ null, null }` al eliminar). No es un `v-model` puro: el padre guarda ambos valores.
- **Reemplazo seguro:** el video anterior se conserva hasta que el nuevo termina de subir; si falla, sigue el anterior.
- **Reintento solo para errores de red:** se conserva el `File` y no hay que volver a elegirlo. Los errores del
  backend (`beError*`) exigen elegir otro archivo. Cancelar (`AbortController`) no es un error.
- **Textos con `$t`**, como el front; el diccionario del sandbox está en `src/i18n/messages.es.js`.
- **E2E con `.vue`:** `e2e/vue-plugin.mjs` compila los SFC; el campo usa el `NewsVideoService` real contra
  `POST /api/media/videos` de `e2e/server.mjs`.
- **Selector de día (I3):** el front solo muestra `selectedVideoNewsId` del servidor; si viene `null` y hay videos,
  marca la primera noticia con video y emite `select` una vez (no en días bloqueados). Con `locked` los radios
  se deshabilitan pero el Preview sigue disponible (es solo para ver).
- **`NewsVideoPreviewModal`:** usa el `CustomModal` del front (foco, foco atrapado y devuelto). Se agrega Escape,
  que `CustomModal` desactiva. Con el foco dentro de los controles nativos del `<video>`, Chrome no entrega teclas.
- **Library:** `NewsVideoFilter` y `NewsVideoPreviewButton` se insertan en `ListNewsPage`; el filtro pasa al backend.
- **Radio del selector:** marcado de Bootstrap con `input` controlado, porque `b-form-radio` guarda estado propio.
- **`NewsVideoField` emite `busy`** para que el formulario no guarde a mitad de una subida.
- **El servidor simulado es especificación ejecutable:** `src/mocks/rules.js` y
  `test/integration/mockServer.test.js` describen lo que tiene que hacer el backend
  (lead, reevaluación, bloqueo, reenvío de NewsPrefetch, historial).
- **Sonido del player (I4):** `audioEnabled` es `true` por defecto; las pantallas del board que no deben sonar
  pasan `false` (siempre silenciado y sin botones). La preferencia `newsVideoSound` solo cambia con una acción
  del usuario, nunca por el fallback automático.
- **Entrada tarde (I4):** con `startAtMs > 0` se suma además lo que tardó en cargar el video.
- **`<video>` en Jest (I4):** `src/fakes/fakeMediaElement.js` hace que el elemento real de una plantilla se
  comporte como `FakeVideoElement`.
- **Autoplay en E2E (I4):** el proyecto `chrome` usa la política normal; `autoplay-flag` simula el kiosko.
- **Topes de la precarga (I5):** se comprueban antes de descargar; si no entra, no se descarga. Las descargas
  en curso cuentan para el tope. Perfiles en `PRELOAD_PROFILES`.
- **Tipo de cada video (I5):** `current`/`next`/`historic` se recalcula con `setCurrentDay`.
- **Reintentos (I5):** error de red o 5xx, a 1 s y 3 s. Quedarse sin conexión no gasta reintentos.
- **Conexión lenta (I5):** el portfolio omite P2 y P3, pero siempre intenta P0.
- **Índice compartido (I5):** board y portfolio usan el mismo índice, como dice el documento.

## Cómo se integra después en el front

Ver [portable/INTEGRATION.md](portable/INTEGRATION.md): copiar `portable/src/`, los cambios en
archivos existentes, las claves de traducción y el contrato pendiente con backend.
