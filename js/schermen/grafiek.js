// Kleine SVG-grafieken zonder bibliotheek (offline, geen extra pakketten).
// Tikken of bewegen over de grafiek toont de waarde in de regel erboven.
// Kleuren: roze (#ff4fa8) en paars (#6d4bd8), gecontroleerd op contrast en
// kleurenblindheid tegen de donkere achtergrond.

const B = 320, H = 150;            // tekengebied in SVG-eenheden (schaalt mee met de breedte)
const M = { l: 40, r: 8, t: 10, b: 22 };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

// punten: [{ label, waarde, tekst }]; omgekeerd: kleinere waarde hoger (tempo)
export function lijnGrafiek({ punten, formatteer, omgekeerd = false, naam }) {
  const w = B - M.l - M.r, h = H - M.t - M.b;
  const waarden = punten.map((p) => p.waarde);
  let min = Math.min(...waarden), max = Math.max(...waarden);
  const rand = Math.max((max - min) * 0.15, Math.abs(max) * 0.01, 1);
  min -= rand; max += rand;
  const x = (i) => M.l + (punten.length === 1 ? w / 2 : (i / (punten.length - 1)) * w);
  const y = (v) => M.t + (omgekeerd ? (v - min) / (max - min) : 1 - (v - min) / (max - min)) * h;
  const pad = punten.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.waarde).toFixed(1)}`).join(' ');
  const boven = omgekeerd ? min + rand : max - rand, onder = omgekeerd ? max - rand : min + rand;
  const laatste = punten.at(-1);
  return `
    <figure class="grafiek" data-grafiek='${esc(JSON.stringify(punten.map((p, i) => ({ x: x(i) / B, tekst: p.tekst }))))}'>
      <p class="grafiek-lezing" aria-live="polite">${esc(laatste.tekst)}</p>
      <svg viewBox="0 0 ${B} ${H}" role="img" aria-label="${esc(naam)}">
        <line class="raster" x1="${M.l}" x2="${B - M.r}" y1="${y(boven)}" y2="${y(boven)}"/>
        <line class="raster" x1="${M.l}" x2="${B - M.r}" y1="${y(onder)}" y2="${y(onder)}"/>
        <text class="as" x="${M.l - 6}" y="${y(boven) + 4}" text-anchor="end">${esc(formatteer(boven))}</text>
        <text class="as" x="${M.l - 6}" y="${y(onder) + 4}" text-anchor="end">${esc(formatteer(onder))}</text>
        <line class="lijnwijzer" x1="0" x2="0" y1="${M.t}" y2="${H - M.b}" style="display:none"/>
        <path class="lijn" d="${pad}"/>
        ${punten.map((p, i) => `<circle class="punt" cx="${x(i)}" cy="${y(p.waarde)}" r="4.5"/>`).join('')}
        <text class="as" x="${M.l}" y="${H - 6}">${esc(punten[0].label)}</text>
        ${punten.length > 1 ? `<text class="as" x="${B - M.r}" y="${H - 6}" text-anchor="end">${esc(laatste.label)}</text>` : ''}
      </svg>
    </figure>`;
}

// weken: [{ label, gepland, gelopen, tekst, huidig }]
export function staafGrafiek({ weken, naam }) {
  const w = B - M.l - M.r, h = H - M.t - M.b;
  const max = Math.max(...weken.flatMap((k) => [k.gepland, k.gelopen]), 1);
  const stap = w / weken.length;
  const breed = Math.max(2, (stap - 6) / 2);
  const y = (v) => M.t + h - (v / max) * h;
  const staaf = (xx, v, klasse) => {
    if (!v) return '';
    const top = y(v), hoogte = M.t + h - top, r = Math.min(3, breed / 2, hoogte);
    // afgeronde bovenkant, platte voet op de basislijn
    return `<path class="${klasse}" d="M${xx},${M.t + h} V${top + r} Q${xx},${top} ${xx + r},${top} H${xx + breed - r} Q${xx + breed},${top} ${xx + breed},${top + r} V${M.t + h} Z"/>`;
  };
  const maxLabel = Math.round(max);
  return `
    <figure class="grafiek" data-grafiek='${esc(JSON.stringify(weken.map((k, i) => ({ x: (M.l + stap * (i + 0.5)) / B, tekst: k.tekst }))))}'>
      <p class="grafiek-lezing" aria-live="polite">${esc((weken.find((k) => k.huidig) ?? weken.at(-1)).tekst)}</p>
      <svg viewBox="0 0 ${B} ${H}" role="img" aria-label="${esc(naam)}">
        <line class="raster" x1="${M.l}" x2="${B - M.r}" y1="${y(max)}" y2="${y(max)}"/>
        <text class="as" x="${M.l - 6}" y="${y(max) + 4}" text-anchor="end">${maxLabel} km</text>
        <text class="as" x="${M.l - 6}" y="${M.t + h + 4}" text-anchor="end">0</text>
        <line class="lijnwijzer" x1="0" x2="0" y1="${M.t}" y2="${H - M.b}" style="display:none"/>
        ${weken.map((k, i) => {
          const x0 = M.l + stap * i + (stap - (breed * 2 + 2)) / 2;
          return staaf(x0, k.gepland, 'staaf-gepland') + staaf(x0 + breed + 2, k.gelopen, 'staaf-gelopen');
        }).join('')}
        <line class="basis" x1="${M.l}" x2="${B - M.r}" y1="${M.t + h}" y2="${M.t + h}"/>
        ${weken.map((k, i) => (i % Math.ceil(weken.length / 6) === 0 || k.huidig
          ? `<text class="as${k.huidig ? ' huidig' : ''}" x="${M.l + stap * (i + 0.5)}" y="${H - 6}" text-anchor="middle">${esc(k.label)}</text>` : '')).join('')}
      </svg>
      <p class="legenda"><span class="sw sw-gepland"></span>gepland <span class="sw sw-gelopen"></span>gelopen</p>
    </figure>`;
}

// Koppelt tikken/bewegen aan alle grafieken binnen een scherm
export function activeerGrafieken(root) {
  root.querySelectorAll('.grafiek').forEach((fig) => {
    const punten = JSON.parse(fig.dataset.grafiek);
    const svg = fig.querySelector('svg');
    const lezing = fig.querySelector('.grafiek-lezing');
    const wijzer = fig.querySelector('.lijnwijzer');
    const kies = (e) => {
      const r = svg.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width;
      const p = punten.reduce((b, q) => (Math.abs(q.x - fx) < Math.abs(b.x - fx) ? q : b));
      lezing.textContent = p.tekst;
      wijzer.setAttribute('x1', p.x * B); wijzer.setAttribute('x2', p.x * B);
      wijzer.style.display = '';
    };
    svg.addEventListener('pointermove', kies);
    svg.addEventListener('pointerdown', kies);
    svg.addEventListener('pointerleave', () => { wijzer.style.display = 'none'; });
  });
}
