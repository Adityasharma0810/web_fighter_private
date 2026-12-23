const test = require('node:test');
const assert = require('node:assert/strict');
const { Battle, skills, maxHealth } = require('../battle');
const fighters = require('../fighters');
function sparring(i, gap = 190, guard = false) {
  const m = new Battle(fighters[i], fighters[(i + 1) % fighters.length], 0);
  m.intro = 0;
  m.people[1].x = m.people[0].x + gap;
  m.decide = () => ({ guard });
  return m;
}
function step(m, count, command = {}) {
  for (let i = 0; i < count; i++) m.tick(1 / 120, { ...command });
}
fighters.forEach((f, i) => {
  ['light', 'heavy', 'special'].forEach((action, index) => {
    test(f.name + ' • ' + f.moves[index] + ' deals damage once', () => {
      const m = sparring(i);
      m.input(action);
      // Include the move's full recovery time and the impact freeze.
      step(m, Math.ceil((skills[f.id][index].duration + 0.2) * 120));
      assert.equal(m.people[1].hp, maxHealth - skills[f.id][index].damage);
      assert.equal(m.people[0].attack, null);
    });
  });
});
test('A skill must recharge before a second use', () => {
  const m = sparring(0, 650);
  m.input('special');
  step(m, 145);
  assert.equal(m.people[1].hp, maxHealth - 19);
  m.input('special');
  step(m, 180);
  assert.equal(m.people[1].hp, maxHealth - 19);
  step(m, 420);
  m.input('special');
  step(m, 200);
  assert.equal(m.people[1].hp, maxHealth - 38);
});

test('Sharma throws Inshallah + Bom at long range and uses the belt for heavy swings', () => {
  const m = sparring(5, 820);
  const [p, q] = m.people;
  const hits = [];
  m.event = (type, target, data) => {
    if (type === 'impact') hits.push([data.kind, data.belt, data.spec.bomb]);
  };
  m.input('light');
  step(m, 160);
  assert.equal(q.hp, maxHealth - 11);
  assert.equal(p.attack, null);
  q.x = p.x + 270;
  m.input('heavy');
  step(m, 106);
  assert.equal(q.hp, maxHealth - 11 - 15);
  assert.deepEqual(hits, [
    [0, undefined, true],
    [1, true, undefined],
  ]);
});

test('Sharma Ego Launcher knocks the opponent into the air without ghost trails', () => {
  const m = sparring(5, 190);
  const [p, q] = m.people;
  let launchVelocity = 0;
  m.event = (type, target, data) => {
    if (type === 'impact' && data.spec.launch) launchVelocity = target.vy;
  };
  m.input('special');
  step(m, 110);
  assert.equal(q.hp, maxHealth - 21);
  assert.equal(launchVelocity, 520);
  assert.equal(p.attack, null);
});

test('Hot Seat seats every opponent and only damages on ignition, from either side', () => {
  for (const side of [0, 1]) {
    for (const rival of fighters.filter((f) => f.id !== 'sharma')) {
      const hits = [];
      const cues = [];
      const sharma = fighters.find((f) => f.id === 'sharma');
      const m = new Battle(side ? rival : sharma, side ? sharma : rival, 1, (type, target) => {
        if (type === 'superHit') hits.push(target.hp);
        if (['lasso', 'pour', 'fart'].includes(type)) cues.push(type);
      });
      const p = m.people[side],
        q = m.other(p);
      m.intro = 0;
      p.charge = 100;
      q.y = 98;
      m.decide = () => ({ super: !!side });
      if (!side) m.input('super');
      step(m, 125);
      const move = m.superMove;
      assert.equal(move.id, 'sharma');
      assert.equal(q.y, 0);
      const seat = q.x;
      step(m, 258, { axis: 1, guard: true, jump: true });
      assert.equal(q.x, seat);
      assert.equal(p.charge, 0);
      assert.deepEqual(cues, ['lasso', 'pour', 'fart']);
      assert.deepEqual(hits, []);
      step(m, 18);
      assert.deepEqual(hits, [182]);
      assert.equal(m.time, 60);
      step(m, 176);
      assert.deepEqual(hits, [182, 164, 146, 100]);
      assert.equal(m.superMove, null);
      assert.ok(m.time < 60 && p.charge < 1);
      assert.ok((q.x - seat) * p.dir > 0 && q.down > 0);
    }
  }
});

