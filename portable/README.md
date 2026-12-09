# Código que se copia al front

Todo lo de `src/` tiene la misma ruta que tendrá en `ja-smc-front-end` y se copia encima de su
`src/`. Reglas (las comprueba `npm run check:portable`):

- Solo archivos nuevos: ninguno sobrescribe uno del front.
- Imports solo a otros archivos portables, a paquetes que el front ya tiene o a `@/http`,
  `@/core/components` y `@/core/mixins` (simulados en `stubs/`).
- Nada de mocks, fakes ni pruebas.
- Estilo del front: `npm run lint` (ESLint + Prettier), Stylus, `$t()` para los textos.
