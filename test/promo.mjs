/* Делает финальные скриншоты для репозитория и обложку для хаба.
   node test/promo.mjs  (браузер запускается через test/run-tests.ps1) */
import { withPage, sleep } from './harness.mjs';

const problems = await withPage(async ({ page }) => {
  const ev = page.evaluate.bind(page);

  const reload = async () => {
    await page.send('Page.reload', { ignoreCache: true });
    await page.waitFor('document.readyState === "complete" && !!window.VatrushkaDebug && VatrushkaDebug.state().mode === "menu"', 15000);
    await sleep(500);
  };

  /** Ищет удачный кадр: несколько препятствий, снежинки, бонус на экране. */
  const findShot = async (opts = {}) => ev(`(() => {
    const D = VatrushkaDebug;
    const want = ${JSON.stringify(opts)};
    D.start();
    D.simulate(want.warmup || 30, true);
    for (let i = 0; i < 60 * 120; i++) {
      D.simulate(1 / 60, true);
      const s = D.state();
      if (s.mode !== 'play') return null;
      const vis = s.entities.filter(e => e.y > 20 && e.y < 600);
      const obs = vis.filter(e => e.kind === 'obstacle' && e.type !== 'hare');
      const obsRows = new Set(obs.map(e => e.rowGap)).size;
      const fl = vis.filter(e => e.kind === 'snowflake').length;
      const pw = vis.filter(e => e.kind === 'power').length;
      const hare = vis.filter(e => e.kind === 'obstacle' && e.type === 'hare').length;
      const rowsAbove = s.entities.filter(e => e.kind === 'obstacle' && e.type !== 'hare' && e.y > 20 && e.y < s.player.y - 100).length;
      if (obs.length >= 2 && obsRows >= 1 && fl >= 4 && rowsAbove >= 2 && (want.power ? (pw >= 1 && s.player.shield) : true) && (want.hare ? hare >= 1 : true)) {
        D.render();
        window.__shotInfo = { t: s.gameT, obstacles: obs.length, snowflakes: fl, powerups: pw, shield: s.player.shield, magnet: s.player.magnet, score: s.score, speed: s.speed };
        return window.__shotInfo;
      }
    }
    return null;
  })()`);

  // ---------- Десктоп 1280x720 ----------
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  // чистим рекорд для красивого меню
  await reload();
  await ev('try { localStorage.clear(); } catch (e) {} true');
  await reload();
  await page.screenshot('menu.png');
  console.log('menu.png');

  await ev('window.__shotInfo = null; true');
  let info = null;
  for (let attempt = 0; attempt < 3 && !info; attempt++) {
    info = await findShot({ warmup: 28 + attempt * 9, power: true });
  }
  if (!info) info = await findShot({ warmup: 34, power: false });
  console.log('gameplay frame:', JSON.stringify(info));
  await ev(`(() => { const D = VatrushkaDebug; D.freeze(true); const t = document.getElementById('toast'); t.classList.remove('show'); D.render(); return true; })()`);
  await sleep(120);
  await page.screenshot('gameplay.png');
  console.log('gameplay.png');
  await ev('VatrushkaDebug.freeze(false); true');

  // ---------- Проигрыш (с приличным счётом) ----------
  await ev(`(() => {
    const D = VatrushkaDebug;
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
  info = await findShot({ warmup: 26, power: false });
  console.log('mobile frame:', JSON.stringify(info));
  await ev(`(() => { const D = VatrushkaDebug; D.freeze(true); document.getElementById('toast').classList.remove('show'); D.render(); return true; })()`);
  await sleep(120);
  await page.screenshot('mobile-gameplay.png');
  console.log('mobile-gameplay.png');
  await ev('VatrushkaDebug.freeze(false); true');

  // ---------- Телефон лёжа 844x390 ----------
  await page.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
  await reload();
  await page.screenshot('mobile-landscape-menu.png');
  info = await findShot({ warmup: 24, power: false });
  console.log('landscape frame:', JSON.stringify(info));
  await ev(`(() => { const D = VatrushkaDebug; D.freeze(true); document.getElementById('toast').classList.remove('show'); D.render(); return true; })()`);
  await sleep(120);
  await page.screenshot('mobile-landscape-play.png');
  console.log('mobile-landscape-play.png');
  await ev('VatrushkaDebug.freeze(false); true');
}, { debugPort: Number(process.env.CDP_PORT) || 9334 });

if (problems.length) {
  console.error('ОШИБКИ В КОНСОЛИ: ' + problems.join(' | '));
  process.exitCode = 1;
}
