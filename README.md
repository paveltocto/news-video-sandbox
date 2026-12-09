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
  news-video/       código que se lleva al front (constante, validadores, metadatos, mensajes, componentes .vue)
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
| R1 | ⏳ | Mover la lógica de I1 a `portable/` |
| R2 | ⏳ | Adaptar I2 e I3 al front, `NewsVideoService` e `INTEGRATION.md` |
| I4 | ⏳ | `playWithFallback`, `AudioUnlockService`, preferencia de sonido, `NewsVideoPlayer` |
| I5 | ⏳ | `VideoPreloadService` (cola, caché, políticas de red) |
| I6 | ⏳ | Reloj con fase de video y handler `NewsPrefetch` |
| I7 | ⏳ | Modal de audio, aviso de fase, video en NewsModal e Historical News |
| I8 | ⏳ | Arnés de simulación y E2E de punta a punta |

## Valores por defecto adoptados (preguntas abiertas del documento)

| Tema | Valor | Dónde se cambia |
| --- | --- | --- |
| Tolerancia de duración | 0 s | `NEWS_VIDEO.durationToleranceSec` |
| Video vertical 1080×1920 | Se rechaza | `NEWS_VIDEO.allowPortrait` |
| Bloqueo del día | Al empezar su video | `MockCompetitionServer({ lockAt })` |
| Video que arranca tarde | Se corta al arrancar el reloj | I4 |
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
- **Textos de UI en `uiMessages.js`** (no en `messages.js`, que es de I1); `t(key)` busca ahí y luego en los `beError*`.
- **E2E con `.vue`:** `e2e/vue-plugin.mjs` compila SFC con `vue-template-compiler`; `e2e/server.mjs` atiende
  `POST /api/media/videos` y `e2e/support/xhrMediaApi.js` lo consume (solo de prueba, con el contrato de `MockMediaApi`).
- **Selector de día (I3):** el front solo muestra `selectedVideoNewsId` del servidor; si viene `null` y hay videos,
  marca la primera noticia con video y emite `select` una vez (no en días bloqueados). Con `locked` los radios
  se deshabilitan pero el Preview sigue disponible (es solo para ver).
- **`NewsVideoPreviewModal`:** foco al abrir, foco atrapado, Escape (listener en captura sobre `document`) y foco devuelto.
  Limitación conocida: con el foco dentro de los controles nativos del `<video>`, Chrome no entrega teclas a la página
  (tampoco Escape); desde ahí Tab llega al botón Cerrar. `NewsVideoField` (I2) conserva su preview en línea; migrarlo
  al modal queda para cuando se integre.
- **Library (parcial):** `NewsLibrary.vue` filtra "Con video" en el cliente y emite `filter-change`; al integrar el filtro pasa al backend.
- **El servidor simulado es especificación ejecutable:** `src/mocks/rules.js` y
  `test/integration/mockServer.test.js` describen lo que tiene que hacer el backend
  (lead, reevaluación, bloqueo, reenvío de NewsPrefetch, historial).

## Cómo se integra después en el front

| Sandbox | Destino en el front |
| --- | --- |
| `news-video/constants.js` | `NEWS_VIDEO` en `src/core/utils/constants.js` |
| `news-video/validators.js` (`video*`) | `src/core/utils/custom-validators.js` |
| `news-video/readVideoMetadata.js` | junto a los validadores |
| `news-video/components/NewsVideoField.vue` | formulario de noticias (editor); botones -> `b-button`, preview -> `b-modal` |
| `news-video/components/{DayVideoSelector,NewsVideoPreviewModal,NewsLibrary}.vue` | editor de noticias (selector por día), modal compartido, Library |
| `news-video/uiMessages.js` | i18n del front (`newsVideo*`) |
| `news-video/messages.js` | claves en i18n y en `FILE_UPLOAD_ERRORS` de `ErrorHandler.js` |
| `contracts/types.js` `ROUND_STATUS` | mapear a `TRADING_ROUND_STATUS` (valor de `VIDEO` a acordar) |
