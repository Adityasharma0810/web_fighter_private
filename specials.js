'use strict';

// All props use the same 1440-unit rooftop coordinates as the combat simulation.
const ink = '#140e29';
const tau = Math.PI * 2;
function paint(c, shape, color, line = 0, edge = ink) {
  const path = typeof shape === 'string' ? new Path2D(shape) : shape;
  c.fillStyle = color;
  c.fill(path);
  if (line) {
    c.strokeStyle = edge;
    c.lineWidth = line;
    c.stroke(path);
  }
}
function oval(c, x, y, w, h, fill, line = 0, edge = ink) {
  const path = new Path2D();
  path.ellipse(x, y, w, h, 0, 0, tau);
  paint(c, path, fill, line, edge);
}
function strokeLine(c, x, y, x2, y2, width, color) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x2, y2);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
function rays(c, n, outer, inner, color, line = 0) {
  const path = new Path2D();
  for (let i = 0; i < n * 2; i++) {
    const angle = (i * Math.PI) / n;
    const r = i % 2 ? inner : outer * (i % 4 ? 0.79 : 1);
    path.lineTo(r * Math.cos(angle), r * Math.sin(angle));
  }
  path.closePath();
  paint(c, path, color, line);
}
function drawSuperBackdrop(c, m, w, h, reduced) {
  c.save();
  c.globalAlpha = clamp(m.t * 5, 0, 1) * (1 - (m.recovery || 0) * 1.8);
  const size = Math.hypot(w, h) / 2;
  const tint = m.p.fighter.color;
  const glow = c.createRadialGradient(w / 2, h * 0.6, 0, w / 2, h * 0.6, size);
  glow.addColorStop(0, tint + '50');
  glow.addColorStop(0.57, '#0b01268a');
  glow.addColorStop(1, '#060322eb');
  c.fillStyle = glow;
  c.fillRect(-20, -20, w + 40, h + 40);
  c.translate(w / 2, h * 0.58);
  c.scale(w, h);
  for (let i = 0; i < 58; i++) {
    const radius = 0.34 + 0.21 * ((i * 0.737 + (reduced ? 0 : m.t * 0.53)) % 1);
    c.rotate(tau / 58);
    c.beginPath();
    c.moveTo(radius, 0);
    c.lineTo(0.89, -0.003);
    c.lineTo(0.89, i % 3 ? 0.008 : 0.026);
    c.fillStyle = i % 4 ? tint + '43' : '#ffffff55';
    c.fill();
  }
  c.restore();
}
function drawSpecial(r, m) {
  const c = r.ctx,
    { p, target, t, id, recovery, blocked } = m;
  const x = m.world(p.x),
    enemy = m.world(target.x);
  const impact = t - m.lastHit;
  const recoil = Math.max(0, 1 - impact / 0.16);
  const final = recovery !== null;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (p.side) {
    c.translate(1440, 0);
    c.scale(-1, 1);
  }
  function pose(who, index, dx = 0, dy = 0, tilt = 0, trail = false) {
    c.save();
    c.translate(m.world(who.x) + dx, -who.y + dy);
    c.rotate(tilt);
    c.scale((who === p ? 1 : -1) * who.scale, who.scale);
    if (trail && !r.reduced) {
      c.save();
      c.globalAlpha = 0.17;
      r.sprite(who, index, -98);
      c.globalAlpha = 0.36;
      r.sprite(who, index, -49);
      c.restore();
    }
    r.sprite(who, index);
    c.restore();
  }
  if (final && m.hits && !blocked) {
    pose(target, recovery > 0.36 ? 11 : 10, 0, 0, 0.43 * Math.sin(recovery * 6));
  } else if (target.guard) {
    pose(target, 8);
    const h = target.scale;
    oval(c, enemy - 77 * h, -148 * h, 38 * h, 151 * h, '#37dbff44', 6, '#91fcff');
  } else {
    const hit = id === 'akshat' && m.hits;
    pose(target, hit ? 10 : 0, 9 * recoil, 0, 0.052 * recoil);
  }
  if (id === 'saatvika') drawSling(c, m, x, enemy, pose);
  if (id === 'akshat') {
    pose(p, t < 0.34 ? 13 : 15, -recoil * 5);
    drawSwords(c, m, x, enemy);
  }
  if (id === 'adwika') {
    const leaping = t > 0.23 && t < 0.51;
    pose(
      p,
      final ? (recovery > 0.25 ? 12 : 4) : leaping ? 9 : t < 0.23 ? 13 : 7,
      recoil * 5,
      5 * recoil,
      0.032 * recoil,
      leaping,
    );
    if (impact < 0.16) drawScratch(c, enemy + 2, -223 * target.scale, impact / 0.16, m.hits);
  }
  if (id === 'shantanu') drawFeast(c, m, x, enemy, pose);
  if (final && m.hits && !blocked && recovery < 0.35) {
    c.save();
    c.translate(enemy, -target.y - 127 * target.scale);
    c.rotate(recovery * 2);
    c.globalAlpha = 1 - recovery / 0.35;
    const size = 115 + 320 * recovery;
    rays(c, 14, size * 1.38, size * 0.6, p.fighter.color, 5);
    rays(c, 12, size, size * 0.5, '#fff9bd');
    c.restore();
  }
  c.restore();
}
function drawSling(c, m, x, enemy, pose) {
  const { t, p, target, flight, recovery } = m;
  const aiming = flight === null;
  const color = m.damage === 110 ? '#63ffbf' : m.damage ? '#ffe442' : '#ff5369';
  const drawFork = (front) => {
    const sign = front ? 1 : -1;
    c.save();
    c.translate(449, 0);
    c.scale(sign, 1);
    if (!front) {
      oval(c, 0, -1, 97, 14, '#110520aa');
      paint(c, 'M-54 0L-36 -23H36L54 0Z', '#a53e26', 6);
      strokeLine(c, 0, -14, 0, -158, 52, ink);
      strokeLine(c, 0, -14, 0, -158, 41, '#c86329');
      strokeLine(c, 11, -21, 9, -140, 8, '#ffc251');
      for (let i = 0; i < 4; i++) strokeLine(c, -19, -55 - i * 13, 19, -49 - i * 13, 9, '#612634');
    }
    const arm = new Path2D('M0 -136 Q77 -212 96 -323');
    for (const [width, style] of [
      [54, ink],
      [43, '#91341e'],
      [33, '#ed8532'],
      [13, '#ffca65'],
    ]) {
      c.strokeStyle = style;
      c.lineWidth = width;
      c.stroke(arm);
    }
    for (let i = 0; i < 3; i++) {
      const y = -290 - i * 12;
      strokeLine(c, 65 + i * 3, y - 3, 111 + i * 3, y + 6, 15, ink);
      strokeLine(c, 65 + i * 3, y - 3, 111 + i * 3, y + 6, 9, '#ff4868');
    }
    oval(c, 0, -134, 27, 27, '#fdb536', 6);
    oval(c, 0, -134, 13, 13, '#ffea86', 4);
    c.restore();
  };
  const band = (front) => {
    const endX = front ? 544 : 354;
    const pull = aiming ? 0 : clamp(flight * 5, 0, 1);
    const sx = (x - 70) * (1 - pull) + 449 * pull,
      sy = (-p.y - 118) * (1 - pull) - 306 * pull;
    strokeLine(c, endX, -303, sx, sy, 21, ink);
    strokeLine(c, endX, -303, sx, sy, 12, '#ff396a');
    strokeLine(c, endX, -306, sx, sy - 3, 3, '#ffe89c');
    if (front && aiming) oval(c, sx, sy, 19, 30, '#8c3150', 5);
  };
  if (aiming || flight < 0.55) {
    c.save();
    c.globalAlpha = clamp(Math.min(t * 5, aiming ? 1 : (0.55 - flight) * 4), 0, 1);
    drawFork(false);
    band(false);
    drawFork(true);
    if (!aiming) band(true);
    c.restore();
  }
  if (recovery === null) {
    // Stun stars orbit in screen space above the opponent's hair.
    for (let i = 0; i < 3; i++) {
      const a = t * 4 + (tau * i) / 3;
      c.save();
      c.translate(enemy - 20 + 70 * Math.cos(a), -326 * target.scale + 17 * Math.sin(a) - target.y);
      c.rotate(t * 3 + i);
      rays(c, 5, 19, 9, '#ffe22b', 3);
      c.restore();
    }
  }
  if (aiming && t >= 0.28) {
    for (let i = 0; i < 23; i++) {
      const u = (i + ((t * 3) % 1)) / 23;
      const point = m.trajectory(u);
      oval(c, m.world(point.x), -point.y - 86, i % 3 ? 4 : 7, i % 3 ? 4 : 7, i % 3 ? 'white' : color, 2);
    }
    c.save();
    c.translate(m.landing, -86);
    c.strokeStyle = color;
    c.lineWidth = 5;
    c.beginPath();
    c.arc(0, 0, 39, 0, tau);
    c.stroke();
    for (let i = 0; i < 4; i++) {
      c.rotate(tau / 4);
      strokeLine(c, 24, 0, 54, 0, 6, color);
    }
    oval(c, 0, 0, 6, 6, 'white', 2);
    c.restore();
  }
  if (aiming) {
    pose(p, 9);
    band(true);
  } else if (flight < 1) {
    const angle = (flight - 0.45) * 0.82;
    c.save();
    c.translate(x, -p.y - 80);
    c.rotate(angle);
    for (let i = -2; i <= 2; i++) {
      strokeLine(c, -(310 - 20 * i * i), i * 27, -70, i * 29, 11 - i * i, '#ffbb39dc');
    }
    c.restore();
    pose(p, 7, 0, 0, angle, true);
  } else {
    const rebound = !m.hits && m.landing > 1100 && p.y > 12;
    pose(p, rebound ? 9 : recovery > 0.37 ? 1 : 14);
  }
}

