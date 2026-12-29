import { chromium } from '../node_modules/.bgm/node_modules/playwright-core/index.mjs';
import assert from 'node:assert/strict';
const base = 'http://127.0.0.1:4371';
const executablePath = process.env.CHROME_PATH;
for (const allow of [false, true]) {
  const b = await chromium.launch({
    executablePath,
    args: [
      '--autoplay-policy=' + (allow ? 'no-user-gesture-required' : 'document-user-activation-required'),
    ],
  });
  try {
    const c = await b.newContext({
      viewport: { width: allow ? 1366 : 360, height: 740 },
      reducedMotion: 'reduce',
    });
    const p = await c.newPage();
    p.setDefaultTimeout(5000);
    p.on('pageerror', (e) => console.log('ERROR', e.message));
    const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('rockyou-music::v2')));
    const wait = (expr) => p.waitForFunction(expr);
    const playing = () =>
      wait(
        "document.querySelector('[data-music-player]').dataset.status==='playing' && document.querySelector('[data-music-player] audio').currentTime>0.2 && !document.querySelector('[data-music-player] audio').paused",
      );
    const click = (sel) => p.locator(sel).first().click();
    await p.goto(base + (allow ? '/' : '/home/moon/'));
    await p.waitForTimeout(800);
    const total = await p.locator('.music-player [data-id]').count();
    assert(total >= 2);
    if (!allow) {
      await wait("document.querySelector('[data-status=prompt]')");
      const before = await state();
      assert.equal(before.queue.played.length, 0);
      await p.screenshot({
        path: 'node_modules/.bgm/prompt.png',
        clip: { x: 0, y: 0, width: 360, height: 135 },
      });
      await click('.music-fab');
      await playing();
      assert.equal((await state()).id, before.id);
      await p.screenshot({ path: 'node_modules/.bgm/mobile.png' });
      await p.keyboard.press('Escape');
      assert(await p.locator('#music-controls').isHidden());
      console.log('PASS blocked');
      continue;
    }
    await playing();
    await p.waitForFunction("document.querySelector('[data-music-player] audio').volume>.4");
    await p.evaluate(() => (window.music = document.querySelector('[data-music-player] audio')));
    const cross = async (url) => {
      await p.waitForURL('**/' + url + '/**');
      await p.waitForTimeout(450);
      console.log(
        p.url(),
        await p.evaluate(() => [
          window.music === document.querySelector('[data-music-player] audio'),
          window.music?.currentTime,
          window.music?.paused,
        ]),
      );
      assert(
        await p.evaluate(
          () => window.music === document.querySelector('[data-music-player] audio') && !music.paused,
        ),
      );
    };
    await p.selectOption('.scenes', '/welcome/moon/');
    await cross('welcome/moon');
    await click('.enter');
    await cross('home/moon');
    await click('a[href="/articles/moon/"]');
    await cross('articles/moon');
    await p.selectOption('.scenes', '/articles/dusk/');
    await cross('articles/dusk');
    await click('.music-fab');
    await p.screenshot({
      path: 'node_modules/.bgm/desktop.png',
      clip: { x: 880, y: 0, width: 486, height: 630 },
    });
    for (let i = 1; i < total; i++) {
      await click('.music-player .next');
      await playing();
      assert.equal((await state()).queue.played.length, i + 1);
    }
    console.log('PASS full playlist');
    const full = await state();
    await click('.music-player .prev');
    await playing();
    assert.equal((await state()).id, full.queue.history.at(-2));
    await click('[data-id="' + full.id + '"]');
    await playing();
    assert.equal((await state()).queue.played.length, total);
    const last = await state();
    await p.evaluate(() => (music.currentTime = music.duration - 0.15));
    await wait("JSON.parse(localStorage['rockyou-music::v2']).queue.played.length===1");
    assert.notEqual((await state()).id, last.id);
    await playing();
    await p.evaluate(() => (music.currentTime = 32));
    await p.waitForTimeout(250);
    await p.reload();
    await playing();
    assert.deepEqual((await state()).queue.played.length, 1);
    assert(
      await p.evaluate(() => document.querySelector('[data-music-player] audio').currentTime >= 31),
    );
    await p.evaluate(async () => {
      for (const tag of ['audio', 'video']) {
        const a = document.createElement(tag);
        a.dataset.work = '';
        a.src = '/audio/cloud-valley/home.mp3';
        document.body.append(a);
        await a.play();
      }
    });
    await p.waitForTimeout(350);
    const paused = () => p.evaluate(() => document.querySelector('[data-music-player] audio').paused);
    assert(await paused());
    await p.evaluate(() => document.querySelector('[data-work]').pause());
    await p.waitForTimeout(300);
    assert(await paused());
    await p.evaluate(() => (document.querySelector('video[data-work]').muted = true));
    await playing();
    await p.evaluate(() => (document.querySelector('video[data-work]').muted = false));
    await p.waitForTimeout(300);
    await click('.music-fab');
    await click('.music-player .toggle');
    await p.evaluate(() => document.querySelector('video[data-work]').pause());
    await p.waitForTimeout(300);
    assert(await paused());
    console.log('PASS mutual exclusion');
    await click('.music-player .mute');
    await p.locator('.music-player input').fill('0.25');
    const s = await state();
    await p.close();
    const p2 = await c.newPage();
    await p2.goto(base + '/handcraft/moon/');
    await p2.waitForTimeout(500);
    assert(
      await p2.evaluate(() => {
        const a = document.querySelector('[data-music-player] audio');
        return a.paused && a.muted && document.querySelector('.music-player input').value === '0.25';
      }),
    );
    console.log('PASS reopen', s.enabled, s.muted, s.volume);
    await p2.locator('.music-fab').click();
    await c.setOffline(true);
    await p2.locator('.music-player .next').click();
    await p2.waitForTimeout(600);
    assert.equal(await p2.locator('.music-player .toggle').innerText(), '重试播放');
    await c.setOffline(false);
    await p2.waitForFunction(
      "document.querySelector('[data-music-player] audio').currentTime>.3",
      null,
      { timeout: 5000 },
    );
    console.log('PASS online');
  } finally {
    await b.close();
  }
}

