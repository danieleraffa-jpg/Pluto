// Genera la "libreria" di suoni a tema (natura, animali, giungla, festa...)
// in assets/samples/libreria/. Tutto sintetizzato via codice: nessuna
// registrazione di terzi. Le melodie (Tanti auguri, Fra Martino, Brilla
// brilla stellina) sono di pubblico dominio, riarrangiate qui a carillon.
//
// Uso: node gen-libreria.js — il risultato e' sempre identico (il rumore usa
// un generatore casuale con seme fisso), cosi' git non vede cambiamenti finti.
//
// Mono, 16-bit, 22050 Hz: basta per questi suoni e dimezza il peso.
// Per rendere disponibile un suono nuovo nell'editor, aggiungilo anche a
// config/libreria-suoni.js.

const fs = require("fs");
const path = require("path");

const SR = 22050;
const OUT_DIR = path.join(__dirname, "libreria");
const TAU = 2 * Math.PI;

// --- Mattoni di base -------------------------------------------------------

let seed = 1;
function rnd() {
  // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (a, b) => a + rnd() * (b - a);
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const val = (p, t) => (typeof p === "function" ? p(t) : p);

const silence = (dur) => new Float32Array(Math.floor(SR * dur));

function render(dur, fn) {
  const out = silence(dur);
  for (let i = 0; i < out.length; i++) out[i] = fn(i / SR);
  return out;
}

const noise = (dur) => render(dur, () => rnd() * 2 - 1);

// Oscillatore con frequenza variabile nel tempo; "harmonics" armoniche con
// ampiezza 1/n (1 = sinusoide pura), sempre sotto Nyquist.
function tone(dur, freq, harmonics = 1) {
  let phase = 0;
  return render(dur, (t) => {
    const f = val(freq, t);
    phase += f / SR;
    let s = 0;
    for (let h = 1; h <= harmonics && h * f < SR * 0.45; h++) s += Math.sin(TAU * phase * h) / h;
    return s;
  });
}

// Filtro a variabili di stato: frequenza e Q possono variare nel tempo.
function filter(input, type, freq, q = 0.707) {
  const out = new Float32Array(input.length);
  let ic1 = 0;
  let ic2 = 0;
  for (let i = 0; i < input.length; i++) {
    const t = i / SR;
    const g = Math.tan((Math.PI * Math.min(val(freq, t), SR * 0.45)) / SR);
    const k = 1 / val(q, t);
    const a1 = 1 / (1 + g * (g + k));
    const v3 = input[i] - ic2;
    const v1 = a1 * ic1 + g * a1 * v3;
    const v2 = ic2 + g * a1 * ic1 + g * g * a1 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    out[i] = type === "lp" ? v2 : type === "bp" ? k * v1 : input[i] - k * v1 - v2;
  }
  return out;
}

const shape = (input, env) => input.map((s, i) => s * val(env, i / SR));

function mix(dest, src, at = 0, gain = 1) {
  const start = Math.floor(at * SR);
  for (let i = 0; i < src.length && start + i < dest.length; i++) dest[start + i] += src[i] * gain;
  return dest;
}

// Attacco lineare + decadimento esponenziale
const perc = (attack, decay) => (t) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));
// Attacco, tenuta e rilascio su una durata data
const hold = (dur, attack, release) => (t) =>
  Math.max(0, Math.min(1, t / attack, (dur - t) / release));

// Voce: sorgente armonica + un po' di fiato, attraverso delle "formanti"
// (le risonanze della bocca). Serve per i versi degli animali.
function voice(dur, pitch, formants, breath = 0.1) {
  const source = tone(dur, pitch, 30);
  mix(source, noise(dur), 0, breath);
  const out = silence(dur);
  for (const [freq, q, gain] of formants) mix(out, filter(source, "bp", freq, q), 0, gain);
  return out;
}

const bell = (dur, f, decay) =>
  render(dur, (t) =>
    [[1, 0.6, 1], [2, 0.3, 0.7], [2.76, 0.2, 0.5], [4.07, 0.1, 0.3]].reduce(
      (s, [r, a, d]) => s + a * Math.sin(TAU * f * r * t) * Math.exp(-t / (decay * d)),
      0
    )
  );

const bubble = (f, dur = 0.12) =>
  shape(tone(dur, (t) => f * (1 + 0.9 * (t / dur))), perc(0.006, dur / 3.5));

