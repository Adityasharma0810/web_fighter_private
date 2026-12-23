'use strict';

// All music cues, UI sounds and impacts are synthesized locally.
const sound = (() => {
  let ctx, master, noiseBuffer;
  let muted = false;
  try {
    muted = localStorage.getItem('brawl-muted') === 'true';
  } catch {}
  function unlock() {
    if (!window.AudioContext || muted) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.38;
      master.connect(ctx.destination);
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  function tone(start, end, len, gain, type = 'triangle', delay = 0) {
    const t = ctx.currentTime + delay;
    const wave = ctx.createOscillator();
    wave.type = type;
    const v = ctx.createGain();
    wave.frequency.setValueAtTime(start, t);
    wave.frequency.exponentialRampToValueAtTime(end, t + len);
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    v.gain.exponentialRampToValueAtTime(0.0001, t + len);
    wave.connect(v).connect(master);
    wave.start(t);
    wave.stop(t + len);
  }
  function noise(freq, len, gain, attack = 0.003) {
    const t = ctx.currentTime;
    const wave = ctx.createBufferSource();
    wave.buffer = noiseBuffer;
    const v = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.frequency.exponentialRampToValueAtTime(270, t + len);
    v.gain.setValueAtTime(0.0001, t);
    v.gain.linearRampToValueAtTime(gain, t + attack);
    v.gain.exponentialRampToValueAtTime(0.0001, t + len);
    wave.connect(filter).connect(v).connect(master);
    wave.start();
    wave.stop(t + len);
  }
  function play(id, n = 0) {
    if (!ctx || muted) return;
    switch (id) {
      case 'ready':
        [784, 1175, 1568].forEach((f, i) => tone(f, f, 0.32, 0.25, 'sine', i * 0.085));
        break;
      case 'superStart':
        noise(3300, 0.4, 0.85, 0.25);
        tone(125, 45, 0.7, 0.94, 'sine');
        [220, 330, 440, 660].forEach((f, i) => tone(f / 2, f, 0.54, 0.23, 'sawtooth', i * 0.07));
        break;
      case 'launch':
        tone(85, 830, 0.37, 0.68);
        noise(1800, 0.42, 0.95, 0.09);
        break;
      case 'akshat':
        tone(1950, 1040, 0.31, 0.45, 'sine');
        noise(6400, 0.16, 0.9);
        break;
      case 'toss':
        noise(4200, 0.34, 0.69, 0.085);
        tone(530, 170, 0.24, 0.31);
        break;
      case 'raj':
        noise(3400, 0.14, 1.2);
        tone(206, 55, 0.23, 0.92, 'sine');
        tone(760, 460, 0.13, 0.2, 'triangle', 0.04);
        break;
      case 'swat':
        noise(5900, 0.27, 1.7);
        tone(330, 42, 0.22, 0.85, 'sawtooth');
        tone(127, 26, 0.39, 0.95, 'sine');
        break;
      case 'belt':
        noise(8200, 0.075, 1.65, 0.001);
        noise(2350, 0.13, 0.85, 0.008);
        tone(410, 75, n ? 0.14 : 0.09, 0.76, 'triangle');
        break;
      case 'lasso':
        noise(3200, 0.28, 0.9, 0.1);
        tone(560, 120, 0.09, 0.55, 'triangle', 0.22);
        break;
      case 'pour':
        noise(1700, 0.47, 0.42, 0.19);
        for (let i = 0; i < 9; i++) tone(180 + (i % 3) * 43, 475, 0.12, 0.34, 'sine', i * 0.09);
        break;
      case 'fart':
        noise(420, 0.43, 0.9, 0.05);
        for (let i = 0; i < 11; i++) {
          tone(142 - i * 7, 52 - i * 2, 0.098, 0.57, 'sawtooth', i * 0.043);
        }
        tone(102, 34, 0.47, 0.94, 'sine');
        break;
      case 'blaze':
        noise(1800, 0.48, 1.6, 0.08);
        noise(6700, 0.23, 0.56);
        tone(n ? 150 : 92, 29, n ? 0.51 : 0.32, n ? 1 : 0.7, 'sine');
        break;
      case 'adwika':
        noise(5400, 0.17, 1.35, 0.024);
        tone(485, 95, 0.13, 0.22, 'sawtooth');
        break;
      case 'shantanu':
        tone(220, 840, 0.13, 0.59);
        tone(115, 44, 0.18, 0.7, 'sine');
        noise(1500, 0.14, 0.87);
        break;
      case 'pick':
        tone(310 + n * 65, 490 + n * 155, 0.13, 0.4);
        tone(115, 66, 0.09, 0.4);
        break;
      case 'start':
        [196, 293.66, 392, 587.33].forEach((h, i) => tone(h, h, 0.35, 0.25, 'square', i * 0.075));
        break;
      case 'fight':
        tone(400, 50, 0.55, 0.65, 'sawtooth');
        noise(3600, 0.45, 1);
        break;
      case 'jump':
        tone(160, 590, 0.21, 0.24);
        break;
      case 'land':
        noise(600, 0.12, 0.46);
        break;
      case 'slam':
        tone(135, 28, 0.48, 0.84, 'sine');
        noise(910, 0.37, 0.9);
        break;
      case 'swing':
        noise(n ? 2200 : 1400, n ? 0.29 : 0.16, 0.56, n ? 0.115 : 0.045);
        break;
      case 'impact':
        noise(4200, 0.2, 0.96);
        tone(185, 34, n ? 0.31 : 0.19, 0.98, 'sine');
        tone(460, 45, 0.1, 0.5, 'sawtooth');
        break;
      case 'guard':
        noise(1200, 0.12, 0.71);
        tone(760, 640, 0.19, 0.26, 'square');
        break;
      case 'charge':
        tone(80, 690, 0.4, 0.27, 'sawtooth');
        break;
      case 'shoot':
        tone(1230, 420, 0.38, 0.55);
        tone(1440, 650, 0.39, 0.33, 'sine', 0.065);
        break;
      case 'eat':
        noise(3800, 0.16, 0.6);
        tone(540, 980, 0.18, 0.3);
        break;
      case 'win':
        [330, 392, 494, 659, 784].forEach((h, i) => tone(h, h, 0.48, 0.46, 'triangle', i * 0.12));
        break;
      case 'lose':
        [247, 220, 196, 124].forEach((h, i) => tone(h, h * 0.9, 0.52, 0.43, 'triangle', i * 0.17));
        break;
    }
  }
  document.addEventListener('pointerdown', unlock);
  document.addEventListener('keydown', unlock);
  return {
    play,
    get muted() {
      return muted;
    },
    toggle() {
      muted = !muted;
      try {
        localStorage.setItem('brawl-muted', String(muted));
      } catch {}
      if (master) master.gain.value = muted ? 0 : 0.38;
      if (!muted) {
        unlock();
        play('pick');
      }
    },
  };
})();
