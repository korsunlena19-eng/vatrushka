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
  await page.evaluate('document.getElementById("btn-play").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "play"', 5000);
  await sleep(400);
  await page.evaluate('VatrushkaDebug.simulate(12, true)');
  st = await page.evaluate('VatrushkaDebug.state()');
  check('опубликованная игра запускается и идёт', st.mode === 'play' && st.meters > 0, { mode: st.mode, meters: st.meters });
  check('снежинки собираются на живой странице', st.snow > 0, { snow: st.snow });
  await page.screenshot('test-live.png');
}, { debugPort: Number(process.env.CDP_PORT) || 9334 });

console.log('Ошибок в консоли: ' + problems.length);
if (problems.length || fails.length) process.exitCode = 1;
else console.log('LIVE OK ✅  ' + URL);
