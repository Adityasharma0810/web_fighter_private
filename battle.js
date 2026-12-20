'use strict';

// Coordinates are in rooftop units. The caller advances the simulation at 120 Hz.
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const getLine = (list) => list[Math.floor(Math.random() * list.length)];
const recharge = 5.5;
const skills = {
  akshat: [
    { wind: 0.09, duration: 0.35, reach: 230, damage: 7, force: 310, step: 23 },
    { wind: 0.22, duration: 0.59, reach: 295, damage: 14, force: 660, step: 35 },
    { wind: 0.31, duration: 0.68, damage: 19, force: 600, ranged: true },
  ],
  adwika: [
    { wind: 0.082, duration: 0.33, reach: 228, damage: 6, force: 285, step: 27 },
    { wind: 0.24, duration: 0.64, reach: 171, damage: 14, force: 440, step: 143, bite: true },
    { wind: 0.2, duration: 0.77, reach: 210, damage: 23, force: 740, step: 95, grab: true },
  ],
  shantanu: [
    { wind: 0.11, duration: 0.39, reach: 233, damage: 8, force: 340, step: 23 },
    { wind: 0.23, duration: 0.63, reach: 201, damage: 16, force: 480, step: 77, launch: 565 },
    { wind: 0.43, duration: 0.86, reach: 259, damage: 19, force: 780, step: 256, feast: true },
  ],
};
const actions = ['light', 'heavy', 'special'];
const bodyRadius = 68;
function contender(fighter, index) {
  return {
    fighter,
    scale: fighter.scale ?? 1,
    side: index,
    dir: index ? -1 : 1,
    x: index ? 1050 : 390,
    y: 0,
    vx: 0,
    vy: 0,
    hp: 100,
    recent: 100,
    stun: 0,
    guard: false,
    attack: null,
    cooldown: 0,
    move: 0,
    walk: 0,
    chain: 0,
    chainTime: 0,
    grabbed: 0,
    grip: null,
    say: '',
    saying: 0,
    flash: 0,
  };
}

