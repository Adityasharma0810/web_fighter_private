const test = require('node:test');
const assert = require('node:assert/strict');
const { Battle, skills } = require('../battle');
const fighters = require('../fighters');
function sparring(i, gap = 190, guard = false) {
  const m = new Battle(fighters[i], fighters[(i + 1) % 3], 0);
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
      step(m, 150);
      assert.equal(m.people[1].hp, 100 - skills[f.id][index].damage);
      assert.equal(m.people[0].attack, null);
    });
  });
});
test('A special must recharge before a second use', () => {
  const m = sparring(0, 650);
  m.input('special');
  step(m, 145);
  assert.equal(m.people[1].hp, 81);
  m.input('special');
  step(m, 180);
  assert.equal(m.people[1].hp, 81);
  step(m, 420);
  m.input('special');
  step(m, 200);
  assert.equal(m.people[1].hp, 62);
});
test('A well timed jump clears the flying kiss', () => {
  const m = sparring(0, 650);
  m.input('special');
  step(m, 49);
  m.decide = () => ({ jump: true });
  step(m, 150);
  assert.equal(m.people[1].hp, 100);
});
test('Blocking reduces a hit, but Adwika can grab through a block', () => {
  const m = sparring(1, 180, true);
  m.input('light');
  step(m, 80);
  assert.equal(m.people[1].hp, 99);
  m.input('special');
  step(m, 32);
  assert.equal(m.people[1].hp, 76);
  assert.ok(m.people[1].grabbed > 0);
  step(m, 130);
  assert.equal(m.people[1].grabbed, 0);
});
test('Shantanu heals seven, capped at full health', () => {
  for (const start of [67, 99]) {
    const m = sparring(2);
    m.people[0].hp = start;
    m.input('special');
    step(m, 64);
    assert.equal(m.people[0].hp, Math.min(100, start + 7));
  }
});
test('Timer resolves ties and the player with the most life', () => {
  for (const [hp, side] of [
    [100, null],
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
test('Bot reaches the opponent in all 18 matchups', () => {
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
