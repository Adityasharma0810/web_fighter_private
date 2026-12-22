'use strict';
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const icon = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const levels = ['Easy', 'Normal', 'Hard'];
const introduced = new Set();
let player = 0,
  opponent = -1,
  level = 1;
let match = null,
  panel = '',
  lastMatch,
  paused = false;
const roster = $('#roster');
const rnd = (max) => Math.floor(Math.random() * max);
const mapIndex = (i) => (i + fighters.length) % fighters.length;

for (let i = 0; i < 65; i++) {
  const pixel = document.createElement('i');
  pixel.style.cssText =
    '--c:' +
    ['#ff507f', '#e175ff', '#ffbf38', '#57dfff'][rnd(4)] +
    ';--s:' +
    (2 + rnd(6)) +
    'px;--d:' +
    (5 + rnd(14)) +
    's;--t:-' +
    rnd(22) +
    's;left:' +
    (rnd(110) - 10) +
    '%';
  $('.specks').append(pixel);
}

fighters.forEach((f, i) => {
  const btn = document.createElement('button');
  btn.className = 'card';
  btn.dataset.id = f.id;
  btn.style.setProperty('--tint', f.color);
  btn.setAttribute('aria-label', f.name + ', ' + f.title);
  btn.innerHTML =
    '<span class="poster"><img draggable="false" src="' +
    artURL(f.id) +
    '" alt=""></span>' +
    '<span class="flag"></span><span class="card-label"><span class="card-name">' +
    f.name +
    '</span><span class="subtitle">' +
    icon(f.icon) +
    f.title +
    '</span></span>';
  btn.onclick = () => choose(i);
  roster.append(btn);
  $('.dots').append(document.createElement('i'));
});

function choose(index, play = true) {
  if (index === opponent) opponent = player;
  player = index;
  $$('.card').forEach((el, i) => {
    el.setAttribute('aria-pressed', i === player);
    el.classList.toggle('bot', i === opponent);
    const slot = mapIndex(i - player + 1) - 1;
    el.style.setProperty('--slot', slot);
    el.classList.toggle('offscreen', Math.abs(slot) > 1);
    el.querySelector('.flag').innerHTML = i === opponent ? icon('bot') + 'BOT' : icon('pad') + 'P1';
    $$('.dots i')[i].classList.toggle('active', i === player);
  });
  $('#rival strong').textContent = fighters[opponent]?.name || 'Random';
  $('#level strong').textContent = levels[level];
  if (play) sound.play('pick', player);
}
choose(0, false);

let swipe;
roster.addEventListener('touchstart', (e) => (swipe = e.touches[0].clientX), { passive: true });
roster.addEventListener(
  'touchend',
  (e) => {
    const dx = e.changedTouches[0].clientX - swipe;
    if (Math.abs(dx) > 42) {
      e.preventDefault();
      choose(mapIndex(player - Math.sign(dx)));
    }
  },
  { passive: false },
);

$$('.stepper').forEach((group) =>
  group.querySelectorAll('button').forEach((btn, i) => {
    btn.onclick = () => {
      const d = i === 0 ? -1 : 1;
      if (group.id === 'level') level = (level + 3 + d) % 3;
      else {
        const choices = fighters.length + 1; // -1 is Random.
        do {
          opponent = ((opponent + 1 + d + choices) % choices) - 1;
        } while (opponent === player);
      }
      choose(player);
    };
  }),
);

const renderer = new Renderer($('#stage'));
const modal = $('#modal');
const held = new Map();
let previousTime = 0,
  elapsed = 0,
  animation = 0;
const portion = (n) => 'scaleX(' + clamp(n, 0, 1) + ')';
const keybinds = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyW: 'jump',
  ArrowUp: 'jump',
  KeyS: 'guard',
  ArrowDown: 'guard',
  Space: 'guard',
  KeyJ: 'light',
  KeyK: 'heavy',
  KeyL: 'special',
  KeyU: 'super',
};
const gameButtons = { jump: 'W', guard: 'S', light: 'J', heavy: 'K', special: 'L' };
const keycap = (key) => '<kbd>' + key + '</kbd>';
const capital = (word) => word[0].toUpperCase() + word.substring(1);
function press(source, action) {
  if (!match || paused || panel) return;
  held.set(source, action);
  if (action === 'jump' || action === 'super' || actions.includes(action)) match.input(action);
  $('[data-action="' + action + '"]').classList.add('held');
}
function release(source) {
  const action = held.get(source);
  held.delete(source);
  if (action && ![...held.values()].includes(action))
    $('[data-action="' + action + '"]').classList.remove('held');
}
function clearInput() {
  held.clear();
  slingDrag = null;
  $$('#touch button').forEach((el) => el.classList.remove('held'));
  if (match) match.queue = [];
}
function updateSound() {
  $$('.audio').forEach((el) => {
    el.innerHTML = icon(sound.muted ? 'mute' : 'volume');
    el.title = sound.muted ? 'Enable sound' : 'Mute sound';
    el.setAttribute('aria-label', el.title);
    el.onclick = () => {
      sound.toggle();
      updateSound();
    };
  });
}
updateSound();
const fullscreen = $('.screen');
if (!document.fullscreenEnabled) fullscreen.hidden = true;
fullscreen.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    fullscreen.hidden = true;
  }
};
document.addEventListener('fullscreenchange', () => {
  fullscreen.innerHTML = icon(document.fullscreenElement ? 'shrink' : 'expand');
  fullscreen.setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen');
});

