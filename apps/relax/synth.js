'use strict';
/* =========================================================
   Klangerzeuger: Naturklänge und Musik, live im Browser
   synthetisiert (Web Audio API). Keine Audiodateien nötig.
   Jeder Klang: start(ctx, out) → gibt stop() zurück.
   ========================================================= */

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/* ---------- Bausteine ---------- */
const bufferCache = new WeakMap();
function noiseBuffer(ctx, type) {
  let cache = bufferCache.get(ctx);
  if (!cache) { cache = {}; bufferCache.set(ctx, cache); }
  if (cache[type]) return cache[type];
  const len = ctx.sampleRate * 8;
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'white') d[i] = w * 0.5;
      else if (type === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      } else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    }
    // Drift entfernen, damit die Schleife ohne Knacken übergeht
    const drift = d[len - 1] - d[0];
    for (let i = 0; i < len; i++) d[i] -= drift * i / len;
  }
  cache[type] = buf;
  return buf;
}
function reverbBuffer(ctx, secs = 3.5) {
  let cache = bufferCache.get(ctx) || {};
  if (cache.reverb) return cache.reverb;
  const len = ctx.sampleRate * secs;
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  cache.reverb = buf;
  bufferCache.set(ctx, cache);
  return buf;
}

/* Verwaltet Knoten und Zeitgeber eines Klangs, damit stop() alles aufräumt */
function kit(ctx, out) {
  const nodes = [];
  const timers = [];
  const k = {
    ctx, out,
    add(n) { nodes.push(n); return n; },
    noise(type) {
      const s = ctx.createBufferSource();
      s.buffer = noiseBuffer(ctx, type);
      s.loop = true;
      s.start(0, rand(0, 7));
      return k.add(s);
    },
    filter(type, freq, q = 0.7) {
      const f = ctx.createBiquadFilter();
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      return k.add(f);
    },
    gain(v) { const g = ctx.createGain(); g.gain.value = v; return k.add(g); },
    pan(v) { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (p.pan) p.pan.value = v; return k.add(p); },
    reverb(wet = 0.4) {
      const input = k.gain(1);
      const conv = k.add(ctx.createConvolver());
      conv.buffer = reverbBuffer(ctx);
      const w = k.gain(wet);
      const dry = k.gain(1);
      input.connect(dry).connect(out);
      input.connect(conv).connect(w).connect(out);
      return input;
    },
    chain(...ns) { for (let i = 0; i < ns.length - 1; i++) ns[i].connect(ns[i + 1]); return ns[ns.length - 1]; },
    /* wiederholt fn in zufälligen Abständen (Sekunden) */
    loop(fn, min, max, firstDelay) {
      const run = () => { fn(); timers.push(setTimeout(run, rand(min, max) * 1000)); };
      timers.push(setTimeout(run, (firstDelay ?? rand(min, max)) * 1000));
    },
    every(fn, ms) { timers.push(setInterval(fn, ms)); },
    after(fn, secs) { timers.push(setTimeout(fn, secs * 1000)); },
    /* kurzer Rausch-Impuls (Tropfen, Knistern) */
    burst({ type = 'white', filterType = 'bandpass', freq = 3000, q = 3, dur = 0.02, vol = 0.3, pan = 0, dest = out }) {
      const t = ctx.currentTime;
      const s = ctx.createBufferSource();
      s.buffer = noiseBuffer(ctx, type);
      const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      let last = g;
      if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); last = p; }
      s.connect(f).connect(g); last.connect(dest);
      s.start(t, rand(0, 7)); s.stop(t + dur + 0.05);
    },
    stop() {
      timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
      nodes.forEach((n) => { try { n.stop && n.stop(); } catch { /* schon gestoppt */ } try { n.disconnect(); } catch { /* egal */ } });
    }
  };
  return k;
}

