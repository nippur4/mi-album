// Generador de efectos de sonido para la apertura de sobres.
//
// Sintetiza WAVs (16-bit PCM mono 44.1kHz) sin dependencias — solo DSP a mano.
// Reproducible: `node scripts/gen-sfx.js` reescribe assets/sounds/*.wav.
// Los archivos son REEMPLAZABLES por sonidos curados con el mismo nombre.
//
// Uso: `node scripts/gen-sfx.js` reescribe TODOS; con argumentos escribe solo
// los que matcheen (`node scripts/gen-sfx.js pack-tear`). El filtro existe
// porque el ruido usa Math.random(): regenerar todo cambia bytes de WAVs que
// ya están bien y ensucia el repo sin necesidad.
//
// Sonidos:
//   pack-shake  rustle suave al tocar el sobre
//   pack-tear   rasgado del papel mientras se abre la tapa
//   pack-open   whoosh + shimmer del momento de apertura (el "wow")
//   card-pop    pop sutil por cada figurita que aterriza
//   sparkle     chime brillante para figuritas nuevas (rara+)
//   legendary   fanfarria ascendente si sale épica/legendaria nueva
//   album-complete  fanfarria larga al completar un álbum
//   paste       "thunk" satisfactorio al pegar
//   dino-screech  chillido de pterosaurio (tema dinosaurios: épica/legendaria)
//
// NOTA: dino-roar.mp3 es un sonido CURADO (no generado) — este script ya no
// lo escribe para no pisarlo. Si se reemplaza el screech por uno curado,
// sacar también su writeWav de abajo.

const fs = require('fs');
const path = require('path');

const SR = 44100;
const OUT = path.join(__dirname, '..', 'assets', 'sounds');

const buf = (sec) => new Float32Array(Math.ceil(SR * sec));

function normalize(s, target = 0.9) {
  let peak = 0;
  for (let i = 0; i < s.length; i++) peak = Math.max(peak, Math.abs(s[i]));
  if (peak > 0) { const g = target / peak; for (let i = 0; i < s.length; i++) s[i] *= g; }
  return s;
}

// Fade de ~3ms en los bordes para evitar clicks de discontinuidad.
function fadeEdges(s, ms = 3) {
  const n = Math.floor((ms / 1000) * SR);
  for (let i = 0; i < n && i < s.length; i++) {
    const g = i / n;
    s[i] *= g;
    s[s.length - 1 - i] *= g;
  }
  return s;
}

function lowpass(s, cutoff) {
  const dt = 1 / SR, rc = 1 / (2 * Math.PI * cutoff), a = dt / (rc + dt);
  let prev = 0;
  for (let i = 0; i < s.length; i++) { prev += a * (s[i] - prev); s[i] = prev; }
  return s;
}
function highpass(s, cutoff) {
  const dt = 1 / SR, rc = 1 / (2 * Math.PI * cutoff), a = rc / (rc + dt);
  let pin = 0, pout = 0;
  for (let i = 0; i < s.length; i++) { const x = s[i]; const y = a * (pout + x - pin); pout = y; pin = x; s[i] = y; }
  return s;
}

// Campana: fundamental + parciales con decay exponencial.
function addBell(s, t0, freq, dur, amp, partials = [[1, 1], [2, 0.5], [3, 0.25], [4.2, 0.12]]) {
  const start = Math.floor(t0 * SR), len = Math.floor(dur * SR);
  for (let i = 0; i < len; i++) {
    const idx = start + i; if (idx >= s.length) break;
    const t = i / SR, env = Math.exp(-t / (dur * 0.35));
    let v = 0;
    for (const [ph, pa] of partials) v += pa * Math.sin(2 * Math.PI * freq * ph * t);
    s[idx] += amp * env * v;
  }
}

