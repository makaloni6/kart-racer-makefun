// All sound is synthesised here with WebAudio: engine hum, tyre squeal, effects and a small looping tune.

const TUNE = [0, 4, 7, 9, 7, 4, 2, 4, 5, 9, 12, 9, 7, 5, 4, 2];
const BASS = [0, 0, -3, -3, 5, 5, -5, -5];

export function createAudio() {
  let ctx = null;
  let master = null;
  let engine = null;
  let squeal = null;
  let noise = null;
  let muted = false;
  let beat = 0;
  let nextBeat = 0;

  function start() {
    if (ctx) {
      ctx.resume();
      return;
    }
    const Context = window.AudioContext;
    if (!Context) return;
    ctx = new Context();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    noise = buffer;
    engine = createEngine();
    squeal = createSqueal();
  }

  function createEngine() {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    const voices = [1, 0.503].map((ratio, i) => {
      const osc = ctx.createOscillator();
      osc.type = i ? 'square' : 'sawtooth';
      osc.connect(filter);
      osc.start();
      return { osc, ratio };
    });
    filter.connect(gain).connect(master);
    return { gain, filter, voices };
  }

  function createSqueal() {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1900;
    filter.Q.value = 7;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return gain;
  }

  function tone(from, to, time, type = 'square', volume = 0.2, delay = 0) {
    if (!ctx) return;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + time);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + time);
    osc.connect(gain).connect(master);
    osc.start(at);
    osc.stop(at + time);
  }

  function rush(from, to, time, volume = 0.35) {
    if (!ctx) return;
    const at = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + time);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + time);
    source.connect(filter).connect(gain).connect(master);
    source.start(at);
    source.stop(at + time);
  }

  const chime = (notes, step = 0.08) => notes.forEach((n, i) => tone(n, n, 0.18, 'triangle', 0.3, i * step));
  const CUES = {
    count: () => tone(440, 440, 0.25, 'square', 0.2),
    go: () => tone(880, 880, 0.6, 'square', 0.22),
    crate: () => chime([660, 880, 1180], 0.05),
    ready: () => chime([990, 1320], 0.07),
    boost: () => rush(500, 3200, 0.6),
    hit: () => { tone(500, 70, 0.8, 'sawtooth', 0.28); rush(900, 200, 0.4); },
    pop: () => tone(700, 1700, 0.15, 'sine', 0.35),
    splash: () => rush(2400, 300, 0.9, 0.6),
    bump: () => tone(150, 60, 0.12, 'square', 0.18),
    scrape: () => rush(1400, 900, 0.08, 0.1),
    lap: () => chime([523, 659, 784, 1047]),
    finish: () => chime([523, 659, 784, 1047, 784, 1047, 1319], 0.12),
  };
  const USES = {
    gust: () => rush(500, 3600, 0.8),
    storm: () => { rush(300, 4000, 1.2); chime([392, 523, 659, 784], 0.09); },
    top: () => tone(300, 1300, 0.35, 'sawtooth', 0.2),
    jelly: () => tone(420, 120, 0.3, 'sine', 0.4),
    bubble: () => tone(400, 1000, 0.3, 'sine', 0.35),
  };

  function react(race) {
    for (const e of race.events) {
      if (e.kart && e.kart !== race.player) continue;
      if (e.type === 'use') USES[e.kind]();
      else CUES[e.type]?.();
    }
  }

  function music(playing) {
    if (!ctx || !playing) return;
    if (nextBeat < ctx.currentTime) nextBeat = ctx.currentTime + 0.05;
    while (nextBeat < ctx.currentTime + 0.2) {
      const delay = nextBeat - ctx.currentTime;
      const root = 262 * 2 ** (BASS[Math.floor(beat / 8) % BASS.length] / 12);
      if (beat % 2 === 0) tone(root / 2, root / 2, 0.16, 'triangle', 0.2, delay);
      if (beat % 8 !== 7) {
        const note = root * 2 ** (TUNE[beat % TUNE.length] / 12);
        tone(note, note, 0.13, 'square', 0.035, delay);
      }
      beat += 1;
      nextBeat += 0.155;
    }
  }

  /** Follow the player's kart: engine pitch, tyre squeal, and the tune while the race is on. */
  function update(race, active) {
    if (!ctx) return;
    const now = ctx.currentTime;
    const { player } = race;
    const pitch = 58 + Math.abs(player.speed) * 4.6 + (player.boost > 0 ? 40 : 0);
    for (const { osc, ratio } of engine.voices) osc.frequency.setTargetAtTime(pitch * ratio, now, 0.05);
    engine.filter.frequency.setTargetAtTime(420 + Math.abs(player.speed) * 32, now, 0.06);
    engine.gain.gain.setTargetAtTime(active ? 0.11 : 0, now, 0.08);
    squeal.gain.setTargetAtTime(active && player.drift !== 0 && !player.airborne ? 0.2 : 0, now, 0.05);
    music(active);
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  return { start, react, update, toggleMute, isMuted: () => muted };
}
