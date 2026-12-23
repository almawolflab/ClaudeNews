#!/usr/bin/env node
/**
 * Resuelve los conflictos de datos de un merge en curso (Node ≥ 18, sin dependencias).
 *
 *   git merge origin/main          # si hay conflicto en los datos…
 *   node scripts/combinar.js       # …este script los resuelve y hace `git add`
 *   git commit --no-edit
 *
 * Archivos que sabe combinar (unión, sin perder nada de ningún lado):
 *   - data/items.json            → ítems por `id`; si un id está en los dos lados, gana el
 *                                  de la rama que se trae (normalmente main, con las
 *                                  correcciones humanas). Inserta los ítems en bruto, en
 *                                  orden por fecha, para no reformatear el resto del archivo.
 *   - agents/estado/catalogo.json → listas de Academy unidas.
 *   - data/editions.json          → ediciones por `id`, ordenadas de la más reciente.
 *   - data/casos.json             → casos por `id` (gana la rama que se trae) y conectores activos unidos.
 *   - agents/estado/casos-evaluados.json → ideas de los dos lados, sin repetir.
 * En todos, `actualizado` queda con la fecha más reciente de los dos lados.
 *
 * Cualquier otro archivo en conflicto se deja tal cual y el script sale con código 1.
 */
'use strict';

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const stage = (n, file) => git('show', `:${n}:${file}`); // 2 = rama actual (ours), 3 = la que se trae (theirs)
const maxDate = (a, b) => (String(a) > String(b) ? a : b);

function combinarItems(oursTxt, theirsTxt) {
  const ours = JSON.parse(oursTxt);
  const theirs = JSON.parse(theirsTxt);
  const enTheirs = new Set(theirs.items.map((i) => i.id));
  let out = theirsTxt.replace(
    `"actualizado": "${theirs.actualizado}"`,
    `"actualizado": "${maxDate(ours.actualizado, theirs.actualizado)}"`,
  );
  // Bloques en bruto de los ítems que solo están en la rama actual.
  const nuevos = ours.items
    .filter((it) => !enTheirs.has(it.id))
    .map((it) => {
      const k = oursTxt.indexOf(`"id": "${it.id}"`);
      const ini = oursTxt.lastIndexOf('\n    {', k) + 1;
      const fin = oursTxt.indexOf('\n    }', k) + '\n    }'.length;
      return { it, bloque: oursTxt.slice(ini, fin) };
    });
  for (const { it, bloque } of nuevos) {
    // Antes del primer ítem más antiguo (o al final de la lista).
    const actuales = JSON.parse(out).items;
    const sig = actuales.find((x) => x.fecha < it.fecha || (x.fecha === it.fecha && x.id > it.id));
    if (sig) {
      const k = out.indexOf(`"id": "${sig.id}"`);
      const ini = out.lastIndexOf('\n    {', k) + 1;
      out = out.slice(0, ini) + bloque + ',\n' + out.slice(ini);
    } else {
      const fin = out.lastIndexOf('\n  ]');
      const vacio = actuales.length === 0;
      out = out.slice(0, fin) + (vacio ? '\n' : ',\n') + bloque + out.slice(fin);
    }
  }
  const final = JSON.parse(out); // falla si algo quedó mal
  const ids = final.items.map((i) => i.id);
  if (new Set(ids).size !== ids.length) throw new Error('items.json: ids duplicados tras combinar');
  return { texto: out, resumen: `${nuevos.length} ítem(s) de la rama + ${theirs.items.length} de la otra = ${ids.length}` };
}

function combinarCatalogo(oursTxt, theirsTxt) {
  const a = JSON.parse(oursTxt);
  const b = JSON.parse(theirsTxt);
  const academy = {};
  for (const k of new Set([...Object.keys(a.academy || {}), ...Object.keys(b.academy || {})]))
    academy[k] = [...new Set([...(a.academy?.[k] || []), ...(b.academy?.[k] || [])])].sort();
  const res = { actualizado: maxDate(a.actualizado, b.actualizado), academy };
  return { texto: JSON.stringify(res, null, 2) + '\n', resumen: Object.entries(academy).map(([k, v]) => `${k} ${v.length}`).join(', ') };
}