function addNoise(s, t0, dur, amp, decay = 0.3) {
  const start = Math.floor(t0 * SR), len = Math.floor(dur * SR);
  for (let i = 0; i < len; i++) {
    const idx = start + i; if (idx >= s.length) break;
    const t = i / SR, env = Math.exp(-t / (dur * decay));
    s[idx] += amp * env * (Math.random() * 2 - 1);
  }
}

// Barrido de frecuencia con fase continua (sin clicks).
function addSweep(s, t0, f0, f1, dur, amp, decay = 0.12) {
  const start = Math.floor(t0 * SR), len = Math.floor(dur * SR);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const idx = start + i; if (idx >= s.length) break;
    const t = i / SR, f = f0 + (f1 - f0) * (t / dur);
    ph += (2 * Math.PI * f) / SR;
    const env = Math.exp(-t / decay) * Math.min(1, t / 0.008);
    s[idx] += amp * env * Math.sin(ph);
  }
}

// --- Sonidos ---------------------------------------------------------------

function packShake() {
  const s = buf(0.28), n = buf(0.28);
  addNoise(n, 0, 0.28, 0.6, 1.0);
  lowpass(n, 4000); highpass(n, 800);
  for (let i = 0; i < s.length; i++) {
    const t = i / SR;
    const env = Math.exp(-t / 0.15) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 22 * t));
    s[i] += n[i] * env * 0.7;
  }
  return fadeEdges(normalize(s, 0.55));
}

// Rasgado de papel: granos de ruido en banda media-alta con amplitud errática
// (el papel no cede parejo) que crece durante el tirón y corta seco con un
// pop. Suena mientras la tapa del sobre se abre.
function packTear() {
  const dur = 0.5;
  const s = buf(dur), n = buf(dur);
  addNoise(n, 0, dur, 0.9, 3.0); // decay lento: el cuerpo lo pone el crackle
  highpass(n, 1400); lowpass(n, 7000);
  let g = 0, glen = 0, gain = 0;
  for (let i = 0; i < s.length; i++) {
    if (g >= glen) {
      glen = Math.floor((0.003 + Math.random() * 0.007) * SR);
      gain = 0.2 + Math.random() * 0.8;
      g = 0;
    }
    const t = i / SR;
    const swell = Math.min(1, 0.4 + t / (dur * 0.7));
    const tail = Math.exp(-Math.max(0, t - dur * 0.76) / 0.045);
    s[i] += n[i] * gain * swell * tail;
    g++;
  }
  // Pop final: el sobre cede.
  addNoise(s, dur * 0.76, 0.025, 0.3, 0.3);
  return fadeEdges(normalize(s, 0.7));
}

function packOpen() {
  // Más épico: build-up (swell de ruido ascendente) → impacto (boom + acorde
  // mayor triunfal + whoosh) → cola de shimmer.
  const HIT = 0.30;
  const s = buf(1.15);

  // Build-up: ruido agudo que sube hacia el impacto (reverse-cymbal-ish).
  const up = buf(1.15);
  addNoise(up, 0, HIT + 0.02, 0.9, 3.0); // decay lento = sostiene el swell
  highpass(up, 2500);
  for (let i = 0; i < s.length; i++) {
    const t = i / SR;
    if (t < HIT) s[i] += up[i] * Math.pow(t / HIT, 2) * 0.55;
  }
  // Sweep ascendente que entra al golpe.
  addSweep(s, 0.06, 200, 1100, HIT - 0.02, 0.28, 0.16);

  // Impacto grave (boom) en el golpe: da peso.
  let ph = 0;
  for (let i = 0; i < Math.floor(0.5 * SR); i++) {
    const idx = Math.floor(HIT * SR) + i; if (idx >= s.length) break;
    const t = i / SR, f = 80 - 20 * Math.min(1, t / 0.2);
    ph += (2 * Math.PI * f) / SR;
    s[idx] += 0.4 * Math.exp(-t / 0.18) * Math.sin(ph);
  }
  // Whoosh de aire en el golpe.
  const wh = buf(1.15); addNoise(wh, HIT, 0.45, 0.9, 0.45);
  lowpass(wh, 3500); highpass(wh, 250);
  for (let i = 0; i < s.length; i++) {
    const t = Math.max(0, i / SR - HIT);
    if (i / SR >= HIT) s[i] += wh[i] * Math.exp(-t / 0.3) * 0.7;
  }

  // Acorde mayor triunfal (C5-E5-G5-C6) + octava grave, campanas con cuerpo.
  const chord = [261.63, 523.25, 659.25, 783.99, 1046.5];
  const partials = [[1, 1], [2, 0.5], [3, 0.28], [4.1, 0.14], [5.4, 0.07]];
  chord.forEach((f, k) => addBell(s, HIT + k * 0.015, f, 0.85, 0.2, partials));

  // Cola de shimmer brillante que decae.
  addBell(s, HIT + 0.12, 1568, 0.6, 0.14);
  addBell(s, HIT + 0.16, 2093, 0.55, 0.12);
  addBell(s, HIT + 0.20, 2637, 0.5, 0.10);
  const sh = buf(1.15); addNoise(sh, HIT + 0.05, 0.7, 0.3, 0.5); highpass(sh, 5000);
  for (let i = 0; i < s.length; i++) {
    const t = Math.max(0, i / SR - (HIT + 0.05));
    s[i] += sh[i] * Math.exp(-t / 0.3) * 0.18;
  }

  return fadeEdges(normalize(s, 0.95));
}