class Battle {
  constructor(player, bot, difficulty, event = () => {}) {
    this.people = [contender(player, 0), contender(bot, 1)];
    this.bot = { next: 0.2, move: 0, block: 0, wait: 0.42, retreat: 0, counter: 0, level: difficulty };
    this.time = 60;
    this.age = 0;
    this.freeze = 0;
    this.intro = 2.15;
    this.ended = 0;
    this.winner = null;
    this.shots = [];
    this.queue = [];
    this.event = event;
    for (const p of this.people) {
      const lines =
        p.fighter.flirt && this.other(p).fighter.id === 'adwika' ? p.fighter.flirt : p.fighter.intro;
      this.say(p, lines, 2);
    }
  }
  say(p, lines, duration = 1.45) {
    p.say = getLine(lines);
    p.saying = duration;
  }
  other(p) {
    return this.people[1 - p.side];
  }
  input(action) {
    if (this.intro > 0.18 || this.ended) return;
    this.queue = [{ action, until: this.age + 0.19 }];
  }
  decide(dt) {
    const [target, p] = this.people,
      ai = this.bot,
      l = ai.level;
    const distance = Math.abs(p.x - target.x);
    const move = {};
    ai.block -= dt;
    ai.wait -= dt;
    ai.retreat -= dt;
    ai.next -= dt;
    // After blocking, the harder bots can punish a close-range attack
    // during its recovery. Backing off or guarding still beats the counter.
    if (ai.counter > 0) {
      ai.counter -= dt;
      if (ai.counter <= 0 && !p.stun && !p.attack && distance < 245) {
        ai.block = 0;
        ai.wait = 0.56;
        return { attack: 0 };
      }
    }
    if (ai.next <= 0) {
      ai.next = [0.28, 0.17, 0.095][l] * (0.8 + Math.random() * 0.45);
      const threat =
        (distance < 320 && target.attack && !target.attack.fired) ||
        this.shots.some((s) => s.owner !== p && Math.abs(s.x - p.x) < 350);
      if (threat && Math.random() < [0.1, 0.36, 0.55][l]) ai.block = 0.32;
      if (ai.wait <= 0 && !p.stun && !p.attack && ai.block <= 0 && p.y === 0) {
        const specialRange = { akshat: 1080, adwika: 286, shantanu: 490 }[p.fighter.id];
        if (distance < specialRange && !p.cooldown && Math.random() < [0.15, 0.36, 0.49][l]) {
          move.attack = 2;
        } else if (distance < 245 || (distance < 285 && p.fighter.id !== 'shantanu')) {
          move.attack = distance > 225 || Math.random() < [0.33, 0.46, 0.5][l] ? 1 : 0;
        } else if (distance > 405 && distance < 670 && Math.random() < 0.085) move.jump = true;
        if (move.attack !== undefined) {
          ai.wait =
            skills[p.fighter.id][move.attack].duration + [0.68, 0.3, 0.09][l] * (0.55 + Math.random());
          if (Math.random() < 0.2) ai.retreat = ai.wait;
        }
      }
      ai.move = distance > 180 && ai.retreat <= 0 ? -1 : ai.retreat > 0 ? 1 : 0;
    }
    move.axis = ai.move * [0.59, 0.8, 1][l];
    move.guard = ai.block > 0;
    return move;
  }
  act(p, cmd, dt) {
    p.stun = Math.max(0, p.stun - dt);
    p.grabbed = Math.max(0, p.grabbed - dt);
    p.cooldown = Math.max(0, p.cooldown - dt);
    p.chainTime -= dt;
    p.flash -= dt;
    p.move = 0;
    p.guard = false;
    if (!p.stun && !p.attack) {
      if (cmd.jump && !p.y) {
        p.vy = 990;
        this.event('jump', p);
      }
      const type = cmd.attack;
      if (type !== undefined && (type !== 2 || (!p.cooldown && !p.y && !p.vy))) {
        const spec = skills[p.fighter.id][type];
        // Scale the contact distance and cover the difference in the lunge.
        // This keeps the same starting range for each move.
        const reach = spec.ranged
          ? 0
          : (spec.reach - bodyRadius) * p.scale + bodyRadius * this.other(p).scale;
        const lunge = spec.ranged ? 0 : spec.step + spec.reach - reach;
        p.attack = { type, spec, reach, lunge, t: 0, fired: false, step: 0 };
        if (type === 2) {
          p.cooldown = recharge;
          this.say(p, p.fighter.special);
          this.event('charge', p);
        }
        this.event('swing', p, type);
      } else if (cmd.guard && !p.y && !p.vy) {
        p.guard = true;
      } else {
        p.move = cmd.axis || 0;
        p.x += p.move * p.fighter.speed * dt;
        p.walk += Math.abs(p.move) * dt;
      }
      if (p.side === 0 && (p.attack || cmd.jump)) this.queue = [];
    }
    if (p.attack) {
      const a = p.attack,
        spec = a.spec;
      a.t += dt;
      // Attacks cover their lunge distance once, including when an active hit misses.
      const u = clamp((a.t / spec.wind - (spec.feast ? 0.57 : 0.34)) / (spec.feast ? 0.43 : 0.66), 0, 1);
      p.x += p.dir * a.lunge * (u - a.step);
      a.step = u;
      if (spec.feast && !a.ate && a.t >= 0.23) {
        a.ate = true;
        const healed = Math.min(7, 100 - p.hp);
        p.hp += healed;
        this.event('eat', p, healed);
      }
      if (a.t >= spec.duration) p.attack = null;
    }
    p.x += p.vx * dt;
    p.vx *= Math.exp(-5.4 * dt);
    if (p.y > 0 || p.vy > 0) {
      p.vy -= 2280 * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        this.event('land', p);
      }
    }
  }
  constrain() {
    const [a, b] = this.people;
    const space = (a.grabbed || b.grabbed ? 57.5 : bodyRadius) * (a.scale + b.scale);
    a.x = clamp(a.x, 124, 1316 - space);
    b.x = clamp(b.x, 124 + space, 1316);
    if (b.x - a.x < space) {
      a.x = clamp((a.x + b.x - space) / 2, 124, 1316 - space);
      b.x = a.x + space;
    }
  }
  hit(p, target, a) {
    const { spec, type } = a;
    const blocked = target.guard && !spec.grab;
    const damage = blocked ? Math.floor(spec.damage * 0.17) : spec.damage;
    target.hp = Math.max(0, target.hp - damage);
    target.vx = p.dir * spec.force * (blocked ? 0.48 : 1);
    p.vx = -p.dir * (blocked ? 185 : 75);
    const impact = { damage, blocked, kind: type, spec };
    if (blocked && target.side === 1 && Math.random() < [0, 0.42, 0.82][this.bot.level]) {
      this.bot.counter = 0.055;
    }
    if (!blocked) {
      target.attack = null;
      target.guard = false;
      target.stun = type === 0 ? 0.205 : 0.32;
      target.flash = 0.115;
      target.saying = 0;
      target.chain = 0;
      target.vy = spec.launch || (type === 2 ? 385 : 0);
      p.chain = p.chainTime > 0 ? p.chain + 1 : 1;
      p.chainTime = 1.15;
      if (
        target.side === 1 &&
        type === 0 &&
        p.chain >= 2 &&
        Math.random() < [0, 0.58, 0.95][this.bot.level]
      ) {
        this.bot.block = 0.58;
      }
      if (spec.grab || spec.bite) {
        target.grip = spec.grab ? 'hair' : 'bite';
        target.grabbed = spec.grab ? 0.33 : 0.17;
        target.stun = target.grabbed + 0.24;
        target.vx = 0;
        target.vy = 0;
        target.y = 0;
        target.x = p.x + p.dir * (spec.grab ? 148 : 128) * p.scale;
      }
      if (type !== 2 && p.saying <= 0 && (p.chain === 2 || Math.random() < 0.22)) this.say(p, p.fighter.hit);
    }
    this.freeze = blocked ? 0.032 : type === 0 ? 0.052 : 0.091;
    this.event('impact', target, impact);
  }
  resolve(dt) {
    const contacts = [];
    for (const p of this.people) {
      const a = p.attack;
      if (!a || a.fired || a.t < a.spec.wind) continue;
      const q = this.other(p);
      if (a.spec.ranged) {
        this.shots.push({ owner: p, x: p.x + p.dir * 105, y: p.y + 217, attack: a });
        a.fired = true;
        this.event('shoot', p);
      } else if (
        a.t < a.spec.wind + 0.12 &&
        Math.abs(p.x - q.x) <= a.reach &&
        Math.abs(p.y - q.y) < (a.spec.grab ? 80 : 145)
      ) {
        contacts.push([p, q, a]);
        a.fired = true;
      }
    }
    this.shots = this.shots.filter((s) => {
      s.x += s.owner.dir * 870 * dt;
      const q = this.other(s.owner);
      // The jumping pose tucks the knees. Its lower edge clears the heart.
      if (Math.abs(q.x - s.x) < 73 * q.scale && q.y < 155) {
        contacts.push([s.owner, q, s.attack]);
        return false;
      }
      return s.x > -50 && s.x < 1490;
    });
    for (const hit of contacts) this.hit(...hit);
  }
  finish() {
    const [a, b] = this.people;
    this.ended = 0.001;
    this.winner = a.hp === b.hp ? null : a.hp > b.hp ? a : b;
    this.shots = [];
    for (const p of this.people) {
      p.saying = 0;
      p.attack = null;
      p.guard = false;
      if (p === this.winner) this.say(p, p.fighter.win, 2.45);
    }
    this.event('finish', this.winner);
  }
  tick(dt, cmd = {}) {
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    this.age += dt;
    for (const p of this.people) {
      p.saying -= dt;
      p.recent = Math.max(p.hp, p.recent - 24 * dt);
    }
    if (this.ended) {
      this.ended += dt;
      for (const p of this.people) {
        p.y = Math.max(0, p.y - dt * 710);
        if (p !== this.winner && this.ended < 0.32) {
          p.x = clamp(p.x - p.dir * dt * 380, 135, 1305);
        }
      }
      return;
    }
    if (this.intro > 0) {
      this.intro = Math.max(0, this.intro - dt);
      if (!this.intro) this.event('fight');
      return;
    }
    this.time = Math.max(0, this.time - dt);
    const queued = this.queue[0];
    if (queued && queued.until >= this.age) {
      if (queued.action === 'jump') cmd.jump = true;
      else cmd.attack = actions.indexOf(queued.action);
    }
    const ai = this.decide(dt);
    for (const p of this.people) {
      const release = p.grabbed > 0 && p.grabbed <= dt;
      this.act(p, p.side === 0 ? cmd : ai, dt);
      if (release) {
        p.vx = -p.dir * 675;
        p.vy = 195;
        this.event('release', p);
      }
    }
    this.constrain();
    this.resolve(dt);
    this.constrain();
    if (!this.time || this.people.some((p) => !p.hp)) this.finish();
  }
}
if (typeof module !== 'undefined') module.exports = { Battle, skills };
