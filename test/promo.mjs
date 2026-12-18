/* Делает финальные скриншоты для репозитория и обложку для хаба.
   node test/promo.mjs  (браузер запускается через test/run-tests.ps1) */
import { withPage, sleep } from './harness.mjs';

const problems = await withPage(async ({ page }) => {
  const ev = page.evaluate.bind(page);

  const reload = async () => {
    await page.send('Page.reload', { ignoreCache: true });
    await page.waitFor('document.readyState === "complete" && !!window.VatrushkaDebug && VatrushkaDebug.state().mode === "menu"', 15000);
    await sleep(450);
  };

  /** Ищет удачный кадр: 'trampoline' — трамплин на склоне, 'flight' — полёт, 'action' — обычный заезд. */
  const findFrame = (mode) => ev(`(() => {
    const D = VatrushkaDebug;
    const mode = ${JSON.stringify(mode)};
    D.start();
    D.simulate(4.5, true);
    for (let i = 0; i < 60 * 160; i++) {
      D.simulate(1 / 60, true);
      const s = D.state();
      if (s.mode !== 'play') return null;
      const vis = s.entities.filter(e => e.y > 20 && e.y < 640);
      const obs = vis.filter(e => e.kind === 'obstacle' && e.type !== 'hare');
      const rows = new Set(obs.map(e => e.rowGap)).size;
      const fl = vis.filter(e => e.kind === 'snowflake').length;
      const tr = s.entities.find(e => e.kind === 'power' && e.type === 'trampoline' && e.y > 220 && e.y < 520);
      let ok = false;
      if (mode === 'trampoline') ok = !!tr && obs.length >= 2 && fl >= 4;
      else if (mode === 'flight') ok = s.player.boostT > 0 && s.player.lift > 0.85 && obs.length >= 2 && rows >= 2 && fl >= 3 && obs.some(e => e.y > 360 && e.y < 660);
      else if (mode === 'flight2') ok = s.player.boostT > 0 && s.player.lift > 0.85 && obs.length >= 2 && fl >= 3;
      else if (mode === 'action') ok = s.player.boostT <= 0 && obs.length >= 3 && rows >= 2 && fl >= 5;
      if (ok) {
        D.freeze(true);
        document.getElementById('toast').classList.remove('show');
        D.render();
        return { t: Math.round(s.gameT * 100) / 100, obs: obs.length, rows, flakes: fl, score: s.score, boost: s.player.boostT, lift: s.player.lift, wallet: s.wallet };
      }
    }
    return null;
  })()`);

  const shotFrame = async (mode, file) => {
    let info = await findFrame(mode);
    if (!info && mode === 'flight') info = await findFrame('flight2');
    console.log(file, 'кадр:', JSON.stringify(info));
    await sleep(140);
    await page.screenshot(file);
    await ev('VatrushkaDebug.freeze(false); true');
    await sleep(80);
  };

  // ---------- Десктоп 1280x720 ----------
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await reload();

  // Прогресс для кадров: куплены «Мятная» и «Ягодка», выбрана «Ягодка»
  await ev(`(() => {
    const D = VatrushkaDebug;
    D.menu(); D.resetProgress(); D.setWallet(260); D.openShop();
    document.querySelector('#skin-grid .skin-card[data-skin="mint"] .skin-btn').click();
    document.querySelector('#skin-grid .skin-card[data-skin="berry"] .skin-btn').click();
    D.closeShop();
    return true;
  })()`);
  const warm = await ev('VatrushkaDebug.start(); VatrushkaDebug.simulate(80, true)');
  await ev('VatrushkaDebug.menu(); true');
  await sleep(700);
  console.log('warm:', JSON.stringify({ score: warm.score, wallet: warm.wallet, best: warm.best, skin: warm.skinId, owned: warm.owned }));
  await page.screenshot('menu.png');
  console.log('menu.png');

  await ev('VatrushkaDebug.openShop(); true');
  await sleep(450);
  await page.screenshot('skins.png');
  console.log('skins.png');
  await ev('VatrushkaDebug.closeShop(); true');
  await sleep(150);

  await shotFrame('action', 'gameplay.png');
  await shotFrame('trampoline', 'trampoline.png');
  await shotFrame('flight', 'flight.png');

  // ---------- Экран финала (с приличным счётом) ----------
  await ev(`(() => {
    const D = VatrushkaDebug;
    D.start(); D.simulate(110, true);
    D.clearEntities(); D.setShield(false); D.setInvuln(0); D.setHearts(1); D.setMagnet(0);
    const s = D.state();
    D.spawn('snowman', (s.player.x - s.view.bandX) / s.view.bandW, s.player.y);
    D.simulate(0.12, false);
    return true;
  })()`);
  await page.waitFor('!document.getElementById("over").classList.contains("hidden")', 5000);
  await sleep(600);
  await page.screenshot('gameover.png');
  console.log('gameover.png');

  // ---------- Телефон 390x844 ----------
  await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await reload();
  await page.screenshot('mobile-menu.png');
  console.log('mobile-menu.png');

  await ev('VatrushkaDebug.openShop(); true');
  await sleep(400);
  await page.screenshot('mobile-shop.png');
  console.log('mobile-shop.png');
  await ev('VatrushkaDebug.closeShop(); true');
  await sleep(150);

  await shotFrame('trampoline', 'mobile-gameplay.png');

  // ---------- Телефон лёжа 844x390 ----------
  await page.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
  await reload();
  await page.screenshot('mobile-landscape-menu.png');
  console.log('mobile-landscape-menu.png');
  await shotFrame('trampoline', 'mobile-landscape-play.png');
}, { debugPort: Number(process.env.CDP_PORT) || 9334 });

if (problems.length) {
  console.error('ОШИБКИ В КОНСОЛИ: ' + problems.join(' | '));
  process.exitCode = 1;
}