const chirp = (dur, from, to, wobble = 0, rate = 30) =>
  shape(
    tone(dur, (t) => from + (to - from) * (t / dur) + wobble * Math.sin(TAU * rate * t)),
    hold(dur, 0.012, dur * 0.4)
  );

function kick() {
  return shape(tone(0.3, (t) => 48 + 110 * Math.exp(-t / 0.03)), perc(0.002, 0.11));
}
const hat = (decay) => shape(filter(noise(0.15), "hp", 6500), perc(0.001, decay));
function clap() {
  const out = silence(0.25);
  for (const at of [0, 0.011, 0.023]) {
    mix(out, shape(filter(noise(0.2), "bp", 1300, 1.2), perc(0.001, at === 0.023 ? 0.06 : 0.008)), at);
  }
  return out;
}
const drum = (f, decay) => {
  const out = shape(tone(0.6, (t) => f * (1 + 0.5 * Math.exp(-t / 0.025))), perc(0.002, decay));
  return mix(out, shape(filter(noise(0.05), "lp", 1800), perc(0.001, 0.01)), 0, 0.5);
};

// Melodia a carillon: [nota MIDI, durata in movimenti]
function musicBox(notes, beat) {
  const total = notes.reduce((s, n) => s + n[1], 0) * beat + 1;
  const out = silence(total);
  let at = 0;
  for (const [n, beats] of notes) {
    mix(out, shape(bell(1.4, midi(n), 0.6), perc(0.003, 0.5)), at);
    at += beats * beat;
  }
  return out;
}

// --- I suoni ---------------------------------------------------------------

