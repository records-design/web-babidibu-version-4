#!/usr/bin/env node
// sync-trillizas.js
// Lee los episodios de landing_trillizas y actualiza la sección de Trillizas
// en la web de Babidibu Records.
// Uso: node sync-trillizas.js

const fs = require('fs');
const path = require('path');

const LANDING = path.join(__dirname, '../../landing_trillizas/index.html');
const BABIDIBU = path.join(__dirname, 'index.html');

// ── 1. Extraer episodios de la landing ─────────────────────────────────────
const landingHtml = fs.readFileSync(LANDING, 'utf8');
const match = landingHtml.match(/var episodes\s*=\s*(\[[\s\S]*?\]);/);
if (!match) { console.error('No encontré el array episodes en la landing.'); process.exit(1); }

let episodes;
try { episodes = eval(match[1]); }
catch(e) { console.error('Error al parsear episodes:', e.message); process.exit(1); }

console.log(`✓ ${episodes.length} episodios encontrados en la landing.`);

// ── 2. Colores para los títulos (ciclan por orden) ─────────────────────────
const COLORS = ['--verde', '--naranja', '--coral', '--turquesa', '--amarillo'];

// ── 3. Ícono SVG de YouTube ────────────────────────────────────────────────
const YT_SVG = `<svg viewBox="0 0 68 48" width="68" height="48"><path d="M66.52 7.74A8.55 8.55 0 0 0 60.54 1.8C55.22 0 34 0 34 0S12.78 0 7.46 1.8A8.55 8.55 0 0 0 1.48 7.74C0 13.06 0 24 0 24s0 10.94 1.48 16.26a8.55 8.55 0 0 0 5.98 5.94C12.78 48 34 48 34 48s21.22 0 26.54-1.8a8.55 8.55 0 0 0 5.98-5.94C68 34.94 68 24 68 24s0-10.94-1.48-16.26z" fill="#FF0000"/><path d="M27 34l18-10-18-10v20z" fill="#fff"/></svg>`;

// ── 4. Generar HTML de cada card de episodio ───────────────────────────────
function makeCard(ep, index) {
  // Thumbnail: mismo nombre de archivo que usa la landing, pero en la carpeta de babidibu
  const thumb = 'imagenes-babidibu-records/' + path.basename(ep.thumbnail);

  const isSpecial = !!ep.special;
  const seasonNum = ep.season || 1;

  // Etiqueta superior
  const artistLabel = isSpecial
    ? `Temporada ${seasonNum} · Especial`
    : `Temporada ${seasonNum}`;

  // Título de la card
  const episodeLabel = isSpecial
    ? `${ep.title} —<br>Episodio especial`
    : `${ep.title} —<br>Episodio&nbsp;${ep.episode}`;

  // Aria label
  const ariaLabel = isSpecial
    ? `Ver episodio especial ${ep.title}`
    : `Ver ${ep.title} Episodio ${ep.episode}`;

  return `              <div class="lanz-item">
                <a class="lanz-video-wrap lanz-thumb-link" href="${ep.youtubeUrl}" target="_blank" rel="noopener" aria-label="${ariaLabel}">
                  <img src="${thumb}" alt="${ep.title}" loading="lazy">
                  <div class="lanz-play-btn">${YT_SVG}</div>
                </a>
                <div class="lanz-meta">
                  <span class="lanz-artist">${artistLabel}</span>
                  <p class="lanz-name">${episodeLabel}</p>
                </div>
              </div>`;
}

const episodeCards = episodes.map((ep, i) => makeCard(ep, i)).join('\n');

// ── 5. Generar reglas CSS de colores para los títulos ─────────────────────
function makeColorCSS(count) {
  let rules = '';
  for (let i = 0; i < count; i++) {
    const color = COLORS[i % COLORS.length];
    rules += `.lanz-item:nth-child(${i + 1}) .lanz-name { color: var(${color}); }\n`;
  }
  return rules;
}

// ── 6. Actualizar index.html de Babidibu Records ──────────────────────────
let html = fs.readFileSync(BABIDIBU, 'utf8');

// Reemplazar las cards de episodios (entre el grid-wrap y la promo card / album card)
// Marcadores: inicio del grid y la promo card o el album card
const GRID_START = /<div class="lanz-acc-grid-wrap">\s*<div class="lanz-grid">/;
const PROMO_CARD = /(\s*<div class="lanz-item lanz-item--promo">)/;
const ALBUM_CARD = /(\s*<div class="lanz-item">\s*<a class="lanz-video-wrap lanz-album-wrap")/;

// Encontrar posición del grid
const gridMatch = html.match(GRID_START);
if (!gridMatch) { console.error('No encontré lanz-acc-grid-wrap en babidibu.'); process.exit(1); }
const gridEnd = html.indexOf(gridMatch[0]) + gridMatch[0].length;

// Encontrar el final de los episodios (promo card o album card, lo que venga primero)
const promoIdx = html.search(PROMO_CARD);
const albumIdx = html.search(ALBUM_CARD);
const endIdx = (promoIdx !== -1 && (albumIdx === -1 || promoIdx < albumIdx)) ? promoIdx : albumIdx;
if (endIdx === -1) { console.error('No encontré la promo card ni la album card.'); process.exit(1); }

// Reemplazar
html = html.slice(0, gridEnd) + '\n' + episodeCards + '\n' + html.slice(endIdx);

// ── 7. Actualizar el contador de episodios en el header del accordion ─────
const totalEps = episodes.filter(e => !e.special).length;
const totalSeasons = Math.max(...episodes.map(e => e.season || 1));
let seasonLabel;
if (totalSeasons > 1) {
  seasonLabel = `${totalSeasons} temporadas · ${totalEps} episodios`;
} else {
  seasonLabel = `Temporada 1 · ${episodes.length} episodios`;
}
html = html.replace(
  /Temporada \d+.*?episodios/,
  seasonLabel
);

// ── 8. Actualizar las reglas de color en style.css ────────────────────────
const CSS = path.join(__dirname, 'style.css');
let css = fs.readFileSync(CSS, 'utf8');

// Reemplazar bloque de reglas nth-child para lanz-name
const COLOR_BLOCK_RE = /\.lanz-item:nth-child\(1\) \.lanz-name.*?(?=\n\.lanz-acc-body|\n\.lanz-album)/s;
const newColorBlock = makeColorCSS(episodes.length);
css = css.replace(COLOR_BLOCK_RE, newColorBlock.trim());

// Guardar archivos
fs.writeFileSync(BABIDIBU, html, 'utf8');
fs.writeFileSync(CSS, css, 'utf8');

console.log(`✓ index.html actualizado con ${episodes.length} episodios.`);
console.log(`✓ Contador: "${seasonLabel}"`);
console.log(`✓ style.css actualizado con colores para ${episodes.length} episodios.`);
console.log('');
console.log('Próximos pasos:');
console.log('  1. Copiá las miniaturas nuevas a imagenes-babidibu-records/');
console.log('  2. Revisá el resultado en el browser');
console.log('  3. Subí index.html, style.css e imágenes a FileZilla');