test('Hot Seat can only knock out a low-health rival on the final hit', () => {
  const m = sparring(5);
  const [p, q] = m.people;
  p.charge = 100;
  q.hp = 10;
  m.input('super');
  step(m, 484);
  assert.equal(q.hp, 1);
  assert.equal(m.ended, 0);
  step(m, 100);
  assert.equal(q.hp, 0);
  assert.equal(m.winner, p);
});
test('A well timed jump clears the flying kiss', () => {
  const m = sparring(0, 650);
  m.input('special');
  step(m, 49);
  m.decide = () => ({ jump: true });
  step(m, 150);
  assert.equal(m.people[1].hp, maxHealth);
});
test('Blocking reduces a hit, but Adwika can grab through a block', () => {
  const m = sparring(1, 180, true);
  m.input('light');
  step(m, 80);
  assert.equal(m.people[1].hp, maxHealth - 1);
  m.input('special');
  step(m, 32);
  assert.equal(m.people[1].hp, maxHealth - 24);
  assert.ok(m.people[1].grabbed > 0);
  step(m, 130);
  assert.equal(m.people[1].grabbed, 0);
});
test('Shantanu heals seven, capped at full health', () => {
  for (const start of [67, maxHealth - 1]) {
    const m = sparring(2);
    m.people[0].hp = start;
    m.input('special');
    step(m, 64);
    assert.equal(m.people[0].hp, Math.min(maxHealth, start + 7));
  }
});
test('Timer resolves ties and the player with the most life', () => {
  for (const [hp, side] of [
    [maxHealth, null],
    [90, 1],
  ]) {
    const m = sparring(1);
    m.people[0].hp = hp;
    step(m, 60 * 120 + 2);
    assert.ok(m.ended);
    assert.equal(m.winner?.side ?? null, side);
  }
});
test('KO, no further damage and no duplicate finish events', () => {
  const m = sparring(1);
  let count = 0;
  m.event = (type) => {
    if (type === 'finish') count++;
  };
  m.people[1].hp = 1;
  m.input('light');
  step(m, 120);
  assert.equal(m.people[1].hp, 0);
  assert.equal(m.winner.side, 0);
  assert.equal(count, 1);
});
test('Sumo Splash jumps, then knocks down a grounded rival once at impact', () => {
  const m = sparring(3, 425);
  const [p, target] = m.people;
  const events = [];
  m.event = (type) => events.push(type);
  m.input('special');
  step(m, 62);
  assert.equal(p.say, 'I will jump on you!');
  assert.ok(p.y > 240);
  assert.equal(target.hp, maxHealth);
  step(m, 46);
  assert.equal(p.y, 0);
  assert.equal(target.hp, maxHealth - 25);
  assert.ok(target.down > 0);
  assert.ok(Math.abs(target.x - p.x) < 65);
  step(m, 100);
  assert.equal(target.down, 0);
  assert.equal(target.hp, maxHealth - 25);
  assert.equal(events.filter((event) => event === 'slam').length, 1);
});
test('Sumo Splash can be dodged or blocked', () => {
  for (const [action, hp] of [
    ['jump', maxHealth],
    ['retreat', maxHealth],
    ['guard', maxHealth - 4],
  ]) {
    const m = sparring(3, 380);
    m.decide = () => ({
      jump: action === 'jump' && m.age > 0.45,
      guard: action === 'guard',
      axis: action === 'retreat' ? 1 : 0,
    });
    m.input('special');
    step(m, 185);
    assert.equal(m.people[1].hp, hp, action);
    assert.equal(m.people[1].down, 0);
  }
});
test('Bot reaches the opponent in every matchup on every difficulty', () => {
  for (const f of fighters)
    for (const b of fighters)
      if (f !== b)
        for (const l of [0, 1, 2]) {
          const m = new Battle(f, b, l);
          step(m, 120 * 45);
          assert.equal(m.winner?.side, 1);
          assert.equal(m.people[0].hp, 0);
        }
});

test('Everyone starts at 200 HP and earns Special from fighting and time', () => {
  for (let i = 0; i < fighters.length; i++) {
    const m = sparring(i);
    const [p, target] = m.people;
    for (const f of m.people) {
      assert.equal(f.hp, 200);
      assert.equal(f.charge, 0);
    }
    m.input('super');
    step(m, 20);
    assert.equal(m.superMove, null);
    assert.ok(p.charge > 0);
    m.input('light');
    step(m, 60);
    assert.ok(p.charge > target.charge && target.charge > 2);
    step(m, 120 * 35);
    assert.deepEqual(
      m.people.map((f) => f.charge),
      [100, 100],
    );
  }
});

test('Special spends one full bar, suspends combat and resumes after the last hit', () => {
  for (const [i, hits, damage] of [
    [1, 7, 90],
    [2, 5, 95],
    [4, 4, 98],
  ]) {
    const m = sparring(i, 700);
    const [p, target] = m.people;
    const events = [];
    m.event = (name) => events.push(name);
    p.charge = 100;
    p.cooldown = 3;
    target.charge = 80;
    m.input('super');
    step(m, 120);
    assert.equal(p.charge, 0);
    assert.equal(target.charge, 80);
    assert.equal(m.time, 60);
    assert.ok(target.hp < maxHealth);
    m.input('super');
    m.input('heavy');
    step(m, 252);
    assert.equal(m.superMove, null);
    assert.equal(p.attack, null);
    assert.equal(target.hp, maxHealth - damage);
    assert.ok(m.time < 60);
    assert.equal(events.filter((x) => x === 'superStart').length, 1);
    assert.equal(events.filter((x) => x === 'superHit').length, hits);
  }
});

