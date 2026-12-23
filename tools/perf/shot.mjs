// Chụp nhanh một sân ở 1366×768 (dùng khi chỉnh giao diện). Tham số: id sân, file ảnh
import { startServer, launch, openApp } from '../../tests/lib/browser.mjs';
const [id, out] = process.argv.slice(2);
const { server, url } = await startServer();
const browser = await launch();
try {
  const { page, problems } = await openApp(browser, url);
  await page.selectOption('#fieldSelect', id);
  await page.waitForTimeout(300);
  const wrapped = await page.evaluate(() => document.querySelector('.stage-head').getBoundingClientRect().height);
  console.log('chiều cao thanh công cụ sân:', wrapped, 'problems:', problems.length);
  await page.screenshot({ path: out });
} finally { await browser.close(); server.close(); }