function openPanel(kind) {
  clearInput();
  panel = kind;
  paused = Boolean(match);
  let html = '';
  const heading = (s) => '<h2 id="modal-title">' + s + '</h2>';
  const button = (action, text, main = false) =>
    '<button type="button" class="' +
    (main ? 'primary' : 'secondary') +
    '" data-go="' +
    action +
    '">' +
    text +
    '</button>';
  $('#close-modal').hidden = kind === 'result';
  if (kind === 'controls') {
    const f = fighters[player];
    html =
      heading('Controls') +
      '<div class="control-grid">' +
      [
        ['A', 'D', 'Move'],
        ['W', 'Jump'],
        ['S', 'Block'],
        ['J', 'Light'],
        ['K', 'Heavy'],
        ['L', 'Skill'],
        ['U', 'Special'],
        ['Esc', 'Pause'],
      ]
        .map(
          (keys) =>
            '<div><span>' +
            keys.at(-1) +
            '</span><div>' +
            keys.slice(0, -1).map(keycap).join(' ') +
            '</div></div>',
        )
        .join('') +
      '</div><p class="explain">Arrows also move, jump and block. Skills recharge in ' +
      recharge +
      's. Special builds over time and when you deal or take damage. Use it at 100%.</p>' +
      '<div class="move-list" style="--tint:' +
      f.color +
      '"><h3>' +
      icon(f.icon) +
      f.name +
      '</h3>' +
      [...f.moves, f.superName]
        .map((move, i) => '<span>' + keycap(['J', 'K', 'L', 'U'][i]) + move + '</span>')
        .join('') +
      '<p>' +
      f.tactic +
      '</p><p><b>' +
      f.superName +
      '</b> · ' +
      f.superTip +
      '</p></div>' +
      '<p class="explain">Win by knockout or have the most health after 60 seconds.</p>' +
      button('back', match ? 'Back' : 'Got it', true);
  } else if (kind === 'pause') {
    html =
      heading('Paused') +
      '<div class="pause-tools"><button class="utility controls" data-go="controls">' +
      icon('pad') +
      'Controls</button>' +
      '<button class="audio utility"></button></div>' +
      button('resume', 'Resume', true) +
      button('retry', 'Restart fight') +
      button('exit', 'Fighter select');
  } else if (kind === 'result') {
    const won = match.winner;
    html =
      '<div class="outcome">' +
      (match.time > 0 ? 'Knockout' : 'Time up') +
      '</div>' +
      heading(won ? (won.side ? 'Defeat' : 'Victory!') : 'Draw') +
      '<p class="result-line">' +
      (won ? won.fighter.name + ' wins with ' + won.hp + ' HP' : 'Both fighters tied') +
      '</p>' +
      button('retry', 'Rematch', true) +
      button('exit', 'Fighter select');
  } else if (kind === 'error') {
    html =
      heading('Art unavailable') +
      '<p>Couldn’t load the fighter poses. Keep the assets folder next to index.html and try again.</p>' +
      button('back', 'Back', true);
  }
  $('#panel').innerHTML = html;
  updateSound();
  if (!modal.open) modal.showModal();
  $('#panel .primary').focus({ preventScroll: true });
}
function closePanel() {
  panel = '';
  paused = false;
  modal.close();
  previousTime = performance.now();
}
function back() {
  if (panel === 'controls' && match) openPanel('pause');
  else if (panel !== 'result') closePanel();
}
$('#panel').onclick = (e) => {
  const action = e.target.closest('[data-go]')?.dataset.go;
  if (action === 'controls') openPanel('controls');
  if (action === 'exit') exitMatch();
  if (action === 'retry') start(lastMatch);
  if (action === 'resume') closePanel();
  if (action === 'back') back();
};
modal.oncancel = (e) => {
  e.preventDefault();
  back();
};
$('#close-modal').onclick = back;
$('#pause').onclick = () => {
  if (match && !match.ended) openPanel('pause');
};
$('.controls').onclick = () => openPanel('controls');

