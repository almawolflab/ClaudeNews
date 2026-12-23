# CLAUDE.md — ClaudeNews

Guía para trabajar en este repo sin contexto previo. Léela junto con `docs/guia-tecnica.md`.

## Qué es

Sitio estático (GitHub Pages) con novedades de Claude para el grupo AlmaWolf. Diseño aprobado: canvas «Index» (https://claude.ai/artifact/M3KipsA15D5gPjpph2e86C). Spec y decisiones: `almawolf-lab/issues/001-claudenews.md` en el repo Corpus Method (sección "Handoff").

## Reglas

- **Español** en código, comentarios, textos y commits.
- **Vanilla JS + CSS**, sin frameworks, sin build, **sin estilos inline** (ni en el HTML ni creados desde JS).
- **El HTML es una plantilla.** No lleva textos de contenido: todo sale de `data/editions.json` y `data/items.json`. Solo hay etiquetas de interfaz fijas (nav, filtros, gate).
- **El contenido de los JSON se inserta como texto** (`dom.h`, `textContent`). Nunca `innerHTML` con datos.
- **No inventar URLs.** Si falta una, `null` y avisar.
- **Repo público:** nada interno o confidencial en datos, código, commits ni issues.
- Las enums de `assets/js/taxonomy.js` deben coincidir con `templates/item.schema.json`.
- Antes de cerrar un cambio de datos: `node scripts/validate.js`.

## Gate

- `assets/js/gate.js` compara el **SHA-256** de lo que escribe el usuario con `PASSWORD_SHA256`.
- `sessionStorage` key: `aw_claudenews_auth`.
- **Nunca escribir la contraseña en texto plano** en ningún archivo, commit, issue o mensaje. Para cambiarla, la persona responsable calcula el hash en su terminal y solo se pega el hash:
  ```bash
  printf '%s' 'LA_CONTRASEÑA' | shasum -a 256
  ```
- Es una barrera de cortesía: los JSON son descargables sin pasar por el gate.

## Design system

Tokens en `assets/css/tokens.css` (los del Lab: `--red`, `--navy`, `--bg`, `--white`, `--gray`, `--dark`, `--border`, Inter). Rojo solo para acentos. Firma visual: polígonos con `clip-path`. Escritorio primero; en móvil basta con que no se rompa (sin scroll horizontal).

## Datos

| Archivo | Qué contiene |
|---------|--------------|
| `data/editions.json` | `sitio` (textos de secciones, recursos, contacto, pie) + `ediciones` (periodos `desde`–`hasta`, hero, responsable) |
| `data/items.json` | `actualizado` + `items` (solo `estado: "aprobado"`) |
| `data/casos.json` | `conectoresActivos` + `casos` de uso (schema `templates/caso.schema.json`) |
| `data/drafts/*.json` | un ítem por archivo, `estado: "borrador"` |

Filtro de empresa (`assets/js/filters.js`, `matches`): Sagitaz, Woztell, Finanzas y Valnatir incluyen los ítems `transversal`; el filtro `transversal` muestra solo esos. Como mucho **una** destacada (`featured: true`) por edición.

Campos por tipo (ver `templates/item.schema.json`): `video` → `youtubeId`; `repo` → `repoUrl`, `licencia`; `docs` → `formato`; `caso` → `empresa`, `novedadBase`, `porQueEncaja`, `primerPaso`, `esfuerzo`, `impacto`. Opcional en cualquiera: `featured`, `puntos` (lista "Qué cambia para nosotros" de la destacada).

## Comentarios

`vendor/web-review-mode.js` (copia del Lab) con `projectName: 'claudenews-vertical'` en `assets/js/review-config.js`. Los botones "Proponer" activan el modo comentarios. Si se actualiza el script en el Lab, copiarlo de nuevo a `vendor/`.

## Pipeline y agentes

Explorador diario → juez → PR que añade ítems a `data/items.json` → `validate-pr.yml` → merge de Gabriel = aprobación → Pages. Las GitHub Issues son solo para desarrollo. Spec: issue 003 en `almawolf-lab/issues/`.

- `agents/explorador.md` — prompt completo del explorador. La rutina en la nube solo le dice "lee y sigue este archivo": **los cambios de comportamiento se hacen aquí**, no en la rutina.
- `agents/juez.md` — prompt del juez de novedades (subagente independiente, criterios numerados, salida JSON).
- `agents/ideador.md` + `agents/juez-casos.md` — casos de uso (`data/casos.json`): los lanza el explorador (paso 6) los días con novedades, sobre la edición completa y **sin cupos**. `agents/empresas.md` = a qué se dedica cada empresa (público: sin datos internos). `agents/estado/casos-evaluados.json` = ideas ya juzgadas.
- `agents/revisor.md` — revisión final de la PR completa (paso 8): el explorador aplica sus correcciones y publica su veredicto en un comentario. Si solo hay novedades y está lista, la fusiona `.github/workflows/fusionar.yml` (condiciones en `scripts/apta-para-fusion.js`); `conflictos.yml` resuelve los conflictos de datos.
- `agents/fuentes.json` — fuentes (URLs comprobadas), búsquedas por audiencia, `ventanaHoras` y `maxItemsDia`. Fuente principal: `claude.com/resources/product-updates`. Además, `catalogos`:
  - **Claude Marketplace:** `node scripts/catalogos.js marketplace --desde AAAA-MM-DD` (usa el `addedAt` de cada conector).
  - **Claude Academy:** `node scripts/catalogos.js academy [--guardar]` (sin fechas: compara con `agents/estado/catalogo.json`).
- Formación (cursos, tutoriales, webinars) = `tipo: "docs"`, `formato: "enlace"`, tag `formacion`.
- PRs del explorador: etiqueta `explorador`. Cerrar sin merge = rechazado para siempre.
- **Como mucho un PR del explorador abierto a la vez**: si hay uno, el explorador añade a esa rama. Conflictos de datos → `node scripts/combinar.js` durante el merge (ver `docs/guia-tecnica.md`).
- Ediciones en la web: pestañas bajo la portada (`renderEditionTabs`) y aviso de «edición recién empezada» (`renderEditionHint`, menos de 6 ítems).
- Rutina: lunes a viernes, 07:00 de Madrid. Se gestiona en https://claude.ai/code/routines.
