/* Проверка честности раскладов: много длинных заездов с автопилотом. node test/balance.mjs [заездов] [секунд] */
import { withPage } from './harness.mjs';

const RUNS = Number(process.argv[2] || 8);
const SECONDS = Number(process.argv[3] || 240);

const problems = await withPage(async ({ page }) => {
  let totalHits = 0;
  let totalSnow = 0;
  for (let r = 0; r < RUNS; r++) {
    await page.evaluate('VatrushkaDebug.clearLog(); VatrushkaDebug.start(); true');
    const res = await page.evaluate(`VatrushkaDebug.simulate(${SECONDS}, true)`);
    const log = await page.evaluate('VatrushkaDebug.log()');
    totalHits += log.length;
    totalSnow += res.snow;
    console.log(`заезд ${r + 1}: ${res.gameT} с, столкновений: ${log.length}, сердечек: ${res.hearts}, очки: ${res.score}, снежинок: ${res.snow}, полётов: ${res.flights}, последний полёт: ${res.lastFlightMeters} м, скорость: ${res.speed}, режим: ${res.mode}`);
    for (const l of log) console.log('    удар:', JSON.stringify(l));
  }
  console.log(`ИТОГО: заездов ${RUNS} × ${SECONDS} с, столкновений ${totalHits}, снежинок ${totalSnow}`);
  if (totalHits > 0) process.exitCode = 1;
}, { debugPort: Number(process.env.CDP_PORT) || 9334 });

if (problems.length) {
  console.log('ОШИБКИ В КОНСОЛИ: ' + problems.join(' | '));
  process.exitCode = 1;
}