function cardPop() {
  const s = buf(0.14);
  addNoise(s, 0, 0.01, 0.5, 0.5); highpass(s, 1200);
  let ph = 0; const dur = 0.12;
  for (let i = 0; i < Math.floor(dur * SR); i++) {
    const t = i / SR, f = 420 - 180 * (t / dur);
    ph += (2 * Math.PI * f) / SR;
    s[i] += 0.7 * Math.exp(-t / 0.035) * Math.sin(ph);
  }
  return fadeEdges(normalize(s, 0.8));
}

function sparkle() {
  const s = buf(0.55), n = buf(0.55);
  const notes = [1760, 2217, 2637, 3136];
  notes.forEach((f, k) => addBell(s, k * 0.04, f, 0.4 - k * 0.04, 0.22 - k * 0.02, [[1, 1], [2.01, 0.4], [3.3, 0.18]]));
  addNoise(n, 0, 0.5, 0.3, 0.5); highpass(n, 4000);
  for (let i = 0; i < s.length; i++) s[i] += n[i] * Math.exp(-(i / SR) / 0.25) * 0.25;
  return fadeEdges(normalize(s, 0.85));
}

function legendary() {
  const s = buf(1.3), n = buf(1.3);
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  const partials = [[1, 1], [2, 0.5], [3, 0.28], [4.1, 0.14], [5.4, 0.08]];
  notes.forEach((f, k) => addBell(s, k * 0.12, f, 1.0, 0.28, partials));
  let ph = 0;
  for (let i = 0; i < Math.floor(0.4 * SR); i++) {
    ph += (2 * Math.PI * 130.8) / SR;
    s[i] += 0.3 * Math.exp(-(i / SR) / 0.15) * Math.sin(ph);
  }
  addBell(s, 0.5, 2093, 0.7, 0.16);
  addBell(s, 0.56, 2637, 0.65, 0.13);
  addNoise(n, 0.45, 0.8, 0.25, 0.5); highpass(n, 5000);
  for (let i = 0; i < s.length; i++) { const t = Math.max(0, i / SR - 0.45); s[i] += n[i] * Math.exp(-t / 0.35) * 0.2; }
  return fadeEdges(normalize(s, 0.95));
}

