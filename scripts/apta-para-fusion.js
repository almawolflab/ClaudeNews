#!/usr/bin/env node
/**
 * ¿Se puede fusionar sola esta PR del explorador? Solo si únicamente AÑADE novedades y nadie
 * la ha tocado desde que la dio por buena el revisor. Lo usa .github/workflows/fusionar.yml.
 *
 *   node scripts/apta-para-fusion.js <base> <rama> <commit revisado>
 *
 * Sale con 0 si es apta y con 1 si le toca a una persona (y dice por qué).
 */
'use strict';
const { execFileSync } = require('node:child_process');

const [base, rama, revisado] = process.argv.slice(2);
if (!base || !rama) {
  console.error('Uso: node scripts/apta-para-fusion.js <base> <rama> <commit revisado>');
  process.exit(2);
}
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const json = (ref, f) => JSON.parse(git('show', `${ref}:${f}`));
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const motivos = [];

const origen = git('merge-base', base, rama);

// 1. Nada nuevo desde la revisión (salvo fusiones de main para resolver conflictos).
if (!/^[0-9a-f]{40}$/.test(revisado || '')) motivos.push('no consta qué commit revisó el revisor');
else {
  try {
    git('merge-base', '--is-ancestor', revisado, rama);
    const despues = git('log', '--first-parent', '--no-merges', '--format=%h %s', `${revisado}..${rama}`);
    if (despues) motivos.push(`hay cambios posteriores a la revisión: ${despues.split('\n').join('; ')}`);
  } catch {
    motivos.push('el commit revisado no está en la rama');
  }
}

// 2. Solo archivos de datos.
const PERMITIDOS = /^(data\/(items|casos|editions)\.json|agents\/estado\/[\w-]+\.json)$/;
const archivos = git('diff', '--name-only', origen, rama).split('\n').filter(Boolean);
const otros = archivos.filter((f) => !PERMITIDOS.test(f));
if (otros.length) motivos.push(`toca otros archivos: ${otros.join(', ')}`);

// 3. Ni casos de uso ni ediciones.
if (!igual(json(origen, 'data/casos.json').casos, json(rama, 'data/casos.json').casos)) motivos.push('crea, cambia o retira casos de uso');
if (!igual(json(origen, 'data/editions.json'), json(rama, 'data/editions.json'))) motivos.push('abre o cambia una edición');

// 4. Las novedades publicadas no se tocan (salvo cuál es la destacada).
const sinDestacada = ({ featured, destacadoDesde, ...resto }) => resto;
const antes = new Map(json(origen, 'data/items.json').items.map((i) => [i.id, i]));
const ahora = new Map(json(rama, 'data/items.json').items.map((i) => [i.id, i]));
const quitadas = [...antes.keys()].filter((id) => !ahora.has(id));
const cambiadas = [...antes].filter(([id, i]) => ahora.has(id) && !igual(sinDestacada(i), sinDestacada(ahora.get(id)))).map(([id]) => id);
const nuevas = [...ahora.keys()].filter((id) => !antes.has(id));
if (quitadas.length) motivos.push(`quita novedades publicadas: ${quitadas.join(', ')}`);
if (cambiadas.length) motivos.push(`cambia novedades publicadas: ${cambiadas.join(', ')}`);
if (!nuevas.length) motivos.push('no añade ninguna novedad');

if (motivos.length) {
  console.log(`Le toca a una persona:\n${motivos.map((m) => `- ${m}`).join('\n')}`);
  process.exit(1);
}
console.log(`Apta: solo añade ${nuevas.length} novedad(es): ${nuevas.join(', ')}`);