/* ---------- Klänge ---------- */
self.SYNTHS = {
  regen: {
    name: 'Regen', icon: '🌧️', group: 'natur',
    start(ctx, out) {
      const k = kit(ctx, out);
      k.chain(k.noise('pink'), k.filter('highpass', 500), k.filter('lowpass', 7000), k.gain(0.55), out);
      k.chain(k.noise('brown'), k.filter('lowpass', 400), k.gain(0.25), out);
      const drops = k.gain(1); drops.connect(out);
      k.every(() => {
        if (Math.random() < 0.55) k.burst({ freq: rand(2500, 6000), q: rand(3, 8), dur: rand(0.01, 0.03), vol: rand(0.05, 0.22), pan: rand(-0.9, 0.9), dest: drops });
      }, 35);
      return k.stop;
    }
  },

  gewitter: {
    name: 'Gewitter', icon: '⛈️', group: 'natur',
    start(ctx, out) {
      const k = kit(ctx, out);
      k.chain(k.noise('white'), k.filter('lowpass', 3500), k.filter('highpass', 300), k.gain(0.45), out);
      k.chain(k.noise('brown'), k.filter('lowpass', 500), k.gain(0.35), out);
      const thunder = () => {
        const t = ctx.currentTime;
        const s = k.noise('brown');
        const f = k.filter('lowpass', rand(120, 320));
        const g = k.gain(0.0001);
        k.chain(s, f, g, out);
        const peak = rand(0.9, 1.8);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + rand(0.3, 1.2));
        g.gain.setTargetAtTime(peak * 0.5, t + 1.5, 0.6);
        g.gain.setTargetAtTime(0.0001, t + rand(2.5, 4), rand(1.5, 2.5));
        f.frequency.setTargetAtTime(90, t + 1, 2);
        s.stop(t + 14);
      };
      k.loop(thunder, 14, 38, 4);
      return k.stop;
    }
  },

  meer: {
    name: 'Meeresrauschen', icon: '🌊', group: 'natur',
    start(ctx, out) {
      const k = kit(ctx, out);
      const lp = k.filter('lowpass', 500);
      const g = k.gain(0.15);
      k.chain(k.noise('brown'), lp, g, out);
      const foamF = k.filter('highpass', 1200);
      const foam = k.gain(0);
      k.chain(k.noise('white'), k.filter('lowpass', 5000), foamF, foam, out);
      const wave = () => {
        const t = ctx.currentTime;
        const T = rand(7, 12);
        const up = T * rand(0.35, 0.5);
        const peak = rand(0.7, 1.1);
        g.gain.cancelScheduledValues(t); lp.frequency.cancelScheduledValues(t); foam.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(peak, t + up);
        g.gain.linearRampToValueAtTime(0.15, t + T);
        lp.frequency.setValueAtTime(lp.frequency.value, t);
        lp.frequency.linearRampToValueAtTime(rand(1200, 1900), t + up);
        lp.frequency.linearRampToValueAtTime(450, t + T);
        foam.gain.setValueAtTime(0, t);
        foam.gain.linearRampToValueAtTime(0, t + up * 0.8);
        foam.gain.linearRampToValueAtTime(rand(0.08, 0.18), t + up * 1.2);
        foam.gain.linearRampToValueAtTime(0, t + T * 0.9);
        return T;
      };
      const run = () => k.after(run, wave() - 0.05);
      run();
      return k.stop;
    }
  },

  wind: {
    name: 'Wind', icon: '🍃', group: 'natur',
    start(ctx, out) {
      const k = kit(ctx, out);
      const bp = k.filter('bandpass', 500, 0.9);
      const g = k.gain(0.5);
      k.chain(k.noise('pink'), bp, g, out);
      const bp2 = k.filter('bandpass', 1200, 4);
      const g2 = k.gain(0.05);
      k.chain(k.noise('white'), bp2, g2, out);
      k.chain(k.noise('brown'), k.filter('lowpass', 250), k.gain(0.3), out);
      k.loop(() => {
        const t = ctx.currentTime;
        bp.frequency.setTargetAtTime(rand(250, 900), t, rand(1, 2.5));
        g.gain.setTargetAtTime(rand(0.25, 0.8), t, rand(1, 2.5));
        bp2.frequency.setTargetAtTime(rand(800, 1800), t, 1.5);
        g2.gain.setTargetAtTime(rand(0, 0.08), t, 2);
      }, 1.5, 3.5, 0);
      return k.stop;
    }
  },

  bach: {
    name: 'Bach', icon: '🏞️', group: 'natur',
    start(ctx, out) {
      const k = kit(ctx, out);
      k.chain(k.noise('pink'), k.filter('highpass', 900), k.filter('lowpass', 7000), k.gain(0.22), out);
      const src = k.noise('white');
      for (let i = 0; i < 4; i++) {
        const f = k.filter('bandpass', rand(800, 3500), rand(6, 14));
        const g = k.gain(0.6);
        const p = k.pan(rand(-0.7, 0.7));
        k.chain(src, f, g, p, out);
        k.every(() => {
          if (Math.random() < 0.5) f.frequency.setTargetAtTime(rand(700, 3800), ctx.currentTime, rand(0.02, 0.08));
        }, 70 + i * 23);
      }
      return k.stop;
    }
  },

  feuer: {
    name: 'Lagerfeuer', icon: '🔥', group: 'natur',
    start(ctx, out) {
      const k = kit(ctx, out);
      const rumble = k.gain(0.35);
      k.chain(k.noise('brown'), k.filter('lowpass', 500), rumble, out);
      k.chain(k.noise('pink'), k.filter('bandpass', 1500, 0.8), k.gain(0.04), out);
      k.every(() => {
        const r = Math.random();
        if (r < 0.12) k.burst({ freq: rand(1500, 5000), filterType: 'highpass', q: 0.7, dur: rand(0.004, 0.02), vol: rand(0.1, 0.6), pan: rand(-0.6, 0.6) });
        else if (r < 0.125) k.burst({ type: 'pink', freq: rand(300, 900), q: 2, dur: rand(0.03, 0.08), vol: rand(0.4, 0.9), pan: rand(-0.4, 0.4) });
        if (Math.random() < 0.02) rumble.gain.setTargetAtTime(rand(0.25, 0.5), ctx.currentTime, 0.8);
      }, 18);
      return k.stop;
    }
  },

  voegel: {
    name: 'Vogelgezwitscher', icon: '🐦', group: 'natur',
    start(ctx, out) {
      const k = kit(ctx, out);
      const bus = k.reverb(0.25);
      const note = (t, f0, f1, dur, vol, panNode) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(f1, t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(panNode);
        o.start(t); o.stop(t + dur + 0.02);
      };
      const birds = [
        // Kurze Tonfolge (z. B. Meise)
        (t, p) => { const f = rand(3800, 5200); const n = Math.floor(rand(3, 7)); for (let i = 0; i < n; i++) { note(t + i * 0.22, f, f * 0.75, 0.09, 0.42, p); note(t + i * 0.22 + 0.1, f * 0.8, f * 0.82, 0.07, 0.28, p); } },
        // Triller
        (t, p) => { const f = rand(2800, 4200); const n = Math.floor(rand(8, 18)); for (let i = 0; i < n; i++) note(t + i * 0.045, f, f * rand(1.05, 1.2), 0.035, 0.25, p); },
        // Melodische Pfiffe (z. B. Amsel)
        (t, p) => { let tt = t; const n = Math.floor(rand(3, 6)); for (let i = 0; i < n; i++) { const f = rand(1800, 3200); const d = rand(0.12, 0.3); note(tt, f, f * rand(0.85, 1.25), d, 0.35, p); tt += d + rand(0.03, 0.12); } },
        // Einzelner Lockruf
        (t, p) => { const f = rand(4500, 6500); note(t, f, f * 0.6, 0.15, 0.32, p); note(t + 0.4, f, f * 0.6, 0.15, 0.21, p); }
      ];
      const panners = [-0.8, -0.3, 0.3, 0.8].map((v) => { const p = k.pan(v); p.connect(bus); return p; });
      k.loop(() => pick(birds)(ctx.currentTime + 0.05, pick(panners)), 0.8, 4.5, 0.3);
      return k.stop;
    }
  },

  grillen: {
    name: 'Sommernacht', icon: '🦗', group: 'natur',
    start(ctx, out) {
      const k = kit(ctx, out);
      k.chain(k.noise('brown'), k.filter('lowpass', 300), k.gain(0.12), out);
      const cricket = (freq, panV, period) => {
        const o = k.add(ctx.createOscillator());
        o.frequency.value = freq;
        const g = k.gain(0);
        const p = k.pan(panV);
        k.chain(o, g, p, out);
        o.start();
        let next = ctx.currentTime + rand(0.1, 1);
        k.every(() => {
          while (next < ctx.currentTime + 1.5) {
            const pulses = Math.floor(rand(2, 5));
            for (let i = 0; i < pulses; i++) {
              const t = next + i * 0.05;
              g.gain.setValueAtTime(0, t);
              g.gain.linearRampToValueAtTime(0.14, t + 0.008);
              g.gain.linearRampToValueAtTime(0, t + 0.03);
            }
            next += period * rand(0.9, 1.1);
          }
        }, 500);
      };
      cricket(4300, -0.6, 0.75);
      cricket(4700, 0.5, 0.95);
      cricket(3900, 0.1, 1.3);
      return k.stop;
    }
  },

  klangschale: {
    name: 'Klangschale', icon: '🔔', group: 'musik',
    start(ctx, out) {
      const k = kit(ctx, out);
      const bus = k.reverb(0.5);
      const strike = () => {
        const t = ctx.currentTime + 0.05;
        const base = pick([174.6, 196, 220, 261.6]);
        [[1, 1, 9], [2.76, 0.45, 6], [5.4, 0.22, 3.5], [8.93, 0.1, 2]].forEach(([ratio, amp, decay]) => {
          [-0.7, 0.7].forEach((det) => {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.frequency.value = base * ratio + det;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(amp * 0.12, t + 0.01);
            g.gain.setTargetAtTime(0.0001, t + 0.05, decay / 3);
            o.connect(g).connect(bus);
            o.start(t); o.stop(t + decay * 2.5);
          });
        });
      };
      k.loop(strike, 16, 28, 0.2);
      return k.stop;
    }
  },

  ambient: {
    name: 'Klangteppich', icon: '🎶', group: 'musik',
    start(ctx, out) {
      const k = kit(ctx, out);
      const bus = k.reverb(0.6);
      const lp = k.filter('lowpass', 1100, 0.5);
      lp.connect(bus);
      const lfo = k.add(ctx.createOscillator());
      const lfoGain = k.gain(350);
      lfo.frequency.value = 0.05;
      k.chain(lfo, lfoGain, lp.frequency);
      lfo.start();
      const chords = [
        [110, 164.81, 196, 246.94, 261.63],   // Am9
        [87.31, 130.81, 164.81, 220, 329.63], // Fmaj7
        [130.81, 196, 246.94, 329.63, 392],   // Cmaj7
        [98, 146.83, 246.94, 293.66, 329.63]  // G6
      ];
      let i = 0;
      let voices = [];
      const play = () => {
        const t = ctx.currentTime;
        voices.forEach(({ o, g }) => { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + 7); o.forEach((x) => x.stop(t + 7.5)); });
        voices = chords[i % chords.length].map((f) => {
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.045, t + 6);
          const o = [-1.5, 1.5].map((d) => {
            const x = ctx.createOscillator();
            x.type = 'triangle';
            x.frequency.value = f;
            x.detune.value = d * 4;
            x.connect(g); x.start(t);
            return x;
          });
          g.connect(lp);
          return { o, g };
        });
        i++;
      };
      play();
      k.every(play, 16000);
      return () => { voices.forEach(({ o }) => o.forEach((x) => { try { x.stop(); } catch { /* egal */ } })); k.stop(); };
    }
  },

  rauschen: {
    name: 'Braunes Rauschen', icon: '🌫️', group: 'musik',
    start(ctx, out) {
      const k = kit(ctx, out);
      k.chain(k.noise('brown'), k.filter('lowpass', 900), k.gain(0.6), out);
      return k.stop;
    }
  }
};