function combinarEdiciones(oursTxt, theirsTxt) {
  const a = JSON.parse(oursTxt);
  const b = JSON.parse(theirsTxt);
  const porId = new Map(a.ediciones.map((e) => [e.id, e]));
  for (const e of b.ediciones) porId.set(e.id, e); // gana la otra rama
  const res = { ...b, ediciones: [...porId.values()].sort((x, y) => y.desde.localeCompare(x.desde)) };
  return { texto: JSON.stringify(res, null, 2) + '\n', resumen: res.ediciones.map((e) => e.id).join(', ') };
}

/** Ids de casos retirados en cualquiera de las dos ramas (agents/estado/casos-evaluados.json). */
function casosRetirados() {
  const ids = new Set();
  for (const ref of ['HEAD', 'MERGE_HEAD']) {
    try {
      const { ideas } = JSON.parse(git('show', `${ref}:agents/estado/casos-evaluados.json`));
      for (const i of ideas) if (i.accion === 'retirar' && i.veredicto === 'aprobado') ids.add(i.id);
    } catch { /* la rama no tiene el registro */ }
  }
  return ids;
}

function combinarCasos(oursTxt, theirsTxt) {
  const a = JSON.parse(oursTxt);
  const b = JSON.parse(theirsTxt);
  const porId = new Map(a.casos.map((c) => [c.id, c]));
  for (const c of b.casos) porId.set(c.id, c); // gana la otra rama (correcciones y validaciones)
  for (const id of casosRetirados()) porId.delete(id); // un caso retirado no vuelve al unir
  const casos = [...porId.values()].sort((x, y) => y.fecha.localeCompare(x.fecha) || x.id.localeCompare(y.id));
  const res = {
    actualizado: maxDate(a.actualizado, b.actualizado),
    conectoresActivos: [...new Set([...(a.conectoresActivos || []), ...(b.conectoresActivos || [])])].sort(),
    casos,
  };
  return { texto: JSON.stringify(res, null, 2) + '\n', resumen: `${casos.length} casos` };
}

function combinarEvaluados(oursTxt, theirsTxt) {
  const a = JSON.parse(oursTxt);
  const b = JSON.parse(theirsTxt);
  const clave = (i) => [i.fecha, i.edicion, i.id, i.accion].join('|');
  const porClave = new Map([...a.ideas, ...b.ideas].map((i) => [clave(i), i]));
  const ideas = [...porClave.values()].sort((x, y) => y.fecha.localeCompare(x.fecha) || x.id.localeCompare(y.id));
  return { texto: JSON.stringify({ actualizado: maxDate(a.actualizado, b.actualizado), ideas }, null, 2) + '\n', resumen: `${ideas.length} ideas` };
}

const COMBINADORES = {
  'agents/estado/casos-evaluados.json': combinarEvaluados,
  'data/casos.json': combinarCasos,
  'data/items.json': combinarItems,
  'agents/estado/catalogo.json': combinarCatalogo,
  'data/editions.json': combinarEdiciones,
};

const enConflicto = git('diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean);
if (enConflicto.length === 0) {
  console.log('No hay archivos en conflicto.');
  process.exit(0);
}
let pendientes = 0;
for (const file of enConflicto) {
  const fn = COMBINADORES[file];
  if (!fn) {
    console.error(`⚠️  ${file}: no sé combinarlo, resuélvelo a mano.`);
    pendientes += 1;
    continue;
  }
  const { texto, resumen } = fn(stage(2, file), stage(3, file));
  fs.writeFileSync(file, texto);
  git('add', file);
  console.log(`✅ ${file}: ${resumen}`);
}
process.exit(pendientes ? 1 : 0);