// Llamada de tres notas + acorde sostenido con brillo: más larga y resuelta que
// `legendary`, que suena seguido; completar un álbum pasa pocas veces.
function albumComplete() {
  const s = buf(3), n = buf(3);
  const brass = [[1, 1], [2, 0.6], [3, 0.4], [4, 0.22], [5, 0.12]];
  [[0, 523.25], [0.14, 659.25], [0.28, 783.99]].forEach(([t, f]) => addBell(s, t, f, 0.7, 0.26, brass));
  // Acorde final: C mayor abierto, con el bajo.
  [130.81, 261.63, 523.25, 783.99, 1046.5, 1318.5].forEach((f, k) =>
    addBell(s, 0.5, f, 2.4, k === 0 ? 0.34 : 0.2, brass));
  // Cascada de campanitas sobre la cola del acorde.
  [2093, 2637, 3136, 2637, 4186, 3136].forEach((f, k) => addBell(s, 0.75 + k * 0.13, f, 0.8, 0.09));
  addNoise(n, 0.48, 1.4, 0.25, 0.5); highpass(n, 5500);
  for (let i = 0; i < s.length; i++) s[i] += n[i] * 0.16;
  return fadeEdges(normalize(s, 0.95), 12);
}

function paste() {
  const s = buf(0.2);
  addNoise(s, 0, 0.008, 0.4, 0.4); lowpass(s, 2000);
  let ph = 0; const dur = 0.18;
  for (let i = 0; i < Math.floor(dur * SR); i++) {
    const t = i / SR, f = 160 - 30 * (t / dur);
    ph += (2 * Math.PI * f) / SR;
    s[i] += 0.8 * Math.exp(-t / 0.05) * Math.sin(ph);
  }
  addBell(s, 0.02, 880, 0.12, 0.12);
  return fadeEdges(normalize(s, 0.85));
}

// Chillido de pterosaurio: sweep agudo descendente con vibrato rápido, aspereza
// por AM ~95Hz y banda de ruido brillante (aire del grito).
function dinoScreech() {
  const dur = 0.95;
  const s = buf(dur);
  let ph = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / SR;
    const f = 1350 - 700 * Math.pow(t / dur, 0.8) + 60 * Math.sin(2 * Math.PI * 38 * t);
    ph += (2 * Math.PI * f) / SR;
    const env = Math.min(1, t / 0.03) * Math.exp(-Math.max(0, t - 0.5) / 0.16);
    const rasp = 0.7 + 0.3 * Math.sin(2 * Math.PI * 95 * t);
    s[i] += 0.7 * env * rasp * Math.tanh(1.8 * (Math.sin(ph) + 0.45 * Math.sin(2 * ph)));
  }
  const n = buf(dur);
  addNoise(n, 0, dur, 0.5, 1.5); highpass(n, 1800); lowpass(n, 5200);
  for (let i = 0; i < s.length; i++) {
    const t = i / SR;
    s[i] += n[i] * Math.min(1, t / 0.05) * Math.exp(-Math.max(0, t - 0.45) / 0.15) * 0.3;
  }
  return fadeEdges(normalize(s, 0.9));
}

// --- WAV -------------------------------------------------------------------

// Sin argumentos escribe todos; con argumentos, solo los que matcheen.
const only = process.argv.slice(2);

function writeWav(name, make) {
  if (only.length && !only.some((a) => name.includes(a))) return;
  const samples = make();
  const n = samples.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    b.writeInt16LE((v * 32767) | 0, 44 + i * 2);
  }
  const file = path.join(OUT, name);
  fs.writeFileSync(file, b);
  console.log(`  ${name}  ${(b.length / 1024).toFixed(1)} KB`);
}

fs.mkdirSync(OUT, { recursive: true });
console.log('Generando SFX en assets/sounds/:');
writeWav('pack-shake.wav', packShake);
writeWav('pack-tear.wav', packTear);
writeWav('pack-open.wav', packOpen);
writeWav('card-pop.wav', cardPop);
writeWav('sparkle.wav', sparkle);
writeWav('legendary.wav', legendary);
writeWav('album-complete.wav', albumComplete);
writeWav('paste.wav', paste);
writeWav('dino-screech.wav', dinoScreech);
console.log('Listo.');
