// Đo tỉ lệ bận của luồng chính (JS / style / bố cục / khác) trong 3 giây khi đang chạy, dưới giả lập CPU chậm.
import { startServer, launch, openApp } from '../../tests/lib/browser.mjs';
const rate = parseFloat(process.argv[2] || '6');
const { server, url } = await startServer();
const browser = await launch();
const num = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
const heavy = { blocks: { languageVersion: 0, blocks: [{ type: 'rb_start', x: 20, y: 20, next: { block: { type: 'rb_pen_down',
  next: { block: { type: 'rb_repeat', inputs: { TIMES: num(400), DO: { block: { type: 'rb_forward', id: 'f', inputs: { CM: num(70) },
    next: { block: { type: 'rb_turn_right', id: 't', inputs: { DEG: num(121) } } } } } } } } } } }] } };
const pick = (m) => Object.fromEntries(m.metrics.map((x) => [x.name, x.value]));
try {
  for (const py of [false, true]) {
    const { page, context } = await openApp(browser, url);
    const client = await context.newCDPSession(page);
    await client.send('Performance.enable');
    await page.evaluate((s) => window.__robonhi.loadBlocks(s), heavy);
    if (py) await page.click('#btnShowPython');
    await page.evaluate(() => window.__robonhi.setSpeed(4));
    await client.send('Emulation.setCPUThrottlingRate', { rate });
    await page.click('#btnRun');
    await page.waitForTimeout(500);
    const a = pick(await client.send('Performance.getMetrics'));
    const frames = await page.evaluate(() => new Promise((res) => { let n = 0; const s = performance.now(); const f = (t) => { n++; if (t - s < 3000) requestAnimationFrame(f); else res(n); }; requestAnimationFrame(f); }));
    const b = pick(await client.send('Performance.getMetrics'));
    const d = (k) => ((b[k] - a[k]) / 3 * 100).toFixed(0) + '%';
    console.log(`CPU chậm ${rate}× ${py ? '(có khung Python)' : '(không khung Python)'}: ${(frames / 3).toFixed(0)} fps | bận: tổng ${d('TaskDuration')}, JS ${d('ScriptDuration')}, style ${d('RecalcStyleDuration')}, bố cục ${d('LayoutDuration')}, khác ${d('TaskOtherDuration')}`);
    await context.close();
  }
} finally { await browser.close(); server.close(); }
