#!/usr/bin/env node
// sync-trillizas.js — actualiza la sección Trillizas en Babidibu Records
// Uso: node sync-trillizas.js

const fs = require('fs');
const path = require('path');

const LANDING = path.join(__dirname, '../../landing_trillizas/index.html');
const BABIDIBU = path.join(__dirname, 'index.html');
const CSS     = path.join(__dirname, 'style.css');

// Marcadores que delimitan exactamente la zona que el script maneja
const MARKER_START = '<!-- TRILLIZAS-SYNC-START -->';
const MARKER_END   = '<!-- TRILLIZAS-SYNC-END -->';

// ── 1. Extraer episodios de la landing ─────────────────────────────────────
const landingHtml = fs.readFileSync(LANDING, 'utf8');
const match = landingHtml.match(/var episodes\s*=\s*(\[[\s\S]*?\]);/);
if (!match) { console.error('No encontré el array episodes en la landing.'); process.exit(1); }

let episodes;
try { episodes = eval(match[1]); }
catch(e) { console.error('Error al parsear episodes:', e.message); process.exit(1); }

console.log(`✓ ${episodes.length} episodios encontrados en la landing.`);

// ── 2. Colores para los títulos ────────────────────────────────────────────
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

// ── 5. Agrupar por temporada ───────────────────────────────────────────────
const seasons = {};
episodes.forEach(ep => {
  const s = ep.season || 1;
  if (!seasons[s]) seasons[s] = [];
  seasons[s].push(ep);
});

const seasonNums = Object.keys(seasons).map(Number).sort((a,b) => a - b);
const maxSeason = Math.max(...seasonNums);

// ── 6. Generar bloque HTML completo entre los marcadores ──────────────────
let subAccordions = '';
seasonNums.forEach(sNum => {
  const eps = seasons[sNum];
  const isOpen = sNum === maxSeason; // la temporada más nueva abierta por defecto
  const epCount = eps.filter(e => !e.special).length;
  const specialCount = eps.filter(e => e.special).length;
  let subtitle = `${epCount} episodio${epCount !== 1 ? 's' : ''}`;
  if (specialCount) subtitle += ` + ${specialCount} especial`;

  const cards = eps.map((ep, i) => makeCard(ep, i)).join('\n');

  subAccordions += `            <div class="lanz-season-acc${isOpen ? ' is-open' : ''}">
              <button class="lanz-season-btn" aria-expanded="${isOpen}">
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

// Fila final: promo + álbum dentro de un lanz-grid
const extrasGrid = `            <div class="lanz-grid" style="padding:4px 16px 20px;">
              <div class="lanz-item lanz-item--promo">
                <a class="lanz-promo-cover" href="https://linktw.in/Dnofjd" target="_blank" rel="noopener" aria-label="Suscribite al canal de Babidibu TV">
                  <img src="imagenes-babidibu-records/proximos_episodios.png" alt="Nuevos episodios" loading="lazy">
                  <div class="lanz-promo-overlay">
                    <span class="lanz-promo-title">NUEVOS<br>EPISODIOS</span>
                    <span class="lanz-promo-sub">CADA SEMANA EN EL CANAL DE</span>
                    <img src="imagenes-babidibu-records/Logo BABIDIBU TV.png" class="lanz-promo-tv-logo" alt="Babidibu TV">
                    <span class="lanz-promo-btn">SUSCRIBITE AL CANAL</span>
                  </div>
                </a>
              </div>
              <div class="lanz-item">
                <a class="lanz-video-wrap lanz-album-wrap" href="https://ffm.to/libromagico1" target="_blank" rel="noopener" aria-label="Escuchar álbum Volumen 1">
                  <img src="imagenes-babidibu-records/arte d tapa ok.png" alt="Las Trillizas de Oro y el Libro Mágico — Volumen 1" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 30%;">
                  <div class="lanz-album-overlay">
                    <span class="lanz-album-btn-overlay">▶ Escuchar álbum</span>
                  </div>
                </a>
                <div class="lanz-meta lanz-meta--album">
                  <span class="lanz-artist">Las Trillizas de Oro y el Libro Mágico</span>
                  <p class="lanz-name">Volumen 1</p>
                  <a href="https://ffm.to/libromagico1" target="_blank" rel="noopener" class="lanz-album-btn">Escuchar álbum</a>
                </div>
              </div>
            </div>`;

const newBlock = `          <div class="lanz-acc-grid-wrap lanz-acc-grid-wrap--seasons">
${subAccordions}${extrasGrid}
          </div>`;

// ── 7. Actualizar index.html usando los marcadores ────────────────────────
let html = fs.readFileSync(BABIDIBU, 'utf8');

const startIdx = html.indexOf(MARKER_START);
const endIdx   = html.indexOf(MARKER_END);

if (startIdx === -1 || endIdx === -1) {
  console.error(`No encontré los marcadores ${MARKER_START} / ${MARKER_END} en index.html.`);
  console.error('Asegurate de que el index.html tenga esos comentarios alrededor de la sección de Trillizas.');
  process.exit(1);
}

html = html.slice(0, startIdx + MARKER_START.length) + '\n' + newBlock + '\n        ' + html.slice(endIdx);

// ── 8. Actualizar el contador del header del acordeón ─────────────────────
const totalEps = episodes.filter(e => !e.special).length;
const totalSeasons = maxSeason;
const seasonLabel = totalSeasons > 1
  ? `${totalSeasons} temporadas · ${totalEps} episodios`
  : `Temporada 1 · ${totalEps} episodios`;

html = html.replace(/\d+ temporadas? · \d+ episodios/, seasonLabel);
html = html.replace(/Temporada 1 · \d+ episodios/, seasonLabel);

fs.writeFileSync(BABIDIBU, html, 'utf8');
console.log(`✓ index.html actualizado: ${totalSeasons} temporadas, ${episodes.length} episodios.`);

// ── 9. Agregar CSS si no existe ────────────────────────────────────────────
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
}

// ── 10. Agregar JS si no existe ────────────────────────────────────────────
if (!html.includes('lanz-season-btn')) {
  const jsSnippet = `
  <script>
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

console.log(`✓ Contador: "${seasonLabel}"`);
console.log('\nPróximos pasos:');
console.log('  1. Revisá el resultado en el browser');
console.log('  2. Subí index.html y style.css a FileZilla');
