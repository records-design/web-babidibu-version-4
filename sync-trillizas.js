#!/usr/bin/env node
// sync-trillizas.js
// Lee los episodios de landing_trillizas y actualiza la sección de Trillizas
// en la web de Babidibu Records con un sub-acordeón por temporada.
// Uso: node sync-trillizas.js

const fs = require('fs');
const path = require('path');

const LANDING = path.join(__dirname, '../../landing_trillizas/index.html');
const BABIDIBU = path.join(__dirname, 'index.html');
const CSS     = path.join(__dirname, 'style.css');

// ── 1. Extraer episodios de la landing ─────────────────────────────────────
const landingHtml = fs.readFileSync(LANDING, 'utf8');
const match = landingHtml.match(/var episodes\s*=\s*(\[[\s\S]*?\]);/);
if (!match) { console.error('No encontré el array episodes en la landing.'); process.exit(1); }

let episodes;
try { episodes = eval(match[1]); }
catch(e) { console.error('Error al parsear episodes:', e.message); process.exit(1); }

console.log(`✓ ${episodes.length} episodios encontrados en la landing.`);

// ── 2. Colores para los títulos (ciclan por orden dentro de cada temporada) ─
const COLORS = ['--verde', '--naranja', '--coral', '--turquesa', '--amarillo'];

// ── 3. Ícono SVG de YouTube ────────────────────────────────────────────────
const YT_SVG = `<svg viewBox="0 0 68 48" width="68" height="48"><path d="M66.52 7.74A8.55 8.55 0 0 0 60.54 1.8C55.22 0 34 0 34 0S12.78 0 7.46 1.8A8.55 8.55 0 0 0 1.48 7.74C0 13.06 0 24 0 24s0 10.94 1.48 16.26a8.55 8.55 0 0 0 5.98 5.94C12.78 48 34 48 34 48s21.22 0 26.54-1.8a8.55 8.55 0 0 0 5.98-5.94C68 34.94 68 24 68 24s0-10.94-1.48-16.26z" fill="#FF0000"/><path d="M27 34l18-10-18-10v20z" fill="#fff"/></svg>`;

// ── 4. Generar HTML de cada card ───────────────────────────────────────────
function makeCard(ep, colorIndex) {
  const thumb = 'imagenes-babidibu-records/' + path.basename(ep.thumbnail);
  const isSpecial = !!ep.special;
  const seasonNum = ep.season || 1;
  const artistLabel = isSpecial ? `Temporada ${seasonNum} · Especial` : `Temporada ${seasonNum}`;
  const episodeLabel = isSpecial
    ? `${ep.title} —<br>Episodio especial`
    : `${ep.title} —<br>Episodio&nbsp;${ep.episode}`;
  const ariaLabel = isSpecial
    ? `Ver episodio especial ${ep.title}`
    : `Ver ${ep.title} Episodio ${ep.episode}`;
  const color = `var(${COLORS[colorIndex % COLORS.length]})`;

  return `                <div class="lanz-item">
                  <a class="lanz-video-wrap lanz-thumb-link" href="${ep.youtubeUrl}" target="_blank" rel="noopener" aria-label="${ariaLabel}">
                    <img src="${thumb}" alt="${ep.title}" loading="lazy">
                    <div class="lanz-play-btn">${YT_SVG}</div>
                  </a>
                  <div class="lanz-meta">
                    <span class="lanz-artist">${artistLabel}</span>
                    <p class="lanz-name" style="color:${color}">${episodeLabel}</p>
                  </div>
                </div>`;
}

// ── 5. Agrupar por temporada y generar sub-acordeones ─────────────────────
const seasons = {};
episodes.forEach(ep => {
  const s = ep.season || 1;
  if (!seasons[s]) seasons[s] = [];
  seasons[s].push(ep);
});

const seasonNums = Object.keys(seasons).map(Number).sort((a,b) => a - b);
const maxSeason = Math.max(...seasonNums);

let subAccordions = '';
seasonNums.forEach(sNum => {
  const eps = seasons[sNum];
  const isLatest = sNum === maxSeason;
  const epCount = eps.filter(e => !e.special).length;
  const specialCount = eps.filter(e => e.special).length;
  let subtitle = `${epCount} episodio${epCount !== 1 ? 's' : ''}`;
  if (specialCount) subtitle += ` + ${specialCount} especial`;

  const cards = eps.map((ep, i) => makeCard(ep, i)).join('\n');

  subAccordions += `            <div class="lanz-season-acc${isLatest ? ' is-open' : ''}">
              <button class="lanz-season-btn" aria-expanded="${isLatest}">
                <span class="lanz-season-label">Temporada ${sNum}</span>
                <span class="lanz-season-sub">${subtitle}</span>
                <span class="lanz-season-arrow"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></span>
              </button>
              <div class="lanz-season-body">
                <div class="lanz-grid">
${cards}
                </div>
              </div>
            </div>\n`;
});

