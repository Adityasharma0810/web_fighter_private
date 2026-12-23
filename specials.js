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
  const tint = m.id === 'sharma' && m.t >= m.combo.jet ? '#ff6521' : m.p.fighter.color;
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
  if (id === 'sharma') {
    drawHotSeat(c, m, x, enemy, pose, r.reduced);
    c.restore();
    return;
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
  if (id === 'raj') drawSwatTeam(c, m, x, enemy, pose);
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
// Seat frames use the torso as the horizontal pivot. Face coordinates and
// rope widths are local to the character, so the jet tracks short rivals too.
const seats = {
  // cell, pivot X, foot line, face X/Y, rope half-width
  akshat: [0, 294, 502, 242, 93, 111],
  adwika: [1, 272, 504, 227, 104, 110],
  shantanu: [2, 248, 503, 195, 92, 111],
  saatvika: [3, 297, 501, 247, 100, 143],
  raj: [4, 278, 502, 229, 89, 116],
  sharma: [5, 250, 501, 198, 84, 110],
};
function seatFrame(c, image, cell, pivot, foot, x, scale) {
  c.drawImage(
    image,
    (cell % 3) * 512,
    Math.floor(cell / 3) * 512,
    512,
    512,
    x - pivot * scale,
    -foot * scale,
    512 * scale,
    512 * scale,
  );
}
function rope(c, path) {
  for (const [size, color] of [
    [12, '#371718'],
    [8, '#db8d43'],
    [4, '#ffdf92'],
  ]) {
    if (size === 4) c.setLineDash([3, 6]);
    c.strokeStyle = color;
    c.lineWidth = size;
    c.stroke(path);
  }
  c.setLineDash([]);
}
function drawBindings(c, x, size, halfWidth, progress) {
  const w = halfWidth * size;
  c.save();
  c.translate(x, -264 * size);
  for (let i = 0; i < 3; i++) {
    const u = clamp(progress * 3 - i, 0, 1);
    if (!u) continue;
    const line = new Path2D();
    const y = i * 11;
    line.moveTo(-w, y);
    line.quadraticCurveTo(-w + w * u, y + 22 * u, -w + 2 * w * u, y + 44 * u * (1 - u));
    rope(c, line);
  }
  if (progress === 1) {
    const knot = new Path2D('M-14 42L4 4L-6 27L16 6L4 26L17 46');
    rope(c, knot);
  }
  c.restore();
}
function pourOil(c, sx, sy, tx, ty, u) {
  const drop = clamp(u * 5, 0, 1);
  const path = new Path2D();
  path.moveTo(sx, sy);
  for (let i = 1; i <= 18; i++) {
    const f = (i / 18) * drop;
    path.lineTo(sx + (tx - sx) * f + 2 * Math.sin(23 * u - 5 * f), sy + (ty - sy) * f * f);
  }
  for (const [width, color] of [
    [13, '#2b1420'],
    [9, '#b66b0e'],
    [4, '#ffcf44'],
  ]) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke(path);
  }
  if (drop < 1) return;
  for (let i = 0; i < 11; i++) {
    const f = (u * 2.8 + i * 0.27) % 1;
    const x = tx + Math.sin(i * 5) * (12 + 26 * f);
    const y = ty + (144 + i * 6) * f * f - 16 * Math.sin(f * Math.PI);
    oval(c, x, y, 3.5, 5 + 4 * f, '#ffc330', 1.8, '#602d0f');
  }
}
function flameJet(c, sx, sy, tx, ty, u, time) {
  c.save();
  c.translate(sx, sy);
  c.rotate(Math.atan2(ty - sy, tx - sx));
  const length = (Math.hypot(ty - sy, tx - sx) + 3) * u;
  // A moving, tapered plume. All three color layers expand from the same point.
  for (const [layer, color] of ['#f33312', '#ff9e00', '#fff784'].entries()) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 0);
    for (const sign of [-1, 1]) {
      for (let k = 0; k <= 40; k++) {
        const v = sign < 0 ? k / 40 : 1 - k / 40;
        const ripple = 1 + 0.2 * Math.sin(39 * v - 26 * time + sign) + 0.13 * Math.cos(65 * v - 17 * time);
        const width = (4 + 39 * v) * (1 - layer * 0.3) * ripple * Math.min(1, (1 - v) * 7);
        c.lineTo(length * v * (1 - layer * 0.06), sign * width + 4 * Math.sin(v * 12 - time * 17));
      }
    }
    c.fill();
  }
  c.restore();
}
function seatFire(c, x, size, t, fade, front) {
  c.save();
  c.translate(x, 0);
  c.scale(size, size);
  c.globalAlpha = fade;
  if (!front) {
    const glow = c.createRadialGradient(0, -137, 10, 0, -137, 270);
    glow.addColorStop(0, '#ffca28');
    glow.addColorStop(1, '#ff471000');
    oval(c, 0, -137, 270, 270, glow);
  }
  for (let i = -5; i <= 5; i++) {
    const phase = 2.56 * i + t * 10;
    const h = (front ? 48 + Math.abs(i) * 21 : 317 - Math.abs(i) * 22) + 25 * Math.cos(phase);
    const sway = 22 * Math.sin(phase);
    const base = 21 * i;
    for (const [j, color] of ['#f43810', '#ff9411', '#ffe059', '#fff8bb'].entries()) {
      const w = 32 - 8 * j,
        peak = h * (1 - j * 0.22);
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(base - w, -5);
      c.bezierCurveTo(base - 2 * w, -peak * 0.45, base + sway, -peak * 0.58, base - sway, -peak);
      c.bezierCurveTo(base + 2 * w, -peak * 0.6, base + 1.4 * w, -peak * 0.12, base + w, -5);
      c.fill();
    }
  }
  if (front) {
    for (let i = 0; i < 26; i++) {
      const v = (i * 0.61 + t * 0.95) % 1;
      const ex = Math.sin(2.6 * i + v) * (120 + 60 * v);
      strokeLine(c, ex, -389 * v, ex + 3, -389 * v - 10, 3, '#fff6a0');
    }
  }
  c.restore();
}
function drawHotSeat(c, m, x, enemy, pose, reduced) {
  const { p, target, combo, t, recovery } = m;
  const [cell, pivot, foot, fx, fy, halfWidth] = seats[target.fighter.id];
  const size = target.scale;
  const scale = 0.51 * size;
  const faceX = enemy + (fx - pivot) * scale;
  const faceY = (fy - foot) * scale;
  const time = reduced ? 0 : t;
  const progress = (a, b) => clamp((t - a) / (b - a), 0, 1);
  const tie = progress(combo.seat, combo.tied);
  const fire = progress(combo.start, combo.start + 0.17) * (1 - (recovery || 0) / 0.52);

  if (fire) seatFire(c, enemy, size, time, fire, false);
  if (recovery !== null) {
    pose(target, recovery > 0.36 ? 11 : 10, 0, 0, 0.43 * Math.sin(recovery * 6));
  } else if (t < combo.seat) {
    pose(target, t < combo.cast ? 0 : 10);
  } else {
    seatFrame(c, hotSeatTargets, cell, pivot, foot, enemy, scale);
    drawBindings(c, enemy, scale, halfWidth, tie);
  }

  if (t < combo.cast) {
    seatFrame(c, hotSeatSharma, 0, 248, 501, x, 0.69);
  } else if (t < combo.tied) {
    const cast = progress(combo.cast, combo.seat);
    const handX = x + 190,
      handY = -164;
    const endX = handX + (enemy - halfWidth * scale - handX) * cast;
    const endY = handY + (-264 * scale - handY) * cast;
    const path = new Path2D();
    path.moveTo(handX, handY);
    path.quadraticCurveTo(handX + (endX - handX) / 2, endY - 64 * Math.sin(Math.PI * cast), endX, endY);
    if (cast < 1) path.ellipse(endX + 66 * cast, endY, 66 * cast, 31 * cast, 0, Math.PI, Math.PI + tau);
    rope(c, path);
    seatFrame(c, hotSeatSharma, 1, 220, 501, x, 0.7);
  } else if (t < combo.pour) {
    seatFrame(c, hotSeatSharma, 2, 230, 498, x, 0.68);
  } else if (t < combo.retreat) {
    seatFrame(c, hotSeatSharma, 3, 231, 495, x, 0.72);
    // The nozzle is 262 source pixels right of the pivot and 370 above the shoes.
    pourOil(c, x + 262 * 0.72, -370 * 0.72, faceX, faceY - 29 * size, progress(combo.pour, combo.retreat));
  } else if (t < combo.jet - 0.16) {
    seatFrame(c, hotSeatSharma, 4, 228, 496, x, 0.65);
  } else if (recovery === null) {
    const recoil = reduced ? 0 : 6 * Math.sin(t * 36) * progress(combo.jet, combo.start);
    c.drawImage(hotSeatJet, x - 134 - recoil, -257, 268, 268);
    if (t >= combo.jet) {
      flameJet(c, x + 68 - recoil, -151, faceX, faceY, progress(combo.jet, combo.start), time);
      if (m.hits && t - m.lastHit < 0.14) {
        c.save();
        c.globalAlpha = 1 - (t - m.lastHit) / 0.14;
        c.translate(faceX, faceY);
        c.rotate(3 * time);
        rays(c, 10, 45 * size, 14 * size, '#ffea42', 3, '#ff7100');
        c.restore();
      }
    }
  } else {
    seatFrame(c, hotSeatSharma, 5, 253, 496, x, 0.64);
  }
  if (fire) seatFire(c, enemy, size, time, fire, true);
}
// Raj's thrown hardback and the three animated books share the same binding.
const bookColors = ['#2377ef', '#df384b', '#14a876'];
function drawHardback(c, color, alive = false) {
  paint(c, 'M-40 -43H36V44H-36Q-44 44 -44 35V-34Z', color, 5);
  paint(c, 'M-41 25H32V39H-36Q-46 39 -41 25Z', '#fff2b4', 3);
  paint(c, 'M10 32H23V55L16 49 10 54Z', '#fc474c', 3);
  paint(c, 'M-38 -47H37V28H-38Q-44 28 -44 34V-39Q-44 -47 -38 -47Z', color, 5);
  strokeLine(c, -32, -44, -32, 25, 7, '#1321458c');
  c.strokeStyle = '#ffd45a';
  c.lineWidth = 2.5;
  c.strokeRect(-24, -40, 54, 61);
  if (alive) {
    for (const side of [-1, 1]) {
      const x = 4 + side * 12;
      oval(c, x, -14, 11, 14, 'white', 3);
      oval(c, x + 4, -13, 5, 8, ink);
      oval(c, x + 6, -17, 2, 2, 'white');
      strokeLine(c, x - 10 * side, -24, x + 11 * side, -33, 5, ink);
    }
    paint(c, 'M-6 4Q4 10 16 1Q8 23 -6 4Z', 'white', 3);
  } else {
    c.save();
    c.translate(3, -10);
    rays(c, 5, 20, 10, '#ffdf53', 2);
    c.restore();
  }
}
function drawBookToss(c, t) {
  c.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    strokeLine(c, -130 + 23 * i * i, 18 * i, -20, 18 * i, 6, i ? '#4bbfff' : '#fff7b4');
  }
  c.rotate(t * 13);
  c.scale(0.92, 0.92);
  drawHardback(c, bookColors[0]);
}
function drawFlyingBook(c, x, y, i, t, scale, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  // The pages fan open like wings on each downbeat.
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.translate(33, -7);
    c.rotate(-0.22 + 0.53 * Math.sin(17 * t + i * 2));
    paint(c, 'M0 19 Q39 24 57 -29 Q25 -10 0 -20Z', '#86beee', 4);
    paint(c, 'M0 9 Q33 10 62 -41 Q26 -21 0 -25Z', '#fffad9', 4);
    strokeLine(c, 10, -5, 33, -12, 3, '#d9b989');
    c.restore();
  }
  drawHardback(c, bookColors[i], true);
  c.restore();
}
function drawSwatter(c, x, y, angle, length, size) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size, size);
  strokeLine(c, -14, 0, length, 0, 17, ink);
  strokeLine(c, -14, 0, length, 0, 9, '#ffd344');
  strokeLine(c, -19, 0, 25, 0, 19, ink);
  strokeLine(c, -19, 0, 25, 0, 11, '#ff502a');
  c.translate(length, 0);
  const net = new Path2D();
  net.roundRect(-67, -57, 134, 114, 20);
  paint(c, net, '#ffa02cc9', 17);
  for (let i = -48; i <= 48; i += 16) strokeLine(c, i, -51, i, 51, 5, '#ac2919');
  for (let i = -40; i <= 40; i += 16) strokeLine(c, -62, i, 62, i, 5, '#ac2919');
  c.lineWidth = 10;
  c.strokeStyle = '#ff5422';
  c.stroke(net);
  strokeLine(c, -47, -56, 45, -56, 4, '#ffeb75');
  c.restore();
}
function drawSwatTeam(c, m, x, enemy, pose) {
  const { t, combo, p, target, recovery } = m;
  const finish = combo.start + (combo.hits - 1) * combo.interval;
  const swing = clamp((t - finish + 0.23) / 0.23, 0, 1);
  const ready = t > finish - 0.8;
  const follow = swing > 0.52;
  if (!ready) pose(p, 15);
  for (let i = 0; i < combo.hits - 1; i++) {
    const hit = combo.start + combo.interval * i;
    const emerge = clamp((t - i * 0.085) / 0.33, 0, 1);
    const dive = clamp((t - hit + 0.38) / 0.38, 0, 1);
    const retreat = clamp((t - hit) / 0.52, 0, 1);
    if (!emerge || retreat === 1) continue;
    const homeX = [580, 752, 581][i],
      homeY = [280, 193, 92][i];
    const bx = 465 + (homeX - 465) * emerge + (enemy - homeX - 19) * dive * dive - 293 * retreat;
    const by =
      191 +
      (homeY - 191) * emerge +
      ([222, 178, 126][i] * target.scale - homeY) * dive +
      12 * Math.sin(t * 9 + i * 3) +
      157 * retreat;
    if (dive > 0 && !retreat) {
      strokeLine(c, bx - 120 * dive, -by - 14, bx, -by, 10, bookColors[i]);
      strokeLine(c, bx - 143 * dive, -by, bx, -by, 4, '#fff');
    }
    drawFlyingBook(
      c,
      bx,
      -by,
      i,
      t,
      emerge * (1 - retreat) * 0.96,
      0.13 * Math.sin(t * 6 + i) + 0.2 * dive + retreat * 5,
    );
  }
  if (!ready) return;
  // Pivot the handle at the raised fist, then at the extended fist on contact.
  const handX = x + (follow ? 132 : -57);
  const handY = follow ? -210 : -286;
  const dx = combo.reach - 132;
  const dy = 210 - 207 * target.scale;
  const length = Math.hypot(dx, dy);
  const angle = -2.73 * (1 - swing) + swing * Math.atan2(dy, dx);
  const size = clamp(Math.min((t - finish + 0.8) * 5, (0.52 - (recovery || 0)) * 6), 0, 1);
  if (swing > 0 && swing < 1) {
    c.save();
    c.translate(handX, handY);
    c.rotate(angle);
    paint(c, 'M102 -14Q137 -120 27 -235Q230 -190 255 0Z', '#fff07588');
    c.restore();
  }
  drawSwatter(c, handX, handY, angle, length, size);
  pose(p, follow ? 14 : 13, 0, 0, 0, t < finish - 0.32);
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