test('Sword Storm knocks out on the last sword, or chips a timely block', () => {
  for (const guard of [false, true]) {
    const m = new Battle(fighters[3], fighters[0], 1);
    m.intro = 0;
    const [target, bot] = m.people;
    bot.charge = 100;
    bot.readyTime = 2;
    m.bot.next = 0;
    step(m, 110);
    assert.equal(m.superMove.p, bot);
    step(m, 130, { guard });
    assert.equal(m.superMove.hits, 4);
    assert.ok(target.hp > 0 && !m.ended);
    step(m, 102, { guard });
    assert.equal(m.superMove, null);
    assert.equal(target.hp, guard ? maxHealth - 24 : 0);
    assert.equal(m.winner, guard ? null : bot);
  }
});

test('Hardcover Slam knocks down an unguarded opponent and is blockable', () => {
  for (const guard of [false, true]) {
    const m = sparring(4, 260, guard);
    m.input('heavy');
    step(m, 42);
    assert.equal(m.people[1].down > 0, !guard);
    assert.equal(m.people[1].hp, maxHealth - (guard ? 2 : 16));
    step(m, 96);
    assert.equal(m.people[1].down, 0);
  }
});

test('Raj throws a single hardback across the arena and it can be jumped', () => {
  for (const jump of [false, true]) {
    const m = sparring(4, 670);
    m.input('special');
    step(m, 55);
    assert.equal(m.shots.length, 1);
    assert.ok(m.shots[0].attack.spec.book);
    m.decide = () => ({ jump });
    step(m, 165);
    assert.equal(m.people[1].hp, maxHealth - (jump ? 0 : 20));
    assert.equal(m.shots.length, 0);
  }
});

test('Swat Team lands three separate book hits before the swatter and can KO from either side', () => {
  for (const side of [0, 1]) {
    const hits = [];
    const m = new Battle(fighters[side ? 1 : 4], fighters[side ? 4 : 1], 1, (type, target) => {
      if (type === 'superHit') hits.push(target.hp);
    });
    m.intro = 0;
    m.people[side].charge = 100;
    m.people[1 - side].hp = 98;
    m.decide = () => ({ super: !!side });
    if (!side) m.input('super');
    step(m, 120 * 2);
    assert.deepEqual(hits, [84, 70, 56]);
    assert.equal(m.winner, null);
    step(m, 135);
    assert.deepEqual(hits, [84, 70, 56, 0]);
    assert.equal(m.winner.side, side);
  }
});

test('Sumo Sling pins the rival, adjusts the landing and resolves once', () => {
  for (const [axis, frames, damage] of [
    [0, 0, 80],
    [1, 33, 110],
    [-1, 120, 0],
    [1, 120, 0],
  ]) {
    const m = sparring(3, 280);
    const [p, target] = m.people;
    p.charge = 100;
    m.input('super');
    step(m, 60);
    assert.ok(m.superMove.aiming);
    const frozen = target.x;
    m.decide = () => ({ attack: 1, axis: -1 });
    step(m, frames, { axis });
    assert.equal(target.x, frozen);
    assert.equal(target.attack, null);
    assert.equal(m.superMove.damage, damage);
    const end = m.superMove.trajectory(1);
    m.input('super');
    step(m, 54);
    assert.ok(p.y > 150);
    assert.equal(target.hp, maxHealth);
    step(m, 53);
    assert.equal(p.x, end.x);
    assert.equal(target.hp, maxHealth - damage);
    step(m, 60);
    assert.equal(m.time, 60);
    assert.ok(p.x < target.x);
    step(m, 8);
    assert.equal(m.superMove, null);
    assert.ok(m.time < 60 && p.charge < 1);
    assert.equal(target.hp, maxHealth - damage);
  }
});

test('Human and bot slingshots both auto-launch and unlock the round', () => {
  for (const side of [0, 1]) {
    const m = new Battle(fighters[side ? 1 : 3], fighters[side ? 3 : 1], 2);
    m.intro = 0;
    m.people[side].charge = 100;
    m.decide = () => ({ super: !!side });
    if (!side) m.input('super');
    step(m, 120 * 3.25);
    if (!side) assert.ok(m.superMove.aiming);
    else assert.equal(m.superMove, null);
    step(m, 120 * 4);
    assert.equal(m.superMove, null);
    assert.ok(m.people[1 - side].hp < maxHealth);
    assert.ok(m.people[0].x < m.people[1].x);
  }
});