const SOUNDS = {
  // Natura
  pioggia() {
    const out = shape(filter(filter(noise(4), "hp", 900), "lp", 6000), 0.12);
    for (let i = 0; i < 260; i++) {
      const f = between(1500, 5000);
      mix(out, shape(tone(0.03, f), perc(0.001, 0.006)), between(0, 3.9), between(0.05, 0.3));
    }
    return shape(out, hold(4, 0.4, 1.2));
  },
  vento() {
    const f = (t) => 480 + 220 * Math.sin(TAU * 0.35 * t) + 110 * Math.sin(TAU * 0.9 * t + 1);
    const out = filter(noise(4.5), "bp", f, 5);
    mix(out, filter(noise(4.5), "lp", 300), 0, 0.5);
    return shape(out, (t) => hold(4.5, 0.9, 1.6)(t) * (0.7 + 0.3 * Math.sin(TAU * 0.35 * t)));
  },
  onde() {
    const swell = (t) => Math.pow(Math.sin(Math.PI * Math.min(1, t / 4.8)), 2);
    const out = filter(noise(4.8), "lp", (t) => 350 + 2600 * swell(t));
    mix(out, shape(filter(noise(4.8), "hp", 2500), (t) => 0.3 * swell(Math.max(0, t - 0.6))));
    return shape(out, swell);
  },
  tuono() {
    const out = silence(4.5);
    for (const [at, gain, decay] of [[0, 0.7, 0.5], [0.35, 1, 0.9], [1.2, 0.6, 1.1]]) {
      mix(out, shape(filter(filter(noise(3.3), "lp", 170), "lp", 300), perc(0.08, decay)), at, gain);
    }
    return shape(out, hold(4.5, 0.05, 1.2));
  },
  ruscello() {
    const out = shape(filter(noise(4), "bp", 900, 0.8), 0.12);
    for (let i = 0; i < 170; i++) {
      mix(out, bubble(between(450, 1700), between(0.03, 0.09)), between(0, 3.85), between(0.08, 0.35));
    }
    return shape(out, hold(4, 0.4, 1));
  },
  uccellini() {
    const out = silence(3);
    for (const at of [0.05, 0.22, 0.39]) mix(out, chirp(0.12, 3200, 4600), at);
    mix(out, chirp(0.5, 3900, 3500, 450, 24), 0.85, 0.8);
    for (const at of [1.7, 1.86, 2.02, 2.18]) mix(out, chirp(0.11, 5000, 3600), at, 0.6);
    mix(out, chirp(0.25, 2800, 3900), 2.5, 0.8);
    return out;
  },

  // Animali
  cane() {
    const out = silence(1);
    for (const at of [0, 0.42]) {
      const bark = voice(
        0.24,
        (t) => 230 + 260 * Math.sin(Math.PI * Math.min(1, t / 0.2)),
        [[(t) => 650 + 500 * Math.sin(Math.PI * Math.min(1, t / 0.2)), 3, 1], [1700, 4, 0.6], [2900, 5, 0.25]],
        0.7
      );
      mix(out, shape(bark, (t) => hold(0.24, 0.012, 0.14)(t)), at);
    }
    return out;
  },
  gatto() {
    const d = 0.95;
    const open = (t) => Math.sin(Math.PI * Math.min(1, t / d));
    return shape(
      voice(
        d,
        (t) => 430 + 270 * open(t) + 8 * Math.sin(TAU * 7 * t),
        [[(t) => 500 + 700 * open(t), 4, 1], [(t) => 2300 - 700 * (t / d), 6, 0.7], [3300, 6, 0.3]],
        0.06
      ),
      hold(d, 0.12, 0.35)
    );
  },
  mucca() {
    const d = 1.8;
    return shape(
      voice(
        d,
        (t) => 125 + 40 * Math.sin(Math.PI * Math.min(1, t / 1.5)) + 2 * Math.sin(TAU * 6 * t),
        [[(t) => 280 + 380 * Math.min(1, t / 0.7), 3, 1], [(t) => 750 + 400 * Math.min(1, t / 0.7), 5, 0.5], [2300, 6, 0.12]],
        0.15
      ),
      hold(d, 0.25, 0.5)
    );
  },
  pecora() {
    const d = 1.1;
    return shape(
      voice(d, (t) => 310 - 40 * (t / d) + 18 * Math.sin(TAU * 8.5 * t), [[750, 4, 1], [1700, 5, 0.8], [2700, 6, 0.3]], 0.12),
      (t) => hold(d, 0.06, 0.3)(t) * (0.65 + 0.35 * Math.sin(TAU * 8.5 * t))
    );
  },
  rana() {
    const out = silence(1.3);
    for (const at of [0, 0.6]) {
      const d = 0.42;
      const croak = voice(d, (t) => 95 + 45 * (t / d), [[(t) => 500 + 300 * (t / d), 5, 1], [1500, 6, 0.6]], 0.15);
      mix(out, shape(croak, (t) => hold(d, 0.03, 0.08)(t) * (0.55 + 0.45 * Math.sin(TAU * 32 * t))), at);
    }
    return out;
  },
  grillo() {
    const out = silence(2.4);
    for (let g = 0; g < 4; g++) {
      for (let p = 0; p < 4; p++) mix(out, shape(tone(0.035, 4300), hold(0.035, 0.006, 0.02)), g * 0.6 + p * 0.05);
    }
    return out;
  },

  // Giungla
  scimmia() {
    const out = silence(1.9);
    for (let i = 0; i < 6; i++) {
      const d = 0.2;
      const up = 380 + i * 45;
      const hoot = voice(d, (t) => up + 220 * Math.sin((Math.PI * t) / d), [[700 + i * 60, 3, 1], [1500, 5, 0.3]], 0.1);
      mix(out, shape(hoot, hold(d, 0.03, 0.08)), i * 0.27, 0.5 + i * 0.1);
    }
    return out;
  },
  pappagallo() {
    const out = silence(1.3);
    for (const [at, d] of [[0, 0.35], [0.5, 0.6]]) {
      const squawk = voice(
        d,
        (t) => 900 + 350 * Math.sin((Math.PI * t) / d) + 90 * Math.sin(TAU * 45 * t),
        [[1900, 3, 1], [3100, 4, 0.7]],
        0.5
      );
      mix(out, shape(squawk, hold(d, 0.03, 0.15)), at);
    }
    return out;
  },
  leone() {
    const d = 2;
    const roar = voice(
      d,
      (t) => 75 + 40 * Math.sin(Math.PI * Math.min(1, t / 1.6)) + 9 * Math.sin(TAU * 27 * t),
      [[(t) => 350 + 250 * Math.sin((Math.PI * t) / d), 2, 1], [1100, 3, 0.5]],
      0.9
    );
    return shape(roar, (t) => hold(d, 0.35, 0.8)(t) * (0.75 + 0.25 * Math.sin(TAU * 27 * t)));
  },
  "tamburi-giungla"() {
    const out = silence(2.6);
    const step = 0.16;
    [110, 0, 165, 110, 0, 165, 220, 0, 110, 0, 165, 110, 220, 165].forEach((f, i) => {
      if (f) mix(out, drum(f, 0.16), i * step, i % 4 === 0 ? 1 : 0.7);
    });
    return out;
  },

  // Boing, beep, bing
  boing() {
    return shape(
      tone(1.1, (t) => 170 + 90 * t + 75 * Math.exp(-t / 0.5) * Math.sin(TAU * (9 + 7 * t) * t), 6),
      perc(0.004, 0.35)
    );
  },
  beep() {
    return shape(tone(0.28, midi(72), 3), hold(0.28, 0.01, 0.06));
  },
  bing() {
    return bell(1.8, midi(84), 0.7);
  },
  scivolo() {
    const d = 1.1;
    return shape(tone(d, (t) => 500 * Math.pow(3.2, t / d) + 12 * Math.sin(TAU * 7 * t), 2), hold(d, 0.05, 0.15));
  },

  // Tubo a bolle
  bolla() {
    return bubble(midi(72), 0.22);
  },
  bolle() {
    const out = silence(3);
    for (let i = 0; i < 42; i++) {
      mix(out, bubble(between(260, 950), between(0.07, 0.18)), between(0, 2.75), between(0.3, 0.9));
    }
    return shape(out, hold(3, 0.1, 0.5));
  },

  // Effetti sonori
  bussare() {
    const out = silence(1);
    for (const at of [0, 0.2, 0.4]) {
      mix(out, shape(tone(0.2, 170, 2), perc(0.001, 0.035)), at);
      mix(out, shape(filter(noise(0.1), "bp", 750, 2), perc(0.001, 0.015)), at, 0.9);
    }
    return out;
  },
  magia() {
    const out = silence(2.4);
    [72, 76, 79, 83, 84, 88, 91, 95, 96].forEach((n, i) => mix(out, bell(1.4, midi(n), 0.6), i * 0.075, 0.6));
    return out;
  },
  fantasma() {
    const d = 2.4;
    const out = tone(d, (t) => 330 + 190 * Math.sin((Math.PI * t) / d) + 9 * Math.sin(TAU * 5.5 * t), 2);
    mix(out, filter(noise(d), "bp", (t) => 600 + 300 * Math.sin((Math.PI * t) / d), 6), 0, 0.5);
    return shape(out, hold(d, 0.5, 0.9));
  },

  // Il tempo
  "tic-tac"() {
    const out = silence(2);
    for (let i = 0; i < 4; i++) {
      const f = i % 2 ? 1500 : 2100;
      mix(out, shape(tone(0.08, f, 2), perc(0.001, 0.011)), i * 0.5);
      mix(out, shape(filter(noise(0.04), "bp", f * 1.6, 2), perc(0.001, 0.005)), i * 0.5, 0.7);
    }
    return out;
  },
  cucu() {
    const out = silence(1.9);
    [[0, 79], [0.36, 76], [0.95, 79], [1.31, 76]].forEach(([at, n]) => {
      const d = 0.32;
      const pipe = tone(d, midi(n), 2);
      mix(pipe, filter(noise(d), "bp", midi(n), 8), 0, 0.3);
      mix(out, shape(pipe, hold(d, 0.03, 0.1)), at);
    });
    return out;
  },
  sveglia() {
    const out = silence(1.6);
    for (let i = 0; i < 22; i++) mix(out, bell(0.3, i % 2 ? 1900 : 1650, 0.08), i * 0.055, 0.6);
    return out;
  },
  rintocco() {
    return mix(shape(bell(4, midi(48), 2.2), perc(0.004, 2)), bell(4, midi(36), 2.5), 0, 0.5);
  },

  // Sport ed eventi
  fischietto() {
    const d = 0.9;
    const out = tone(d, (t) => 2300 + 110 * Math.sin(TAU * 34 * t));
    mix(out, filter(noise(d), "bp", 2400, 4), 0, 0.35);
    return shape(out, (t) => hold(d, 0.02, 0.08)(t) * (0.75 + 0.25 * Math.sin(TAU * 34 * t)));
  },
  applausi() {
    const out = silence(3.6);
    for (let i = 0; i < 520; i++) {
      const hand = shape(filter(noise(0.05), "bp", between(800, 2400), 1.5), perc(0.001, 0.009));
      mix(out, hand, between(0, 3.5), between(0.2, 1));
    }
    return shape(out, hold(3.6, 0.5, 1.5));
  },
  "tromba-stadio"() {
    const d = 1.2;
    const out = tone(d, midi(57), 14);
    mix(out, tone(d, midi(61) * 1.003, 14), 0, 0.8);
    return shape(filter(out, "lp", 2200), hold(d, 0.04, 0.2));
  },
  pallone() {
    const out = silence(2);
    let at = 0;
    let gap = 0.5;
    let gain = 1;
    while (at < 1.7) {
      mix(out, shape(tone(0.2, (t) => 95 + 90 * Math.exp(-t / 0.02), 3), perc(0.001, 0.045)), at, gain);
      at += gap;
      gap *= 0.76;
      gain *= 0.78;
      if (gap < 0.05) break;
    }
    return out;
  },

  // Compleanno e canzoni
  "tanti-auguri"() {
    return musicBox(
      [
        [67, 0.75], [67, 0.25], [69, 1], [67, 1], [72, 1], [71, 2],
        [67, 0.75], [67, 0.25], [69, 1], [67, 1], [74, 1], [72, 2],
        [67, 0.75], [67, 0.25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 1],
        [77, 0.75], [77, 0.25], [76, 1], [72, 1], [74, 1], [72, 2],
      ],
      0.46
    );
  },
  "trombetta-festa"() {
    const d = 0.8;
    const horn = tone(d, (t) => 330 + 60 * Math.min(1, t / 0.12) + 7 * Math.sin(TAU * 28 * t), 20);
    return shape(filter(horn, "bp", 1100, 0.8), hold(d, 0.03, 0.1));
  },
  "fra-martino"() {
    const a = [[72, 1], [74, 1], [76, 1], [72, 1]];
    const b = [[76, 1], [77, 1], [79, 2]];
    const c = [[79, 0.5], [81, 0.5], [79, 0.5], [77, 0.5], [76, 1], [72, 1]];
    const d = [[72, 1], [67, 1], [72, 2]];
    return musicBox([...a, ...a, ...b, ...b, ...c, ...c, ...d, ...d], 0.36);
  },
  "brilla-stellina"() {
    return musicBox(
      [
        [72, 1], [72, 1], [79, 1], [79, 1], [81, 1], [81, 1], [79, 2],
        [77, 1], [77, 1], [76, 1], [76, 1], [74, 1], [74, 1], [72, 2],
      ],
      0.42
    );
  },

  // Balliamo
  "ritmo-dance"() {
    const beat = 0.5; // 120 battiti al minuto, due battute
    const out = silence(8 * beat);
    for (let b = 0; b < 8; b++) {
      mix(out, kick(), b * beat);
      mix(out, hat(0.035), (b + 0.5) * beat, 0.35);
      if (b % 2) mix(out, clap(), b * beat, 0.7);
      const n = [36, 36, 39, 41][b >> 1];
      mix(out, shape(filter(tone(0.2, midi(n), 12), "lp", 600), hold(0.2, 0.005, 0.06)), (b + 0.5) * beat, 0.5);
    }
    return out;
  },
  cassa: kick,
  "battito-mani": clap,
  "synth-dance"() {
    const d = 0.5;
    const out = tone(d, midi(60), 16);
    mix(out, tone(d, midi(60) * 1.007, 16));
    return shape(filter(out, "lp", (t) => 500 + 3500 * Math.exp(-t / 0.12), 2), hold(d, 0.005, 0.25));
  },
};

