/* Проверка опубликованной игры на GitHub Pages. node test/live-test.mjs [url] */
import { withPage, sleep } from './harness.mjs';

const URL = process.argv[2] || 'https://korsunlena19-eng.github.io/vatrushka/';
const fails = [];
function check(name, cond, extra) {
  if (cond) console.log('PASS  ' + name);
  else { console.log('FAIL  ' + name + (extra === undefined ? '' : ' :: ' + JSON.stringify(extra))); fails.push(name); }
}

const problems = await withPage(async ({ page }) => {
  await page.send('Page.navigate', { url: URL });
  await page.waitFor('document.readyState === "complete" && !!window.VatrushkaDebug && VatrushkaDebug.state().mode === "menu"', 30000);
  await sleep(500);
  let st = await page.evaluate('VatrushkaDebug.state()');
  check('опубликованная страница открылась в меню', st.mode === 'menu', st.mode);
  check('заголовок страницы на месте', (await page.evaluate('document.title')) === 'Ватрушка: Зимний спуск');
  check('стили загрузились', await page.evaluate(`getComputedStyle(document.getElementById('btn-play')).display !== 'inline' && getComputedStyle(document.getElementById('menu')).position === 'fixed'`));
  check('в меню есть кнопка «Скины» и копилка', await page.evaluate('!!document.getElementById("btn-skins") && !document.getElementById("wallet-count").classList.contains("hidden")'));

  // магазин и покупка на живой странице
  await page.evaluate('VatrushkaDebug.resetProgress(); VatrushkaDebug.setWallet(100); document.getElementById("btn-skins").click(); true');
  await sleep(300);
  check('магазин на живой странице открывается, 7 скинов', await page.evaluate('!document.getElementById("skins").classList.contains("hidden") && document.querySelectorAll("#skin-grid .skin-card").length === 7'));
  await page.evaluate(`document.querySelector('#skin-grid .skin-card[data-skin="mint"] .skin-btn').click(); true`);
  await sleep(200);
  st = await page.evaluate('VatrushkaDebug.state()');
  check('скин покупается за снежинки на живой странице', st.wallet === 50 && st.owned.indexOf('mint') >= 0 && st.skinId === 'mint', { wallet: st.wallet, owned: st.owned, skinId: st.skinId });
  await page.evaluate('document.getElementById("btn-skins-close").click(); true');
  await sleep(150);
  check('магазин закрывается', await page.evaluate('document.getElementById("skins").classList.contains("hidden")'));

  // игра, снежинки и трамплин
  await page.evaluate('document.getElementById("btn-play").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "play"', 5000);
  await page.evaluate('VatrushkaDebug.simulate(12, true)');
  st = await page.evaluate('VatrushkaDebug.state()');
  check('опубликованная игра запускается и идёт', st.mode === 'play' && st.meters > 0, { mode: st.mode, meters: st.meters });
  check('снежинки собираются на живой странице', st.snow > 0 && st.wallet > 50, { snow: st.snow, wallet: st.wallet });

  const flight = await page.evaluate(`(() => {
    const D = VatrushkaDebug;
    const f0 = D.state().flights;
    D.setBoost(0); D.clearEntities(); D.setInvuln(0); D.setShield(false); D.setHearts(3);
    let s = D.state();
    D.setPlayerX(s.view.bandX + s.view.bandW / 2);
    s = D.state();
    D.spawnTrampoline((s.player.x - s.view.bandX) / s.view.bandW, s.player.y - 46);
    D.simulate(0.4, false);
    const a = D.state();
    const h0 = a.hits;
    D.simulate(3.4, false);
    const b = D.state();
    return { boost: a.player.boostT, lift: a.player.lift, jumped: a.flights - f0, last: b.lastFlightMeters, mode: b.mode, boostAfter: b.player.boostT, hits: b.hits - h0, hearts: b.hearts };
  })()`);
  check('трамплин работает на живой странице', flight.boost > 2.5 && flight.lift > 0 && flight.jumped >= 1 && flight.mode === 'play' && flight.last >= 60, flight);
  check('полёт на живой странице безопасен', flight.boostAfter === 0 && flight.hits === 0 && flight.hearts === 3, flight);

  await page.evaluate('VatrushkaDebug.setWallet(120); VatrushkaDebug.menu(); VatrushkaDebug.openShop(); true');
  await sleep(300);
  await page.screenshot('test-live.png');
}, { debugPort: Number(process.env.CDP_PORT) || 9334 });

console.log('Ошибок в консоли: ' + problems.length);
if (problems.length || fails.length) process.exitCode = 1;
else console.log('LIVE OK ✅  ' + URL);