document.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  const k = e.code;
  if (panel) {
    if (k === 'KeyC' && !e.repeat && panel === 'controls') back();
    return;
  }
  if (k === 'KeyC' && !e.repeat && !match?.ended) {
    openPanel('controls');
    return;
  }
  if (!match) {
    if (['ArrowRight', 'ArrowLeft', 'KeyA', 'KeyD'].includes(k)) {
      e.preventDefault();
      const i = mapIndex(player + (['KeyD', 'ArrowRight'].includes(k) ? 1 : -1));
      choose(i);
      if (e.target.closest('button')) document.activeElement.blur();
    } else if (k === 'Enter' && !e.repeat && (!e.target.closest('button') || e.target.matches('.card'))) {
      e.preventDefault();
      start();
    }
    return;
  }
  if ((k === 'Escape' || k === 'KeyP') && !e.repeat && !match.ended) {
    e.preventDefault();
    openPanel('pause');
    return;
  }
  if (keybinds[k]) {
    e.preventDefault();
    if (!e.repeat) press(k, keybinds[k]);
  }
});
document.addEventListener('keyup', (e) => release(e.code));
$$('#touch button').forEach((btn) => {
  btn.onpointerdown = (e) => {
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    press(e.pointerId, btn.dataset.action);
  };
  btn.onpointerup = btn.onlostpointercapture = btn.onpointercancel = (e) => release(e.pointerId);
  btn.oncontextmenu = (e) => e.preventDefault();
});
let slingDrag = null;
const stage = $('#stage');
stage.onpointerdown = (e) => {
  const move = match?.superMove;
  if (!move?.aiming || paused || slingDrag) return;
  stage.setPointerCapture(e.pointerId);
  slingDrag = { move, id: e.pointerId, x: e.clientX, landing: move.landing };
};
stage.onpointermove = (e) => {
  if (slingDrag?.id !== e.pointerId || slingDrag.move !== match?.superMove || paused) return;
  const pull = (slingDrag.x - e.clientX) / renderer.scale;
  slingDrag.move.aim(slingDrag.landing + pull * 1.6);
};
stage.onpointerup = (e) => {
  if (slingDrag?.id !== e.pointerId) return;
  stage.onpointermove(e);
  if (slingDrag.move === match?.superMove && !paused) match.input('super');
  slingDrag = null;
};
stage.onlostpointercapture = stage.onpointercancel = (e) => {
  if (slingDrag?.id === e.pointerId) slingDrag = null;
};
function focusLost() {
  clearInput();
  if (match && !panel && !match.ended) openPanel('pause');
}
window.addEventListener('blur', focusLost);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) focusLost();
});
function buildHud() {
  $$('.health').forEach((box, i) => {
    const f = match.people[i].fighter;
    box.style.setProperty('--tint', f.color);
    box.innerHTML =
      '<img alt="" src="' +
      artURL(f.id) +
      '">' +
      '<div class="bars"><div class="name"><b>' +
      (i ? 'BOT' : 'P1') +
      '</b>' +
      f.name +
      '<span class="skill"></span></div>' +
      '<div class="life"><i></i><b></b><span></span></div>' +
      '<div class="meter"><b></b><span class="power"></span></div><div class="combo"></div></div>';
  });
  $('#tips').innerHTML =
    '<span>' +
    keycap('A') +
    keycap('D') +
    ' Move</span>' +
    Object.entries(gameButtons)
      .map(
        ([action, key], i) =>
          '<span>' +
          keycap(key) +
          ' ' +
          (i < 2 ? capital(action) : fighters[player].moves[i - 2]) +
          '</span>',
      )
      .join('') +
    '<span class="super-tip">' +
    keycap('U') +
    ' ' +
    fighters[player].superName +
    '</span>';
}
function updateHud() {
  const putText = (el, s) => {
    if (el.textContent !== s) el.textContent = s;
  };
  putText($('#time'), String(Math.ceil(match.time)));
  const move = match.superMove;
  const banner = $('#cinematic');
  banner.hidden = !move;
  if (move) {
    banner.style.setProperty('--tint', move.p.fighter.color);
    putText(banner.querySelector('strong'), move.p.fighter.superName);
    let hint = move.line ? '“' + move.line + '”' : '';
    if (move.id === 'sharma' && move.t >= move.combo.attach + 0.24) {
      hint = move.t < move.combo.release + 0.06 ? '“Incoming!”' : '';
    }
    if (move.aiming) {
      const aim = move.damage === 110 ? 'Bullseye' : move.damage ? 'On target' : 'Off target';
      const keys = matchMedia('(pointer: coarse)').matches ? 'arrows + Launch' : 'A/D + U';
      hint = aim + ' · ' + Math.ceil(move.aimTime) + 's · Drag & release or ' + keys;
    } else if (move.id === 'akshat' && move.p.side && !move.hits)
      hint = move.target.guard ? 'Guard up! Keep holding' : 'Hold block now to survive!';
    putText(banner.querySelector('span'), hint);
  }
  stage.classList.toggle('aiming', !!move?.aiming);
  $$('.health').forEach((box, i) => {
    const p = match.people[i];
    const ready = p.charge === 100;
    box.querySelector('.life i').style.transform = portion(p.recent / maxHealth);
    box.querySelector('.life b').style.transform = portion(p.hp / maxHealth);
    box.querySelector('.meter b').style.transform = portion(p.charge / 100);
    putText(box.querySelector('.life span'), String(p.hp));
    box.classList.toggle('low', p.hp < maxHealth / 4);
    box.classList.toggle('ready', ready);
    putText(
      box.querySelector('.skill'),
      p.cooldown ? 'Skill · ' + Math.ceil(p.cooldown) + 's' : 'Skill ready',
    );
    putText(box.querySelector('.power'), ready ? 'Special ready' : 'Special · ' + Math.floor(p.charge) + '%');
    putText(box.querySelector('.combo'), p.chain > 1 && p.chainTime > 0 ? p.chain + ' HIT!' : '');
    if (!i) {
      $('[data-action="special"]').classList.toggle('ready', !p.cooldown);
      const button = $('[data-action="super"]');
      const active = (ready && !move) || !!move?.aiming;
      button.classList.toggle('ready', active);
      putText(button, move?.aiming ? 'Launch' : 'Special');
      $('.super-tip').classList.toggle('ready', active);
    }
  });
  const text = match.ended
    ? match.ended > 0.84
      ? ''
      : match.time > 0
        ? 'K.O.!'
        : 'Time!'
    : match.intro > 0.61
      ? 'Ready'
      : match.intro > 0
        ? 'Fight!'
        : '';
  putText($('#announce'), text);
}
function frame(now) {
  const dt = clamp((now - previousTime) * 0.001, 0, 0.07);
  previousTime = now;
  if (!match) return;
  if (!paused) {
    elapsed += dt;
    const pressed = [...held.values()];
    const axis = Number(pressed.includes('right')) - Number(pressed.includes('left'));
    while (elapsed >= 1 / 120) {
      match.tick(1 / 120, { axis, guard: pressed.includes('guard') });
      elapsed -= 1 / 120;
    }
    renderer.draw(match, dt);
    updateHud();
    if (match.ended > 2.35) openPanel('result');
  }
  animation = requestAnimationFrame(frame);
}

