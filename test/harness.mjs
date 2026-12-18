/* Общий помощник для автотестов: локальный сервер + headless Chrome/Edge + CDP. */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json'
};

export async function startServer(preferredPort = 0) {
  const server = http.createServer((req, res) => {
    let p;
    try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { p = '/'; }
    if (p === '/') p = '/index.html';
    const file = path.resolve(ROOT, '.' + p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(preferredPort, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  return { server, port, url: `http://127.0.0.1:${port}/` };
}

export function findChrome() {
  // В этой среде headless Chrome падает на старте (crashpad), поэтому Edge в приоритете.
  const cands = [
    process.env.BROWSER_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
  ].filter(Boolean);
  for (const c of cands) if (fs.existsSync(c)) return c;
  throw new Error('Chrome/Edge не найден');
}

export async function launchChrome({ url, width = 1280, height = 800, port = 9334, profile = 'profile' }) {
  const profileDir = path.join(ROOT, 'test', profile);
  fs.rmSync(profileDir, { recursive: true, force: true });
  fs.mkdirSync(profileDir, { recursive: true });
  const args = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    `--window-size=${width},${height}`,
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-features=Translate,MediaRouter',
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    '--force-device-scale-factor=1',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    url
  ];
  const proc = spawn(findChrome(), args, { stdio: 'ignore' });
  const kill = () => {
    try { spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch (e) { /* ignore */ }
    try { proc.kill(); } catch (e) { /* ignore */ }
  };
  return { proc, kill, profileDir, port, tmpDir: os.tmpdir() };
}

export async function connect(port, expectedUrl) {
  let page = null;
  for (let i = 0; i < 100; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const pages = list.filter((t) => t.type === 'page');
      page = (expectedUrl && pages.find((t) => t.url.startsWith(expectedUrl))) || pages.find((t) => t.url.startsWith('http://127.0.0.1')) || pages[0];
      if (page) break;
    } catch (e) { /* ещё не поднялся */ }
    await sleep(200);
  }
  if (!page) throw new Error('CDP: страница не найдена');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });

  let seq = 0;
  const pending = new Map();
  const problems = [];
  const logs = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) p.reject(new Error(JSON.stringify(m.error)));
      else p.resolve(m.result);
      return;
    }
    if (m.method === 'Runtime.consoleAPICalled') {
      const text = m.params.args.map((a) => (a.value !== undefined ? a.value : (a.description || a.type))).join(' ');
      logs.push({ type: m.params.type, text });
      if (m.params.type === 'error') problems.push('console.error: ' + text.slice(0, 500));
    } else if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      problems.push('exception: ' + String((d.exception && (d.exception.description || d.exception.value)) || d.text).slice(0, 700));
    } else if (m.method === 'Log.entryAdded') {
      const en = m.params.entry;
      if (en.level === 'error') problems.push('log: ' + en.text + ' ' + (en.url || ''));
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Log.enable');
  if (expectedUrl && !page.url.startsWith(expectedUrl)) {
    await send('Page.navigate', { url: expectedUrl });
    for (let i = 0; i < 80; i++) {
      await sleep(150);
      try {
        const r = await send('Runtime.evaluate', { expression: 'document.readyState === "complete" && location.href', returnByValue: true });
        if (r.result && typeof r.result.value === 'string' && r.result.value.startsWith(expectedUrl)) break;
      } catch (e) { /* страница перезагружается */ }
    }
  }

  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error('eval: ' + String((d.exception && (d.exception.description || d.exception.value)) || d.text) + ' :: ' + expression.slice(0, 160));
    }
    return r.result.value;
  };
  const waitFor = async (expression, timeout = 10000, interval = 100) => {
    const t0 = Date.now();
    let lastErr = null;
    while (Date.now() - t0 < timeout) {
      try { if (await evaluate(expression)) return true; } catch (e) { lastErr = e; }
      await sleep(interval);
    }
    throw new Error('waitFor timeout: ' + expression + (lastErr ? ' | ' + lastErr.message : ''));
  };
  const screenshot = async (file, clip) => {
    const params = { format: 'png' };
    if (clip) params.clip = { ...clip, scale: 1 };
    const shot = await send('Page.captureScreenshot', params);
    const target = path.join(ROOT, 'screenshots', file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, Buffer.from(shot.data, 'base64'));
    return target;
  };
  const close = () => { try { ws.close(); } catch (e) { /* ignore */ } };
  return { send, evaluate, waitFor, screenshot, problems, logs, close };
}

/* Браузер запускается отдельно (см. test/run-tests.ps1): headless Chrome/Edge с --remote-debugging-port.
   Здесь поднимается только локальный сервер и идёт подключение к уже открытому порту. */
export async function withPage(fn, opts = {}) {
  const srv = await startServer(opts.port || 0);
  const debugPort = opts.debugPort || Number(process.env.CDP_PORT) || 9334;
  let page = null;
  try {
    page = await connect(debugPort, srv.url);
    await page.waitFor('document.readyState === "complete" && !!window.VatrushkaDebug', 15000);
    await fn({ page, srv, sleep });
    if (page.problems.length) {
      console.error('ПРОБЛЕМЫ В КОНСОЛИ:');
      for (const p of page.problems) console.error(' -', p);
    }
    return page.problems;
  } finally {
    if (page) page.close();
    srv.server.close();
  }
}
