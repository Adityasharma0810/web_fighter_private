const { chromium } = require('playwright-core');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');
const options = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };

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
      assert.equal(await page.locator('.card').count(), 3);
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
      assert.ok(await page.evaluate(() => match.people.every((p) => p.hp === 100)));
      await hit('#pause');
      await hit('[data-go="exit"]');
      await page.waitForSelector('#select');
      assert.equal(await page.evaluate(() => match), null);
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
