'use strict';

// Coordinates are in rooftop units. The caller advances the simulation at 120 Hz.
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const getLine = (list) => list[Math.floor(Math.random() * list.length)];
const recharge = 5.5;
const maxHealth = 200;
const skills = {
  sharma: [
    { wind: 0.42, duration: 0.86, damage: 11, force: 380, ranged: true, bomb: true },
    { wind: 0.26, duration: 0.68, reach: 293, damage: 15, force: 810, step: 31, belt: true },
    { wind: 0.4, duration: 0.81, reach: 229, damage: 21, force: 680, step: 112, launch: 520 },
  ],
  akshat: [
    { wind: 0.09, duration: 0.35, reach: 230, damage: 7, force: 310, step: 23 },
    { wind: 0.22, duration: 0.59, reach: 295, damage: 14, force: 660, step: 35 },
    { wind: 0.31, duration: 0.68, damage: 19, force: 600, ranged: true },
  ],
  raj: [
    { wind: 0.105, duration: 0.37, reach: 236, damage: 7, force: 310, step: 20 },
    { wind: 0.29, duration: 0.74, reach: 212, damage: 16, force: 510, step: 83, knockdown: true },
    { wind: 0.34, duration: 0.76, damage: 20, force: 630, ranged: true, book: true },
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
  saatvika: [
    { wind: 0.12, duration: 0.4, reach: 225, damage: 8, force: 420, step: 30 },
    { wind: 0.27, duration: 0.69, reach: 182, damage: 16, force: 1020, step: 131, bump: true },
    {
      wind: 0.89,
      duration: 1.28,
      reach: 171,
      damage: 25,
      force: 760,
      step: 400,
      splash: true,
      takeoff: 0.15,
    },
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
    hp: maxHealth,
    recent: maxHealth,
    charge: 0,
    readyTime: 0,
    stun: 0,
    down: 0,
    guard: false,
    attack: null,
    cooldown: 0,
    move: 0,
    walk: 0,
    chain: 0,
    lightCount: 0,
    chainTime: 0,
    grabbed: 0,
    grip: null,
    say: '',
    saying: 0,
    flash: 0,
  };
}

// One cinematic owns both fighters until its last hit or missed landing.
// Stage positions are specified facing right, then mirrored for the bot.
const superCombos = {
  sharma: {
    cast: 0.4,
    seat: 0.68,
    tied: 1.28,
    pour: 1.68,
    retreat: 2.62,
    jet: 3.04,
    start: 3.26,
    interval: 0.32,
    hits: 4,
    damage: 18,
    finish: 46,
  },
  raj: { start: 0.9, interval: 0.52, hits: 4, damage: 14, finish: 56, reach: 323 },
  akshat: { start: 1.26, interval: 0.195, hits: 6, damage: 9, finish: maxHealth },
  adwika: { start: 0.61, interval: 0.205, hits: 7, damage: 11, finish: 24 },
  shantanu: { start: 0.69, interval: 0.36, hits: 5, damage: 10, finish: 55 },
};
const slingLimit = 5;
class SpecialMove {
  constructor(p, target, level) {
    this.p = p;
    this.target = target;
    this.id = p.fighter.id;
    this.combo = superCombos[this.id];
    this.line = p.fighter.superLines ? getLine(p.fighter.superLines) : '';
    this.t = this.hits = 0;
    this.lastHit = -1;
    this.blocked = false;
    this.recovery = null;
    this.from = p.x;
    this.enemyFrom = target.x;
    this.enemyHeight = target.y;
    this.botBlocks =
      this.id === 'akshat' && target.side && (target.guard || Math.random() < [0.05, 0.25, 0.45][level]);
    p.charge = p.readyTime = 0;
    for (const f of [p, target]) {
      f.move = f.vx = f.vy = f.flash = f.stun = f.grabbed = f.down = f.saying = f.chain = f.chainTime = 0;
      f.attack = f.grip = null;
      f.guard = false;
    }
    if (this.id === 'saatvika') {
      this.flight = null;
      this.aimTime = p.side ? 1.35 : slingLimit;
      this.botAim = 1100 + (Math.random() * 2 - 1) * [160, 98, 50][level];
      this.aim(1020);
    }
  }
  world(x) {
    return this.p.side ? 1440 - x : x;
  }
  get aiming() {
    return this.id === 'saatvika' && !this.p.side && this.flight === null && this.t >= 0.35;
  }
  aim(x) {
    this.landing = clamp(x, 680, 1280);
    const error = Math.abs(this.landing - 1100);
    this.damage = error <= 42 ? 110 : error <= 125 ? 80 : 0;
  }
  // Both the dotted preview and the flying sprite sample this parabola.
  trajectory(u) {
    const pull = (this.landing - 680) / 600;
    const start = 315 - 152 * pull;
    return {
      x: this.world(start + (this.landing - start) * u),
      y: (1 - u) * 70 + 4 * (156 + 105 * pull) * u * (1 - u),
    };
  }
  strike(damage, final, event) {
    const { p, target } = this;
    this.lastHit = this.t;
    this.hits++;
    target.hp = Math.max(final ? 0 : 1, target.hp - damage);
    if (!this.blocked) {
      p.chain = this.hits;
      p.chainTime = 1.1;
    }
    if (final) this.recovery = 0;
    event('superHit', target, this);
  }
  sling(dt, cmd, event) {
    if (this.flight === null && this.t >= 0.35) {
      this.aimTime -= dt;
      if (this.p.side) {
        const u = clamp(this.aimTime / 1.35, 0, 1);
        this.aim(this.botAim + (810 - this.botAim) * u * u);
      } else if (cmd.axis) this.aim(this.landing + 290 * dt * cmd.axis);
      if (this.fire || this.aimTime <= 0) {
        this.flight = 0;
        event('launch', this.p);
      }
    }
    if (this.flight !== null) this.flight = Math.min(1, this.flight + dt / 0.89);
    const pos = this.trajectory(this.flight || 0);
    this.stage(pos.x, this.world(1100), pos.y);
    if (this.flight === 1) {
      if (this.damage) this.strike(this.damage, true, event);
      else {
        this.recovery = 0;
        event('miss', this.p);
      }
    }
  }
  stage(x, enemyX, y) {
    const u = 1 - Math.pow(1 - clamp(this.t / 0.35, 0, 1), 3);
    this.p.x = this.from + (x - this.from) * u;
    this.p.y = y * u;
    this.target.x = this.enemyFrom + (enemyX - this.enemyFrom) * u;
    this.target.y = this.enemyHeight * (1 - u);
  }
  tick(dt, cmd, event) {
    this.t += dt;
    const { p, target, combo, id } = this;
    if (this.recovery !== null) {
      this.recovery += dt;
      const u = Math.min(1, this.recovery / 0.52);
      if (this.hits) {
        target.x += p.dir * (this.blocked ? 90 : 660) * dt * (1 - u);
        target.y = this.blocked ? 0 : 4 * 118 * u * (1 - u);
      } else if (this.landing > 1100) {
        // Rebound after overshooting so both fighters resume on their original sides.
        const bounce = Math.sin((u * Math.PI) / 2);
        p.x = this.world(this.landing + (920 - this.landing) * bounce);
        p.y = 4 * 122 * u * (1 - u);
      }
      if (id !== 'saatvika') p.y = Math.max(0, p.y - dt * 430);
      if (u < 1) return false;
      if (this.hits && !this.blocked) {
        target.down = 0.21;
        target.stun = 0.32;
      } else if (!this.hits) p.stun = 0.35;
      target.guard = false;
      return true;
    }
    if (id === 'saatvika') {
      this.sling(dt, cmd, event);
      return false;
    }
    if (id === 'akshat') {
      this.stage(this.world(343), this.world(1080), 0);
      if (!this.hits) target.guard = target.side ? this.t >= 0.82 && this.botBlocks : Boolean(cmd.guard);
    } else if (id === 'sharma') {
      const cue = (at) => this.t >= at && this.t - dt < at;
      if (cue(combo.cast)) event('lasso', p);
      if (cue(combo.seat)) event('land', target);
      if (cue(combo.pour)) event('pour', p);
      if (cue(combo.jet)) event('fart', p);
      const approach = clamp((this.t - combo.cast) / (combo.seat - combo.cast), 0, 1);
      const retreat = clamp((this.t - combo.retreat) / (combo.jet - combo.retreat), 0, 1);
      this.stage(this.world(460 + 158 * approach - 156 * retreat), this.world(865), 0);
    } else if (id === 'raj') {
      // Advance while the books attack, stopping one swatter length away.
      const rush = clamp((this.t - 1.67) / 0.48, 0, 1);
      this.stage(this.world(955 - combo.reach - 236 * (1 - rush)), this.world(955), 0);
    } else {
      const leap = clamp((this.t - 0.25) / 0.29, 0, 1);
      const grab = id === 'adwika';
      const gap = grab ? 115 : 178;
      const lift = grab ? 269 * (target.scale - p.scale) : 0;
      this.stage(
        this.world(784 - gap - 320 * (1 - leap)),
        this.world(784),
        lift * leap + (grab ? 87 : 24) * Math.sin(Math.PI * leap),
      );
    }
    if (this.t >= combo.start + this.hits * combo.interval) {
      this.blocked = target.guard;
      const final = this.hits + 1 === combo.hits;
      this.strike(this.blocked ? 4 : final ? combo.finish : combo.damage, final, event);
    }
    return false;
  }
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
    this.superMove = null;
    this.event = event;
    for (const p of this.people) {
      const lines =
        p.fighter.flirt && ['adwika', 'saatvika'].includes(this.other(p).fighter.id)
          ? p.fighter.flirt
          : p.fighter.intro;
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
    if (this.superMove) {
      if (action === 'super' && this.superMove.aiming) this.superMove.fire = true;
      return;
    }
    if (action === 'super' && this.people[0].charge < 100) return;
    this.queue = [{ action, until: this.age + (action === 'super' ? 0.55 : 0.19) }];
  }
  gain(p, amount) {
    if (p.charge === 100) return;
    p.charge = Math.min(100, p.charge + amount);
    if (p.charge === 100) this.event('ready', p);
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
      if (p.readyTime > [2.5, 1.5, 0.75][l] && !p.stun && !p.y && !p.attack) return { super: true };
      const threat =
        (distance < 320 && target.attack && !target.attack.fired) ||
        this.shots.some((s) => s.owner !== p && Math.abs(s.x - p.x) < 350);
      if (threat && Math.random() < [0.1, 0.36, 0.55][l]) ai.block = 0.32;
      if (ai.wait <= 0 && !p.stun && !p.attack && ai.block <= 0 && p.y === 0) {
        const specialRange = {
          akshat: 1080,
          adwika: 286,
          shantanu: 490,
          saatvika: 535,
          raj: 1080,
          sharma: 540,
        }[p.fighter.id];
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
    p.down = Math.max(0, p.down - dt);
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
        let lunge = spec.ranged ? 0 : spec.step + spec.reach - reach;
        // Commit to the opponent's current location so they can dodge the landing.
        if (spec.splash) lunge = clamp(Math.abs(this.other(p).x - p.x) - 48, 0, spec.step);
        p.attack = { type, spec, reach, lunge, t: 0, fired: false, step: 0 };
        if (spec.beltEvery && ++p.lightCount % spec.beltEvery === 0) {
          p.attack.beltJab = true;
          p.attack.reach += 38;
        }
        if (type === 2) {
          p.cooldown = recharge;
          this.say(p, p.fighter.special, spec.splash ? spec.wind : 1.45);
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
      const start = spec.takeoff ?? spec.wind * (spec.feast ? 0.57 : 0.34);
      const u = clamp((a.t - start) / (spec.wind - start), 0, 1);
      if (spec.splash) {
        if (!a.step && u > 0) this.event('jump', p);
        p.y = 4 * 252 * u * (1 - u);
        if (a.step < 1 && u === 1) this.event('slam', p);
      }
      p.x += p.dir * a.lunge * (u - a.step);
      a.step = u;
      if (spec.feast && !a.ate && a.t >= 0.23) {
        a.ate = true;
        const healed = Math.min(7, maxHealth - p.hp);
        p.hp += healed;
        this.event('eat', p, healed);
      }
      if (a.t >= spec.duration) p.attack = null;
    }
    p.x += p.vx * dt;
    p.vx *= Math.exp(-5.4 * dt);
    if (!p.attack?.spec.splash && (p.y > 0 || p.vy > 0)) {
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
    let space = (a.grabbed || b.grabbed ? 57.5 : bodyRadius) * (a.scale + b.scale);
    for (const p of this.people) {
      const dive = p.attack;
      if (dive?.spec.splash && dive.step > 0.25) {
        // Let the diver overlap the target until she gets back to her feet.
        space = Math.min(space, 44 + Math.max(0, dive.t - dive.spec.wind) * 340);
      }
    }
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
    this.gain(p, damage * 0.85);
    this.gain(target, damage * 0.55);
    target.vx = p.dir * spec.force * (blocked ? 0.48 : 1);
    p.vx = -p.dir * (blocked ? 185 : 75);
    const impact = { damage, blocked, kind: type, spec, belt: spec.belt || a.beltJab };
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
      if (spec.splash || spec.knockdown) {
        target.y = target.vy = 0;
        target.down = spec.splash ? 0.42 : 0.31;
        target.stun = target.down + 0.11;
      }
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
        this.event(a.spec.book ? 'toss' : a.spec.bomb ? 'bomb' : 'shoot', p);
      } else if (a.spec.splash) {
        a.fired = true;
        if (Math.abs(p.x - q.x) <= a.reach && q.y < 90) contacts.push([p, q, a]);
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
      if (!phasing(q.attack) && Math.abs(q.x - s.x) < 73 * q.scale && q.y < 155) {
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
      p.recent = Math.max(p.hp, p.recent - 48 * dt);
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
    if (this.superMove) {
      if (this.superMove.tick(dt, cmd, this.event)) {
        this.superMove = null;
        this.constrain();
        if (this.people.some((p) => !p.hp)) this.finish();
      }
      return;
    }
    const queued = this.queue[0];
    if (queued && queued.until >= this.age) {
      if (queued.action === 'jump') cmd.jump = true;
      else if (queued.action === 'super') cmd.super = true;
      else cmd.attack = actions.indexOf(queued.action);
    }
    const ai = this.decide(dt);
    for (const p of this.people) {
      if ((p.side ? ai : cmd).super && p.charge === 100 && !p.stun && !p.y && !p.attack) {
        this.shots = [];
        this.queue = [];
        this.bot.counter = this.bot.retreat = this.bot.block = this.bot.move = 0;
        this.bot.wait = this.bot.next = 0.32;
        this.superMove = new SpecialMove(p, this.other(p), this.bot.level);
        this.event('superStart', p);
        return;
      }
    }
    this.time = Math.max(0, this.time - dt);
    for (const p of this.people) {
      this.gain(p, dt * 3);
      if (p.charge === 100) p.readyTime += dt;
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
function phasing(attack) {
  return attack?.spec.ghost && attack.step > 0 && attack.step < 1;
}
if (typeof module !== 'undefined') module.exports = { Battle, skills, maxHealth };