// ── 6. Actualizar index.html ───────────────────────────────────────────────
let html = fs.readFileSync(BABIDIBU, 'utf8');

// Reemplazar todo el contenido del grid-wrap (entre la apertura y la promo/album card)
const GRID_WRAP_OPEN = /<div class="lanz-acc-grid-wrap">/;
const PROMO_CARD = /\s*<div class="lanz-item lanz-item--promo">/;
const ALBUM_CARD = /\s*<div class="lanz-item">\s*<a class="lanz-video-wrap lanz-album-wrap"/;

const wrapMatch = html.match(GRID_WRAP_OPEN);
if (!wrapMatch) { console.error('No encontré lanz-acc-grid-wrap.'); process.exit(1); }
const wrapStart = html.indexOf(wrapMatch[0]);

// Encontrar el cierre del grid-wrap (</div> antes de promo o album)
const promoIdx = html.search(PROMO_CARD);
const albumIdx = html.search(ALBUM_CARD);
const endIdx = (promoIdx !== -1 && (albumIdx === -1 || promoIdx < albumIdx)) ? promoIdx : albumIdx;
if (endIdx === -1) { console.error('No encontré la promo card ni la album card.'); process.exit(1); }

// Nuevo bloque: grid-wrap con sub-acordeones, sin el lanz-grid wrapper externo
const newGridWrap = `<div class="lanz-acc-grid-wrap lanz-acc-grid-wrap--seasons">
${subAccordions}          </div>`;

html = html.slice(0, wrapStart) + newGridWrap + '\n' + html.slice(endIdx);

// ── 7. Actualizar el contador del header del acordeón ─────────────────────
const totalEps = episodes.filter(e => !e.special).length;
const totalSeasons = maxSeason;
const seasonLabel = totalSeasons > 1
  ? `${totalSeasons} temporadas · ${totalEps} episodios`
  : `Temporada 1 · ${totalEps} episodios`;

html = html.replace(/\d+ temporadas? · \d+ episodios/, seasonLabel);
html = html.replace(/Temporada 1 · \d+ episodios/, seasonLabel);

fs.writeFileSync(BABIDIBU, html, 'utf8');

// ── 8. Agregar CSS para sub-acordeones si no existe ───────────────────────
let css = fs.readFileSync(CSS, 'utf8');

if (!css.includes('.lanz-season-acc')) {
  css += `
/* ── Sub-acordeones de temporada dentro de Trillizas ── */
.lanz-acc-grid-wrap--seasons { padding: 0 24px 24px; display: flex; flex-direction: column; gap: 12px; }
.lanz-season-acc { background: #F4F5F7; border-radius: 12px; overflow: hidden; }
.lanz-season-btn {
  width: 100%; display: flex; align-items: center; gap: 10px;
  padding: 14px 18px; background: none; border: none; cursor: pointer;
  font-family: inherit; text-align: left;
}
.lanz-season-label { font-size: 15px; font-weight: 800; color: var(--negro); }
.lanz-season-sub { font-size: 11px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--gris); margin-left: 4px; flex: 1; }
.lanz-season-arrow { color: var(--negro); transition: transform 0.3s ease; display: flex; }
.lanz-season-acc.is-open .lanz-season-arrow { transform: rotate(180deg); }
.lanz-season-body { max-height: 0; overflow: hidden; transition: max-height 0.45s cubic-bezier(0.4,0,0.2,1); }
.lanz-season-acc.is-open .lanz-season-body { max-height: 4000px; }
.lanz-season-body .lanz-grid { padding: 4px 16px 20px; }
@media (max-width: 600px) {
  .lanz-acc-grid-wrap--seasons { padding: 0 12px 16px; }
  .lanz-season-body .lanz-grid { padding: 4px 8px 16px; }
}
`;
  fs.writeFileSync(CSS, css, 'utf8');
  console.log('✓ style.css actualizado con CSS de sub-acordeones.');
} else {
  console.log('✓ style.css ya tiene el CSS de sub-acordeones.');
}

// ── 9. Agregar JS para los sub-acordeones si no existe ────────────────────
if (!html.includes('lanz-season-btn')) {
  // Insertar antes del </body>
  const jsSnippet = `
  <script>
  // Sub-acordeones de temporada
  document.querySelectorAll('.lanz-season-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const acc = btn.closest('.lanz-season-acc');
      acc.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', acc.classList.contains('is-open'));
    });
  });
  </script>`;
  html = fs.readFileSync(BABIDIBU, 'utf8');
  html = html.replace('</body>', jsSnippet + '\n</body>');
  fs.writeFileSync(BABIDIBU, html, 'utf8');
  console.log('✓ JS de sub-acordeones agregado.');
}

console.log(`✓ index.html actualizado: ${totalSeasons} temporadas, ${episodes.length} episodios.`);
console.log(`✓ Contador: "${seasonLabel}"`);
console.log('');
console.log('Próximos pasos:');
console.log('  1. Revisá el resultado en el browser');
console.log('  2. Subí index.html y style.css a FileZilla');
