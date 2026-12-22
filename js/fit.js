// Uitlezen van een activiteitbestand van het horloge (FIT, eventueel in een ZIP zoals Garmin het levert).
// Alleen wat de app nodig heeft: tijden per hele kilometer, berekend uit de meetpunten (record-berichten).
// Geen bibliotheek: FIT is een eenvoudig binair formaat (zie de FIT-specificatie van Garmin).

const FIT_EPOCH = 631065600; // 1989-12-31T00:00:00Z in Unix-seconden
const RECORD = 20;
const VELD_TIJD = 253, VELD_AFSTAND = 5, VELD_HARTSLAG = 3;
const PAUZE_SEC = 10; // langer dan dit zonder meetpunt telt als pauze en niet mee

// ZIP (zoals Garmin levert) → eerste .fit-bestand. Gebruikt de ingebouwde DecompressionStream.
export async function pakUit(bytes) {
  const b = new Uint8Array(bytes);
  if (b[0] !== 0x50 || b[1] !== 0x4b) return b; // geen ZIP: al een FIT-bestand
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let p = 0;
  while (p + 30 <= b.length && v.getUint32(p, true) === 0x04034b50) {
    const methode = v.getUint16(p + 8, true);
    const vlag = v.getUint16(p + 6, true);
    let grootte = v.getUint32(p + 18, true);
    const naamLen = v.getUint16(p + 26, true), extraLen = v.getUint16(p + 28, true);
    const naam = new TextDecoder().decode(b.subarray(p + 30, p + 30 + naamLen));
    const start = p + 30 + naamLen + extraLen;
    if (vlag & 8 && grootte === 0) {
      // Grootte staat pas in de centrale map; zoek die op
      grootte = grootteUitCentraleMap(v, b, naam);
    }
    const data = b.subarray(start, start + grootte);
    if (/\.fit$/i.test(naam)) {
      if (methode === 0) return data;
      if (methode === 8) {
        const stroom = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Uint8Array(await new Response(stroom).arrayBuffer());
      }
      throw new Error('Onbekende compressie in het bestand.');
    }
    p = start + grootte + (vlag & 8 ? 16 : 0);
  }
  throw new Error('Geen FIT-bestand gevonden in het pakket.');
}

function grootteUitCentraleMap(v, b, naam) {
  for (let p = b.length - 22; p >= 0; p--) {
    if (v.getUint32(p, true) !== 0x06054b50) continue;
    let q = v.getUint32(p + 16, true);
    const aantal = v.getUint16(p + 10, true);
    for (let i = 0; i < aantal; i++) {
      const naamLen = v.getUint16(q + 28, true);
      const n = new TextDecoder().decode(b.subarray(q + 46, q + 46 + naamLen));
      if (n === naam) return v.getUint32(q + 20, true);
      q += 46 + naamLen + v.getUint16(q + 30, true) + v.getUint16(q + 32, true);
    }
  }
  throw new Error('Kapot pakket.');
}

// FIT → meetpunten [{ t: Unix-seconden, m: meters, hr }]
export function leesMeetpunten(fit) {
  const v = new DataView(fit.buffer, fit.byteOffset, fit.byteLength);
  const kopLen = fit[0];
  if (String.fromCharCode(...fit.subarray(8, 12)) !== '.FIT') throw new Error('Dit is geen FIT-bestand.');
  const eind = Math.min(kopLen + v.getUint32(4, true), fit.length);
  const definities = {};
  const punten = [];
  let laatsteTijd = 0;
  let p = kopLen;
  while (p < eind) {
    const kop = fit[p++];
    let lokaal, tijdOffset = null;
    if (kop & 0x80) { // compacte tijdkop
      lokaal = (kop >> 5) & 3;
      tijdOffset = kop & 0x1f;
    } else {
      lokaal = kop & 0x0f;
      if (kop & 0x40) { // definitie
        const groot = fit[p + 1] === 1;
        const globaal = v.getUint16(p + 2, !groot);
        const aantal = fit[p + 4];
        const velden = [];
        let q = p + 5;
        for (let i = 0; i < aantal; i++, q += 3) velden.push({ nr: fit[q], grootte: fit[q + 1], type: fit[q + 2] & 0x1f });
        let devGrootte = 0;
        if (kop & 0x20) {
          const n = fit[q++];
          for (let i = 0; i < n; i++, q += 3) devGrootte += fit[q + 1];
        }
        definities[lokaal] = { globaal, klein: !groot, velden, devGrootte };
        p = q;
        continue;
      }
    }
    const d = definities[lokaal];
    if (!d) throw new Error('Onleesbaar FIT-bestand.');
    const waarden = {};
    let q = p;
    for (const f of d.velden) {
      if (f.nr === VELD_TIJD || f.nr === VELD_AFSTAND) {
        if (f.grootte === 4) waarden[f.nr] = v.getUint32(q, d.klein);
      } else if (f.nr === VELD_HARTSLAG && f.grootte === 1) waarden[f.nr] = fit[q];
      q += f.grootte;
    }
    p = q + d.devGrootte;
    if (waarden[VELD_TIJD] != null && waarden[VELD_TIJD] !== 0xffffffff) laatsteTijd = waarden[VELD_TIJD];
    else if (tijdOffset != null) {
      let t = (laatsteTijd & ~0x1f) + tijdOffset;
      if (tijdOffset < (laatsteTijd & 0x1f)) t += 0x20;
      laatsteTijd = t;
      waarden[VELD_TIJD] = t;
    }
    if (d.globaal === RECORD && waarden[VELD_AFSTAND] != null && waarden[VELD_AFSTAND] !== 0xffffffff && laatsteTijd) {
      punten.push({ t: laatsteTijd + FIT_EPOCH, m: waarden[VELD_AFSTAND] / 100, hr: waarden[VELD_HARTSLAG] !== 0xff ? waarden[VELD_HARTSLAG] ?? null : null });
    }
  }
  return punten;
}

// Meetpunten → seconden per hele kilometer. Pauzes (gat > 10 s) tellen niet mee.
export function tijdenPerKm(punten) {
  const uit = [];
  let bewogen = 0, vorige = null, kmStart = 0, volgende = 1000;
  for (const pt of punten) {
    if (vorige) {
      const dt = pt.t - vorige.t;
      const dm = pt.m - vorige.m;
      if (dt > 0 && dt <= PAUZE_SEC && dm >= 0) {
        // Kilometergrens(en) binnen dit stukje: lineair ertussen
        while (pt.m >= volgende && dm > 0) {
          const deel = (volgende - vorige.m) / dm;
          const tGrens = bewogen + dt * deel;
          uit.push(Math.round(tGrens - kmStart));
          kmStart = tGrens;
          volgende += 1000;
        }
        bewogen += dt;
      } else if (pt.m >= volgende) {
        // Na een pauze al voorbij de grens: tel de km af zonder de pauze
        while (pt.m >= volgende) { uit.push(Math.round(bewogen - kmStart)); kmStart = bewogen; volgende += 1000; }
      }
    }
    vorige = pt;
  }
  return uit;
}

export async function kmTijdenUitBestand(bytes) {
  return tijdenPerKm(leesMeetpunten(await pakUit(bytes)));
}
