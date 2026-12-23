# ClaudeNews

Un portal que cuenta qué hay de nuevo en Claude y para qué le puede servir a cada equipo de un grupo de empresas.

**Web:** https://almawolflab.github.io/ClaudeNews/ · pide la contraseña al equipo de AlmaWolf Lab.

## Qué encontrarás

- **Novedades:** funciones nuevas, vídeos, guías y repositorios sobre Claude, explicados en pocas líneas y con enlace a la fuente.
- **Casos de uso:** ideas concretas que salen de esas novedades, con un primer paso para probarlas. Son ideas para evaluar, no compromisos.
- **Ediciones:** el contenido se agrupa por meses.
- **Filtros:** por empresa y por tipo de contenido. El enlace guarda el filtro, así que puedes compartirlo.

¿Tienes una idea? Pulsa **Proponer un caso** en la web.

## Cómo se actualiza

Cada mañana laborable, unos agentes de Claude preparan el contenido.

```mermaid
flowchart LR
    A[Explorador<br>busca novedades] --> B[Juez<br>comprueba la fuente]
    B --> C[Ideador<br>propone casos de uso]
    C --> D[Juez de casos<br>descarta lo que no aporta]
    D --> R[Revisor<br>mira la propuesta entera]
    R --> E[Pull request]
    E -->|con casos de uso| F[Una persona<br>lo aprueba]
    E -->|solo novedades| G[Web]
    F --> G
```

- Si no hay nada relevante, ese día no se propone nada.
- No hay un número fijo de casos: se publican los que merecen la pena.
- Ningún caso de uso llega a la web sin que una persona lo acepte. Las novedades revisadas sí pueden publicarse solas.

## Revisar una propuesta

Las propuestas llegan como *pull requests* con la etiqueta `explorador`. Un revisor automático comenta en cada una si está **lista para fusionar** o qué conviene mirar antes.

Si solo trae novedades y está lista, **se fusiona sola a las 12:00**. Si trae casos de uso, espera a una persona.

| Quiero… | Qué hago |
|---|---|
| Publicarlo todo | Fusionar la propuesta (*merge*) |
| Que no se fusione sola | Ponerle la etiqueta `espera` |
| Quitar una novedad | Borrarla de `data/items.json` en esa rama y fusionar |
| Quitar un caso de uso | Borrarlo de `data/casos.json` en esa rama y fusionar |
| Rechazarlo todo | Cerrar la propuesta sin fusionar: no se vuelve a proponer |

## Verlo en tu ordenador

```bash
python3 -m http.server 8000
```

Abre http://localhost:8000.

## Antes de publicar nada

Este repositorio es **público** y la contraseña de la web es solo una cortesía: cualquiera puede leer los archivos. **No subas información interna**, ni nombres de clientes o de personas.

## Más información

- [Guía técnica](docs/guia-tecnica.md): estructura, datos, agentes y solución de problemas.
- [Instrucciones de los agentes](agents/): qué buscan y con qué criterios deciden.

Las *issues* de este repositorio son solo para errores y mejoras de la web.