const swordBlade = new Path2D('M-158 -12L-36 -12 0 0 -36 12 -158 12 -170 0Z');
const swordHilt = new Path2D('M-151 -36 L-133 -24 -149 -11 -149 11 -133 24 -151 36 -164 15 -164 -15Z');
function drawSwords(c, m, x, enemy) {
  const { t, combo, target } = m;
  const source = x + 13,
    height = 139;
  c.save();
  c.translate(source, -height);
  const ring = clamp(Math.min(t * 2.4, (0.47 - (m.recovery || 0)) * 3), 0, 1);
  c.scale(ring, ring);
  strokeLine(c, -39, 1, 25, -2, 17, ink);
  oval(c, 0, 0, 28, 25, '#ffbd21', 5);
  oval(c, 0, 0, 20, 18, '#b40c57', 3);
  c.save();
  c.scale(0.35, 0.35);
  paint(c, heart, '#fff7f0');
  c.restore();
  c.rotate(t * 2);
  const size = 51 + Math.sin(t * 17) * 6;
  oval(c, 0, 0, size, size, '#ff2a881f', 3, '#ff468b');
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8);
    paint(c, 'M-6 -41L0 -68 6 -41Z', i % 2 ? '#ff79cf' : '#fff5ac');
  }
  c.restore();
  for (let i = 0; i < combo.hits; i++) {
    const u = 1 - (combo.start + i * combo.interval - t) / 0.57;
    if (u < 0 || u > 1) continue;
    const offset = [-126, 59, -84, 72, -105, 0][i];
    const end = enemy - (target.guard ? 94 : 8);
    const lift = target.scale * [236, 123, 196, 148, 211, 175][i];
    const dx = (end - source) * u;
    const dy = (height - lift) * u + 4 * offset * u * (1 - u);
    c.save();
    c.translate(source + dx, -height + dy);
    c.rotate(Math.atan2(height - lift + 4 * offset * (1 - 2 * u), end - source));
    const scale = clamp(u * 3.8, 0, 1) * (i === combo.hits - 1 ? 1.52 : 0.91);
    c.scale(scale, scale);
    paint(c, 'M-365 -7L-25 -12 -8 0 -25 12 -310 21 -224 4Z', '#ff198895');
    strokeLine(c, -255, 0, -25, 0, 7, '#ff80be');
    strokeLine(c, -204, 0, -155, 0, 17, ink);
    strokeLine(c, -204, 0, -155, 0, 9, '#a33262');
    oval(c, -207, 0, 10, 10, '#ffc52d', 3);
    paint(c, swordBlade, '#fff', 5);
    paint(c, 'M-152 0H-9L-37 11H-152Z', '#67d9ff');
    paint(c, 'M-148 -6H-42L-148 -1Z', '#ce77ff');
    paint(c, swordHilt, '#ffc026', 4);
    oval(c, -154, 0, 10, 10, '#ff297a', 3);
    c.restore();
  }
}
const clawMark = new Path2D('M-103 -102Q-21 -44 97 91 Q-38 -9 -103 -102');
function drawScratch(c, x, y, u, hit) {
  c.save();
  c.translate(x, y);
  c.scale(hit % 2 ? 1 : -1, 1);
  c.globalAlpha = clamp((1 - u) * 1.5, 0, 1);
  const swipe = 0.29 + Math.min(0.41, u * 1.1);
  c.scale(swipe, swipe);
  c.translate(88 * (u - 0.4), 88 * (u - 0.4));
  for (let i = -1; i <= 1; i++) {
    c.save();
    c.translate(i * 26, -i * 21);
    paint(c, clawMark, '#fff8ff', 9, '#7604cb');
    paint(c, clawMark, 'white', 4, '#ff82ff');
    c.restore();
  }
  c.restore();
}
const burgerBun = new Path2D('M-39 -6C-40 -45 39 -45 40 -6Z');
const lettuce = new Path2D('M-39 -2L-43 -8H41L45 -3 37 3 25 0 13 6 0 1 -14 5 -23 -1 -35 3Z');
function burger(c, x, y, scale, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  paint(c, 'M-38 9L38 9Q43 31 24 30H-24Q-42 31 -38 9Z', '#ff9c30', 4);
  strokeLine(c, -32, 10, 32, 10, 21, ink);
  strokeLine(c, -32, 10, 32, 10, 14, '#8c3822');
  paint(c, 'M-38 1H40L22 13 4 6 -15 13Z', '#ffdc39', 2);
  paint(c, lettuce, '#7ae325', 3);
  paint(c, burgerBun, '#ffae34', 4);
  for (const [sx, sy] of [
    [-23, -17],
    [-12, -25],
    [-3, -16],
    [9, -24],
    [22, -17],
  ])
    strokeLine(c, sx, sy, sx + 3, sy - 2, 3, '#fff7c2');
  c.restore();
}
function drawFeast(c, m, x, enemy, pose) {
  const { p, t, target, combo, recovery } = m;
  const next = combo.start + m.hits * combo.interval;
  const u = clamp(1 - (next - t) / 0.29, 0, 1);
  const feeding = m.hits < combo.hits - 1;
  const push = feeding && u > 0.54;
  if (recovery === null) {
    const dy = push ? 222 - 232 * target.scale : 0;
    pose(p, !feeding ? 13 : push ? 4 : t < 0.36 ? 2 : 0, -Math.max(0, dy), 0, Math.max(0, dy / 215));
    if (feeding && u > 0) {
      const reach = Math.min(1, u * 1.23);
      const bx = x + 60 + (enemy - x - 60 - 26 * target.scale) * reach;
      const by = -151 + (151 - 232 * target.scale) * reach - Math.sin(reach * Math.PI) * 28;
      burger(c, bx, by, Math.min(u * 5, 0.94, 1.28 - u), -0.32 + reach * 0.36);
    }
    if (m.hits && t - m.lastHit < 0.18) {
      const distance = 32 + (t - m.lastHit) * 320;
      for (let i = -2; i <= 2; i++) {
        const a = i * 1.33;
        oval(
          c,
          enemy - 17 + distance * Math.cos(a),
          -222 * target.scale + distance * Math.sin(a),
          6,
          5,
          i % 2 ? '#ffbc40' : '#7bff4a',
          2,
        );
      }
    }
  } else {
    pose(p, 15);
    for (let i = 0; i < 13; i++) {
      const angle = (tau * i) / 13;
      const d = 62 + recovery * (390 + (i % 3) * 125);
      const bx = enemy + d * Math.cos(angle),
        by = -target.y - 173 + d * Math.sin(angle) + 350 * recovery * recovery;
      if (i % 2) burger(c, bx, by, 0.57 + 0.1 * (i % 3), angle + recovery * 7);
      else {
        const dx = 17 * Math.sin(angle + recovery * 4),
          dy = 17 * Math.cos(angle + recovery * 4);
        strokeLine(c, bx - dx, by - dy, bx + dx, by + dy, 15, ink);
        strokeLine(c, bx - dx, by - dy, bx + dx, by + dy, 9, '#ffcf30');
      }
    }
  }
}
