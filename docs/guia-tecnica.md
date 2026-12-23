# Guía técnica de ClaudeNews

Para quien mantiene la web o los agentes. Si solo quieres saber qué es el proyecto, empieza por el [README](../README.md).

## La web

HTML, CSS y JavaScript sin frameworks ni compilación, publicada con GitHub Pages desde `main`. El contenido sale de archivos JSON: para publicar no hay que tocar el HTML.

| Carpeta | Qué hay |
|---|---|
| `data/` | El contenido: novedades (`items.json`), casos de uso (`casos.json`), ediciones y textos del sitio (`editions.json`) |
| `agents/` | Instrucciones de los agentes, fuentes que revisan y registro de lo ya evaluado (`estado/`) |
| `templates/` | Formato exacto de cada tipo de contenido, con ejemplos |
| `assets/` | Estilos y código de la web |
| `scripts/` | Validación, conflictos, catálogos de Claude y previsualización |
| `vendor/` | Modo comentarios, copiado de AlmaWolf Lab |

**Cómo decide qué mostrar**

- Una novedad o un caso pertenece a la edición cuyas fechas (`desde`–`hasta`) contienen su `fecha`.
- La destacada es la que tiene `"featured": true`, como mucho una por edición. Si no hay, se muestra la novedad oficial más reciente.
- Al filtrar por una empresa aparece también lo que sirve a todo el grupo.
- Se ven 8 casos de uso; el resto, con «Ver todos».
- Las empresas y los tipos se definen en `assets/js/taxonomy.js` y tienen que coincidir con los de `templates/`.

## Los agentes

Una rutina de Claude Code en la nube se ejecuta de lunes a viernes a las 07:00 de Madrid. Lee sus instrucciones de este repositorio cada vez, así que **para cambiar su comportamiento se edita `agents/`**, no la rutina.

| Agente | Instrucciones | Qué hace |
|---|---|---|
| Explorador | `explorador.md`, `fuentes.json` | Busca novedades y abre la propuesta. Mira 72 horas atrás en las fuentes de Anthropic y 14 días en el resto. Máximo 5 al día |
| Juez | `juez.md` | Comprueba cada novedad contra su fuente |
| Ideador | `ideador.md`, `empresas.md` | Lee la edición completa y propone, refuerza o retira casos. Solo actúa si ese día entra alguna novedad |
| Juez de casos | `juez-casos.md` | Exige una cita de la fuente para cada función y descarta lo que no aporta |
| Revisor | `revisor.md` | Mira la propuesta entera antes de avisarte: corrige lo evidente y dice si está lista para fusionar o qué decidir antes |

- Lo ya juzgado queda en `agents/estado/casos-evaluados.json`, para no repetirlo.
- Hay como mucho una propuesta abierta a la vez. Si la anterior sigue sin revisar, lo nuevo se añade a ella.
- El contexto interno va en la instrucción privada de la rutina, en un bloque `<contexto_privado>`. **Nunca en este repositorio.**
- La rutina solo puede abrir los dominios permitidos en la red de su entorno. Si añades una fuente, permite también su dominio.

## Fusión automática y conflictos

Son dos tareas de GitHub (`.github/workflows/`), sin agentes:

- **`fusionar.yml`**, de lunes a viernes a las 12:00 en invierno (13:00 en verano). Fusiona la propuesta del explorador solo si lleva la etiqueta `lista`, no lleva `espera`, únicamente añade novedades, nadie la ha tocado desde la revisión y el resultado valida. Las condiciones están en `scripts/apta-para-fusion.js`. Se puede lanzar a mano en modo simulación desde la pestaña *Actions*.
- **`conflictos.yml`**, cada vez que cambia `main`. Si la propuesta del explorador tiene conflictos de datos, los resuelve con `combinar.js`. Si no puede, lo dice en un comentario.

Una propuesta que abre una edición nueva o trae casos de uso siempre espera a una persona. Para apagar la fusión automática, desactiva `fusionar.yml` en *Actions*.

## Añadir contenido a mano

1. Copia un ejemplo de `templates/examples/`.
2. Añádelo a `data/items.json` (novedades) o a `data/casos.json` (casos de uso), en orden de fecha.
3. Valida y abre un *pull request*.

No inventes enlaces: si falta uno, pon `null` y dilo en la propuesta. Para abrir una edición, añade una entrada a `ediciones` en `data/editions.json`.

## Validar

```bash
node scripts/validate.js
```

Comprueba el formato, los duplicados y que los enlaces funcionen. Sin conexión:

```bash
node scripts/validate.js --offline
```

GitHub ejecuta la misma validación en cada propuesta. Para buscar también nombres internos, indica una lista guardada fuera del repositorio:

```bash
CLAUDENEWS_EXCLUSIONES=/ruta/a/la/lista.txt node scripts/validate.js
```

## Resolver conflictos

Ocurre cuando se fusiona algo en `main` mientras otra propuesta toca los mismos datos. Sustituye `RAMA` por el nombre de la rama:

```bash
git fetch origin
git checkout -B RAMA origin/RAMA
git merge origin/main
node scripts/combinar.js
git commit --no-edit
node scripts/validate.js --offline
git push origin RAMA
```

`combinar.js` une los archivos de datos sin perder nada de ningún lado.