const b = await chromium.launch({
  executablePath: executablePath,
  args: ['--autoplay-policy=no-user-gesture-required'],
});
try {
  for (const kind of ['failure', 'storage', 'legacy']) {
    const p = await b.newPage({ viewport: { width: 320, height: 640 } });
    p.setDefaultTimeout(6000);
    p.on('pageerror', (e) => console.log('ERROR', e.message));
    let count = 0;
    if (kind === 'failure')
      await p.route('**/bgm/**', (r) => {
        count++;
        return r.abort();
      });
    if (kind === 'storage')
      await p.addInitScript(() =>
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw Error('disabled');
          },
        }),
      );
    if (kind === 'legacy')
      await p.addInitScript(() => {
        localStorage['rockyou-music::enabled'] = '0';
        localStorage['rockyou-music::volume'] = '0.35';
      });
    await p.goto(base + '/music/moon/');
    await p.waitForTimeout(900);
    const audio = p.locator('.music-player audio');
    console.log(
      kind,
      count,
      await audio.evaluate((a) => [a.paused, a.currentTime, a.volume]),
      await p.locator('.music-player .toggle').textContent(),
    );
    if (kind === 'failure') {
      assert.equal(count, await p.locator('.music-player [data-id]').count());
      await p.unroute('**/bgm/**');
      await p.locator('.music-fab').click();
      await p.waitForTimeout(600);
      assert(await audio.evaluate((a) => !a.paused && a.currentTime > 0));
    }
    if (kind === 'legacy') {
      assert(await audio.evaluate((a) => a.paused));
      assert.equal(await p.locator('.music-player input').inputValue(), '0.35');
      const fab = await p.locator('.music-fab').boundingBox();
      assert(fab.x + fab.width <= (await p.locator('.theme-switch').boundingBox()).x);
      await p.screenshot({
        path: 'node_modules/.bgm/tiny.png',
        clip: { x: 0, y: 0, width: 320, height: 110 },
      });
    }
    if (kind === 'storage') {
      assert(await audio.evaluate((a) => !a.paused));
      await p.locator('.music-fab').click();
      await p.locator('.music-player .next').click();
      await p.waitForTimeout(500);
      assert(await audio.evaluate((a) => !a.paused));
    }
    await p.close();
  }
} finally {
  await b.close();
}
