const { chromium } = require('playwright-core');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');
const options = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };

async function checkFighterHeights(page) {
  // Only the portable page embeds same-origin art. Chrome disallows reading
  // canvas pixels after drawing separate files from a file:// URL.
  const heights = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 420;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    function measure(id, pose) {
      ctx.resetTransform();
      ctx.clearRect(0, 0, 420, 420);
      ctx.translate(210, 390);
      Renderer.prototype.sprite.call({ ctx }, { fighter: { id } }, pose);
      const pixels = ctx.getImageData(0, 0, 420, 420).data;
      let top = 420,
        bottom = 0;
      for (let j = 3; j < pixels.length; j += 4) {
        if (pixels[j] < 128) continue;
        const row = Math.floor(j / (420 * 4));
        top = Math.min(top, row);
        bottom = Math.max(bottom, row);
      }
      return bottom - top + 1;
    }
    return [0, 15].map((pose) => [measure('raj', pose), measure('sharma', pose)]);
  });
  for (const [raj, sharma] of heights) {
    assert.ok(raj > 300 && raj < 320 && Math.abs(sharma - raj) <= 1, JSON.stringify(heights));
  }
}

(async () => {
  const browser = await chromium.launch(options);
  try {
    const errors = [];
    for (const [width, height, touch, file] of [
      [1366, 768, false, 'index.html'],
      [390, 844, true, 'Brawl-Buds.html'],
    ]) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, offline: true });
      page.setDefaultTimeout(6500);
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      const hit = (selector) => (touch ? page.tap(selector) : page.click(selector));
      await page.goto(pathToFileURL(resolve(file)).href);
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.locator('.card').count(), 6);
      assert.equal(await page.locator('.dots i').count(), 6);
      await hit('#rival button:first-child');
      assert.equal(await page.evaluate(() => fighters[opponent].name), 'Sharma');
      await hit('#rival button:first-child');
      assert.equal(await page.evaluate(() => fighters[opponent].name), 'Raj');
      await hit('#rival button:last-child');
      await hit('#rival button:last-child');
      await page.keyboard.press('ArrowLeft');
      assert.equal(await page.evaluate(() => fighters[player].name), 'Sharma');
      await hit('nav .controls');
      assert.match(await page.textContent('.move-list'), /Belt Attack.*Ego Launcher.*Hot Seat/);
      await hit('#panel .primary');
      await page.keyboard.press('ArrowLeft');
      assert.equal(await page.evaluate(() => fighters[player].name), 'Raj');
      await hit('nav .controls');
      assert.match(await page.textContent('.move-list'), /Book Toss.*Swat Team/);
      await hit('#panel .primary');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(320);
      assert.ok(await page.evaluate(() => [...document.images].every((img) => img.naturalWidth > 0)));
      await hit('nav .audio');
      assert.ok(await page.evaluate(() => sound.muted));
      await hit('nav .audio');
      await hit('nav .controls');
      await hit('#panel .primary');
      await hit('#level button:first-child');
      assert.equal(await page.innerText('#level strong'), 'EASY');
      if (touch) {
        await page.touchscreen.tap(372, 368);
        await page.waitForTimeout(310);
      } else {
        await page.keyboard.press('ArrowRight');
      }
      assert.equal(await page.evaluate(() => player), 1);
      await hit('#rival button:last-child');
      assert.equal(await page.evaluate(() => opponent), 0);
      if (touch) await hit('#fight');
      else {
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Enter');
      }
      await page.waitForSelector('#arena');
      if (file === 'Brawl-Buds.html') await checkFighterHeights(page);
      assert.equal(await page.evaluate(() => match.people[1].say), 'Game is game.');
      await page.waitForFunction(() => match && match.intro === 0);
      if (touch) await hit('[data-action="special"]');
      else await page.keyboard.press('l');
      await page.waitForFunction(() => match.people[0].cooldown > 0);
      if (touch) await hit('#pause');
      else await page.keyboard.press('Escape');
      await page.waitForSelector('[data-go="resume"]');
      const left = await page.evaluate(() => match.time);
      await page.waitForTimeout(130);
      assert.equal(await page.evaluate(() => match.time), left);
      await hit('[data-go="controls"]');
      await hit('[data-go="back"]');
      await hit('[data-go="resume"]');
      // Put the bot within striking distance at one HP and finish using the real input path.
      await page.evaluate(() => {
        match.people[0].attack = null;
        match.people[1].x = match.people[0].x + 166;
        match.people[1].hp = 1;
        match.bot.next = 3;
      });
      if (touch) await hit('[data-action="light"]');
      else await page.keyboard.press('j');
      await page.waitForSelector('[data-go="retry"]');
      assert.equal(await page.evaluate(() => match.winner.side), 0);
      await hit('[data-go="retry"]');
      await page.waitForFunction(() => match && match.intro > 0 && !paused);
      assert.ok(await page.evaluate(() => match.people.every((p) => p.hp === maxHealth && p.charge === 0)));
      await hit('#pause');
      await hit('[data-go="exit"]');
      await page.waitForSelector('#select');
      assert.equal(await page.evaluate(() => match), null);
      if (touch) {
        // From Adwika, tap the neighboring cards twice to reach Saatvika.
        for (let i = 0; i < 2; i++) {
          await page.waitForTimeout(340);
          await page.touchscreen.tap(372, 368);
        }
      } else await hit('[data-id="saatvika"]');
      await hit('#fight');
      await page.waitForSelector('#arena');
      assert.equal(await page.evaluate(() => match.people[0].say), 'I kill you!');
      // Give the special a stationary target in range so a random counter can't cancel it.
      await page.evaluate(() => {
        match.bot.next = 3;
        match.people[1].x = match.people[0].x + 405;
      });
      await page.waitForFunction(() => match.intro === 0);
      if (touch) await hit('[data-action="special"]');
      else await page.keyboard.press('l');
      await page.waitForFunction(() => match.people[0].y > 160);
      assert.equal(await page.evaluate(() => match.people[0].say), 'I will jump on you!');
      await page.waitForFunction(() => match.people[0].y === 0 && renderer.rings.length > 0);
      assert.equal(await page.evaluate(() => match.people[1].hp), 175);
      await page.waitForFunction(() => !match.people[0].attack);
      await page.evaluate(() => {
        match.bot.next = 8;
        match.people[0].charge = 100;
      });
      const special = () => (touch ? hit('[data-action="super"]') : page.keyboard.press('u'));
      await page.waitForSelector('.health.ready');
      await special();
      await page.waitForFunction(() => match.superMove?.aiming);
      assert.equal(await page.innerText('#cinematic strong'), 'SUMO SLING');
      const frozenTime = await page.evaluate(() => match.time);
      await hit('#pause');
      const remaining = await page.evaluate(() => match.superMove.aimTime);
      await page.waitForTimeout(140);
      assert.equal(await page.evaluate(() => match.superMove.aimTime), remaining);
      await hit('[data-go="resume"]');
      if (touch) {
        assert.equal(await page.innerText('[data-action="super"]'), 'LAUNCH');
        await hit('[data-action="right"]');
        await special();
      } else {
        await page.keyboard.down('d');
        await page.waitForFunction(() => match.superMove?.damage === 110);
        await page.keyboard.up('d');
        await special();
      }
      await page.waitForFunction(() => match.superMove?.flight > 0);
      assert.equal(await page.evaluate(() => match.time), frozenTime);
      await page.waitForFunction(() => !match.superMove);
      assert.ok(
        await page.evaluate(() => match.people[0].charge < 1 && [65, 95].includes(match.people[1].hp)),
      );
      // Exercise the rest of the cinematics with the same keyboard and touch bindings.
      for (const index of [1, 2, 4, 5, 0]) {
        await page.evaluate(async (index) => {
          choose(index, false);
          await start(3);
          match.intro = 0;
          match.people[0].charge = 100;
          match.bot.next = 6;
        }, index);
        if (index === 4) {
          assert.equal(await page.evaluate(() => match.people[0].say), 'Your shadow got here first.');
          if (touch) await hit('[data-action="special"]');
          else await page.keyboard.press('l');
          await page.waitForFunction(() => match.shots.some((s) => s.attack.spec.book));
          await page.waitForFunction(() => match.people[1].hp === maxHealth - 20);
        }
        await special();
        if (index === 5) {
          await page.waitForFunction(() => match.superMove?.t >= 0.6);
          assert.equal(await page.innerText('#cinematic strong'), 'HOT SEAT');
          await page.waitForFunction(() => match.superMove?.t >= 2.1);
          assert.ok(
            await page.evaluate(
              () =>
                [hotSeatSharma, hotSeatTargets, hotSeatJet].every((img) => img.naturalWidth > 0) &&
                match.superMove.hits === 0,
            ),
          );
        }
        await page.waitForFunction(() => match.superMove?.hits > 0);
        if (index === 4) {
          const line = await page.evaluate(() => match.superMove.line);
          assert.ok(line);
          assert.equal(await page.textContent('#cinematic span'), '“' + line + '”');
        }
        await page.waitForFunction(() => !match.superMove);
        const hp = await page.evaluate(() => match.people[1].hp);
        if (index === 0) assert.ok(hp === 0 || hp === 176);
        else assert.equal(hp, { 1: 110, 2: 105, 4: 82, 5: 100 }[index]);
      }
      console.log('Passed offline:', file, width + 'x' + height, touch ? 'touch' : 'keyboard');
      await page.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