let loading = false;
async function start(rival = opponent) {
  if (loading) return;
  loading = true;
  const fightButton = $('#fight');
  fightButton.disabled = true;
  if (rival < 0) rival = mapIndex(player + 1 + rnd(fighters.length - 1));
  try {
    await Promise.all([rooftop, stuntTeam, ...Object.values(sheets)].map((img) => img.decode()));
  } catch {
    openPanel('error');
    return;
  } finally {
    loading = false;
    fightButton.disabled = false;
  }
  cancelAnimationFrame(animation);
  closePanel();
  clearInput();
  lastMatch = rival;
  match = new Battle(fighters[player], fighters[rival], level, (...args) => renderer.effect(match, ...args));
  for (const p of match.people) {
    if (p.fighter.signatureIntro && !introduced.has(p.fighter.id)) {
      p.say = p.fighter.intro[0];
      introduced.add(p.fighter.id);
    }
  }
  $('#select').hidden = true;
  $('#arena').hidden = false;
  buildHud();
  renderer.reset();
  elapsed = 0;
  sound.play('start');
  frame(performance.now());
}
function exitMatch() {
  closePanel();
  clearInput();
  cancelAnimationFrame(animation);
  match = null;
  $('#arena').hidden = true;
  $('#select').hidden = false;
  choose(player);
}
$('#fight').onclick = () => start();
