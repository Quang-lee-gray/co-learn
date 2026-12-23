// Đo hiệu năng: ghi CPU profile khi đang chạy chương trình, in ra các hàm tốn thời gian nhất.
import { startServer, launch, openApp } from '../../tests/lib/browser.mjs';

const throttle = parseFloat(process.argv[2] || '1');
const showPython = process.argv.includes('--py');
const { server, url } = await startServer();
const browser = await launch();
const num = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
const heavy = { blocks: { languageVersion: 0, blocks: [{ type: 'rb_start', x: 20, y: 20, next: { block: { type: 'rb_pen_down',
  next: { block: { type: 'rb_repeat', inputs: { TIMES: num(400), DO: { block: { type: 'rb_forward', id: 'f', inputs: { CM: num(70) },
    next: { block: { type: 'rb_turn_right', id: 't', inputs: { DEG: num(121) } } } } } } } } } } }] } };
try {
  const { page } = await openApp(browser, url);
  const client = await page.context().newCDPSession(page);
  if (throttle > 1) await client.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), heavy);
  if (showPython) await page.click('#btnShowPython');
  await page.evaluate(() => window.__robonhi.setSpeed(4));
  await page.click('#btnRun');
  await page.waitForTimeout(400);
  await client.send('Profiler.enable');
  await client.send('Profiler.setSamplingInterval', { interval: 200 });
  await client.send('Profiler.start');
  await page.waitForTimeout(2500);
  const { profile } = await client.send('Profiler.stop');
  const self = new Map();
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const dt = profile.timeDeltas;
  profile.samples.forEach((id, i) => {
    const n = byId.get(id);
    const f = n.callFrame;
    const key = `${f.functionName || '(anon)'} ${f.url.split('/').pop()}:${f.lineNumber}:${f.columnNumber}`;
    self.set(key, (self.get(key) || 0) + (dt[i] || 0));
  });
  const total = [...self.values()].reduce((a, b) => a + b, 0);
  const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25);
  console.log(`Tổng ${(total / 1000).toFixed(0)} ms mẫu`);
  for (const [k, v] of top) console.log(`${(v / 1000).toFixed(1).padStart(8)} ms  ${(100 * v / total).toFixed(1).padStart(5)}%  ${k}`);
  console.log('trail:', await page.evaluate(() => window.__robonhi.world().trail.length));
} finally {
  await browser.close();
  server.close();
}
