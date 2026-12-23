'use strict';

const artURL = (name) => 'assets/' + name + '.webp';
function loadArt(name) {
  const img = new Image();
  img.src = artURL(name);
  return img;
}
const rooftop = loadArt('rooftop');
const stuntTeam = loadArt('sharma-duo');
const sheets = Object.fromEntries(fighters.map((f) => [f.id, loadArt(f.id + '-moves')]));
const hitLabels = {
  sharma: ['POW!', 'SNAP!', 'GHOSTED!'],
  akshat: ['BAM!', 'POW!', 'MWAH!'],
  adwika: ['SLAP!', 'CHOMP!', 'YANK!'],
  shantanu: ['BAM!', 'POW!', 'WHAM!'],
  saatvika: ['BAM!', 'BOUNCE!', 'SLAM!'],
  raj: ['THWACK!', 'SLAM!', 'BONK!'],
};

// Each hand-drawn atlas contains 16 distinct poses, read left to right.
// Offsets pin the planted foot during each strike and transition.
const anchors = {
  sharma: [15, 12, 13, -4, 24, 14, 32, 44, 20, 5, 5, 0, 11, 19, 15, 0],
  raj: [4, 4, 0, -3, 25, 7, 24, 23, 7, 3, 0, 0, 9, 0, 15, 5],
  akshat: [5, 5, 0, -4, 26, 9, 68, 23, 8, 2, 0, 0, 9, 0, 11, 12],
  adwika: [5, 12, 0, 0, 23, 11, 29, 20, 4, 7, 0, 0, 14, 12, 26, 0],
  shantanu: [3, 9, 0, 4, 24, -7, 10, 21, 2, 11, 0, 0, 11, 5, 6, 0],
  saatvika: [5, 7, 0, 0, 24, 4, 42, 8, 5, 2, 0, 0, 10, 9, 10, 0],
};
// The wide horizontal poses extend past the nominal quarter-sheet boundaries.
// Each rectangle ends at the pose's foot or landing line.
const sumoFrames = [
  [0, 0, 310, 318],
  [315, 0, 306, 318],
  [640, 0, 268, 318],
  [940, 0, 314, 318],
  [0, 322, 310, 305],
  [318, 337, 295, 290],
  [630, 324, 271, 303],
  [903, 348, 351, 184],
  [0, 628, 310, 310],
  [316, 628, 280, 275],
  [600, 635, 296, 304],
  [898, 824, 356, 116],
  [0, 955, 310, 294],
  [313, 942, 272, 307],
  [586, 1084, 382, 165],
  [970, 946, 284, 303],
];
// Raj's raised book and the prone pose cross the regular grid. Crop to the
// gaps between silhouettes so no part of the neighboring frame flickers in.
const rajFrames = [  [0, 0, 313, 312],
  [314, 0, 312, 311],
  [627, 0, 313, 312],
  [941, 0, 313, 312],
  [0, 313, 313, 310],
  [314, 311, 312, 312],
  [627, 313, 313, 310],
  [941, 313, 313, 310],
  [0, 626, 313, 295],
  [314, 623, 312, 295],
  [627, 626, 300, 295],
  [927, 818, 327, 103],
  [0, 942, 313, 310],
  [314, 929, 312, 318],
  [627, 941, 313, 306],
  [941, 925, 313, 322],
];
const sharmaFrames = [
  // The current sheet is a 6 x 4 atlas of 256 px cells. These are atlas
  // cell numbers for the renderer's 16 shared pose states; each draw stays
  // inside one cell, so a neighboring pose can never leak into the canvas.
  // The last value is the source foot line. The first row has a shorter
  // baseline than the other rows, which keeps every pose planted at y = 0.
  [0, 220],  // idle
  [6, 207],  // jab windup
  [2, 220],  // walk
  [3, 220],  // forward step
  [11, 207], // Inshallah + Bom strike
  [20, 206], // belt windup
  [21, 206], // belt strike
  [9, 207],  // ego launcher follow-through
  [18, 206], // guard
  [16, 207], // jump / raised launcher pose
  [7, 207],  // hurt
  [29, 164], // knockout
  [14, 207], // special windup
  [25, 206], // belt jab
  [15, 207], // special launch
  [5, 220],  // intro / victory
];
const customFrames = { sharma: sharmaFrames, raj: rajFrames, saatvika: sumoFrames };
function frameFor(m, p) {
  if (m.ended) {
    if (p.down) return 11;
    if (p.fighter.id === 'saatvika' && m.winner === p && m.other(p).down && m.ended < 0.23) return 14;
    if (m.winner === p) return m.ended > 0.38 ? 15 : 0;
    return m.ended > 0.32 ? 11 : 10;
  }
  const id = p.fighter.id;
  if (m.intro > 0.62) return 15;
  if (p.grabbed) {
    if (p.grip === 'bite') return 0;
    return p.grabbed > 0.19 ? 0 : p.grabbed > 0.13 ? 12 : 11;
  }
  if (p.down) return 11;
  if (p.stun) return 10;
  if (p.guard) return 8;
  if (p.attack) {
    const { t, type, spec } = p.attack;
    if (id === 'sharma') {
      if (type === 0 && spec.bomb) return t < spec.wind ? 12 : 14;
      if (type === 0) return t < 0.065 ? 1 : t < 0.23 ? 4 : 0;
      if (type === 1) return t < spec.wind - 0.035 ? 5 : t < 0.48 ? 6 : 1;
      return t < 0.14 ? 12 : t < 0.34 ? 14 : t < 0.59 ? 7 : 12;
    }
    if (id === 'raj') {
      if (type === 0) return t < 0.075 ? 0 : t < 0.23 ? 4 : 1;
      if (type === 1) return t < 0.08 ? 1 : t < spec.wind - 0.03 ? 5 : t < 0.52 ? 6 : 12;
      return t < 0.15 ? 15 : t < spec.wind ? 5 : t < 0.6 ? 7 : 0;
    }
    if (spec.splash) {
      if (t < spec.takeoff) return 12;
      if (t < spec.wind) return p.attack.step < 0.46 ? 9 : 7;
      return t < spec.wind + 0.23 ? 14 : 1;
    }
    if (type === 0) return t < 0.062 ? 13 : t < 0.225 ? 4 : id === 'adwika' ? 1 : 0;
    if (type === 1)
      return t < 0.075 ? 13 : t < spec.wind - 0.03 ? 5 : t < spec.wind + 0.19 ? 6 : id === 'adwika' ? 12 : 1;
    if (id === 'akshat') return t < 0.25 ? 14 : t < 0.56 ? 7 : 0;
    if (id === 'adwika') return t < 0.14 ? 5 : t < 0.34 ? 7 : t < 0.61 ? 14 : 12;
    return t < 0.26 ? 15 : t < 0.37 ? 9 : t < 0.68 ? 7 : 12;
  }
  if (p.y > 0) return 9;
  if (p.move) return [2, 3, 2, 0][Math.floor(p.walk * 9) % 4];
  return 0;
}
// Keep contact with the taller opponent's head during the pounce and hair grab.
function attackLift(m, p) {
  const a = p.attack;
  if (!a) return 0;
  const extraHeight = Math.max(0, m.other(p).scale - p.scale);
  if (a.spec.ghost) return 76 * Math.sin(Math.PI * clamp((a.t - 0.22) / 0.41, 0, 1));
  if (a.spec.grab) {
    return 270 * extraHeight * clamp(Math.min((a.t - 0.1) / 0.1, (0.39 - a.t) / 0.09), 0, 1);
  }
  if (a.spec.bite || a.spec.feast) {
    const start = a.spec.feast ? 0.27 : 0.1;
    const peak = a.spec.feast ? 83 : 35 + 205 * extraHeight;
    return Math.sin(clamp((a.t - start) / 0.43, 0, 1) * Math.PI) * peak;
  }
  return 0;
}
const heart = new Path2D('M0 34C-75 -18 -19 -48 0 -20C22 -50 74 -15 0 34Z');
class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.reset();
  }
  reset() {
    this.rings = [];
    this.particles = [];
    this.notices = [];
    this.shake = 0;
    this.camera = 720;
    this.span = 1200;
  }
  burst(x, y, color, n = 14, force = 620) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = force * (0.25 + Math.random() * 0.93);
      this.particles.push({
        x,
        y,
        vx: v * Math.cos(a),
        vy: v * Math.sin(a),
        color: i % 3 ? color : '#fff5c3',
        t: 0.18 + Math.random() * 0.25,
      });
    }
  }
  note(text, x, y, color) {
    this.notices.push({ text, x, y, color, t: 0.62 });
  }
  effect(m, type, p, data) {
    if (type === 'superStart') {
      this.notices = [];
      this.burst(p.x, 115, p.fighter.color, 38, 920);
    } else if (type === 'ready') {
      if (!p.side) sound.play('ready');
      this.burst(p.x, 92, '#ffe331', 13, 330);
      return;
    } else if (type === 'superHit') {
      const final = data.recovery !== null;
      const color = data.blocked ? '#73efff' : data.p.fighter.color;
      const y =
        (data.id === 'adwika' || data.id === 'shantanu' || (data.id === 'sharma' && final) ? 245 : 152) *
        p.scale;
      this.burst(p.x, y, color, final ? 48 : 12, final ? 930 : 440);
      this.shake = this.reduced ? 0 : final ? 22 : 6;
      if (final) {
        this.rings.push({ x: p.x, life: 0.38 });
        const word = {
          sharma: 'BOOM!',
          raj: 'SWAT!',
          akshat: 'SLASH!',
          adwika: 'SHRED!',
          shantanu: 'POP!',
          saatvika: data.damage === 110 ? 'BULLSEYE!' : 'CRASH!',
        };
        this.note(data.blocked ? 'BLOCK!' : word[data.id], p.x, 336, color);
      }
      if (data.id === 'sharma') sound.play('blast', final);
      else sound.play(data.blocked ? 'guard' : final ? (data.id === 'raj' ? 'swat' : 'slam') : data.id);
      return;
    } else if (type === 'miss') {
      this.note('MISS!', p.x, 248, '#fff');
      this.rings.push({ x: p.x, life: 0.38 });
      this.shake = 8;
      sound.play('slam');
      return;
    }
    if (type === 'finish') {
      this.notices = [];
      this.shake = 18;
      sound.play(p?.side === 0 ? 'win' : 'lose');
      return;
    }
    if (type === 'impact') {
      const hitter = m.other(p),
        color = data.blocked ? '#76eaff' : hitter.fighter.color;
      const x = p.x + p.dir * 56 * p.scale,
        y = data.spec.splash ? 54 : p.y + Math.min(212 * hitter.scale + attackLift(m, hitter), 265 * p.scale);
      this.burst(x, y, color, data.kind ? 30 : 17);
      this.shake = data.blocked ? 3 : data.spec.splash ? 22 : data.kind ? 14 : 7;
      const label = data.blocked ? 'BLOCK!' : hitLabels[hitter.fighter.id][data.belt ? 1 : data.kind];
      this.note(
        label,
        x - p.dir * 78,
        p.y + 212 * p.scale + (data.spec.bite || data.spec.feast ? 140 : 92),
        color,
      );
      sound.play(
        data.blocked ? 'guard' : data.belt ? 'belt' : hitter.fighter.id === 'raj' ? 'raj' : 'impact',
        data.kind,
      );
      if (!data.blocked && data.spec.knockdown) this.rings.push({ x: p.x, life: 0.38 });
      return;
    }
    if (type === 'slam') {
      this.rings.push({ x: p.x, life: 0.38 });
      this.burst(p.x, 12, '#ff9823', 40, 830);
      this.shake = 18;
    } else if (type === 'release') {
      this.burst(p.x, 130, '#ffc822');
      this.shake = 8;
      sound.play('impact', 1);
    } else if (type === 'eat') {
      if (data) this.note('+' + data + ' HP', p.x, 315, '#6bff92');
      this.burst(p.x, 226, '#ffb327', 12, 225);
    } else if (type === 'charge') {
      this.burst(p.x, 130 * p.scale, p.fighter.color, 24);
    } else if (type === 'jump' || type === 'land') {
      this.burst(p.x, 6, '#bca5d6', 7, 190);
    }
    sound.play(type, data);
  }
  sprite(p, index, offset = 0) {
    const c = this.ctx,
      sheet = sheets[p.fighter.id];
    const dx = anchors[p.fighter.id][index] + offset;
    const frames = customFrames[p.fighter.id];
    if (frames) {
      if (p.fighter.id === 'sharma') {
        const [cell, baseline] = frames[index];
        const sourceSize = 256;
        const rowBounds = [0, 220, 430, 650, 860, 1024];
        const row = Math.floor(cell / 6);
        const sx = (cell % 6) * sourceSize;
        const sy = rowBounds[row];
        const sourceHeight = rowBounds[row + 1] - sy;
        const size = 312;
        const ground = (baseline / sourceSize) * size;
        const height = (sourceHeight / sourceSize) * size;
        c.drawImage(sheet, sx, sy, sourceSize, sourceHeight, dx - size / 2, -ground, size, height);
      } else {
        const [sx, sy, w, h] = frames[index];
        c.drawImage(sheet, sx, sy, w, h, dx - w / 2, -h, w, h);
      }
      return;
    }
    const cell = sheet.naturalWidth / 4;
    const x = Math.round((index % 4) * cell);
    const y = Math.round(Math.floor(index / 4) * cell);
    c.drawImage(sheet, x + 1, y + 1, Math.floor(cell) - 2, Math.floor(cell) - 2, -156 + dx, -310, 312, 312);
  }
  fighter(m, p) {
    const c = this.ctx;
    const frame = frameFor(m, p);
    let height = p.y + attackLift(m, p);
    const a = p.attack;
    if (!a && !p.guard && !p.stun && !p.move && !m.ended) height += 2 + 2 * Math.sin(5 * m.age + p.side);
    if (frame === 3) height += 8 * p.scale;
    if (frame === 9 && p.fighter.id !== 'saatvika') height -= 18 * p.scale;
    if (frame === 14 && p.fighter.id === 'saatvika' && m.other(p).down) height += 48 * m.other(p).scale;
    c.save();
    c.translate(p.x, -height);
    const pulled = p.grabbed > 0 && frame === 11 && !m.ended;
    c.scale((pulled ? -p.dir : p.dir) * p.scale, p.scale);
    if (pulled) c.translate(24, -22);
    if (phasing(a)) {
      if (!this.reduced) {
        c.save();
        c.strokeStyle = p.fighter.color;
        for (let i = 1; i <= 5; i++) {
          c.globalAlpha = 0.36 - i * 0.055;
          this.sprite(p, frame, -45 * i);
          c.lineWidth = 5;
          c.beginPath();
          c.moveTo(-236 + 11 * i, -65 - 32 * i);
          c.lineTo(64, -65 - 32 * i);
          c.stroke();
        }
        c.restore();
      }
      c.globalAlpha = 0.46;
    } else if (a && (frame === 6 || ((a.spec.feast || a.spec.splash) && frame === 7))) {
      c.save();
      c.globalAlpha = 0.16;
      this.sprite(p, frame, -55);
      c.globalAlpha = 0.26;
      this.sprite(p, frame, -28);
      c.restore();
    }
    if (frame === 11) c.translate(p.dir * (clamp(p.x, 172, 1268) - p.x), -6);
    if (p.flash > 0 && !m.ended) c.filter = 'brightness(1.78) saturate(.54)';
    this.sprite(p, frame);
    c.filter = 'none';
    if (p.guard) {
      c.strokeStyle = '#8ceeff';
      c.lineWidth = 6;
      c.beginPath();
      c.ellipse(63, -163, 78, 141, 0, -1.3, 1.3);
      c.stroke();
    }
    if (a?.spec.bite && a.fired && a.t < 0.407) {
      c.fillStyle = '#fff';
      c.strokeStyle = '#171020';
      c.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const x = 86 + i * 16;
        for (const s of [-1, 1]) {
          const y = -190 + s * 19;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + 8, y - s * 16);
          c.lineTo(x + 16, y);
          c.closePath();
          c.fill();
          c.stroke();
        }
      }
    }
    if (
      a &&
      a.t >= a.spec.wind - 0.04 &&
      a.t < a.spec.wind + 0.13 &&
      !a.spec.ranged &&
      !a.spec.splash &&
      !a.spec.grab &&
      !a.spec.bite
    ) {
      c.strokeStyle = p.fighter.color;
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(38, -149);
      c.quadraticCurveTo(178, -130, a.spec.feast ? 229 : 181, -236);
      c.stroke();
      c.strokeStyle = 'white';
      c.lineWidth = 2;
      c.stroke();
    }
    c.restore();
  }
  projectile(s, time) {
    const c = this.ctx;
    c.save();
    c.translate(s.x, -s.y + 7 * Math.sin(time * 15));
    c.scale(s.owner.dir, 1);
    if (s.attack.spec.book) {
      drawBookToss(c, time);
      c.restore();
      return;
    }
    if (s.attack.spec.bomb) {
      c.rotate(time * 5);
      c.shadowColor = '#baff38';
      c.shadowBlur = 18;
      c.fillStyle = '#171423';
      c.strokeStyle = '#d8ff58';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, 0, 25, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.shadowBlur = 0;
      c.strokeStyle = '#f7fbcd';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(0, -22);
      c.quadraticCurveTo(7, -40, 19, -34);
      c.stroke();
      c.fillStyle = '#ffbd35';
      c.beginPath();
      c.arc(22, -37, 6 + 2 * Math.sin(time * 22), 0, Math.PI * 2);
      c.fill();
      c.restore();
      return;
    }
    for (let i = 3; i >= 0; i--) {
      c.save();
      c.translate(-38 * i, 0);
      c.scale(1 - 0.2 * i, 1 - 0.2 * i);
      c.shadowColor = '#ff0f78';
      c.shadowBlur = 15;
      c.fillStyle = '#ff2077';
      c.strokeStyle = '#fff6eb';
      c.lineWidth = 4;
      c.globalAlpha = 1 - i * 0.23;
      c.fill(heart);
      c.stroke(heart);
      c.restore();
    }
    c.restore();
  }
  speech(p, x, y, width, scale, paired) {
    const c = this.ctx;
    c.save();
    const size = clamp(scale * 21, 12, 28);
    c.font = '800 ' + size + 'px Barlow, sans-serif';
    const pad = size * 0.82,
      maxWidth = Math.min(width * 0.47, 415 * scale + 50);
    const words = p.say.split(' '),
      lines = [''];
    for (const word of words) {
      const last = lines.length - 1,
        next = (lines[last] + ' ' + word).trim();
      if (c.measureText(next).width > maxWidth - 2 * pad) lines.push(word);
      else lines[last] = next;
    }
    const w = Math.max(...lines.map((s) => c.measureText(s).width)) + pad * 2;
    const h = (1.28 * lines.length + 1) * size;
    // Keep the speech balloon alongside the leap so it clears her face and the timer.
    const beside = p.attack?.spec.splash && width > this.canvas.clientHeight;
    const shift = beside ? (w / 2 + 122 * scale) * clamp(p.y / 90, 0, 1) : 0;
    let desired = x - w / 2 - p.dir * shift;
    if (beside && (desired < 7 || desired + w > width - 7)) desired = x - w / 2 + p.dir * shift;
    const left = clamp(
      desired,
      paired && p.side === 1 ? width / 2 + 4 : 7,
      paired && !p.side ? width / 2 - w - 4 : width - w - 7,
    );
    c.translate(left, y - h);
    c.lineWidth = 3;
    c.fillStyle = '#fffcf3';
    c.strokeStyle = '#10071e';
    c.beginPath();
    c.roundRect(0, 0, w, h, 10);
    c.fill();
    c.stroke();
    const pointer = clamp(x - left, 22, w - 22);
    c.beginPath();
    c.moveTo(pointer - 10, h - 2);
    c.lineTo(pointer, h + size * 0.68);
    c.lineTo(pointer + 10, h - 2);
    c.stroke();
    c.fill();
    c.fillStyle = '#170d24';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    lines.forEach((line, i) => c.fillText(line, w / 2, size * (1.2 + i * 1.28)));
    c.restore();
  }
  draw(m, dt) {
    const c = this.ctx,
      canvas = this.canvas;
    const dpr = Math.min(devicePixelRatio || 1, 2),
      w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const [a, b] = m.people;
    const t = m.age,
      smooth = 1 - Math.exp(-dt * 6);
    const move = m.superMove;
    const wide = move && (move.id === 'saatvika' || move.id === 'akshat');
    this.camera += ((wide ? 720 : (a.x + b.x) / 2) - this.camera) * smooth;
    this.span += ((wide ? 1440 : Math.max(920, b.x - a.x + 500)) - this.span) * smooth;
    const floor = h * (w / h < 1.15 ? 0.83 : 0.846);
    const scale = (this.scale = Math.min(h / 757, w / Math.max(this.span, b.x - a.x + 342)));
    const centerX = wide ? 720 : clamp(this.camera, b.x + 145 - w / (2 * scale), a.x - 145 + w / (2 * scale));
    const offset = w / 2 - centerX * scale;
    this.shake = Math.max(0, this.shake - dt * 65);
    const shake = this.reduced ? 0 : this.shake * scale;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.save();
    c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    const bw = Math.max(w + 30, h * 1.7778),
      bh = Math.max(h + 24, Math.min(bw / 1.7778, h * 1.18));
    c.drawImage(rooftop, (w - bw) / 2 + (720 - centerX) * scale * 0.021, (h - bh) * 0.64, bw, bh);
    const shade = c.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, '#080415ec');
    shade.addColorStop(0.31, '#0e072840');
    shade.addColorStop(0.7, '#10072450');
    shade.addColorStop(1, '#0b061cd9');
    c.fillStyle = shade;
    c.fillRect(-15, -15, w + 30, h + 30);
    if (move) drawSuperBackdrop(c, move, w, h, this.reduced);
    c.save();
    c.translate(offset, floor);
    c.scale(scale, scale);
    for (const p of m.people) {
      c.fillStyle = '#09041ab0';
      c.beginPath();
      c.ellipse(p.x, 0, (130 - p.y / 4) * p.scale, 17 * p.scale, 0, 0, Math.PI * 2);
      c.fill();
    }
    if (move) {
      drawSpecial(this, move);
    } else if (a.attack) {
      this.fighter(m, b);
      this.fighter(m, a);
    } else {
      this.fighter(m, a);
      this.fighter(m, b);
    }
    m.shots.forEach((s) => this.projectile(s, t));
    this.rings = this.rings.filter((ring) => ring.life > 0);
    for (const ring of this.rings) {
      const fade = ring.life / 0.38;
      const radius = 95 + 240 * (1 - fade);
      c.save();
      c.translate(ring.x, -8);
      c.globalAlpha = fade;
      c.lineWidth = 3 + 8 * fade;
      for (const [factor, color] of [
        [1, '#ff8126'],
        [0.83, '#fff3b7'],
      ]) {
        c.strokeStyle = color;
        c.beginPath();
        c.ellipse(0, 0, radius * factor, radius * factor * 0.14, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
      ring.life -= dt;
    }
    this.particles = this.particles.filter((v) => v.t > 0 && v.y >= -14);
    for (const v of this.particles) {
      c.strokeStyle = v.color;
      c.globalAlpha = clamp(v.t * 6, 0, 1);
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(v.x, -v.y);
      c.lineTo(v.x - v.vx * 0.048, -v.y + v.vy * 0.048);
      c.stroke();
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      v.vy -= 1100 * dt;
      v.t -= dt;
    }
    c.globalAlpha = 1;
    this.notices = this.notices.filter((v) => v.t > 0);
    for (const n of this.notices) {
      c.save();
      c.translate(clamp(n.x, 125, 1315), -n.y);
      c.rotate(-0.13);
      c.font = '48px Brush, sans-serif';
      c.textAlign = 'center';
      c.lineWidth = 10;
      c.strokeStyle = '#120422';
      c.fillStyle = n.color;
      c.globalAlpha = clamp(n.t * 4, 0, 1);
      c.strokeText(n.text, 0, 0);
      c.fillText(n.text, 0, 0);
      c.restore();
      n.y += 86 * dt;
      n.t -= dt;
    }
    c.restore();
    if (!move)
      for (const p of m.people) {
        const x = offset + p.x * scale;
        const talkY = Math.max(
          h * (p.attack?.spec.splash ? 0.36 : 0.3),
          floor - (310 * p.scale + 35 + p.y + attackLift(m, p)) * scale,
        );
        if (p.saying > 0 && (!m.ended || m.ended > 0.75))
          this.speech(p, x, talkY, w, scale, m.other(p).saying > 0);
        else if (!m.ended && !p.stun && !p.attack && m.other(p).saying <= 0) {
          c.fillStyle = p.side ? '#ff6390' : '#ffe331';
          c.strokeStyle = '#130c22';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(x - 9, talkY - 4);
          c.lineTo(x + 9, talkY - 4);
          c.lineTo(x, talkY + 6);
          c.closePath();
          c.fill();
          c.stroke();
        }
      }
    c.restore();
  }
}
