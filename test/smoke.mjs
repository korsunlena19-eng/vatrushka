/* Полный смоук-тест: меню, управление, столкновения, бонусы, пауза, проигрыш, автопилот, телефон.
   Запуск: node test/smoke.mjs */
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
  const frac = (st) => (st.player.x - st.view.bandX) / st.view.bandW;

  /* ---------- 1. Меню ---------- */
  let st = await state();
  check('старт в меню', st.mode === 'menu', st.mode);
  check('HUD скрыт в меню', await ev('document.getElementById("hud").classList.contains("hidden")'));
  check('меню видно', await ev('!document.getElementById("menu").classList.contains("hidden")'));
  await sleep(500);
  await page.screenshot('test-01_menu.png');

  /* ---------- 2. Старт игры ---------- */
  await ev('document.getElementById("btn-play").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "play"');
  check('кнопка «С горки!» запускает игру', true);
  check('HUD показан', await ev('!document.getElementById("hud").classList.contains("hidden")'));
  await sleep(1400);
  st = await state();
  check('идут препятствия', st.entities.some((e) => e.kind === 'obstacle'), st.entities.length);
  await page.screenshot('test-02_gameplay.png');
  console.log('  игра:', JSON.stringify({ score: st.score, speed: st.speed, hearts: st.hearts, x: st.player.x, band: st.view.bandW }));
  const simWarm = await ev('VatrushkaDebug.simulate(7, true)');
  check('снежинки появляются и собираются', simWarm.snow > 0, { snow: simWarm.snow, score: simWarm.score });
  await ev('VatrushkaDebug.start(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "play"');

  /* ---------- 3. Клавиатура ---------- */
  await ev('VatrushkaDebug.clearEntities(); true');
  let x0 = (await state()).player.x;
  await ev('window.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowLeft", key: "ArrowLeft", bubbles: true })); true');
  await sleep(350);
  await ev('window.dispatchEvent(new KeyboardEvent("keyup", { code: "ArrowLeft", key: "ArrowLeft", bubbles: true })); true');
  let x1 = (await state()).player.x;
  check('стрелка влево двигает ватрушку', x1 < x0 - 25, { x0, x1 });
  await ev('window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", key: "d", bubbles: true })); true');
  await sleep(500);
  await ev('window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyD", key: "d", bubbles: true })); true');
  let x2 = (await state()).player.x;
  check('клавиша D двигает ватрушку вправо', x2 > x1 + 25, { x1, x2 });
  await ev('VatrushkaDebug.setPlayerX(VatrushkaDebug.state().view.bandX + VatrushkaDebug.state().view.bandW / 2); true');

  /* ---------- 4. Пауза с клавиатуры ---------- */
  await ev('window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyP", key: "p", bubbles: true })); true');
  await sleep(100);
  check('P ставит на паузу', (await state()).mode === 'paused');
  let tA = (await state()).gameT;
  await sleep(300);
  let tB = (await state()).gameT;
  check('на паузе время не идёт', Math.abs(tB - tA) < 0.001, { tA, tB });
  await ev('window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyP", key: "p", bubbles: true })); true');
  await sleep(100);
  check('P снимает паузу', (await state()).mode === 'play');

  /* ---------- 5. Столкновение с ёлкой ---------- */
  await ev('VatrushkaDebug.clearEntities(); VatrushkaDebug.setHearts(3); VatrushkaDebug.setShield(false); VatrushkaDebug.setInvuln(0); true');
  st = await state();
  await ev(`VatrushkaDebug.spawn('fir', ${frac(st)}, ${st.player.y}); true`);
  await ev('VatrushkaDebug.simulate(0.12, false); true');
  st = await state();
  check('ёлка отнимает сердечко', st.hearts === 2, st.hearts);
  check('после удара есть неуязвимость', st.player.invuln > 0, st.player.invuln);
  await ev('VatrushkaDebug.clearEntities(); true');
  st = await state();
  await ev(`VatrushkaDebug.spawn('fir', ${frac(st)}, ${st.player.y}); true`);
  await ev('VatrushkaDebug.simulate(0.1, false); true');
  check('неуязвимость защищает от второго удара', (await state()).hearts === 2);

  /* ---------- 6. Ледяной щит ---------- */
  await ev('VatrushkaDebug.clearEntities(); VatrushkaDebug.setInvuln(0); VatrushkaDebug.setShield(true); VatrushkaDebug.setHearts(3); true');
  st = await state();
  await ev(`VatrushkaDebug.spawn('snowman', ${frac(st)}, ${st.player.y}); true`);
  await ev('VatrushkaDebug.simulate(0.12, false); true');
  st = await state();
  check('щит поглощает удар: сердечки целы', st.hearts === 3, st.hearts);
  check('щит после удара исчезает', st.player.shield === false);

  /* ---------- 7. Сугроб ---------- */
  await ev('VatrushkaDebug.clearEntities(); VatrushkaDebug.setInvuln(0); VatrushkaDebug.setShield(false); VatrushkaDebug.setHearts(3); true');
  st = await state();
  await ev(`VatrushkaDebug.spawn('drift', ${frac(st)}, ${st.player.y}); true`);
  await ev('VatrushkaDebug.simulate(0.1, false); true');
  st = await state();
  check('сугроб не ранит', st.hearts === 3, st.hearts);
  check('сугроб замедляет', st.player.slow > 0, st.player.slow);

  /* ---------- 8. Снежинки и очки ---------- */
  await ev('VatrushkaDebug.clearEntities(); VatrushkaDebug.setInvuln(0); true');
  await sleep(80);
  st = await state();
  const snow0 = st.snow, score0 = st.score;
  await ev(`VatrushkaDebug.spawnSnowflake(${frac(st)}, ${st.player.y - 30}); true`);
  await ev('VatrushkaDebug.simulate(0.25, false); true');
  st = await state();
  check('снежинка собирается', st.snow === snow0 + 1, { snow0, snow: st.snow });
  check('снежинка даёт +10 очков', st.score >= score0 + 10, { score0, score: st.score });

  /* ---------- 9. Магнит ---------- */
  await ev('VatrushkaDebug.clearEntities(); VatrushkaDebug.setMagnet(7); VatrushkaDebug.setInvuln(1); true');
  await sleep(60);
  st = await state();
  const snowM0 = st.snow;
  await ev(`VatrushkaDebug.spawnSnowflake(${frac(st) + 0.2}, ${st.player.y - 150}); true`);
  await ev('VatrushkaDebug.simulate(0.8, false); true');
  st = await state();
  check('магнит притягивает снежинку', st.snow === snowM0 + 1, { snowM0, snow: st.snow });
  check('магнит работает по таймеру', st.player.magnet > 5 && st.player.magnet < 7, st.player.magnet);

  /* ---------- 10. Бонус-щит с трассы ---------- */
  await ev('VatrushkaDebug.clearEntities(); VatrushkaDebug.setShield(false); true');
  st = await state();
  await ev(`VatrushkaDebug.spawnPower('shield', ${frac(st)}, ${st.player.y - 30}); true`);
  await ev('VatrushkaDebug.simulate(0.25, false); true');
  check('подобранный щит включается', (await state()).player.shield === true);

  /* ---------- 11. Пауза кнопкой и скриншот ---------- */
  await sleep(150);
  await ev('document.getElementById("btn-pause").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "paused"');
  check('кнопка паузы работает', await ev('!document.getElementById("pause").classList.contains("hidden")'));
  await sleep(300);
  await page.screenshot('test-03_pause.png');
  await ev('document.getElementById("btn-resume").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "play"');
  check('кнопка «Продолжить» работает', true);

  /* ---------- 12. Проигрыш ---------- */
  await ev('VatrushkaDebug.clearEntities(); VatrushkaDebug.setShield(false); VatrushkaDebug.setInvuln(0); VatrushkaDebug.setHearts(1); VatrushkaDebug.setMagnet(0); true');
  st = await state();
  await ev(`VatrushkaDebug.spawn('snowman', ${frac(st)}, ${st.player.y}); true`);
  await ev('VatrushkaDebug.simulate(0.12, false); true');
  st = await state();
  check('при нуле сердечек игра окончена', st.mode === 'over', st.mode);
  await page.waitFor('!document.getElementById("over").classList.contains("hidden")', 4000);
  check('экран проигрыша показан', true);
  const overInfo = await ev(`({ score: document.getElementById('over-score').textContent, dist: document.getElementById('over-dist').textContent, snow: document.getElementById('over-snow').textContent, best: document.getElementById('over-best').textContent, hidden: document.getElementById('record-badge').classList.contains('hidden') })`);
  check('итоги совпадают с состоянием', overInfo.score === String(st.score) && overInfo.snow === String(st.snow), { overInfo, score: st.score, snow: st.snow });
  check('рекорд сохранён', st.best >= st.score && Number(overInfo.best) === st.best, { overInfo, best: st.best });
  await sleep(300);
  await page.screenshot('test-04_gameover.png');

  /* ---------- 13. «Ещё раз» ---------- */
  await ev('document.getElementById("btn-again").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "play"');
  st = await state();
  check('«Ещё раз» начинает новый заезд', st.hearts === 3 && st.meters < 3 && st.snow === 0, { hearts: st.hearts, meters: st.meters, snow: st.snow });
  check('HUD снова виден', await ev('!document.getElementById("hud").classList.contains("hidden")'));
  check('экраны паузы и проигрыша скрыты', await ev('document.getElementById("over").classList.contains("hidden") && document.getElementById("pause").classList.contains("hidden")'));

  /* ---------- 14. Автопилот: длинный заезд ---------- */
  await ev('VatrushkaDebug.start(); true');
  const sim = await ev('VatrushkaDebug.simulate(180, true)');
  console.log('  автопилот 180 с:', JSON.stringify({ hits: sim.simHits, score: sim.score, meters: sim.meters, snow: sim.snow, speed: sim.speed, prog: sim.prog, hearts: sim.hearts, mode: sim.mode, still: sim.stillPlaying }));
  check('автопилот проезжает 180 секунд без столкновений', sim.simHits === 0 && sim.mode === 'play', { hits: sim.simHits, mode: sim.mode, gameT: sim.gameT });
  check('скорость растёт до максимума', sim.prog > 0.99 && sim.speed > 590, { prog: sim.prog, speed: sim.speed });
  check('очки начисляются', sim.score > 1500, sim.score);
  await ev('VatrushkaDebug.simulate(0.4, true); true');
  await sleep(120);
  await page.screenshot('test-05_autopilot.png');

  /* ---------- 15. Возврат в меню ---------- */
  await ev('document.getElementById("btn-pause").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "paused"');
  await ev('document.getElementById("btn-menu-pause").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "menu"');
  check('из паузы можно выйти в меню', await ev('!document.getElementById("menu").classList.contains("hidden")'));
  check('в меню показан рекорд', Number(await ev('document.getElementById("menu-best").textContent')) === (await state()).best);

  /* ---------- 15b. Звук и сохранение рекорда ---------- */
  const sound0 = await ev('Sfx.enabled');
  await ev('window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyM", key: "m", bubbles: true })); true');
  await sleep(100);
  const sound1 = await ev('Sfx.enabled');
  check('клавиша M переключает звук', sound1 !== sound0, { sound0, sound1 });
  check('кнопка звука показывает выключение', (await ev('document.getElementById("btn-sound").textContent')) === (sound1 ? '🔊' : '🔇'));
  await ev('window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyM", key: "m", bubbles: true })); true');
  await sleep(100);
  check('звук включается обратно', (await ev('Sfx.enabled')) === sound0);
  const bestSaved = (await state()).best;
  await page.send('Page.reload', { ignoreCache: true });
  await page.waitFor('document.readyState === "complete" && !!window.VatrushkaDebug && VatrushkaDebug.state().mode === "menu"');
  check('рекорд сохраняется после перезагрузки', Number(await ev('document.getElementById("menu-best").textContent')) === bestSaved && bestSaved > 0, { bestSaved });

  /* ---------- 16. Телефон (портрет 390x844) ---------- */
  await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await page.send('Page.reload', { ignoreCache: true });
  await page.waitFor('document.readyState === "complete" && !!window.VatrushkaDebug && VatrushkaDebug.state().mode === "menu"');
  await sleep(400);
  const m1 = await ev(`(() => { const r = document.getElementById('btn-play').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight }; })()`);
  check('на телефоне нет горизонтальной прокрутки', m1.sw <= m1.vw, m1);
  check('кнопка «С горки!» видна без прокрутки', m1.top >= 0 && m1.bottom <= m1.vh && m1.left >= 0 && m1.right <= m1.vw, m1);
  await page.screenshot('test-06_mobile_menu.png');

  await ev('document.getElementById("btn-play").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "play"');
  await sleep(1500);
  st = await state();
  check('на телефоне игра запускается', st.mode === 'play' && st.view.bandW > 200, { bandW: st.view.bandW, W: st.view.W });
  await page.screenshot('test-07_mobile_play.png');

  // свайп пальцем
  await ev('VatrushkaDebug.clearEntities(); true');
  const touchRes = await ev(`(() => {
    const c = document.getElementById('game'), D = VatrushkaDebug;
    const x0 = D.state().player.x;
    const r = c.getBoundingClientRect();
    const mk = (type, x, y) => new PointerEvent(type, { pointerId: 11, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: 1 });
    c.dispatchEvent(mk('pointerdown', r.width * 0.7, r.height * 0.55));
    c.dispatchEvent(mk('pointermove', r.width * 0.7 - 70, r.height * 0.55));
    return x0;
  })()`);
  await sleep(450);
  const touchX = (await state()).player.x;
  check('свайп пальцем двигает ватрушку влево', touchX < touchRes - 20, { x0: touchRes, x: touchX });
  await ev(`(() => { const c = document.getElementById('game'); c.dispatchEvent(new PointerEvent('pointerup', { pointerId: 11, pointerType: 'touch', isPrimary: true, clientX: 0, clientY: 0, bubbles: true, cancelable: true })); return true; })()`);

  // пауза на телефоне
  await sleep(200);
  await ev('document.getElementById("btn-pause").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "paused"');
  await sleep(250);
  const m2 = await ev(`(() => { const r = document.getElementById('btn-resume').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight }; })()`);
  check('на телефоне кнопка «Продолжить» видна', m2.top >= 0 && m2.bottom <= m2.vh, m2);
  await page.screenshot('test-08_mobile_pause.png');
  await ev('document.getElementById("btn-resume").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "play"');

  /* ---------- 17. Телефон лёжа (844x390) ---------- */
  await page.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
  await page.send('Page.reload', { ignoreCache: true });
  await page.waitFor('document.readyState === "complete" && !!window.VatrushkaDebug && VatrushkaDebug.state().mode === "menu"');
  await sleep(400);
  const l1 = await ev(`(() => { const r = document.getElementById('btn-play').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight, vw: innerWidth, sw: document.documentElement.scrollWidth }; })()`);
  check('в альбомной ориентации кнопка «С горки!» видна', l1.top >= 0 && l1.bottom <= l1.vh, l1);
  check('в альбомной ориентации нет горизонтальной прокрутки', l1.sw <= l1.vw, l1);
  await page.screenshot('test-09_mobile_landscape_menu.png');
  await ev('document.getElementById("btn-play").click(); true');
  await page.waitFor('VatrushkaDebug.state().mode === "play"');
  await sleep(1300);
  await page.screenshot('test-10_mobile_landscape_play.png');
  st = await state();
  check('игра идёт в альбомной ориентации', st.mode === 'play' && st.view.bandW > 200, { bandW: st.view.bandW });
}, { width: 1280, height: 800, debugPort: 9334, profile: 'profile-smoke' });

console.log('\nОшибок в консоли: ' + problems.length);
if (fails.length) {
  console.log('ПРОВАЛЕНО ПРОВЕРОК: ' + fails.length + ' → ' + fails.join('; '));
  process.exitCode = 1;
} else if (problems.length) {
  console.log('ЕСТЬ ОШИБКИ В КОНСОЛИ');
  process.exitCode = 1;
} else {
  console.log('ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ ✅');
}
