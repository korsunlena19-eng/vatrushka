/* Тест новых возможностей: копилка снежинок, магазин скинов и трамплин.
   Запуск: node test/features.mjs (через test/run-tests.ps1) */
import { withPage, sleep } from './harness.mjs';

const fails = [];
function check(name, cond, extra) {
  if (cond) console.log('PASS  ' + name);
  else {
    console.log('FAIL  ' + name + (extra === undefined ? '' : ' :: ' + JSON.stringify(extra)));
    fails.push(name);
  }
}

const problems = await withPage(async ({ page }) => {
  const ev = page.evaluate.bind(page);
  const state = () => ev('VatrushkaDebug.state()');

  /* ---------- 1. Чистый прогресс ---------- */
  await ev('VatrushkaDebug.menu(); VatrushkaDebug.resetProgress(); true');
  await sleep(200);
  let st = await state();
  check('новый игрок: 0 снежинок, только «Классика»', st.wallet === 0 && st.owned.length === 1 && st.owned[0] === 'classic' && st.skinId === 'classic', { wallet: st.wallet, owned: st.owned, skinId: st.skinId });
  check('в каталоге 7 скинов', st.skins.length === 7, st.skins.length);
  check('в меню копилка показывает 0', (await ev('document.getElementById("wallet-count").textContent')) === '0');
  check('в меню есть кнопка «Скины»', await ev('!!document.getElementById("btn-skins") && !document.getElementById("btn-skins").classList.contains("hidden")'));

  /* ---------- 2. Снежинки попадают в копилку ---------- */
  await ev('VatrushkaDebug.start(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "play"');
  await ev(`(() => {
    const D = VatrushkaDebug; D.clearEntities();
    const s = D.state();
    D.spawnSnowflake((s.player.x - s.view.bandX) / s.view.bandW, s.player.y - 30);
    D.simulate(0.3, false);
    return true;
  })()`);
  st = await state();
  check('снежинка: +1 в заезд и +1 в копилку', st.snow === 1 && st.wallet === 1, { snow: st.snow, wallet: st.wallet });
  check('в HUD видна копилка', await ev('!document.getElementById("hud-wallet-chip").classList.contains("hidden") && document.getElementById("hud-wallet").textContent === "1"'));

  await ev(`(() => {
    const D = VatrushkaDebug; D.clearEntities(); D.setShield(false); D.setInvuln(0); D.setHearts(1);
    const s = D.state();
    D.spawn('fir', (s.player.x - s.view.bandX) / s.view.bandW, s.player.y);
    D.simulate(0.12, false);
    return true;
  })()`);
  await page.waitFor('VatrushkaDebug.state().mode === "over"', 3000);
  await page.waitFor('!document.getElementById("over").classList.contains("hidden")', 4000);
  check('на экране финала видна копилка', (await ev('document.getElementById("over-wallet").textContent')) === '1');
  await ev('document.getElementById("btn-menu-over").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "menu"');
  await sleep(120);
  check('после заезда копилка в меню сохранилась', (await ev('document.getElementById("wallet-count").textContent')) === '1');

  /* ---------- 3. Магазин: не хватает снежинок ---------- */
  await ev('document.getElementById("btn-skins").click(); true');
  await sleep(150);
  check('магазин открывается', await ev('!document.getElementById("skins").classList.contains("hidden")'));
  check('в магазине 7 карточек', (await ev('document.querySelectorAll("#skin-grid .skin-card").length')) === 7);
  check('превью скинов нарисованы', await ev(`(() => {
    const c = document.querySelector('#skin-grid .skin-card[data-skin="mint"] canvas.skin-preview');
    if (!c) return false;
    const d = c.getContext('2d').getImageData(90, 96, 1, 1).data;
    return d[3] > 0;
  })()`));
  const mintLabel = await ev(`document.querySelector('#skin-grid .skin-card[data-skin="mint"] .skin-btn').textContent`);
  check('ценник «Мятной» — 50 снежинок', mintLabel.replace(/\s+/g, ' ').trim() === '❄ 50', mintLabel);
  check('«Классика» отмечена выбранной', await ev(`document.querySelector('#skin-grid .skin-card[data-skin="classic"]').classList.contains('selected')`));

  await ev(`document.querySelector('#skin-grid .skin-card[data-skin="mint"] .skin-btn').click(); true`);
  await sleep(150);
  st = await state();
  check('без снежинок скин не покупается', st.wallet === 1 && st.owned.indexOf('mint') < 0 && st.skinId === 'classic', { wallet: st.wallet, owned: st.owned, skinId: st.skinId });
  const toastText = await ev('document.getElementById("toast").textContent');
  check('подсказка «Не хватает…» показана', toastText === 'Не хватает 49 снежинок ❄' && (await ev('document.getElementById("toast").classList.contains("show")')), toastText);

  await ev('window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape", bubbles: true })); true');
  await sleep(120);
  check('Escape закрывает магазин', await ev('document.getElementById("skins").classList.contains("hidden")'));

  await ev('document.getElementById("btn-skins").click(); true');
  await sleep(120);
  await ev('window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " ", bubbles: true })); true');
  await sleep(160);
  check('Space в магазине не запускает игру', (await state()).mode === 'menu' && (await ev('!document.getElementById("skins").classList.contains("hidden")')));
  await ev('document.getElementById("btn-skins-close").click(); true');
  await sleep(120);
  check('кнопка «Готово» закрывает магазин', await ev('document.getElementById("skins").classList.contains("hidden")'));

  /* ---------- 4. Покупка и переключение скинов ---------- */
  await ev('VatrushkaDebug.setWallet(130); VatrushkaDebug.openShop(); true');
  await sleep(150);
  check('кошелёк в магазине показывает 130', (await ev('document.getElementById("shop-wallet").textContent')) === '130');
  await ev(`document.querySelector('#skin-grid .skin-card[data-skin="mint"] .skin-btn').click(); true`);
  await sleep(150);
  st = await state();
  check('«Мятная» куплена за 50, кошелёк 80', st.wallet === 80 && st.owned.indexOf('mint') >= 0 && st.skinId === 'mint', { wallet: st.wallet, owned: st.owned, skinId: st.skinId });
  check('купленный скин сразу надет', await ev(`document.querySelector('#skin-grid .skin-card[data-skin="mint"]').classList.contains('selected') && document.querySelector('#skin-grid .skin-card[data-skin="mint"] .skin-btn').textContent.trim() === '✓ Выбран'`));
  check('у «Классики» появилась кнопка «Выбрать»', await ev(`document.querySelector('#skin-grid .skin-card[data-skin="classic"] .skin-btn').textContent.trim() === 'Выбрать'`));
  check('кошелёк в магазине обновился до 80', (await ev('document.getElementById("shop-wallet").textContent')) === '80');

  await ev(`document.querySelector('#skin-grid .skin-card[data-skin="berry"] .skin-btn').click(); true`);
  await sleep(120);
  st = await state();
  check('«Ягодка» за 90 не покупается при 80', st.wallet === 80 && st.owned.indexOf('berry') < 0 && st.skinId === 'mint', { wallet: st.wallet, owned: st.owned });
  check('подсказка про 10 недостающих снежинок', (await ev('document.getElementById("toast").textContent')) === 'Не хватает 10 снежинок ❄');

  await ev('VatrushkaDebug.addWallet(10); true');
  await ev(`document.querySelector('#skin-grid .skin-card[data-skin="berry"] .skin-btn').click(); true`);
  await sleep(150);
  st = await state();
  check('«Ягодка» куплена, кошелёк 0', st.wallet === 0 && st.owned.indexOf('berry') >= 0 && st.skinId === 'berry', { wallet: st.wallet, owned: st.owned, skinId: st.skinId });

  await ev(`document.querySelector('#skin-grid .skin-card[data-skin="classic"] .skin-btn').click(); true`);
  await sleep(120);
  check('можно переодеть «Классику»', (await state()).skinId === 'classic');
  await ev(`document.querySelector('#skin-grid .skin-card[data-skin="berry"] .skin-btn').click(); true`);
  await sleep(120);
  check('и вернуться на «Ягодку»', (await state()).skinId === 'berry');

  const saved = await ev(`({ wallet: localStorage.getItem('vatrushka_wallet_v1'), owned: localStorage.getItem('vatrushka_owned_v1'), skin: localStorage.getItem('vatrushka_skin_v1') })`);
  check('прогресс сохранён в localStorage', saved.wallet === '0' && saved.skin === 'berry' && /mint/.test(saved.owned || '') && /berry/.test(saved.owned || ''), saved);

  await page.send('Page.reload', { ignoreCache: true });
  await page.waitFor('document.readyState === "complete" && !!window.VatrushkaDebug && VatrushkaDebug.state().mode === "menu"', 15000);
  await sleep(250);
  st = await state();
  check('после перезагрузки кошелёк и скины на месте', st.wallet === 0 && st.owned.indexOf('mint') >= 0 && st.owned.indexOf('berry') >= 0 && st.skinId === 'berry', { wallet: st.wallet, owned: st.owned, skinId: st.skinId });

  const pxSample = `(() => {
    const g = document.getElementById('menu-hero').getContext('2d');
    const pts = [[120, 250], [200, 250], [105, 205], [215, 205], [160, 130]];
    const out = [];
    for (const p of pts) { const d = g.getImageData(p[0], p[1], 1, 1).data; out.push(d[0], d[1], d[2], d[3]); }
    return out;
  })()`;
  const berryPx = await ev(pxSample);
  await ev('VatrushkaDebug.selectSkin("classic"); true');
  await sleep(180);
  const classicPx = await ev(pxSample);
  const diff = berryPx.some((v, i) => v !== classicPx[i]);
  check('герой меню перекрашивается под выбранный скин', berryPx[3] > 0 && classicPx[3] > 0 && diff, { berryPx, classicPx });

  /* ---------- 5. Трамплин: полёт, защита и большое расстояние ---------- */
  const flight = await ev(`(() => {
    const D = VatrushkaDebug;
    D.start();
    D.simulate(0.8, true);
    D.clearEntities(); D.setInvuln(0); D.setShield(false); D.setHearts(3);
    let s = D.state();
    D.setPlayerX(s.view.bandX + s.view.bandW / 2);
    s = D.state();
    const frac = (s.player.x - s.view.bandX) / s.view.bandW;
    const start = { d: s.distance, m: s.meters, hits: s.hits, flights: s.flights, hearts: s.hearts };
    D.spawnTrampoline(frac, s.player.y - 46);
    D.simulate(0.35, false);
    const a = D.state();
    const mid = {
      boostT: a.player.boostT, lift: a.player.lift, flights: a.flights, hearts: a.hearts,
      chip: document.getElementById('hud-effects').textContent,
      walletChip: !document.getElementById('hud-wallet-chip').classList.contains('hidden')
    };
    D.spawn('snowman', (a.player.x - a.view.bandX) / a.view.bandW, a.player.y - 4);
    D.simulate(0.25, false);
    const b = D.state();
    const during = { hits: b.hits, hearts: b.hearts, boostT: b.player.boostT };
    D.simulate(3.4, false);
    const e = D.state();
    return {
      start, mid, during,
      end: {
        mode: e.mode, meters: e.meters, distance: e.distance, flights: e.flights,
        lastFlightMeters: e.lastFlightMeters, boostT: e.player.boostT, lift: e.player.lift,
        invuln: e.player.invuln, hearts: e.hearts, hits: e.hits
      }
    };
  })()`);
  console.log('  полёт:', JSON.stringify(flight));
  check('трамплин подбрасывает ватрушку', flight.mid.boostT > 2.6 && flight.mid.boostT <= 3.4 && flight.mid.lift > 0.15 && flight.mid.flights === 1, flight.mid);
  check('в HUD горит «Полёт» и копилка', /Полёт/.test(flight.mid.chip) && flight.mid.walletChip, flight.mid.chip);
  check('в полёте препятствия не ранят', flight.during.hits === flight.start.hits && flight.during.hearts === 3 && flight.during.boostT > 0, flight.during);
  check('после полёта ватрушка приземляется', flight.end.mode === 'play' && flight.end.boostT === 0 && flight.end.lift === 0, flight.end);
  check('полёт даёт большое расстояние (≥ 60 м)', flight.end.lastFlightMeters >= 60 && flight.end.meters - flight.start.m >= flight.end.lastFlightMeters - 1, { gain: flight.end.lastFlightMeters, meters: flight.end.meters, start: flight.start.m });
  check('после приземления есть защита и сердечки целы', flight.end.invuln > 0 && flight.end.hearts === 3 && flight.end.hits === flight.start.hits, flight.end);

  const natural = await ev('VatrushkaDebug.start(); VatrushkaDebug.simulate(100, true)');
  console.log('  автопилот 100 с:', JSON.stringify({ flights: natural.flights, hits: natural.simHits, hearts: natural.hearts, meters: natural.meters, lastFlight: natural.lastFlightMeters, mode: natural.mode }));
  check('автопилот сам ловит трамплины', natural.flights >= 2 && natural.lastFlightMeters > 0, { flights: natural.flights, lastFlight: natural.lastFlightMeters });
  check('полёты не приводят к столкновениям', natural.simHits === 0 && natural.mode === 'play' && natural.hearts === 3, { hits: natural.simHits, mode: natural.mode, hearts: natural.hearts });

  /* ---------- 6. Телефон: меню и магазин ---------- */
  await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.send('Page.reload', { ignoreCache: true });
  await page.waitFor('document.readyState === "complete" && !!window.VatrushkaDebug && VatrushkaDebug.state().mode === "menu"', 15000);
  await sleep(250);
  const rectInfo = (ids) => ev(`(() => {
    const out = {};
    for (const id of ${JSON.stringify(ids)}) { const r = document.getElementById(id).getBoundingClientRect(); out[id] = { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; }
    out.vw = innerWidth; out.vh = innerHeight; out.sw = document.documentElement.scrollWidth;
    return out;
  })()`);
  let m = await rectInfo(['btn-play', 'btn-skins', 'wallet-count']);
  check('на телефоне меню с кнопкой скинов помещается', m.sw <= m.vw && m['btn-play'].bottom <= m.vh && m['btn-skins'].top >= 0 && m['btn-skins'].bottom <= m.vh && m['btn-skins'].left >= 0 && m['wallet-count'].right <= m.vw, m);
  await page.screenshot('test-features-mobile-menu.png');

  await ev('VatrushkaDebug.resetProgress(); VatrushkaDebug.setWallet(130); true');
  await ev('document.getElementById("btn-skins").click(); true');
  await sleep(250);
  const shopInfo = await ev(`(() => {
    const s = document.getElementById('skins');
    const g = document.getElementById('skin-grid');
    const b = document.getElementById('btn-skins-close').getBoundingClientRect();
    const cols = getComputedStyle(g).gridTemplateColumns.split(' ').filter(Boolean).length;
    return { hidden: s.classList.contains('hidden'), sw: s.scrollWidth, cw: s.clientWidth, sh: s.scrollHeight, ch: s.clientHeight, cols, closeTop: Math.round(b.top), closeBottom: Math.round(b.bottom), vh: innerHeight, vw: innerWidth };
  })()`);
  console.log('  мобильный магазин 390x844:', JSON.stringify(shopInfo));
  check('магазин на телефоне открыт, 2 колонки, без горизонтальной прокрутки', !shopInfo.hidden && shopInfo.cols === 2 && shopInfo.sw <= shopInfo.cw + 1, shopInfo);
  check('кнопка «Готово» видна на телефоне', shopInfo.closeTop >= 0 && shopInfo.closeBottom <= shopInfo.vh, shopInfo);
  await page.screenshot('test-features-mobile-shop.png');

  await ev(`document.querySelector('#skin-grid .skin-card[data-skin="mint"] .skin-btn').click(); true`);
  await sleep(160);
  st = await state();
  check('покупка скина работает на телефоне', st.wallet === 80 && st.owned.indexOf('mint') >= 0 && st.skinId === 'mint', { wallet: st.wallet, owned: st.owned, skinId: st.skinId });
  await ev('document.getElementById("btn-skins-close").click(); true');
  await sleep(120);
  check('на телефоне магазин закрывается', await ev('document.getElementById("skins").classList.contains("hidden")'));

  /* ---------- 7. Телефон лёжа и десктоп 1280x720 ---------- */
  await page.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
  await page.send('Page.reload', { ignoreCache: true });
  await page.waitFor('document.readyState === "complete" && !!window.VatrushkaDebug && VatrushkaDebug.state().mode === "menu"', 15000);
  await sleep(250);
  m = await rectInfo(['btn-play', 'btn-skins']);
  check('в альбомной ориентации кнопки меню видны', m['btn-play'].bottom <= m.vh && m['btn-skins'].bottom <= m.vh && m.sw <= m.vw, m);
  await ev('document.getElementById("btn-skins").click(); true');
  await sleep(250);
  const landShop = await ev(`(() => {
    const s = document.getElementById('skins');
    const b = document.getElementById('btn-skins-close').getBoundingClientRect();
    const g = document.getElementById('skin-grid');
    const cols = getComputedStyle(g).gridTemplateColumns.split(' ').filter(Boolean).length;
    return { sw: s.scrollWidth, cw: s.clientWidth, sh: s.scrollHeight, ch: s.clientHeight, cols, closeTop: Math.round(b.top), closeBottom: Math.round(b.bottom), vh: innerHeight };
  })()`);
  console.log('  магазин 844x390:', JSON.stringify(landShop));
  check('магазин в альбомной ориентации без горизонтальной прокрутки', landShop.sw <= landShop.cw + 1, landShop);
  await page.screenshot('test-features-landscape-shop.png');

  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await page.send('Page.reload', { ignoreCache: true });
  await page.waitFor('document.readyState === "complete" && !!window.VatrushkaDebug && VatrushkaDebug.state().mode === "menu"', 15000);
  await sleep(250);
  m = await rectInfo(['btn-play', 'btn-skins', 'wallet-count']);
  check('на десктопе 1280x720 меню помещается целиком', m['btn-play'].bottom <= m.vh && m['btn-skins'].bottom <= m.vh && m.sw <= m.vw, m);
  await page.screenshot('test-features-desktop-menu.png');
  await ev('document.getElementById("btn-skins").click(); true');
  await sleep(250);
  const deskShop = await ev(`(() => {
    const s = document.getElementById('skins');
    const b = document.getElementById('btn-skins-close').getBoundingClientRect();
    const g = document.getElementById('skin-grid');
    return { sw: s.scrollWidth, cw: s.clientWidth, sh: s.scrollHeight, ch: s.clientHeight, cols: getComputedStyle(g).gridTemplateColumns.split(' ').filter(Boolean).length, closeTop: Math.round(b.top), closeBottom: Math.round(b.bottom), vh: innerHeight };
  })()`);
  console.log('  магазин 1280x720:', JSON.stringify(deskShop));
  check('магазин на десктопе без прокрутки и кнопка видна', deskShop.sw <= deskShop.cw + 1 && deskShop.closeBottom <= deskShop.vh, deskShop);
  await page.screenshot('test-features-desktop-shop.png');
}, { debugPort: Number(process.env.CDP_PORT) || 9334 });

console.log('\nОшибок в консоли: ' + problems.length);
if (fails.length) {
  console.log('ПРОВАЛЕНО ПРОВЕРОК: ' + fails.length + ' → ' + fails.join('; '));
  process.exitCode = 1;
} else if (problems.length) {
  console.log('ЕСТЬ ОШИБКИ В КОНСОЛИ');
  process.exitCode = 1;
} else {
  console.log('ВСЕ ПРОВЕРКИ НОВЫХ ФУНКЦИЙ ПРОЙДЕНЫ ✅');
}