// --- Scrittura -------------------------------------------------------------

// Livello uniforme e prudente: limita sia il picco sia il volume medio, cosi'
// nessun suono "salta fuori" rispetto agli altri. Sfuma anche i bordi, per
// evitare click udibili.
function finish(samples) {
  const edge = Math.floor(SR * 0.004);
  const n = samples.length;
  for (let i = 0; i < edge; i++) samples[n - 1 - i] *= i / edge;
  samples[0] = 0;
  let peak = 0;
  let sum = 0;
  for (const s of samples) {
    peak = Math.max(peak, Math.abs(s));
    sum += s * s;
  }
  const gain = Math.min(0.8 / peak, 0.17 / Math.sqrt(sum / n));
  return samples.map((s) => s * gain);
}

function writeWav(filePath, samples) {
  const n = samples.length;
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); // PCM
  b.writeUInt16LE(1, 22); // mono
  b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(samples[i] * 32767), 44 + i * 2);
  fs.writeFileSync(filePath, b);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
Object.entries(SOUNDS).forEach(([name, make], i) => {
  seed = 1000 + i;
  const samples = finish(make());
  if (samples.some((s) => !Number.isFinite(s))) throw new Error(`${name}: valori non validi`);
  writeWav(path.join(OUT_DIR, `${name}.wav`), samples);
  console.log(`${name}.wav  ${(samples.length / SR).toFixed(1)}s`);
});
