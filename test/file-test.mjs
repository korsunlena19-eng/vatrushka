/* Проверка запуска игры без сервера — двойным кликом по index.html (file://). */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { withPage, ROOT, sleep } from './harness.mjs';

const fails = [];
function check(name, cond, extra) {
  if (cond) console.log('PASS  ' + name);
  else { console.log('FAIL  ' + name + (extra === undefined ? '' : ' :: ' + JSON.stringify(extra))); fails.push(name); }
}

const problems = await withPage(async ({ page }) => {
  const url = pathToFileURL(path.join(ROOT, 'index.html')).href;
  await page.send('Page.navigate', { url });
  await page.waitFor('location.protocol === "file:" && document.readyState === "complete" && !!window.VatrushkaDebug', 15000);
  await sleep(400);
  let st = await page.evaluate('VatrushkaDebug.state()');
  check('игра открывается с диска (file://) в меню', st.mode === 'menu', st.mode);
  await page.evaluate('document.getElementById("btn-play").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "play"', 5000);
  await page.evaluate('VatrushkaDebug.simulate(9, true)');
  st = await page.evaluate('VatrushkaDebug.state()');
  check('на file:// игра идёт и снежинки собираются', st.mode === 'play' && st.snow > 0, { mode: st.mode, snow: st.snow });
  await page.evaluate('document.getElementById("btn-pause").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "paused"', 3000);
  check('пауза работает на file://', true);
  await page.evaluate('VatrushkaDebug.resume(); document.getElementById("btn-pause").click(); true');
  await sleep(100);
  await page.screenshot('test-file.png');
});

console.log('Ошибок в консоли: ' + problems.length);
if (problems.length || fails.length) process.exitCode = 1;
else console.log('FILE:// OK ✅');
