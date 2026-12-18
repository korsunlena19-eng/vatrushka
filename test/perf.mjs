/* Оценка плавности: считает кадры requestAnimationFrame на десктопе и на телефоне. */
import { withPage, sleep } from './harness.mjs';

const measure = `new Promise((resolve) => {
  const times = [];
  let last = performance.now();
  const t0 = last;
  function f(now) {
    times.push(now - last);
    last = now;
    if (now - t0 < 2500) requestAnimationFrame(f);
    else {
      times.shift();
      times.sort((a, b) => a - b);
      resolve({
        frames: times.length,
        fps: Math.round((times.length / 2.5) * 10) / 10,
        medianMs: Math.round(times[Math.floor(times.length / 2)] * 100) / 100,
        p95Ms: Math.round(times[Math.floor(times.length * 0.95)] * 100) / 100,
        maxMs: Math.round(times[times.length - 1] * 100) / 100
      });
    }
  }
  requestAnimationFrame(f);
})`;

const problems = await withPage(async ({ page }) => {
  const ev = page.evaluate.bind(page);

  await ev('VatrushkaDebug.start(); true');
  await ev('VatrushkaDebug.simulate(60, true); true');
  await sleep(500);
  await ev(measure); // прогрев после симуляции
  const desktop = await ev(measure);
  console.log('desktop 1280x720:', JSON.stringify(desktop));

  await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.send('Page.reload', { ignoreCache: true });
  await page.waitFor('document.readyState === "complete" && !!window.VatrushkaDebug && VatrushkaDebug.state().mode === "menu"');
  await ev('VatrushkaDebug.start(); true');
  await ev('VatrushkaDebug.simulate(60, true); true');
  await sleep(500);
  await ev(measure);
  const mobile = await ev(measure);
  console.log('mobile 390x844 @2x:', JSON.stringify(mobile));

  if (desktop.fps < 45 || mobile.fps < 40) {
    console.log('ВНИМАНИЕ: низкий FPS в headless-режиме');
    process.exitCode = 1;
  }
});

if (problems.length) {
  console.error('ОШИБКИ В КОНСОЛИ: ' + problems.join(' | '));
  process.exitCode = 1;
}
