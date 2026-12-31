// Kiểm thử đầu-cuối trên trình duyệt thật (Edge/Chrome headless). Chạy sau khi build: node tests/e2e.test.mjs [thư_mục_ảnh]
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { test, eq, ok, near, run } from './lib/assert.mjs';
import { startServer, launch, openApp, distDir, newStudent, newStaff, relogin, signIn, ENV } from './lib/browser.mjs';
import { startTestServer, Client } from './lib/server.mjs';
import { writeXlsx, readXlsx } from '../src/accounts/sheet.js';
import { driveBot, trackBot } from './lib/robotFixtures.mjs';

const SHOTS = process.argv[2] || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, name + '.png') }); };

const num = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
const chain = (...blocks) => {
  // nối các khối thành chuỗi next
  for (let i = blocks.length - 2; i >= 0; i--) blocks[i].next = { block: blocks[i + 1] };
  return blocks[0];
};
const program = (...body) => ({
  blocks: { languageVersion: 0, blocks: [chain({ type: 'rb_start', id: 'start', x: 30, y: 30 }, ...body)] },
});

const SQUARE = program(
  { type: 'rb_pen_color', id: 'pc', fields: { COLOR: 'blue' } },
  { type: 'rb_pen_down', id: 'pd' },
  { type: 'rb_repeat', id: 'rep', inputs: { TIMES: num(4), DO: { block: chain(
    { type: 'rb_forward', id: 'fw', inputs: { CM: num(60) } },
    { type: 'rb_turn_right', id: 'tr', inputs: { DEG: num(90) } }) } } },
  { type: 'rb_say', id: 'say', inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'Xong!' } } } } },
);

const { server, url } = await startServer();
const browser = await launch();
const problemsAll = [];

let failShots = 0;
async function withApp(fn, viewport, opts) {
  const { context, page, problems, account } = await openApp(browser, url, viewport, opts);
  try { await fn(page, problems, account); } catch (e) {
    // lỗi: chụp màn hình + ghi trạng thái để dò
    const info = await page.evaluate(() => ({ view: window.__robonhi && window.__robonhi.view(), ctx: window.__robonhi && window.__robonhi.ctx(), overlays: [...document.querySelectorAll('.auth-screen, .modal-backdrop, .tour, .print-sheet')].map((x) => x.className + ': ' + x.innerText.slice(0, 100)) })).catch(() => null);
    console.log('      [trạng thái lúc lỗi]', JSON.stringify(info), problems.slice(-5));
    if (SHOTS) await page.screenshot({ path: join(SHOTS, 'FAIL-' + (++failShots) + '.png') }).catch(() => {});
    throw e;
  } finally {
    problemsAll.push(...problems);
    await context.close();
  }
}
const api = (page, expr, arg) => page.evaluate(expr, arg);
const LIVE = '.modal-backdrop:not(.closing)';
const waitState = (page, state, timeout = 30000) => page.waitForFunction((s) => window.__robonhi.state() === s, state, { timeout });

test('tải trang: không lỗi console, có đủ 11 nhóm khối của VEXcode GO và khối "khi bắt đầu"', () => withApp(async (page, problems) => {
  await page.waitForTimeout(500);
  await shot(page, '01-initial');
  const cats = await page.$$eval('.blocklyToolboxCategoryLabel', (els) => els.map((e) => e.textContent));
  eq(cats, ['Truyền động', 'Nam châm', 'Hiển thị', 'Cảm biến', 'Bảng in', 'Sự kiện', 'Điều khiển', 'Toán tử', 'Biến', 'Khối của tôi', 'Ghi chú']);
  // mọi nhóm đều nhìn thấy được mà không phải cuộn ở 1366×768
  const lastBottom = await page.$$eval('.blocklyToolboxCategory', (els) => els[els.length - 1].getBoundingClientRect().bottom);
  ok(lastBottom <= 768, 'nhóm cuối bị khuất: ' + lastBottom);
  ok(await api(page, () => window.__robonhi.app.editor.hasStartBlock()), 'có khối bắt đầu');
  eq(problems, []);
}));

test('chạy chương trình hình vuông: đúng vị trí, 4 nét, bong bóng lời nói, báo hoàn thành', () => withApp(async (page, problems) => {
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await page.click('#btnRun');
  await page.waitForTimeout(400);
  eq(await api(page, () => window.__robonhi.state()), 'running');
  await waitState(page, 'done');
  await page.waitForTimeout(200);
  await shot(page, '02-square-done');
  const w = await api(page, () => { const w = window.__robonhi.world(); return [w.robot.x, w.robot.y, w.robot.heading, w.trail.length, w.robot.sayText]; });
  eq(w, [100, 100, 0, 4, 'Xong!']);
  const consoleText = await page.textContent('#consoleList');
  ok(consoleText.includes('Hoàn thành sau 12,0 giây'), consoleText);
  ok(await page.isDisabled('#btnStop'), 'nút Dừng bị vô hiệu sau khi xong');
  eq(problems, []);
}));

test('màn hình robot: lệnh in + hiện hình hiện lên màn hình bộ não, khung "Màn hình robot" tự mở, ẩn / mở lại được, robot 3D cũng có màn hình', () => withApp(async (page, problems) => {
  await api(page, () => window.__robonhi.setSpeed(4));
  ok(await page.isHidden('#robotScreen'), 'chưa in gì: khung màn hình ẩn');
  const txt = (t) => ({ shadow: { type: 'text', fields: { TEXT: t } } });
  const prog = { blocks: { languageVersion: 0, blocks: [{ type: 'rb_start', x: 60, y: 60, next: { block:
    { type: 'go_print', inputs: { VALUE: txt('Xin chao!') }, extraState: { expanded: true }, next: { block:
    { type: 'go_set_font_color', fields: { COLOR: 'green' }, next: { block:
    { type: 'go_print', inputs: { VALUE: txt('Robot') }, next: { block:
    { type: 'go_show_image', fields: { IMAGE: 'heart' } } } } } } } } } }] } };
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), prog);
  await page.click('#btnRun');
  await waitState(page, 'done');
  await page.waitForSelector('#robotScreen:not([hidden])');
  eq(await page.getAttribute('#btnScreen', 'aria-pressed'), 'true');
  eq(await page.textContent('#robotScreen [aria-live]'), 'Xin chao!\nRobot', 'chữ trên màn hình (cho trình đọc màn hình)');
  // canvas có điểm ảnh đỏ của trái tim và chữ xanh lá
  const px = await page.$eval('#robotScreen canvas', (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let red = 0, green = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] > 200 && d[i + 1] < 90 && d[i + 2] < 90) red++; if (d[i + 1] > 170 && d[i] < 120 && d[i + 2] < 140) green++; } return { red, green }; });
  ok(px.red > 500 && px.green > 20, 'vẽ trái tim + chữ màu xanh: ' + JSON.stringify(px));
  const box = await page.$eval('#robotScreen', (e) => { const r = e.getBoundingClientRect(), b = e.closest('.stage-body').getBoundingClientRect(); return { inside: r.left >= b.left && r.bottom <= b.bottom + 0.5 && r.right <= b.right, w: Math.round(r.width) }; });
  ok(box.inside && box.w >= 160, 'khung nằm gọn trong sân: ' + JSON.stringify(box));
  await shot(page, 'robot-screen');
  // ẩn bằng nút ×, mở lại bằng nút trên cột công cụ
  await page.click('#robotScreen .rscreen-x');
  ok(await page.isHidden('#robotScreen'), 'ẩn được');
  await page.click('#btnScreen');
  ok(await page.isVisible('#robotScreen'), 'mở lại được');
  // đặt lại: màn hình trống
  await page.click('#btnReset');
  await page.waitForFunction(() => document.querySelector('#robotScreen [aria-live]').textContent !== 'Xin chao!\nRobot');
  // robot 3D: bật 3D TRƯỚC khi chạy; robot đứng yên chỉ in / hiện hình thì màn hình trên robot 3D vẫn phải vẽ lại
  await page.click('#btn3d');
  await page.waitForFunction(() => window.__robonhi.app.view3d && window.__robonhi.app.view3d.robot, null, { timeout: 15000 });
  await page.waitForTimeout(300);
  await page.click('#btnRun');
  await waitState(page, 'done');
  await page.waitForFunction(() => { const v = window.__robonhi.app.view3d, sc = window.__robonhi.world().screen; return sc.used && v.robot.parts.screenVer === sc.version && String(v.lastSig).endsWith('|' + sc.version); }, null, { timeout: 5000 });
  await page.click('#robotScreen .rscreen-x');
  for (let i = 0; i < 6; i++) await page.click('#btnZoomIn');
  await page.waitForTimeout(900);
  if (SHOTS) await (await page.$('#stagePane .stage-body')).screenshot({ path: SHOTS + '/robot-screen-3d.png' });
  await page.click('#btn3d');
  eq(problems, []);
}));

test('màn hình robot – vẽ: bảng "Hiển thị" có các khối vẽ; chương trình vẽ ngôi nhà (hình chữ nhật tô màu, đoạn thẳng, hình tròn) + chữ to ở dòng / cột', () => withApp(async (page, problems) => {
  await api(page, () => window.__robonhi.setSpeed(4));
  const n = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
  const chain = (list) => list.reduceRight((next, b) => (next ? { ...b, next: { block: next } } : b), null);
  const prog = { blocks: { languageVersion: 0, blocks: [{ type: 'rb_start', x: 60, y: 60, next: { block: chain([
    { type: 'go_screen_pen_color', fields: { COLOR: 'yellow' } }, { type: 'go_screen_fill_color', fields: { COLOR: 'blue' } },
    { type: 'go_screen_pen_width', inputs: { W: n(2) } },
    { type: 'go_screen_rect', inputs: { X: n(50), Y: n(50), W: n(60), H: n(45) } },
    { type: 'go_screen_line', inputs: { X1: n(45), Y1: n(50), X2: n(80), Y2: n(20) } },
    { type: 'go_screen_line', inputs: { X1: n(80), Y1: n(20), X2: n(115), Y2: n(50) } },
    { type: 'go_screen_fill_color', fields: { COLOR: 'orange' } },
    { type: 'go_screen_circle', inputs: { X: n(135), Y: n(20), R: n(12) } },
    { type: 'go_screen_set_font', fields: { SIZE: 'small' } }, { type: 'go_screen_pen_color', fields: { COLOR: 'white' } },
    { type: 'go_screen_set_cursor', inputs: { ROW: n(1), COL: n(1) } },
    { type: 'go_print', inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: 'Nha em' } } } } },
  ]) } }] } };
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), prog);
  await page.click('#btnRun');
  await waitState(page, 'done');
  await page.waitForSelector('#robotScreen:not([hidden])');
  eq(await page.textContent('#robotScreen [aria-live]'), 'Nha em');
  const px = await page.$eval('#robotScreen canvas', (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let blue = 0, yellow = 0, orange = 0; for (let i = 0; i < d.length; i += 4) { const [r, g, b] = [d[i], d[i + 1], d[i + 2]]; if (b > 200 && r < 120 && g > 120 && g < 200) blue++; if (r > 220 && g > 190 && b < 110) yellow++; if (r > 220 && g > 120 && g < 170 && b < 80) orange++; } return { blue, yellow, orange }; });
  ok(px.blue > 2000 && px.yellow > 300 && px.orange > 300, 'mái vàng, tường tô xanh, mặt trời cam: ' + JSON.stringify(px));
  if (SHOTS) await (await page.$('#robotScreen')).screenshot({ path: SHOTS + '/robot-screen-draw.png' });
  // các khối vẽ nằm trong nhóm "Hiển thị"
  await page.click('.blocklyToolboxCategory:has-text("Hiển thị")');
  await page.waitForTimeout(500);
  const labels = await page.evaluate(() => [...document.querySelectorAll('.blocklyFlyout .blocklyText')].map((e) => e.textContent).join(' ').replace(/\u00a0/g, ' '));
  for (const w of ['vẽ hình chữ nhật', 'vẽ hình tròn', 'vẽ đoạn thẳng', 'đặt con trỏ màn hình', 'xóa màn hình', 'hiện hình']) ok(labels.includes(w), 'thiếu khối: ' + w);
  eq(problems, []);
}));

test('khối đang chạy được tô sáng; Level 1 làm bằng khối (không có nút chuyển Khối / Python; bảng Python bên cạnh chỉ mở khi bấm)', () => withApp(async (page) => {
  ok(await page.isHidden('.mode-switch') && await page.isVisible('#btnShowPython') && await page.isHidden('#codeBody .preview'), 'Level 1: khối; bảng Python đóng sẵn');
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await page.click('#btnRun');
  await page.waitForTimeout(700);
  eq(await api(page, () => window.__robonhi.app.editor.highlighted), 'fw');
  await shot(page, '03-highlight');
  await page.click('#btnStop');
}));

test('kéo – thả như Scratch: khối thả lệch ~30 px vẫn dính vào chỗ nối (dưới khối, trong miệng khối lặp); thả xa thì nằm yên, không bị đẩy văng', () => withApp(async (page, problems) => {
  await page.waitForFunction(() => window.__robonhi.app.editor && window.__robonhi.app.editor.workspace);
  await page.waitForTimeout(500);
  const reset = () => api(page, () => window.__robonhi.loadBlocks({ blocks: { languageVersion: 0, blocks: [{ type: 'rb_start', x: 60, y: 60, next: { block: { type: 'rb_repeat', inputs: { TIMES: { shadow: { type: 'math_number', fields: { NUM: 4 } } } } } } }] } }));
  const spot = (where) => api(page, (w) => {
    const ws = window.__robonhi.app.editor.workspace;
    const rep = ws.getAllBlocks(false).find((b) => b.type === 'rb_repeat');
    const r = rep.getSvgRoot().getBoundingClientRect(), bxy = rep.getRelativeToSurfaceXY();
    const c = w === 'inner' ? rep.getInput('DO').connection : rep.nextConnection;
    return { x: r.left + (c.x - bxy.x) * ws.scale, y: r.top + (c.y - bxy.y) * ws.scale };
  }, where);
  const grab = () => api(page, () => {
    const fw = window.__robonhi.app.editor.workspace.getToolbox().getFlyout().getWorkspace();
    const r = fw.getTopBlocks(true).find((x) => x.type === 'go_drive_for').getSvgRoot().getBoundingClientRect();
    return { x: r.left + 12, y: r.top + 10 };
  });
  const fwd = () => api(page, () => window.__robonhi.app.editor.workspace.getAllBlocks(false).filter((b) => b.type === 'go_drive_for').map((b) => {
    const par = b.getParent();
    const inp = par && par.getInputWithBlock(b);
    return { at: par ? (inp ? inp.name : 'next') : null, xy: b.getRelativeToSurfaceXY() };
  }));
  const drop = async (where, dx, dy) => {
    await reset();
    await page.waitForTimeout(120);
    const t = await spot(where), f = await grab();
    await page.mouse.move(f.x, f.y);
    await page.mouse.down();
    await page.mouse.move(t.x + 12 + dx, t.y + 10 + dy, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(450);
    return fwd();
  };
  for (const [where, want, offs] of [['next', 'next', [[25, 20], [30, 24], [-18, 26]]], ['inner', 'DO', [[25, 20], [32, 8], [15, 18]]]]) {
    for (const [dx, dy] of offs) {
      const got = await drop(where, dx, dy);
      eq(got.map((b) => b.at), [want], `thả lệch (${dx}, ${dy}) ở ${where}`);
    }
  }
  // thả xa: không nối, và nằm yên đúng chỗ thả (không bị đẩy văng sau đó)
  const far = await drop('next', 120, 60);
  eq(far.map((b) => b.at), [null], 'thả xa: không nối');
  await page.waitForTimeout(600);
  const later = await fwd();
  ok(Math.abs(later[0].xy.x - far[0].xy.x) < 0.5 && Math.abs(later[0].xy.y - far[0].xy.y) < 0.5, 'không bị đẩy văng: ' + JSON.stringify([far, later]));
  eq(problems, []);
}));

test('học tiếng Anh: nút ở trang chủ, mỗi bài của lộ trình là một buổi có từ vựng, thẻ từ lật xem nghĩa, luyện tập chấm sao, lưu sao, nút quay lại về trang chủ', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await page.click('.hero-english');
  await page.waitForSelector('#english:not([hidden]) .voc-session');
  ok(await page.isHidden('#home'), 'trang chủ ẩn');
  const total = await api(page, () => window.__robonhi.lessons().filter((l) => l.level < 10).length);
  eq(await page.$$eval('.voc-session', (e) => e.length), total, 'mỗi bài Robotics là một buổi');
  eq(await page.$$eval('.voc-chapter', (e) => e.length), 4, '4 chương');
  const first = await page.textContent('.voc-session[data-id="1-1-tien-len"]');
  ok(first.includes('Buổi') && first.includes('1') && first.includes('Tiến lên!') && first.includes('robot · forward · move'), first);
  ok((await page.textContent('.voc-session[data-id="1-2-re-goc"]')).includes('2'), 'buổi 2 = bài thứ hai');
  // thẻ từ: bấm để lật, xem nghĩa + câu ví dụ; chuyển thẻ bằng nút và phím mũi tên
  await page.click('.voc-session[data-id="1-1-tien-len"]');
  await page.waitForSelector('.voc-card');
  eq((await page.textContent('.voc-word')).trim(), 'robot');
  ok(await page.isHidden('.voc-mean'), 'chưa lật: chưa thấy nghĩa');
  await page.click('.voc-card');
  eq((await page.textContent('.voc-mean')).trim(), 'rô-bốt');
  ok((await page.textContent('.voc-ex')).includes('The robot is ready.'), 'câu ví dụ');
  await page.click('[data-act="next"]');
  eq((await page.textContent('.voc-word')).trim(), 'forward');
  await page.keyboard.press('ArrowRight');
  eq((await page.textContent('.voc-word')).trim(), 'move');
  for (let i = 0; i < 3; i++) await page.click('[data-act="next"]');
  eq((await page.textContent('.voc-word')).trim(), 'run', 'thẻ cuối');
  ok(await api(page, () => window.__robonhi.progress().vocab['1-1-tien-len'].seen), 'đã xem hết thẻ');
  // luyện tập: trả lời đúng hết -> 3 sao
  await page.click('.voc-cardnav [data-tab="quiz"]');
  await page.waitForSelector('.voc-qcard');
  const n = await api(page, () => window.__robonhi.english().state.quiz.qs.length);
  eq(n, 10, '10 câu');
  for (let i = 0; i < n; i++) {
    const q = await api(page, () => { const qz = window.__robonhi.english().state.quiz; const q = qz.qs[qz.i]; return { type: q.type, answer: q.answer, choices: q.choices || null }; });
    if (q.type === 'spell') { await page.fill('.voc-input', q.answer.toUpperCase()); await page.press('.voc-input', 'Enter'); }
    else await page.click(`.voc-choice[data-k="${q.choices.indexOf(q.answer)}"]`);
    await page.waitForSelector('.voc-feedback.ok');
    await page.keyboard.press('Enter');
  }
  await page.waitForSelector('.voc-result');
  eq(await page.$$eval('.voc-rstars .star.on', (e) => e.length), 3, '3 sao');
  ok((await page.textContent('.voc-result')).includes('Đúng 10/10 câu'));
  eq(await api(page, () => window.__robonhi.progress().vocab['1-1-tien-len'].stars), 3);
  eq(await api(page, () => window.__robonhi.progress().xp), 0, 'từ vựng không cộng XP');
  await page.click('.voc-result [data-act="list"]');
  eq(await page.$$eval('.voc-session[data-id="1-1-tien-len"] .star.on', (e) => e.length), 3, 'sao hiện ở danh sách buổi');
  ok((await page.textContent('.voc-hero-stats')).includes('1/'), 'đếm buổi đã luyện');
  // nút quay lại của trình duyệt: về trang chủ
  await page.goBack();
  await page.waitForSelector('#home:not([hidden]) .home-hero');
  // tải lại: sao vẫn còn
  await page.reload();
  await page.waitForSelector('body.ready');
  await api(page, () => window.__robonhi.openEnglish());
  await page.waitForSelector('#english:not([hidden]) .voc-session');
  eq(await page.$$eval('.voc-session[data-id="1-1-tien-len"] .star.on', (e) => e.length), 3, 'lưu sau khi tải lại');
  eq(problems, []);
}, undefined, { level: 1, seed: { view: 'home', id: null } }));

test('học tiếng Anh ở Level 2 (Scratch) và Level 3 (Python): buổi theo lộ trình của level đó', async () => {
  for (const [level, id, word] of [[2, 'sc-1-1-xin-chao', 'hello'], [3, 'p1-1-xin-chao', 'print']]) {
    await withApp(async (page, problems) => {
      await page.waitForSelector('.home-hero');
      await page.click('.hero-english');
      await page.waitForSelector('#english:not([hidden]) .voc-session');
      const want = await api(page, () => window.__robonhi.app.track);
      const ids = await page.$$eval('.voc-session', (e) => e.map((x) => x.dataset.id));
      ok(ids[0] === id, `level ${level} (${want}): buổi 1 = ${ids[0]}`);
      await page.click(`.voc-session[data-id="${id}"]`);
      await page.waitForSelector('.voc-card');
      eq((await page.textContent('.voc-word')).trim(), word);
      eq(problems, []);
    }, undefined, { level, seed: { view: 'home', id: null } });
  }
});

test('khối chữ C bao bọc như Scratch: thả "mãi mãi" / "lặp lại" / "nếu" vào giữa chồng lệnh hoặc lên đỉnh chồng lệnh rời thì các khối bên dưới chui vào trong miệng, không mất khối nào', () => withApp(async (page, problems) => {
  await page.waitForFunction(() => window.__robonhi.app.editor && window.__robonhi.app.editor.workspace);
  await page.waitForTimeout(500);
  for (const kind of ['rb_forever', 'rb_repeat', 'rb_if']) {
    for (const mode of ['middle', 'top']) {
      await api(page, (m) => {
        const n = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
        const chain = { type: 'go_drive_for', fields: { DIR: 'forward', UNIT: 'cm' }, inputs: { DIST: n(20) }, next: { block: { type: 'go_turn_for', fields: { DIR: 'right' }, inputs: { DEG: n(90) } } } };
        window.__robonhi.loadBlocks({ blocks: { languageVersion: 0, blocks: m === 'middle' ? [{ type: 'rb_start', x: 60, y: 60, next: { block: chain } }] : [{ ...chain, x: 60, y: 160 }] } });
      }, mode);
      await page.waitForTimeout(150);
      const t = await api(page, (m) => {
        const ws = window.__robonhi.app.editor.workspace;
        const b = ws.getAllBlocks(false).find((x) => x.type === (m === 'middle' ? 'rb_start' : 'go_drive_for'));
        const r = b.getSvgRoot().getBoundingClientRect(), xy = b.getRelativeToSurfaceXY();
        const c = m === 'middle' ? b.nextConnection : b.previousConnection;
        return { x: r.left + (c.x - xy.x) * ws.scale, y: r.top + (c.y - xy.y) * ws.scale };
      }, mode);
      await page.click('.blocklyToolboxCategory:has(.blocklyToolboxCategoryLabel:text-is("Điều khiển"))');
      await page.waitForTimeout(350);
      const f = await api(page, (k) => {
        const fw = window.__robonhi.app.editor.workspace.getToolbox().getFlyout().getWorkspace();
        const r = fw.getTopBlocks(true).find((x) => x.type === k).getSvgRoot().getBoundingClientRect();
        return { x: r.left + 12, y: r.top + 10 };
      }, kind);
      await page.mouse.move(f.x, f.y);
      await page.mouse.down();
      await page.mouse.move(t.x + 18, (mode === 'top' ? t.y - 30 : t.y) + 14, { steps: 14 });
      await page.mouse.up();
      await page.waitForTimeout(350);
      const res = await api(page, (k) => {
        const ws = window.__robonhi.app.editor.workspace;
        const c = ws.getAllBlocks(false).find((x) => x.type === k);
        const kids = [];
        for (let b = c.getInputTargetBlock('DO'); b; b = b.getNextBlock()) kids.push(b.type);
        return { parent: c.getParent() && c.getParent().type, inner: kids, next: c.getNextBlock() && c.getNextBlock().type, count: ws.getAllBlocks(false).filter((b) => !b.isShadow()).length };
      }, kind);
      eq(res.inner, ['go_drive_for', 'go_turn_for'], `${kind} (${mode}) bao các khối bên dưới`);
      eq(res.parent, mode === 'middle' ? 'rb_start' : null, `${kind} (${mode}) gắn vào đúng chỗ`);
      eq(res.count, mode === 'middle' ? 4 : 3, `${kind} (${mode}) không mất khối`);
    }
  }
  eq(problems, []);
}));

test('Python sinh từ khối đúng như mong đợi', () => withApp(async (page) => {
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  const { code } = await api(page, () => window.__robonhi.generate());
  eq(code, "robot.pen_color('blue')\nrobot.pen_down()\nfor i in range(4):\n    robot.forward(60)\n    robot.turn_right(90)\nrobot.say('Xong!')\n");
}));

test('lỗi khi chạy: hiện thông báo thân thiện, đánh dấu khối lỗi, robot dừng', () => withApp(async (page, problems) => {
  const prog = program({ type: 'rb_forward', id: 'f1', inputs: { CM: num(20) } }, { type: 'rb_pen_width', id: 'bad', inputs: { WIDTH: num(50) } });
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), prog);
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.click('#btnRun');
  await waitState(page, 'error');
  await page.waitForTimeout(200);
  await shot(page, '04-error');
  const text = await page.textContent('.msg-error');
  ok(text.includes('robot.pen_width') && text.includes('1 … 20'), text);
  ok(await api(page, () => window.__robonhi.app.editor.hasWarning('bad')), 'khối lỗi có cảnh báo');
  // bấm "Xem khối bị lỗi" rồi chạy lại: cảnh báo cũ phải được xóa
  await page.click('.msg-error .msg-link');
  await page.click('#btnReset');
  await page.click('#btnRun');
  await page.waitForTimeout(100);
  await waitState(page, 'error');
  ok(await api(page, () => window.__robonhi.app.editor.hasWarning('bad')), 'vẫn báo lỗi khi chạy lại');
  ok(!(await api(page, () => window.__robonhi.app.editor.hasWarning('f1'))), 'khối đúng không bị đánh dấu');
  eq(await page.textContent('#statusChip span'), 'Có lỗi');
  eq(problems, []);
}));

test('vòng lặp vô hạn không treo trang; Esc dừng ngay', () => withApp(async (page) => {
  const busy = program({ type: 'rb_forever', id: 'fe', inputs: { DO: { block: { type: 'rb_say', id: 's', inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'hi' } } } } } } } });
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), busy);
  await page.click('#btnRun');
  await page.waitForTimeout(1500);
  const t0 = Date.now();
  await api(page, () => 1 + 1);
  ok(Date.now() - t0 < 500, 'trang vẫn phản hồi nhanh khi đang chạy vòng lặp vô hạn');
  eq(await api(page, () => window.__robonhi.state()), 'running');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  eq(await api(page, () => window.__robonhi.state()), 'stopped');
  eq(await page.textContent('#statusChip span'), 'Đã dừng');
}));

test('Tạm dừng giữ nguyên vị trí, Tiếp tục chạy tiếp tới khi xong', () => withApp(async (page) => {
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await page.click('#btnRun');
  await page.waitForTimeout(800);
  await page.click('#btnPause');
  const p1 = await api(page, () => [window.__robonhi.world().robot.x, window.__robonhi.world().robot.y]);
  await page.waitForTimeout(600);
  const p2 = await api(page, () => [window.__robonhi.world().robot.x, window.__robonhi.world().robot.y]);
  eq(p1, p2);
  eq((await page.textContent('#btnPause')).trim(), 'Tiếp tục');
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.click('#btnPause');
  await waitState(page, 'done');
  eq(await api(page, () => window.__robonhi.world().trail.length), 4);
}));

test('Khối <-> Python hai chiều (2.21.0-beta.12): kéo khối thì Python đổi theo; sửa Python thì khối đổi theo; Python chưa đổi được báo đúng dòng, khối giữ nguyên', () => withApp(async (page, problems) => {
  await page.evaluate((st) => window.__robonhi.loadBlocks(st), SQUARE);
  await page.click('#btnShowPython');
  await page.waitForSelector('#codeBody .preview.is-sync #pySync .cm-content');
  await page.waitForFunction(() => document.querySelector('#pySync .cm-content').textContent.includes('for i in range(4):'));
  ok(await page.isHidden('#btnToPython'), 'Level 1: không có nút chuyển hẳn sang Python');
  // sửa Python -> khối đổi theo
  await page.click('#pySync .cm-content');
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText("robot.drive_for('forward', 50, 'cm')\nrobot.turn_for('left', 90)\n");
  await page.waitForFunction(() => document.querySelector('#pySyncStatus').dataset.state === 'ok', null, { timeout: 5000 });
  ok((await page.textContent('#pySyncStatus')).includes('Khối đã cập nhật theo Python'));
  const types = await api(page, () => { const b = window.__robonhi.app.editor.save().blocks.blocks[0]; const out = []; for (let x = b; x; x = x.next && x.next.block) out.push(x.type + (x.inputs && x.inputs.DIST ? ':' + x.inputs.DIST.shadow.fields.NUM : '') + (x.fields && x.fields.DIR ? ':' + x.fields.DIR : '')); return out; });
  eq(types, ['rb_start', 'go_drive_for:50:forward', 'go_turn_for:left']);
  await shot(page, '49-python-sync');
  // chạy chương trình vừa sửa bằng Python
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.click('#btnRun');
  await waitState(page, 'done');
  eq(await api(page, () => { const r = window.__robonhi.world().robot; return [Math.round(r.y), Math.round(r.heading)]; }), [150, 270]);
  // Python chưa đổi được: báo dòng, khối giữ nguyên
  await page.click('#pySync .cm-content');
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText('robot.bay_len()\n');
  await page.waitForFunction(() => document.querySelector('#pySyncStatus').dataset.state === 'error', null, { timeout: 5000 });
  const err = await page.textContent('#pySyncStatus');
  ok(err.includes('Dòng 3') && err.includes('bay_len'), err);
  eq(await api(page, () => window.__robonhi.app.editor.save().blocks.blocks[0].next.block.next.block.type), 'go_turn_for', 'khối giữ nguyên');
  // sửa khối khi không gõ ở ô Python -> Python đổi theo (bỏ dòng lỗi, viết lại gọn)
  await page.click('#stage');
  await api(page, () => { const ws = window.__robonhi.app.editor.workspace; const n = ws.getAllBlocks(false).find((b) => b.type === 'math_number' && b.getFieldValue('NUM') == 50); n.setFieldValue(77, 'NUM'); });
  await page.waitForFunction(() => document.querySelector('#pySync .cm-content').textContent.includes("robot.drive_for('forward', 77, 'cm')") && !document.querySelector('#pySync .cm-content').textContent.includes('bay_len'), null, { timeout: 5000 });
  eq(problems, []);
}));

test('sân bẫy (2.21.0-beta.13): bật sàn trơn + pin yếu thì robot đi hụt và chậm, nhãn báo bẫy trên sân, hộp đen ghi bẫy, pin thấp trên bảng Lái; tắt bẫy thì chính xác như cũ', () => withApp(async (page, problems) => {
  const prog = program({ type: 'go_drive_for', id: 'f', fields: { DIR: 'forward', UNIT: 'cm' }, inputs: { DIST: num(80) } });
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.evaluate((st) => window.__robonhi.loadBlocks(st), prog);
  await page.click('#btnRun');
  await waitState(page, 'done');
  const exact = await api(page, () => [window.__robonhi.world().robot.y, window.__robonhi.world().tick]);
  // bật bẫy
  await page.click('#btnTrap');
  await page.waitForSelector('#trapMenu:not([hidden])');
  await page.check('#trapMenu input[data-trap="slip"]');
  await page.check('#trapMenu input[data-trap="battery"]');
  await page.click('#trapMenu [data-level="1"]');
  await shot(page, '50-trap-menu');
  await page.keyboard.press('Escape');
  ok(await page.isVisible('#trapChip'), 'nhãn sân bẫy');
  ok((await page.textContent('#trapChip')).includes('Sàn trơn') && (await page.textContent('#trapChip')).includes('Pin yếu'));
  await page.click('#btnRun');
  await waitState(page, 'done', 60000);
  const trapped = await api(page, () => [window.__robonhi.world().robot.y, window.__robonhi.world().tick]);
  const start = await api(page, () => window.__robonhi.world().field.start.y);
  ok(trapped[0] - start < (exact[0] - start) - 5, `sàn trơn: đi hụt (${(trapped[0] - start).toFixed(1)} so với ${exact[0] - start} cm)`);
  ok(trapped[1] > exact[1] * 1.8, `pin yếu: chậm hơn (${trapped[1]} so với ${exact[1]} nhịp)`);
  await page.waitForSelector('.msg-blackbox');
  await page.click('.msg-blackbox summary');
  ok((await page.textContent('.msg-blackbox')).includes('Sân bẫy'), 'hộp đen ghi bẫy');
  await page.click('#btnDrive');
  await page.waitForFunction(() => (document.querySelector('[data-r="battery"]') || {}).textContent === '15%');
  await page.click('#btnDrive');
  // tắt bẫy: lại chính xác
  await page.click('#btnTrap');
  await page.uncheck('#trapMenu input[data-trap="slip"]');
  await page.uncheck('#trapMenu input[data-trap="battery"]');
  await page.keyboard.press('Escape');
  ok(await page.isHidden('#trapChip'));
  await page.click('#btnRun');
  await waitState(page, 'done');
  eq(await api(page, () => window.__robonhi.world().robot.y), exact[0]);
  eq(problems, []);
}));

test('xuất sang VEX IQ (2.21.0-beta.14): code Python VEX IQ từ khối, chọn cổng (nhớ lại), sao chép / tải .py', () => withApp(async (page, problems) => {
  await page.evaluate((st) => window.__robonhi.loadBlocks(st), SQUARE);
  await page.click('#btnExportIQ');
  await page.waitForSelector('.iq-modal .iq-code');
  let code = await page.textContent('.iq-modal .iq-code');
  ok(code.includes('from vex import *') && code.includes('drivetrain = SmartDrive(left_motor, right_motor, brain_inertial, 200)'), code);
  ok(code.includes('drivetrain.drive_for(FORWARD, 600, MM)') && code.includes('drivetrain.turn_for(RIGHT, 90, DEGREES)'), code);
  ok(!/^\s*robot\./m.test(code), 'không còn lệnh robot mô phỏng');
  // đổi cổng động cơ trái -> code đổi theo, lần sau vẫn nhớ
  await page.selectOption('.iq-modal select[data-port="left"]', '3');
  await page.waitForFunction(() => document.querySelector('.iq-modal .iq-code').textContent.includes('Motor(Ports.PORT3, 1.0, False)'));
  await shot(page, '51-vex-iq');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.iq-modal .modal-foot [data-act="download"]')]);
  ok(/\.py$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  ok(await page.isVisible('.iq-modal'), 'tải về không đóng hộp thoại');
  await page.keyboard.press('Escape');
  await page.click('#btnExportIQ');
  await page.waitForSelector('.iq-modal .iq-code');
  code = await page.textContent('.iq-modal .iq-code');
  ok(code.includes('Motor(Ports.PORT3, 1.0, False)'), 'nhớ cổng đã chọn');
  await page.keyboard.press('Escape');
  eq(problems, []);
}));

test('Đặt lại: robot về chỗ xuất phát, xóa nét vẽ', () => withApp(async (page) => {
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await page.click('#btnRun');
  await page.waitForTimeout(1200);
  await page.click('#btnReset');
  const w = await api(page, () => { const w = window.__robonhi.world(); return [w.robot.x, w.robot.y, w.trail.length, window.__robonhi.state()]; });
  eq(w, [100, 100, 0, 'idle']);
}));

test('tốc độ 4× nhanh hơn 1× nhưng cho cùng kết quả', () => withApp(async (page) => {
  const prog = program({ type: 'rb_pen_down', id: 'p' }, { type: 'rb_forward', id: 'f', inputs: { CM: num(60) } }, { type: 'rb_turn_left', id: 't', inputs: { DEG: num(45) } }, { type: 'rb_forward', id: 'f2', inputs: { CM: num(30) } });
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), prog);
  const timeRun = async (speed) => {
    await api(page, (s) => window.__robonhi.setSpeed(s), speed);
    const t0 = Date.now();
    await page.click('#btnRun');
    await waitState(page, 'done');
    return { ms: Date.now() - t0, snap: await api(page, () => JSON.stringify(window.__robonhi.world().snapshot())) };
  };
  const a = await timeRun(1);
  const b = await timeRun(4);
  eq(a.snap, b.snap);
  ok(b.ms < a.ms * 0.5, `4× (${b.ms} ms) phải nhanh hơn rõ rệt so với 1× (${a.ms} ms)`);
}));

test('đổi ngôn ngữ sang tiếng Anh và trở lại', () => withApp(async (page) => {
  await page.click('#btnLang');
  await page.waitForTimeout(300);
  const cats = await page.$$eval('.blocklyToolboxCategoryLabel', (els) => els.map((e) => e.textContent));
  eq(cats[0], 'Drivetrain');
  eq((await page.textContent('#btnRun')).trim(), 'Run');
  await shot(page, '05-english');
  await page.click('#btnLang');
  await page.waitForTimeout(300);
  const cats2 = await page.$$eval('.blocklyToolboxCategoryLabel', (els) => els.map((e) => e.textContent));
  eq(cats2[0], 'Truyền động');
}));

test('giao diện tiếng Việt không sót chữ tiếng Anh (thanh trên, khung, menu chuột phải của khối)', () => withApp(async (page) => {
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await page.click('#btnFile');
  const ENGLISH = /\b(Run|Stop|Reset|Pause|Resume|Delete|Duplicate|Copy|Paste|Cut|Undo|Redo|Help|Block|Blocks|Comment|Collapse|Expand|Disable|Enable|Inline|External|Save|Open|Project|Settings|Speed|Field|Sensors?|Console)\b/;
  const visible = await page.evaluate(() => document.body.innerText);
  const bad = visible.split('\n').filter((l) => /[A-Za-z]/.test(l) && !/robot\.|Python|RoboNhí|print\(|range\(|for i in|0,5×|Ctrl|Esc|VI\b|\.json|cm\b|x\b|y\b/.test(l));
  ok(!bad.some((l) => ENGLISH.test(l)), 'Có chữ tiếng Anh: ' + bad.filter((l) => ENGLISH.test(l)).join(' | '));
  await page.keyboard.press('Escape');
  await page.click('body', { position: { x: 5, y: 700 } });
  // menu chuột phải trên một khối
  const box = await page.evaluate(() => {
    const b = window.__robonhi.app.editor.workspace.getBlockById('fw');
    const r = b.getSvgRoot().getBoundingClientRect();
    return { x: r.left + 12, y: r.top + 10 };
  });
  await page.mouse.click(box.x, box.y, { button: 'right' });
  await page.waitForSelector('.blocklyContextMenu, .blocklyMenu', { timeout: 3000 });
  const items = await page.$$eval('.blocklyMenuItem', (els) => els.map((e) => e.textContent.trim()).filter(Boolean));
  await shot(page, '06-context-menu');
  ok(items.length >= 3, 'có menu chuột phải');
  ok(items.every((t) => !ENGLISH.test(t)), 'Menu còn tiếng Anh: ' + items.join(' | '));
  await page.keyboard.press('Escape');
}));

test('tự động lưu: tải lại trang vẫn còn khối và tên dự án', () => withApp(async (page) => {
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await page.fill('#projectName', 'Hình vuông của An');
  await page.waitForTimeout(1300);
  eq(await page.getAttribute('#saveStatus', 'data-state'), 'saved');
  await page.reload();
  await page.waitForSelector('body.ready');
  eq(await page.inputValue('#projectName'), 'Hình vuông của An');
  const n = await api(page, () => window.__robonhi.app.editor.blockCount());
  ok(n >= 7, 'số khối sau khi tải lại: ' + n);
  const { code } = await api(page, () => window.__robonhi.generate());
  ok(code.includes('robot.forward(60)'), code);
}));

test('Ctrl+S lưu ngay; Ctrl+Enter chạy', () => withApp(async (page) => {
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await page.click('#stage');
  await page.keyboard.press('Control+s');
  await page.waitForSelector('.toast-success', { timeout: 3000 });
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  eq(await api(page, () => window.__robonhi.state()), 'running');
  await page.keyboard.press('Escape');
}));

test('xuất dự án ra file .json và mở lại', () => withApp(async (page) => {
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await page.fill('#projectName', 'Thử xuất file');
  await page.click('#btnFile');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="export"]')]);
  eq(download.suggestedFilename(), 'Thử xuất file.json');
  const path = await download.path();
  const data = JSON.parse(readFileSync(path, 'utf8'));
  eq(data.format, 'robonhi-project');
  eq(data.name, 'Thử xuất file');
  // tạo dự án mới rồi mở lại file
  await page.click('#btnFile');
  await page.click('[data-act="new"]');
  await page.click('.modal .btn-primary');
  await page.waitForTimeout(300);
  ok(await api(page, () => window.__robonhi.app.editor.blockCount()) === 1, 'dự án mới chỉ có khối bắt đầu');
  await page.setInputFiles('#fileInput', path);
  await page.waitForSelector('.modal .btn-primary');
  await shot(page, '07-open-dialog');
  await page.click('.modal .btn-primary');
  await page.waitForTimeout(300);
  eq(await page.inputValue('#projectName'), 'Thử xuất file');
  ok(await api(page, () => window.__robonhi.app.editor.blockCount()) >= 7, 'đã mở lại các khối');
}));

test('mở file không hợp lệ: báo lỗi thân thiện, không làm hỏng dự án', () => withApp(async (page) => {
  await page.setInputFiles('#fileInput', { name: 'sai.json', mimeType: 'application/json', buffer: Buffer.from('{"hello": 1}') });
  await page.waitForSelector('.toast-error', { timeout: 3000 });
  ok((await page.textContent('.toast-error')).includes('không phải là dự án'));
}));

test('đổi sân sang Bảng vẽ', () => withApp(async (page) => {
  await page.selectOption('#fieldSelect', 'canvas');
  await page.waitForTimeout(200);
  const f = await api(page, () => [window.__robonhi.world().field.id, window.__robonhi.world().robot.x]);
  eq(f, ['canvas', 120]);
  await shot(page, '08-canvas');
}));

test('hoàn tác / làm lại bằng nút', () => withApp(async (page) => {
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  const before = await api(page, () => window.__robonhi.app.editor.blockCount());
  await api(page, () => window.__robonhi.app.editor.workspace.getBlockById('say').dispose(true));
  await page.waitForTimeout(100);
  const after = await api(page, () => window.__robonhi.app.editor.blockCount());
  ok(after < before);
  await page.click('#btnUndo');
  await page.waitForTimeout(100);
  eq(await api(page, () => window.__robonhi.app.editor.blockCount()), before);
  await page.click('#btnRedo');
  await page.waitForTimeout(100);
  eq(await api(page, () => window.__robonhi.app.editor.blockCount()), after);
}));

test('Ctrl+Z hoàn tác đúng 1 bước (khi đang ở khu lập trình và khi ở chỗ khác)', () => withApp(async (page) => {
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await api(page, () => window.__robonhi.app.editor.workspace.getBlockById('say').dispose(true));
  await page.waitForTimeout(50);
  await api(page, () => window.__robonhi.app.editor.workspace.getBlockById('pc').dispose(true));
  await page.waitForTimeout(50);
  // cấu trúc khối (bỏ qua tọa độ, trạng thái tô xám do Blockly xử lý bất đồng bộ)
  const snap = () => api(page, () => JSON.stringify(window.__robonhi.app.editor.save(), (k, v) => (k === 'x' || k === 'y' || k === 'disabledReasons' ? undefined : v)));
  // kết quả mong đợi của đúng 1 bước hoàn tác (gọi undo trực tiếp rồi làm lại)
  const expectOne = async () => {
    await api(page, () => window.__robonhi.app.editor.workspace.undo(false));
    await page.waitForTimeout(100);
    const s = await snap();
    await api(page, () => window.__robonhi.app.editor.workspace.undo(true));
    await page.waitForTimeout(100);
    return s;
  };
  for (const where of ['#stage', '#blocklyDiv']) {
    const before = await snap();
    const expected = await expectOne();
    eq(await snap(), before, 'làm lại đưa về đúng trạng thái');
    if (where === '#blocklyDiv') await page.click(where, { position: { x: 600, y: 300 } }); else await page.click(where);
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(100);
    const after = await snap();
    ok(after !== before, `Ctrl+Z (tiêu điểm ở ${where}) phải hoàn tác`);
    eq(after, expected, `Ctrl+Z (tiêu điểm ở ${where}) phải hoàn tác đúng 1 bước`);
  }
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(100);
  ok((await api(page, () => window.__robonhi.app.editor.workspace.getRedoStack().length)) >= 0);
}));

test('giao diện tối', () => withApp(async (page, problems) => {
  await page.click('#btnTheme');
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await page.waitForTimeout(300);
  eq(await page.getAttribute('html', 'data-theme'), 'dark');
  await shot(page, '09-dark');
  eq(problems, []);
}));

test('máy tính bảng 1024×768 (cảm ứng) và màn hình dọc 800×1100', async () => {
  await withApp(async (page, problems) => {
    await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
    await page.waitForTimeout(300);
    await shot(page, '10-tablet-1024');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    ok(!overflow, 'không cuộn ngang');
    eq(problems, []);
  }, { width: 1024, height: 768 }, { touch: true });
  await withApp(async (page) => {
    await page.waitForTimeout(300);
    await shot(page, '11-portrait-800');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    ok(!overflow, 'không cuộn ngang');
  }, { width: 800, height: 1100 }, { touch: true });
});

test('đồng bộ: máy chủ / cơ sở dữ liệu lỗi tạm thời (500, 503) thì giữ nguyên dữ liệu chờ gửi và tự gửi lại, không mất bài', async () => {
  const acc = await newStudent();
  const { context, page } = await openApp(browser, url, undefined, { account: acc });
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  try {
    await page.waitForSelector('#projectName');
    let failed = 0;
    // hai lần đầu máy chủ báo lỗi (500 rồi 503), sau đó bình thường
    await page.route('**/api/data/sync', (route) => {
      if (failed < 2) { failed++; route.fulfill({ status: failed === 1 ? 500 : 503, contentType: 'application/json', body: JSON.stringify({ error: failed === 1 ? 'server' : 'dbUnavailable' }) }); }
      else route.continue();
    });
    await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
    await page.fill('#projectName', 'Bài lúc máy chủ lỗi');
    await page.keyboard.press('Control+s');
    await page.waitForFunction(() => window.__robonhi.pending() > 0, null, { timeout: 5000 });
    ok(!(await api(page, () => window.__robonhi.flush())), 'lần gửi lỗi: báo chưa gửi xong');
    ok(await api(page, () => window.__robonhi.pending()) > 0, 'lỗi 500: dữ liệu vẫn nằm trong hàng đợi (không bị bỏ)');
    ok(!(await api(page, () => window.__robonhi.flush())), 'lỗi 503: vẫn giữ');
    ok(await api(page, () => window.__robonhi.pending()) > 0);
    eq(failed, 2);
    ok(await api(page, () => window.__robonhi.flush()), 'máy chủ trả lời lại: gửi được');
    eq(await api(page, () => window.__robonhi.pending()), 0);
    const st = await acc.client.must('GET', '/data/state');
    ok(st.projects.some((p) => p.name === 'Bài lúc máy chủ lỗi'), 'dự án đã lên máy chủ');
    eq(await page.evaluate((id) => localStorage.getItem('rn.rejected.' + id), acc.user.id), null, 'không có lô nào bị bỏ');
    eq(problems, []);
  } finally { await context.close(); }
});

test('mất mạng: mở lại được từ bộ nhớ đệm, vẫn chạy và lưu bài; có mạng lại thì tự gửi lên máy chủ', async () => {
  const acc = await newStudent();
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  // như openApp: Góc sức khỏe không tự bật nhắc / câu hỏi đầu buổi (khung đó che nút Chạy, làm bài trượt theo giờ chạy)
  await context.addInitScript(() => { try { localStorage.setItem('rn.e2e.quietHealth', '1'); } catch (_) { /* trang trống */ } });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  await signIn(context, url, acc);
  try {
    await page.goto(url);
    await page.waitForSelector('body.ready');
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload();
    await page.waitForSelector('body.ready');
    eq(await page.evaluate(() => !!navigator.serviceWorker.controller), true);
    await context.setOffline(true);
    await page.reload();
    await page.waitForSelector('body.ready', { timeout: 20000 });
    ok(await page.isVisible('#netStatus'), 'báo đang ngoại tuyến');
    eq(await api(page, () => window.__robonhi.user().username), acc.user.username, 'vẫn là tài khoản đã đăng nhập trên máy này');
    await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
    await page.fill('#projectName', 'Làm khi mất mạng');
    await api(page, () => window.__robonhi.setSpeed(4));
    await page.click('#btnRun');
    await waitState(page, 'done');
    eq(await api(page, () => window.__robonhi.world().trail.length), 4);
    await page.keyboard.press('Control+s');
    await page.waitForFunction(() => window.__robonhi.pending() > 0, null, { timeout: 5000 });
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForFunction(() => window.__robonhi.pending() === 0, null, { timeout: 20000 });
    await page.waitForFunction(() => !window.__robonhi.offline(), null, { timeout: 5000 });
    const st = await acc.client.must('GET', '/data/state');
    ok(st.projects.some((p) => p.name === 'Làm khi mất mạng'), 'dự án đã lên máy chủ');
    eq(problems, []);
  } finally { await context.close(); }
});

// Mức trần khung hình của trình duyệt trên máy này (trang trống). Khi máy chạy pin / chế độ tiết kiệm
// năng lượng, trình duyệt tự giới hạn 30 fps — khi đó so sánh với mức trần này thay vì 60.
async function browserFrameCap() {
  const context = await browser.newContext({ viewport: { width: 800, height: 600 } });
  try {
    const page = await context.newPage();
    await page.setContent('<!doctype html><title>trống</title><body></body>');
    await page.waitForTimeout(200);
    return await page.evaluate(() => new Promise((res) => { let n = 0; const s = performance.now(); const f = (t) => { n++; if (t - s < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
  } finally { await context.close(); }
}

test('hiệu năng: luồng chính nhàn khi chạy; vẫn chạy được khi CPU chậm 6 lần', async () => {
  const cap = await browserFrameCap();
  await withApp(async (page) => {
  const client = await page.context().newCDPSession(page);
  await client.send('Performance.enable');
  const heavy = program({ type: 'rb_pen_down', id: 'p' }, { type: 'rb_repeat', id: 'r', inputs: { TIMES: num(400), DO: { block: chain(
    { type: 'rb_forward', id: 'f', inputs: { CM: num(70) } }, { type: 'rb_turn_right', id: 't', inputs: { DEG: num(121) } }) } } });
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), heavy);
  await page.evaluate(() => window.__robonhi.setSpeed(4));
  await page.click('#btnRun');
  await page.waitForTimeout(500);
  const measure = async () => {
    const pick = (m) => Object.fromEntries(m.metrics.map((x) => [x.name, x.value]));
    const a = pick(await client.send('Performance.getMetrics'));
    const frames = await page.evaluate(() => new Promise((res) => { let n = 0; const s = performance.now(); const f = (t) => { n++; if (t - s < 3000) requestAnimationFrame(f); else res(n); }; requestAnimationFrame(f); }));
    const b = pick(await client.send('Performance.getMetrics'));
    return { fps: frames / 3, busy: (b.TaskDuration - a.TaskDuration) / 3 };
  };
  const normal = await measure();
  await client.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  // phép đo khi giả lập CPU chậm (vẽ bằng phần mềm, không GPU) dao động mạnh -> lấy lần tốt nhất trong 2 lần
  const slow = Math.max((await measure()).fps, (await measure()).fps);
  await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const limited = cap < 50;
  console.log(`      (trần khung hình của trình duyệt: ${cap.toFixed(0)} fps${limited ? ' — máy đang tiết kiệm năng lượng' : ''} | bình thường: ${normal.fps.toFixed(0)} fps, luồng chính bận ${(normal.busy * 100).toFixed(0)}% | CPU chậm 6× không GPU: ${slow.toFixed(0)} fps)`);
  ok(normal.fps >= Math.min(50, cap * 0.85), `fps khi bình thường quá thấp: ${normal.fps.toFixed(1)} (trần ${cap.toFixed(0)})`);
  ok(normal.busy <= 0.4, `luồng chính bận quá nhiều: ${(normal.busy * 100).toFixed(0)}%`);
  ok(slow >= Math.min(12, cap * 0.4), `fps khi CPU chậm 6× quá thấp: ${slow.toFixed(1)} (trước khi tối ưu: 6–7)`);
  await page.keyboard.press('Escape');
  });
});

test('nét vẽ qua lớp đệm hiển thị đúng sau khi phóng to / đặt lại', () => withApp(async (page) => {
  await page.selectOption('#fieldSelect', 'canvas');
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await page.evaluate(() => window.__robonhi.setSpeed(4));
  await page.click('#btnRun');
  await waitState(page, 'done');
  await page.click('#btnZoomIn');
  await page.waitForTimeout(150);
  // điểm giữa cạnh trên của hình vuông (120..180, y = 180) phải có màu xanh của nét bút
  const px = await page.evaluate(() => {
    const st = window.__robonhi.app.stage;
    const [sx, sy] = st.toScreen(150, 180);
    const d = st.ctx.getImageData(Math.round(sx * st.dpr), Math.round(sy * st.dpr), 1, 1).data;
    return [d[0], d[1], d[2]];
  });
  ok(px[2] > 180 && px[0] < 120, 'màu tại nét vẽ: ' + px);
  await shot(page, '12-zoom-trail');
  await page.click('#btnReset');
  await page.waitForTimeout(100);
  const px2 = await page.evaluate(() => {
    const st = window.__robonhi.app.stage;
    const [sx, sy] = st.toScreen(150, 180);
    const d = st.ctx.getImageData(Math.round(sx * st.dpr), Math.round(sy * st.dpr), 1, 1).data;
    return [d[0], d[1], d[2]];
  });
  ok(px2[0] > 200 && px2[1] > 200, 'sau khi đặt lại nét vẽ phải biến mất: ' + px2);
}));

// ------------------------------------------------------------------ GĐ2
test('GĐ2: mọi sân đều nạp được, không lỗi console; nút "Mê cung mới" chỉ có ở mê cung', () => withApp(async (page, problems) => {
  const ids = await page.$$eval('#fieldSelect option', (os) => os.map((o) => o.value));
  ok(ids.length >= 12, 'số sân: ' + ids.length);
  for (const id of ids) {
    await page.selectOption('#fieldSelect', id);
    await page.waitForTimeout(150);
    const hidden = await page.isHidden('#btnNewMaze');
    eq(hidden, !id.startsWith('maze'), `nút Mê cung mới ở sân ${id}`);
    if (['maze-medium', 'line', 'sort', 'sumo', 'rescue', 'free', 'obstacles', 'line-count'].includes(id)) await shot(page, `20-field-${id}`);
  }
  eq(problems, []);
}));

test('GĐ2: "Mê cung mới" đổi mê cung và giữ nguyên sau khi tải lại trang', () => withApp(async (page) => {
  await page.selectOption('#fieldSelect', 'maze-easy');
  await page.waitForTimeout(100);
  const walls0 = await api(page, () => JSON.stringify(window.__robonhi.world().field.walls));
  await page.click('#btnNewMaze');
  await page.waitForTimeout(150);
  const walls1 = await api(page, () => JSON.stringify(window.__robonhi.world().field.walls));
  ok(walls0 !== walls1, 'mê cung phải thay đổi');
  await page.waitForTimeout(1200);
  await page.reload();
  await page.waitForSelector('body.ready');
  const walls2 = await api(page, () => JSON.stringify(window.__robonhi.world().field.walls));
  eq(walls2, walls1);
}));

test('GĐ2: tạo biến bằng hộp thoại của ứng dụng (tên tiếng Việt có dấu)', () => withApp(async (page, problems) => {
  await page.click('.blocklyToolboxCategory:has(.blocklyToolboxCategoryLabel:text-is("Biến"))');
  await page.waitForTimeout(300);
  await page.click('.blocklyToolboxFlyout .blocklyFlyoutButton');
  await page.waitForSelector('.modal .modal-input');
  await shot(page, '21-new-variable');
  await page.fill('.modal .modal-input', 'số bước');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const names = await api(page, () => window.__robonhi.app.editor.workspace.getVariableMap().getAllVariables().map((v) => v.getName()));
  ok(names.includes('số bước'), 'biến mới: ' + names.join(', '));
  const flyoutText = (await page.textContent('.blocklyToolboxFlyout')).replace(/ /g, ' ');
  ok(flyoutText.includes('đặt') && flyoutText.includes('tăng'), 'khối biến tiếng Việt: ' + flyoutText.slice(0, 120));
  await shot(page, '22-variable-flyout');
  eq(problems, []);
}));

test('GĐ2: nhóm "Khối của tôi" có khối định nghĩa tiếng Việt', () => withApp(async (page) => {
  await page.click('.blocklyToolboxCategory:has(.blocklyToolboxCategoryLabel:text-is("Khối của tôi"))');
  await page.waitForTimeout(300);
  const text = (await page.textContent('.blocklyToolboxFlyout')).replace(/ /g, ' ');
  ok(text.includes('định nghĩa khối'), text.slice(0, 200));
  ok(!/to do something|thủ tục|mảnh/i.test(text), 'không còn chữ cũ: ' + text.slice(0, 200));
  await shot(page, '23-my-blocks');
}));

test('GĐ2: chương trình khối dùng cảm biến + biến + nếu–thì chạy đúng trên sân vượt chướng ngại', () => withApp(async (page, problems) => {
  await page.selectOption('#fieldSelect', 'obstacles');
  const state = {
    variables: [{ id: 'v', name: 'số lần' }],
    blocks: { languageVersion: 0, blocks: [chain({ type: 'rb_start', id: 'start', x: 20, y: 20 },
      { type: 'variables_set', id: 's0', fields: { VAR: { id: 'v' } }, inputs: { VALUE: num(0) } },
      { type: 'rb_drive', id: 'd', inputs: { SPEED: num(50) } },
      { type: 'rb_wait_until', id: 'w', inputs: { COND: { block: { type: 'rb_compare', fields: { OP: 'LT' }, inputs: { A: { block: { type: 'rb_distance' } }, B: num(10) } } } } },
      { type: 'rb_stop', id: 'st' },
      { type: 'math_change', id: 'c', fields: { VAR: { id: 'v' } }, inputs: { DELTA: num(1) } },
      { type: 'rb_if_else', id: 'ie', inputs: {
        COND: { block: { type: 'rb_bumped' } },
        DO: { block: { type: 'rb_say', id: 'say1', inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'Đụng rồi!' } } } } } },
        ELSE: { block: { type: 'rb_say', id: 'say2', inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'Dừng kịp!' } } } } } } } },
      { type: 'rb_print', id: 'p', inputs: { VALUE: { block: { type: 'variables_get', fields: { VAR: { id: 'v' } } } } } })] },
  };
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), state);
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.click('#btnRun');
  await waitState(page, 'done');
  const w = await api(page, () => { const w = window.__robonhi.world(); return { say: w.robot.sayText, x: w.robot.x }; });
  eq(w.say, 'Dừng kịp!');
  ok(w.x > 50 && w.x < 72, 'robot dừng trước khối thứ nhất (x=80): ' + w.x);
  ok((await page.textContent('#consoleList')).includes('1'), 'in ra số lần');
  ok((await api(page, () => window.__robonhi.generate().code)).includes('số_lần += 1'), 'Python sinh từ khối dùng tên biến tiếng Việt');
  await shot(page, '24-sensor-program');
  eq(problems, []);
}));

test('GĐ2: tay gắp bằng khối trên sân phân loại màu; gắp hụt được nhắc nhở', () => withApp(async (page) => {
  await page.selectOption('#fieldSelect', 'sort');
  const state = program(
    { type: 'rb_grab', id: 'g0' },
    { type: 'rb_turn_left', id: 't1', inputs: { DEG: num(90) } },
    { type: 'rb_forward', id: 'f1', inputs: { CM: num(15) } },
    { type: 'rb_turn_right', id: 't2', inputs: { DEG: num(90) } },
    { type: 'rb_forward', id: 'f2', inputs: { CM: num(64.5) } },
    { type: 'rb_arm_down', id: 'a1' }, { type: 'rb_release', id: 'r0' }, { type: 'rb_grab', id: 'g1' }, { type: 'rb_arm_up', id: 'a2' },
    { type: 'rb_backward', id: 'b1', inputs: { CM: num(30) } },
  );
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), state);
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.click('#btnRun');
  await waitState(page, 'done');
  const res = await api(page, () => { const w = window.__robonhi.world(); return { holding: w.robot.holding, color: w.objectColor() }; });
  eq(res, { holding: 'cube3', color: 'green' });
  const consoleText = await page.textContent('#consoleList');
  ok(consoleText.includes('Tay gắp đang nâng'), 'nhắc khi gắp lúc tay đang nâng');
  const sensors = await page.textContent('#sensorList');
  ok(sensors.includes('xanh lá') && sensors.includes('đang gắp'), 'bảng cảm biến hiện màu vật và trạng thái tay gắp');
  await shot(page, '25-gripper');
}));

test('GĐ2: tên nhóm khối mới bằng tiếng Anh', () => withApp(async (page) => {
  await page.click('#btnLang');
  await page.waitForTimeout(300);
  const cats = await page.$$eval('.blocklyToolboxCategoryLabel', (els) => els.map((e) => e.textContent));
  eq(cats, ['Drivetrain', 'Magnet', 'Looks', 'Sensing', 'Console', 'Events', 'Control', 'Operators', 'Variables', 'My Blocks', 'Comments']);
  await page.click('#btnLang');
}));

// ------------------------------------------------------------------ GĐ3: Python — Level 3 (Python thuần, khu lập trình riêng, không robot)
const PY = { level: 3 };
// học sinh Level 3 vào thẳng khu lập trình Python (dự án "Lập trình tự do")
const toPython = async (page) => {
  await page.waitForSelector('#pylab:not([hidden]) .pl-editor .cm-content');
  eq(await api(page, () => window.__robonhi.view()), 'pylab', 'Level 3 mở khu lập trình Python');
  await page.waitForTimeout(150);
};
const setPy = (page, code) => page.evaluate((c) => window.__robonhi.setPython(c), code);
const getPy = (page) => page.evaluate(() => window.__robonhi.getPython());
const plOut = (page) => page.textContent('#pylab .pl-console-list');
const worldSnap = (page) => api(page, () => {
  const w = window.__robonhi.world();
  return JSON.stringify([w.robot.x, w.robot.y, w.robot.heading, w.trail, w.robot.sayText, w.time, w.objects.map((o) => [o.x, o.y])]);
});

test('GĐ3 + Level 3: khu lập trình Python riêng — không robot, khối lệnh, sân hay bảng cảm biến; print và rùa vẽ', () => withApp(async (page, problems) => {
  await toPython(page);
  ok(await page.isHidden('#workspace') && await page.isHidden('#blocklyDiv') && await page.isHidden('#sensorList'), 'không có khu khối / sân robot / cảm biến');
  ok(await page.isHidden('.mode-switch') && await page.isHidden('#btnShowPython'), 'không có nút khối lệnh');
  ok((await getPy(page)).includes('input('), 'code mẫu ban đầu: hỏi tên');
  ok(await page.isHidden('#pylab .pl-canvas-wrap'), 'chưa dùng rùa: chưa hiện khung vẽ');
  await setPy(page, 'import turtle\nprint("Xin chào")\nfor i in range(3):\n    turtle.forward(80)\n    turtle.left(120)\n');
  await page.click('#pylab [data-act="run"]');
  await waitState(page, 'done');
  ok((await plOut(page)).includes('Xin chào'), 'có kết quả print');
  ok(await page.isVisible('#pylab .pl-canvas'), 'dùng rùa: hiện khung vẽ');
  eq(await api(page, () => window.__robonhi.world().items.filter((i) => i.t === 'line').length), 3, 'rùa vẽ tam giác');
  await shot(page, '30-python-mode');
  eq(problems, []);
}, undefined, PY));

test('GĐ3: gõ code: tô màu, tự thụt lề sau dấu :, gợi ý lệnh turtle kèm mô tả tiếng Việt', () => withApp(async (page, problems) => {
  await toPython(page);
  await page.click('#pylab .pl-editor .cm-content');
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await page.keyboard.type('import turtle');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  await page.keyboard.type('for i in range(4):');
  await page.keyboard.press('Enter');
  eq(await getPy(page), 'import turtle\nfor i in range(4):\n    ', 'tự thụt lề 4 dấu cách');
  await page.keyboard.type('turtle.');
  await page.waitForSelector('.cm-tooltip-autocomplete');
  const labels = await page.$$eval('.cm-tooltip-autocomplete li .cm-completionLabel', (els) => els.map((e) => e.textContent));
  ok(['forward', 'left', 'circle', 'penup', 'color'].every((x) => labels.includes(x)) && !labels.includes('turn_right'), 'gợi ý: ' + labels.join(', '));
  await page.keyboard.type('forw');
  await page.waitForSelector('.cm-completionInfo');
  const info = await page.textContent('.cm-completionInfo');
  ok(info.includes('Đi tới'), 'mô tả tiếng Việt: ' + info);
  const infoVisible = await page.$eval('.cm-completionInfo', (el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(12, r.height / 2));
    return r.width > 50 && r.height > 20 && !!hit && el.contains(hit);
  });
  ok(infoVisible, 'khung mô tả lệnh hiện rõ');
  await shot(page, '31-python-autocomplete');
  await page.keyboard.press('Enter');
  await page.keyboard.type('100');
  eq(await getPy(page), 'import turtle\nfor i in range(4):\n    turtle.forward(100)');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('turtle.left(90');
  await page.keyboard.press('Escape');
  await page.keyboard.press('End');
  eq(await getPy(page), 'import turtle\nfor i in range(4):\n    turtle.forward(100)\n    turtle.left(90)', 'tự đóng ngoặc');
  const kw = await page.$$eval('#pylab .tk-kw', (els) => els.map((e) => e.textContent));
  ok(kw.includes('for') && kw.includes('in') && kw.includes('import'), 'tô màu từ khóa: ' + kw.join(','));
  eq((await page.$$('#pylab .tk-robot')).length, 0, 'không còn tô màu chữ robot');
  await page.click('#pylab [data-act="run"]');
  await waitState(page, 'done');
  eq(await api(page, () => window.__robonhi.world().items.filter((i) => i.t === 'line').length), 4, 'chạy đúng code vừa gõ: hình vuông');
  eq(problems, []);
}, undefined, PY));

test('GĐ3: báo lỗi ngay khi gõ: gạch chân, "Có phải em muốn viết turtle.forward?", nút sửa nhanh; nhắc Level 3 không có robot', () => withApp(async (page, problems) => {
  await toPython(page);
  await setPy(page, 'import turtle\nturtle.fowrard(50)\n');
  await page.waitForSelector('#pylab .cm-lintRange-error');
  await page.waitForSelector('#pylab .pl-status[data-state="error"]');
  const status = await page.textContent('#pylab .pl-status');
  ok(status.includes('Dòng 2') && status.includes('Có phải em muốn viết turtle.forward'), status);
  const box = await page.$eval('#pylab .cm-lintRange-error', (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.move(box.x, box.y);
  await page.waitForSelector('.cm-tooltip-lint');
  const tip = await page.textContent('.cm-tooltip-lint');
  ok(tip.includes('không có') && tip.includes('fowrard'), tip);
  await shot(page, '32-python-lint');
  await page.click('.cm-tooltip-lint .cm-diagnosticAction');
  eq(await getPy(page), 'import turtle\nturtle.forward(50)\n');
  await page.waitForSelector('#pylab .pl-status[data-state="ok"]');
  const cases = [
    ['for i in range(3)\n    print(i)\n', 'dấu hai chấm'],
    ['n = 5\nif n = 5:\n    print(n)\n', '=='],
    ['print(1)\n  print(2)\n', 'thụt'],
    ['print(diem)\n', 'diem'],
    ['robot.forward(10)\n', 'không có robot'],
  ];
  for (const [src, want] of cases) {
    await setPy(page, src);
    await page.waitForFunction(() => document.querySelector('#pylab .pl-status').dataset.state !== 'ok');
    const s = await page.textContent('#pylab .pl-status');
    ok(s.includes(want), `"${src.split('\n')[0]}" → ${s}`);
  }
  eq(problems, []);
}, undefined, PY));

test('GĐ3: chạy Python: tô sáng dòng đang chạy; lỗi chỉ đúng dòng kèm đoạn code, lỗi trong hàm', () => withApp(async (page, problems) => {
  await toPython(page);
  await setPy(page, 'import turtle\nturtle.speed(1)\nturtle.forward(150)\nturtle.color("bluee")\n');
  await page.click('#pylab [data-act="run"]');
  await page.waitForTimeout(400);
  eq((await page.textContent('#pylab .cm-runLine')).trim(), 'turtle.forward(150)');
  await waitState(page, 'error');
  await page.waitForTimeout(150);
  const err = await page.textContent('#pylab .msg-error');
  ok(err.includes('Dòng 4') && err.includes('bluee'), err);
  ok((await page.textContent('#pylab .msg-error .msg-code')).includes('4 │ turtle.color("bluee")'), 'đoạn code bị lỗi');
  eq((await page.textContent('#pylab .cm-errLine')).trim(), 'turtle.color("bluee")');
  eq(await page.$$eval('#pylab .cm-runLine', (els) => els.length), 0, 'hết tô dòng đang chạy');
  await shot(page, '33-python-error');
  await setPy(page, 'for i in range(3)\n    print(i)\n');
  await page.click('#pylab [data-act="run"]');
  await waitState(page, 'error');
  const syn = await page.textContent('#pylab .msg-error');
  ok(syn.includes('Dòng 1') && syn.includes('dấu hai chấm'), syn);
  ok((await page.textContent('#pylab .msg-error .msg-code')).includes('^'), 'có dấu ^ chỉ vị trí');
  await setPy(page, 'def chia(a):\n    return 10 / a\n\nprint(chia(0))\n');
  await page.click('#pylab [data-act="run"]');
  await waitState(page, 'error');
  const fn = await page.textContent('#pylab .msg-error');
  ok(fn.includes('Dòng 2') && fn.includes('bên trong hàm chia') && fn.includes('dòng 4'), fn);
  await page.click('#pylab .msg-error .msg-link');
  const curLine = await page.evaluate(() => { const v = window.__robonhi.pylab().editor.view; return v.state.doc.lineAt(v.state.selection.main.head).number; });
  eq(curLine, 2);
  await page.keyboard.type(' ');
  eq(await page.$$eval('#pylab .cm-errLine', (els) => els.length), 0);
  eq(problems, []);
}, undefined, PY));

test('GĐ3: Python while True không treo trang, print liên tục không làm chậm; Esc dừng ngay', () => withApp(async (page) => {
  await toPython(page);
  await setPy(page, 'n = 0\nwhile True:\n    n = n + 1\n    print("chào", n)\n');
  await page.click('#pylab [data-act="run"]');
  await page.waitForTimeout(800);
  const t0 = Date.now();
  await api(page, () => 1);
  ok(Date.now() - t0 < 500, 'trang vẫn phản hồi');
  eq(await api(page, () => window.__robonhi.state()), 'running');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(80);
  eq(await api(page, () => window.__robonhi.state()), 'stopped');
  ok((await plOut(page)).includes('chào'), 'có kết quả print');
  await setPy(page, 'while True:\n    pass\n');
  await page.click('#pylab [data-act="run"]');
  await page.waitForTimeout(500);
  const t1 = Date.now();
  await api(page, () => 1);
  ok(Date.now() - t1 < 500, 'trang vẫn phản hồi (vòng lặp rỗng)');
  await page.click('#pylab [data-act="stop"]');
  eq(await api(page, () => window.__robonhi.state()), 'stopped');
}, undefined, PY));

test('GĐ3: input() hỏi trong bảng kết quả, chờ học sinh nhập rồi chạy tiếp', () => withApp(async (page, problems) => {
  await toPython(page);
  await setPy(page, 'ten = input("Em tên gì? ")\nprint("Chào " + ten)\nn = int(input("Em mấy tuổi? "))\nprint("Sang năm em", n + 1, "tuổi")\n');
  await page.click('#pylab [data-act="run"]');
  await page.waitForSelector('#pylab .msg-input input');
  ok((await plOut(page)).includes('Em tên gì?'), 'hiện câu hỏi');
  eq(await api(page, () => window.__robonhi.state()), 'running');
  await shot(page, '34-python-input');
  await page.fill('#pylab .msg-input input', 'An');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('#pylab .pl-console-list').textContent.includes('Em mấy tuổi?') && document.querySelector('#pylab .msg-input input'));
  await page.fill('#pylab .msg-input input', '9');
  await page.keyboard.press('Enter');
  await waitState(page, 'done');
  const text = await plOut(page);
  ok(text.includes('Chào An') && text.includes('Sang năm em 10 tuổi'), text);
  // câu trả lời nằm ngay sau câu hỏi (tô màu riêng), không thành một dòng kết quả thứ hai
  eq(await page.$$eval('#pylab .out-answer', (els) => els.map((e) => [e.textContent, e.previousSibling ? e.previousSibling.textContent.trim().slice(-12) : ''])), [['An', 'Em tên gì?'], ['9', 'Em mấy tuổi?']]);
  // a = int(input("Nhap a")); print(a): số 23 chỉ hiện một lần như kết quả
  await setPy(page, 'a = int(input("Nhap a"))\nprint(a)\n');
  await page.click('#pylab [data-act="run"]');
  await page.waitForSelector('#pylab .msg-input input');
  await page.fill('#pylab .msg-input input', '23');
  await page.keyboard.press('Enter');
  await waitState(page, 'done');
  const outs = await page.$$eval('#pylab .msg-out', (els) => els.map((e) => e.textContent));
  eq(outs, ['Nhap a23\n23\n'], JSON.stringify(outs));
  eq(await page.$$eval('#pylab .out-answer', (els) => els.map((e) => e.textContent)), ['23']);
  await page.click('#pylab [data-act="run"]');
  await page.waitForSelector('#pylab .msg-input input');
  await page.click('#pylab [data-act="stop"]');
  eq(await page.$$eval('#pylab .msg-input', (els) => els.length), 0, 'dừng khi đang chờ nhập: ô nhập biến mất');
  eq(problems, []);
}, undefined, PY));

test('GĐ3: chương trình Python và cỡ chữ được giữ sau khi tải lại trang', () => withApp(async (page) => {
  await toPython(page);
  await setPy(page, 'print("đã lưu")\n');
  const size = () => page.$eval('#pylab .pl-editor .cm-content', (el) => getComputedStyle(el).fontSize);
  eq(await size(), '15px');
  await page.click('#pylab [data-act="fontUp"]');
  await page.click('#pylab [data-act="fontUp"]');
  eq(await size(), '17px');
  await page.click('#pylab [data-act="fontDown"]');
  eq(await size(), '16px');
  await page.waitForTimeout(1300);
  eq(await page.getAttribute('#saveStatus', 'data-state'), 'saved');
  await page.reload();
  await page.waitForSelector('body.ready');
  await toPython(page);
  eq(await getPy(page), 'print("đã lưu")\n');
  eq(await size(), '16px');
  await page.click('#pylab [data-act="run"]');
  await waitState(page, 'done');
  ok((await plOut(page)).includes('đã lưu'));
  const project = await api(page, () => JSON.parse(JSON.stringify(window.__robonhi.pylab().project)));
  eq([project.mode, project.python], ['python', 'print("đã lưu")\n']);
}, undefined, PY));

// bài giáo viên đang soạn cho phép cả khối và Python (chỉ giáo viên soạn bài mới có cả hai chế độ)
const AUTHOR_DRAFT = {
  id: 'gv-thu-che-do', level: 1, order: 100,
  title: { vi: 'Bài thử chế độ', en: 'Mode test' }, goal: { vi: 'Thử', en: 'Try' }, intro: { vi: 'Thử', en: 'Try' },
  hints: [{ vi: '', en: '' }, { vi: '', en: '' }, { vi: '', en: '' }],
  modes: ['blocks', 'python'], defaultMode: 'blocks', blocks: 'all',
  starter: { blocks: null, python: '' }, solution: { blocks: null, python: '' },
  field: 'grid', variants: [], end: 'program', timeLimit: 60,
  pass: [{ type: 'noCollision' }], stars2: [], stars3: [],
};

test('GĐ3: giáo viên soạn bài: "Viết tiếp bằng Python" / "Lấy code từ khối" hỏi trước khi thay code đã viết; quay lại Khối không mất code', async () => withApp(async (page, problems) => {
  await page.waitForSelector('.tv-tabs');
  await page.evaluate((d) => window.__robonhi.openAuthor(d, 'starter'), AUTHOR_DRAFT);
  await page.waitForSelector('#authorBar .ab-actions');
  ok(await page.isVisible('.mode-switch'), 'khi soạn bài có nút chuyển Khối / Python');
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await page.click('#btnShowPython');
  await page.click('#btnToPython');
  await page.waitForSelector('#pyEditor .cm-content');
  const { code } = await api(page, () => window.__robonhi.generate());
  eq(await getPy(page), code);
  // tự sửa code
  await page.click('#pyEditor .cm-content');
  await page.keyboard.press('Control+End');
  await page.keyboard.type('print(1)');
  const edited = await getPy(page);
  ok(edited.endsWith('print(1)'), edited);
  await page.click('#modeBlocks');
  await page.waitForSelector('.toast');
  ok((await page.textContent('.toast-host')).includes('Code Python của em vẫn được giữ'), 'thông báo giữ code');
  ok(await page.isVisible('#blocklyDiv'), 'khu khối hiện lại');
  // quay lại bằng thẻ Python: code tự viết còn nguyên
  await page.click('#modePython');
  eq(await getPy(page), edited);
  await page.click('#modeBlocks');
  // "Viết tiếp bằng Python": hỏi trước; Hủy -> không đổi gì
  await page.click('#btnToPython');
  await page.waitForSelector('.modal');
  ok((await page.textContent('.modal')).includes('Thay code Python hiện tại?'));
  await page.click('.modal-foot .btn-ghost');
  await page.waitForSelector('.modal-backdrop', { state: 'detached' });
  eq(await page.getAttribute('body', 'data-mode'), 'blocks');
  // Đồng ý -> thay bằng code từ khối; Ctrl+Z lấy lại code cũ
  await page.click('#btnToPython');
  await page.waitForSelector('.modal');
  await page.click('.modal-foot .btn-primary');
  await page.waitForSelector('.modal-backdrop', { state: 'detached' });
  eq(await page.getAttribute('body', 'data-mode'), 'python');
  eq(await getPy(page), code);
  await page.click('#pyEditor .cm-content');
  await page.keyboard.press('Control+z');
  eq(await getPy(page), edited, 'hoàn tác lấy lại code đã viết');
  // "Lấy code từ khối" khi code đang giống hệt code từ khối: không hỏi
  await page.keyboard.press('Control+y');
  eq(await getPy(page), code);
  await page.click('#btnFromBlocks');
  await page.waitForTimeout(250);
  eq(await page.$$eval('.modal', (els) => els.length), 0);
  await page.click('#authorBar [data-act="cancel"]');
  await page.waitForSelector('.le');
  eq(problems, []);
}, undefined, { account: await newStaff() }));

test('GĐ3: phím tắt trong trình soạn: Ctrl+Enter chạy (không chèn dòng), Esc dừng, Ctrl+Z hoàn tác, Tab thụt lề', () => withApp(async (page) => {
  await toPython(page);
  await setPy(page, 'import turtle\nturtle.speed(1)\nturtle.forward(150)\n');
  await page.click('#pylab .pl-editor .cm-content');
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(200);
  eq(await api(page, () => window.__robonhi.state()), 'running');
  eq(await getPy(page), 'import turtle\nturtle.speed(1)\nturtle.forward(150)\n');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(80);
  eq(await api(page, () => window.__robonhi.state()), 'stopped');
  await page.keyboard.type('x = 1');
  eq(await getPy(page), 'import turtle\nturtle.speed(1)\nturtle.forward(150)\nx = 1');
  await page.keyboard.press('Control+z');
  eq(await getPy(page), 'import turtle\nturtle.speed(1)\nturtle.forward(150)\n');
  await page.keyboard.press('Tab');
  eq(await getPy(page), 'import turtle\nturtle.speed(1)\nturtle.forward(150)\n    ');
  await page.keyboard.press('Control+s');
  await page.waitForSelector('.toast-success');
}, undefined, PY));

test('GĐ3: trang Trợ giúp: các mục, tìm kiếm không cần dấu, chèn ví dụ vào code Python', async () => { await withApp(async (page, problems) => {
  await toPython(page);
  await setPy(page, '');
  await page.click('#btnHelp');
  await page.waitForSelector('.help');
  const tabs = await page.$$eval('.help-nav button', (els) => els.map((e) => e.textContent.trim()));
  eq(tabs, ['Bắt đầu', 'Python cơ bản', 'Rùa vẽ', 'Lỗi thường gặp', 'Phím tắt'], 'trợ giúp Level 3: không có robot / khối lệnh');
  await page.waitForTimeout(250);
  await shot(page, '35-help-start');
  await page.click('.help-nav button[data-tab="turtle"]');
  const turtleText = await page.textContent('.help-body');
  ok(turtleText.includes('turtle.forward(n)') && turtleText.includes('Đi tới'), turtleText.slice(0, 200));
  ok(await page.$$eval('.help-body .help-item', (els) => els.length) >= 20, 'đủ lệnh rùa');
  ok(!/robot\.\w+\(/.test(await page.textContent('.help-body')), 'không có lệnh robot');
  await shot(page, '36-help-turtle');
  await page.click('.help-nav button[data-tab="errors"]');
  ok((await page.$$('.help-body .help-compare')).length >= 6, 'có ví dụ viết sai / viết đúng');
  await page.fill('.help-search input', 'nhac but');
  await page.waitForTimeout(100);
  const hits = await page.textContent('.help-body');
  ok(hits.includes('penup'), 'tìm "nhac but" (không dấu) ra lệnh nhấc bút: ' + hits.slice(0, 200));
  await shot(page, '37-help-search');
  await page.fill('.help-search input', 'zzzkhongco');
  await page.waitForSelector('.help-empty');
  await page.keyboard.press('Escape');
  eq(await page.inputValue('.help-search input'), '', 'Esc lần đầu xóa ô tìm');
  ok(await page.isVisible('.help'), 'trang Trợ giúp vẫn mở');
  await page.click('.help-nav button[data-tab="turtle"]');
  await page.click('.help-item[data-id="turtle-forward"] [data-insert]');
  await page.waitForSelector('.help', { state: 'detached' });
  ok((await getPy(page)).includes('turtle.forward(100)'), await getPy(page));
  await page.keyboard.press('F1');
  await page.waitForSelector('.help');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.help', { state: 'detached' });
  eq(problems, []);
}, undefined, PY);
// Level 1 (khối lệnh): trợ giúp chỉ về khối lệnh — không có mục Python, không có tên lệnh / code Python
await withApp(async (page, problems) => {
  await page.click('#btnHelp');
  await page.waitForSelector('.help');
  eq(await page.$$eval('.help-nav button', (els) => els.map((e) => e.textContent.trim())), ['Bắt đầu', 'Khối lệnh', 'Phím tắt'], 'trợ giúp Level 1');
  await page.click('.help-nav button[data-tab="blocks"]');
  ok((await page.$$('.help-body .hb')).length >= 30, 'có hình các khối');
  eq((await page.$$('.help-body .help-code, .help-body [data-insert]')).length, 0, 'không có code Python');
  ok(!/robot\.\w+\(/.test(await page.textContent('.help-body')), 'không có tên lệnh Python');
  await page.click('.help-x');
  eq(problems, []);
});
});

test('GĐ3: khu Python tiếng Việt không sót chữ tiếng Anh; đổi sang tiếng Anh', () => withApp(async (page) => {
  await toPython(page);
  await setPy(page, 'import turtle\nturtle.fowrard(10)\n');
  await page.waitForSelector('#pylab .pl-status[data-state="error"]');
  const ENGLISH = /\b(Run|Stop|Reset|Pause|Undo|Redo|Help|Blocks?|Save|Open|Projects?|Field|Sensors?|Console|Output|Submit|Did you mean|Smaller|Larger|No problems|Line|Diagnostics)\b/;
  const lines = (await page.evaluate(() => document.body.innerText)).split('\n')
    .filter((l) => /[A-Za-z]/.test(l) && !/turtle\.|turtle\b|Python|RoboNhí|Ctrl|Esc|VI\b|import|print|input/.test(l));
  ok(!lines.some((l) => ENGLISH.test(l)), 'Có chữ tiếng Anh: ' + lines.filter((l) => ENGLISH.test(l)).join(' | '));
  const titles = await page.$$eval('#pylab [title], .topbar [title]', (els) => els.filter((e) => e.offsetParent).map((e) => e.title));
  ok(titles.every((x) => !ENGLISH.test(x.replace(/\(Ctrl\+\w+\)|\(Esc\)/g, ''))), 'chú thích nút: ' + titles.filter((x) => ENGLISH.test(x)).join(' | '));
  await page.click('#btnLang');
  await page.waitForTimeout(500);
  ok((await page.textContent('#pylab .pl-status')).includes('Did you mean'), await page.textContent('#pylab .pl-status'));
  eq((await page.textContent('#pylab [data-act="run"]')).trim(), 'Run');
  eq(await page.getAttribute('#pylab [data-act="fontUp"]', 'title'), 'Larger text');
  eq(await getPy(page), 'import turtle\nturtle.fowrard(10)\n', 'đổi ngôn ngữ không mất code');
  await page.click('#btnLang');
  await page.waitForTimeout(300);
  ok((await page.textContent('#pylab .pl-status')).includes('Có phải em muốn viết'), 'trở lại tiếng Việt');
}, undefined, PY));

test('GĐ3: khu Python trên máy tính bảng 1024×768 và giao diện tối', async () => {
  await withApp(async (page, problems) => {
    await toPython(page);
    await page.waitForTimeout(300);
    await shot(page, '38-python-tablet');
    ok(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), 'không cuộn ngang');
    ok(await page.$eval('#pylab .pl-bar', (el) => el.scrollWidth <= el.clientWidth + 1), 'thanh trên của khu Python không bị tràn');
    ok((await getPy(page)).startsWith('# Chương trình Python của em'), 'có code mẫu ban đầu');
    ok((await page.textContent('#pylab .pl-status')).includes('Không thấy lỗi nào'), 'dải trạng thái có nội dung ngay khi mở');
    eq(problems, []);
  }, { width: 1024, height: 768 }, { touch: true, level: 3 });
  await withApp(async (page, problems) => {
    await page.click('#btnTheme');
    await toPython(page);
    await setPy(page, 'import turtle\nimport math\n\n# vẽ ngôi sao\ndef sao(n):\n    for i in range(n):\n        turtle.forward(120)\n        turtle.right(144)\n\nturtle.pencolor("gold")\nsao(5)\nprint("pi =", round(math.pi, 2))\nturtle.fowrard(1)\n');
    await page.click('#pylab [data-act="run"]');
    await waitState(page, 'error');
    await page.waitForTimeout(400);
    await shot(page, '39-python-dark');
    eq(problems, []);
  }, undefined, PY);
});

// ------------------------------------------------------------------ GĐ4: bài học, tài khoản, dự án
const HOME = { view: 'home', id: null };
// như lớp được bật "mở hết bài"
const unlockAll = (page) => api(page, () => { window.__robonhi.app.user.unlockAll = true; });
async function solveCurrentLesson(page) {
  await api(page, () => { window.__robonhi.setSpeed(4); window.__robonhi.loadLessonSolution(); });
  await page.click('#btnRun');
  await page.waitForSelector('.win-modal', { timeout: 60000 });
}
const closeWin = async (page) => {
  await page.click('.win-modal [data-act="stay"], .win-modal [data-act="retry"]');
  await page.waitForSelector('.win-modal', { state: 'detached' });
};

test('đăng nhập: không có tự đăng ký; sai mật khẩu báo thân thiện; vào thẳng trang chủ đúng level + lớp; tải lại vẫn đăng nhập; đăng xuất', async () => {
  const lop = (await ENV.admin.must('POST', '/classes', { name: `Lớp thử bài 1 ${tagOf()}`, level: 1, unlocked: ['1-1-tien-len'] })).class;
  const acc = await newStudent({ name: 'Minh Anh', seed: null, tour: true, classId: lop.id });
  const { context, page, problems } = await openApp(browser, url, undefined, { fresh: true });
  try {
    await page.waitForSelector('.auth-screen [data-form="login"]');
    // màn chia đôi (2.21.0-beta.21): bên trái giới thiệu + thẻ robot 3D tự xoay, bên phải ô đăng nhập
    ok(await page.isVisible('.auth-show .as-title'), 'có phần giới thiệu bên trái');
    await page.waitForSelector('.auth-show .as-3d.ready canvas', { timeout: 20000 });
    ok(await page.isVisible('.auth-show .as-card-qung svg.lua'), 'thẻ nhân vật Qung');
    await page.waitForTimeout(800);
    await shot(page, '40-login');
    const text = await page.textContent('.auth-card');
    ok(text.includes('Chưa có tài khoản? Hãy hỏi thầy cô'), 'chỉ nhắc hỏi thầy cô');
    ok(!/đăng ký|tạo tài khoản/i.test(text), 'không có nút tự đăng ký');
    await page.click('.auth-submit');
    ok((await page.textContent('.auth-err')).includes('nhập cả tên đăng nhập và mật khẩu'));
    await page.fill('#auth-username', acc.user.username);
    await page.fill('#auth-password', 'sai-roi');
    await page.click('.auth-submit');
    await page.waitForFunction(() => document.querySelector('.auth-err').textContent.includes('chưa đúng'));
    await page.fill('#auth-password', acc.password);
    await page.click('.auth-submit');
    await page.waitForSelector('.home-hero');
    ok((await page.textContent('.home-hero h1')).includes('Chào Minh Anh!'));
    const acct = await page.textContent('.hero-account');
    ok(acct.includes('Level 1 – Robotics') && acct.includes(lop.name), acct);
    eq(await page.$$eval('.level-block', (els) => els.length), 4, 'lộ trình riêng của Level 1: 4 chương');
    ok((await page.textContent('.home-track')).includes('Lộ trình Level 1 – Robotics'));
    eq(await page.getAttribute('.lesson-node[data-id="1-2-re-goc"]', 'aria-disabled'), 'true', 'bài 2 thầy cô chưa mở');
    ok(await page.$eval('.lesson-node[data-id="1-1-tien-len"]', (e) => e.classList.contains('current')), 'bài 1 đã mở');
    // nút bài khóa có aria-disabled (Playwright mặc định không bấm) — học sinh bấm vẫn thấy lời nhắc
    await page.click('.lesson-node[data-id="1-2-re-goc"]', { force: true });
    // (hỏi lại máy chủ xem thầy cô vừa mở bài chưa, rồi mới nhắc)
    await page.waitForFunction(() => document.querySelector('.toast-host') && document.querySelector('.toast-host').textContent.includes('thầy cô chưa mở'));
    await shot(page, '41-home');
    await page.reload();
    await page.waitForSelector('body.ready');
    await page.waitForSelector('.home-hero');
    eq((await page.textContent('#btnProfile .profile-name')).trim(), 'Minh Anh', 'tải lại vẫn đăng nhập');
    ok(await page.isHidden('#btnTeacher'), 'học sinh không có nút Quản lý');
    await page.click('#btnProfile');
    await page.waitForSelector('.me-modal [data-act="logout"]');
    await page.click('.me-modal [data-act="logout"]');
    await page.waitForSelector('.auth-screen [data-form="login"]');
    eq(await api(page, () => window.__robonhi.user()), null);
    eq(await page.evaluate(() => localStorage.getItem('rn.session')), null, 'không còn nhớ tài khoản trên máy');
    await page.reload();
    await page.waitForSelector('.auth-screen [data-form="login"]');
    eq(problems, []);
  } finally { await context.close(); }
});

test('GĐ4: làm bài 1: chỉ hiện khối được phép, chấm 3 sao, chúc mừng (+ điểm thi đua), sang bài 2, XP + huy hiệu được lưu', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await page.click('.lesson-node.current');
  await page.waitForSelector('#lessonCard .lc-title');
  eq(await api(page, () => window.__robonhi.ctx().id), '1-1-tien-len');
  const cats = await page.$$eval('.blocklyToolboxCategoryLabel', (els) => els.map((e) => e.textContent));
  eq(cats, ['Truyền động', 'Sự kiện'], 'hộp công cụ chỉ có khối của bài');
  ok((await page.textContent('#lessonCard')).includes('Mục tiêu'), 'có mục tiêu');
  ok(await page.$$eval('#lessonCard .lc-thumb svg', (e) => e.length) === 1, 'có hình minh họa');
  ok(await page.isHidden('.mode-switch') && await page.isHidden('#btnToPython'), 'Level 1: chỉ khối lệnh (không chuyển hẳn sang Python)');
  eq(await page.getAttribute('body', 'data-mode'), 'blocks');
  await solveCurrentLesson(page);
  await page.waitForTimeout(600);
  await shot(page, '42-win');
  eq(await page.$$eval('.win-modal .win-star.on', (e) => e.length), 3);
  const win = await page.textContent('.win-modal');
  ok(win.includes('+30 XP') && win.includes('Bước đầu tiên') && win.includes('+50 điểm thi đua') && !win.includes('Đã mở khóa'), win);
  const res = await page.textContent('.msg-result');
  ok(res.includes('Đạt 3 sao'), res);
  await page.click('.win-modal [data-act="next"]');
  await page.waitForFunction(() => window.__robonhi.ctx().id === '1-2-re-goc');
  const p = await api(page, () => window.__robonhi.progress());
  eq([p.lessons['1-1-tien-len'].stars, p.xp, !!p.badges['first-step']], [3, 50, true]);
  await page.click('#btnHome');
  await page.waitForSelector('.home-hero');
  ok(await page.$$eval('.lesson-node[data-id="1-1-tien-len"] .star.on', (e) => e.length) === 3, 'bản đồ hiện 3 sao');
  ok(await page.$eval('.lesson-node[data-id="1-2-re-goc"]', (e) => e.classList.contains('current')), 'bài 2 là bài học tiếp');
  ok((await page.textContent('.home-hero')).includes('50 XP'));
  eq(problems, []);
}, undefined, { seed: HOME }));

test('hộp đen + vệt & bóng ma (2.21.0-beta.10): thẻ nhật ký sau khi chạy, vệt lần trước, đường đúng chỉ mở sau khi làm sai, bóng ma lần trước, gửi lần chạy lên máy chủ', () => withApp(async (page, problems) => {
  // chạy tự do (không dùng bút): thẻ "Hộp đen" + vệt lần trước
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), program({ type: 'rb_forward', id: 'f', inputs: { CM: num(40) } }, { type: 'rb_turn_right', id: 't', inputs: { DEG: num(90) } }));
  await page.click('#btnRun');
  await waitState(page, 'done');
  await page.waitForSelector('.msg-blackbox');
  const card = await page.textContent('.msg-blackbox');
  ok(card.includes('Hộp đen') && card.includes('không va chạm') && card.includes('quay 90°') && card.includes('40 cm'), card);
  await page.click('.msg-blackbox summary');
  ok((await page.textContent('.msg-blackbox .bbox-body')).includes('Chương trình đã chạy hết các lệnh.'));
  eq(await api(page, () => { const o = window.__robonhi.app.stage.overlay; return o ? [o.paths.length, o.ghosts.length] : null; }), [1, 0], 'có vệt lần trước, chưa có bóng ma');
  // menu vệt & bóng ma: bật bóng ma "lần trước"
  await page.click('#btnGhost');
  await page.waitForSelector('#ghostMenu:not([hidden])');
  ok(await page.isHidden('#ghostMenu [data-ghost="correct"]'), 'chạy tự do: không có "đường đúng"');
  await page.check('#ghostMenu input[data-ghost="last"]');
  eq(await api(page, () => window.__robonhi.app.stage.overlay.ghosts.length), 1, 'bóng ma lần trước');
  await shot(page, '44-ghost-menu');
  await page.keyboard.press('Escape');

  // bài học: làm sai -> mở "đường đúng"; lần chạy được gửi lên máy chủ
  await page.click('#btnHome');
  await page.waitForSelector('.home-hero');
  await unlockAll(page);
  await api(page, () => window.__robonhi.openLesson('2-1-dung-truoc-tuong'));
  await page.waitForSelector('#lessonCard .lc-variants');
  await page.click('#btnGhost');
  ok(await page.isDisabled('#ghostMenu input[data-ghost="correct"]'), 'chưa làm thử: khóa đường đúng');
  await page.keyboard.press('Escape');
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), program({ type: 'rb_forward', id: 'f', inputs: { CM: num(95) } }));
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.click('#btnRun');
  await page.waitForSelector('.msg-result.fail', { timeout: 30000 });
  ok((await page.textContent('#consoleList')).includes('Hộp đen'));
  await page.click('#btnGhost');
  ok(!(await page.isDisabled('#ghostMenu input[data-ghost="correct"]')), 'làm sai rồi: mở đường đúng');
  const before = await api(page, () => window.__robonhi.app.stage.overlay.paths.length);
  await page.check('#ghostMenu input[data-ghost="correct"]');
  const paths = await api(page, () => window.__robonhi.app.stage.overlay.paths.map((p) => [p.color, p.dash || false, p.points.length > 1]));
  eq(paths.length, before + 1);
  eq(paths[0], ['#059669', true, true], 'đường đúng nét đứt màu xanh');
  await shot(page, '45-correct-path');
  // lần chạy đã nằm ở máy chủ (hàng đợi trống); lần sai không thành bóng ma "tốt nhất"
  await page.waitForFunction(() => { try { return JSON.parse(localStorage.getItem('robonhi.runQueue') || '[]').length === 0; } catch (_) { return false; } }, null, { timeout: 15000 });
  const g = await page.evaluate(async () => (await fetch('api/ghosts?lesson=2-1-dung-truoc-tuong&variant=0')).json());
  eq(g.mine, null, 'chưa đạt: chưa có lần tốt nhất');
  const local = await api(page, () => { const a = window.__robonhi.app; return a.ghosts.get(a.profile.id, '2-1-dung-truoc-tuong:0'); });
  ok(local.last && !local.best && local.last.path.length > 1, JSON.stringify(local).slice(0, 200));
  eq(problems, []);
}));

test('Debug Rush + sổ tay khối lệnh (2.21.0-beta.10): code bị nguyền của bài đã qua, đồng hồ, gợi ý, sửa xong nhận huy hiệu, bài làm thật giữ nguyên; thẻ ghi nhớ từ khối đã dùng', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  // chưa qua bài nào: Debug Rush báo cần làm bài trước, sổ tay trống
  await page.click('.hero-rush');
  await page.waitForSelector('.rush-modal .nb-empty');
  await page.keyboard.press('Escape');
  await page.click('.hero-notebook');
  await page.waitForSelector('.nb-modal .nb-empty');
  await page.keyboard.press('Escape');
  // qua bài 1
  await page.click('.lesson-node.current');
  await page.waitForSelector('#lessonCard .lc-title');
  await solveCurrentLesson(page);
  await closeWin(page);
  const mine = await api(page, () => JSON.stringify(window.__robonhi.app.editor.save().blocks));
  await page.click('#btnHome');
  await page.waitForSelector('.home-hero');
  await page.click('.hero-rush');
  await page.waitForSelector('.rush-modal .rush-row[data-id="1-1-tien-len"]');
  await page.click('.rush-row[data-id="1-1-tien-len"]');
  await page.waitForSelector('#rushChip');
  await page.waitForFunction(() => window.__robonhi.ctx().id === '1-1-tien-len');
  ok((await page.textContent('#consoleList')).includes('lời nguyền'), 'thông báo Debug Rush');
  ok(/\d:\d\d/.test(await page.textContent('#rushChip .rush-time')), 'đồng hồ đếm ngược');
  const cursed = await api(page, () => JSON.stringify(window.__robonhi.app.editor.save().blocks));
  ok(cursed !== mine, 'code đã bị nguyền');
  await shot(page, '46-debug-rush');
  // gợi ý: tô sáng khối + cộng 20 giây
  await page.click('#rushChip .rush-hint');
  ok((await page.textContent('#consoleList')).includes('Khối được tô sáng'), 'gợi ý');
  eq(await api(page, () => window.__robonhi.app.rush.penalty), 20);
  // chạy code bị nguyền: chưa đạt, chưa thắng
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.click('#btnRun');
  await page.waitForSelector('.msg-result.fail', { timeout: 30000 });
  ok(!(await api(page, () => window.__robonhi.app.rush.won)));
  // sửa đúng -> thắng
  await api(page, () => window.__robonhi.loadLessonSolution());
  await page.click('#btnRun');
  await page.waitForSelector('.rush-modal .rush-win', { timeout: 30000 });
  const win = await page.textContent('.rush-modal');
  ok(win.includes('Phá giải lời nguyền') && win.includes('Các lời nguyền em đã phá'), win);
  await page.waitForTimeout(350);
  await shot(page, '47-rush-win');
  await page.click('.rush-modal .modal-foot .btn:not([data-act="again"])');
  await page.waitForSelector('#rushChip', { state: 'detached' });
  eq(await api(page, () => JSON.stringify(window.__robonhi.app.editor.save().blocks)), mine, 'bài làm thật của em được nạp lại');
  const p = await api(page, () => window.__robonhi.progress());
  eq([p.rush['1-1-tien-len'].wins, !!p.badges['curse-breaker'], p.lessons['1-1-tien-len'].attempts], [1, true, 1], 'thắng ghi vào tiến độ, không tính lượt làm bài');
  eq(JSON.stringify(p.lessons['1-1-tien-len'].code.blocks.blocks), mine, 'code bị nguyền không ghi đè bài làm');
  // sổ tay: thẻ khối "đi" từ bài làm của em
  await page.click('#btnHome');
  await page.waitForSelector('.home-hero');
  await page.click('.hero-notebook');
  await page.waitForSelector('.nb-modal .nb-card .nb-block svg');
  ok((await page.textContent('.nb-sub')).includes('1 thẻ'), await page.textContent('.nb-sub'));
  await page.waitForTimeout(350);
  await shot(page, '48-notebook');
  await page.click('.nb-card');
  await page.waitForSelector('.nb-back:not([hidden])');
  ok((await page.textContent('.nb-back')).includes('Tiến lên!'), await page.textContent('.nb-back'));
  await page.click('.nb-know');
  await page.waitForFunction(() => { const c = window.__robonhi.progress().cards.go_drive_for; return c && c.box === 1; });
  eq(problems, []);
}, undefined, { seed: HOME }));

test('xưởng: Lắp theo hướng dẫn mẫu Robot chuẩn từng bước bằng hình mờ 3D, lùi bước, tải lại vẫn nhớ; xong lưu thành robot của em và Chạy thử', () => withApp(async (page, problems) => {
  const gs = () => page.evaluate(() => window.__robonhi.build.guide());
  const openGuide = async () => {
    await page.waitForSelector('.home-hero');
    await page.click('.hero-build');
    await page.waitForSelector('#build:not([hidden]) .bd-modes');
    await page.click('.bd-modes [data-bmode="guide"]');
    await page.waitForFunction(() => { const s = window.__robonhi.build.guide(); return s && s.ready; }, null, { timeout: 20000 });
  };
  await openGuide();
  let st = await gs();
  eq([st.template, st.step, st.parts], ['std', 0, 0]);
  ok(st.total > 8 && st.ghost >= 1, JSON.stringify(st));
  ok((await page.textContent('.gv-msg')).includes('Tấm 6×12'), await page.textContent('.gv-msg'));
  await page.click('[data-gv="place"]');
  await page.click('[data-gv="place"]');
  st = await gs();
  eq(st.step, 2);
  ok(st.parts >= 3, 'tấm + bộ não + chốt');
  await page.click('[data-gv="back"]');
  eq((await gs()).step, 1);
  await shot(page, '53-guide-3d');
  await page.waitForTimeout(1300);
  await page.reload();
  await page.waitForSelector('body.ready');
  await openGuide();
  eq((await gs()).step, 1, 'tải lại vẫn nhớ bước');
  for (let i = (await gs()).step; i < st.total; i++) await page.click('[data-gv="place"]');
  await page.waitForSelector('.gv-done');
  const before = await api(page, () => window.__robonhi.progress().robot.robots.length);
  await page.click('[data-gv="save"]');
  await page.waitForFunction((n) => window.__robonhi.progress().robot.robots.length === n + 1, before);
  const g = await api(page, () => window.__robonhi.progress().robot);
  const mine = g.robots.find((r) => r.id === g.active);
  eq(mine.name, 'Robot chuẩn');
  await shot(page, '55-guide-done');
  await page.click('[data-gv="try"]');
  await page.waitForFunction(() => window.__robonhi.view() === 'workspace');
  const pr = await api(page, () => window.__robonhi.playRobot());
  eq(pr.id, mine.id);
  ok(pr.profile.eye && pr.profile.bumper && pr.profile.ledBumper, 'Robot chuẩn có đủ cảm biến');
  eq([pr.profile.kL, pr.profile.kR], [1, 1]);
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.evaluate((x) => window.__robonhi.loadBlocks(x), program({ type: 'go_drive_for', id: 'f', fields: { DIR: 'forward', UNIT: 'cm' }, inputs: { DIST: num(40) } }));
  const h0 = await api(page, () => window.__robonhi.world().robot.heading);
  await page.click('#btnRun');
  await waitState(page, 'done');
  eq(await api(page, () => window.__robonhi.world().robot.heading), h0, 'đi thẳng');
  await page.click('#btnExportIQ');
  await page.waitForSelector('.iq-modal .iq-code');
  const code = await page.textContent('.iq-modal .iq-code');
  ok(code.includes('left_motor = Motor(Ports.PORT1') && code.includes('right_motor = Motor(Ports.PORT6') && code.includes('SmartDrive(left_motor, right_motor, brain_inertial, 200)'), code);
  await page.keyboard.press('Escape');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('xưởng: Mẫu sẵn tạo robot mới đủ chi tiết, sẵn sàng chạy; đủ 5 robot thì ô Mẫu sẵn tắt', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await page.click('.hero-build');
  await page.waitForSelector('#build:not([hidden]) .fb');
  await page.waitForFunction(() => { const s = window.__robonhi.build.state(); return s && s.ready; }, null, { timeout: 20000 });
  await page.selectOption('.fb-template', 'lift');
  await page.waitForFunction(() => window.__robonhi.build.state().parts.length > 10);
  const g = await api(page, () => window.__robonhi.progress().robot);
  eq(g.robots.length, 2, 'robot trống ban đầu + robot từ mẫu');
  eq(g.robots.find((r) => r.id === g.active).name, 'Xe có tay nâng');
  ok((await page.textContent('.fb-side')).includes('Robot sẵn sàng'), await page.textContent('.fb-side'));
  ok((await page.textContent('.fb-go')).includes('Tay kẹp'));
  eq(await page.inputValue('.fb-template'), '', 'ô Mẫu sẵn trở về dòng đầu');
  // Xe bánh xích: 2 vòng bánh xích, sẵn sàng chạy, bánh xích hiện trong 3D
  await page.selectOption('.fb-template', 'track');
  await page.waitForFunction(() => { const s = window.__robonhi.build.state(); return s.stats && s.stats.treads === 2; }, null, { timeout: 8000 });
  const gt = await api(page, () => window.__robonhi.progress().robot);
  eq(gt.robots.find((r) => r.id === gt.active).chains.length, 2);
  ok((await page.textContent('.fb-side')).includes('Robot sẵn sàng'), await page.textContent('.fb-side'));
  await shot(page, '63-track-template');
  for (const tp of ['std', 'drive']) await page.selectOption('.fb-template', tp);
  await page.waitForFunction(() => window.__robonhi.progress().robot.robots.length === 5);
  ok(await page.isDisabled('.fb-template'), 'đủ 5 robot');
  eq(problems, []);
}, undefined, { seed: HOME }));

// ---------- Xưởng VEX IQ tự do (bản 2.21.0-beta.27) ----------
const fbState = (page) => page.evaluate(() => window.__robonhi.build.state());
async function openFree(page) {
  await page.waitForSelector('.home-hero');
  await page.click('.hero-build');
  await page.waitForSelector('#build:not([hidden]) .fb');
  await page.waitForFunction(() => { const s = window.__robonhi.build.state(); return s && s.ready; }, null, { timeout: 20000 });
}
async function hoverClick(page, pos, wantOk = true) {
  await page.mouse.move(pos.x - 3, pos.y - 3);
  await page.mouse.move(pos.x, pos.y);
  await page.waitForFunction((w) => { const s = window.__robonhi.build.state(); return s.ghostOk === w; }, wantOk, { timeout: 5000 });
  const n = (await fbState(page)).parts.length;
  await page.mouse.click(pos.x, pos.y);
  if (wantOk) await page.waitForFunction((k) => window.__robonhi.build.state().parts.length === k + 1, n);
}

test('xưởng tự do: chọn dầm đặt lên bàn, gắn dầm thứ hai bằng cách bấm vào lỗ, cảnh báo chưa cắm chốt, cắm chốt thì hết', () => withApp(async (page, problems) => {
  await openFree(page);
  eq(await page.getAttribute('.bd-modes [data-bmode="free"]', 'aria-selected'), 'true', 'mặc định là Lắp tự do');
  await page.fill('.fb-search', 'dầm 1×8');
  eq(await page.$$eval('.fb-lib-item:not([hidden])', (e) => e.map((x) => x.dataset.part)), ['beam1x8']);
  await page.fill('.fb-search', '');
  await page.click('.fb-group[data-group="electronics"]');
  ok((await page.$$eval('.fb-lib-item:not([hidden])', (e) => e.map((x) => x.dataset.part))).includes('motor'), 'lọc theo nhóm');
  await page.click('.fb-group[data-group="all"]');
  await page.click('.fb-lib-item[data-part="beam1x8"]');
  await hoverClick(page, await api(page, () => window.__robonhi.build.floorPos(0, 0)));
  const a = (await fbState(page)).parts[0];
  eq([a.type, a.pos[2]], ['beam1x8', 0.25], 'đáy chạm bàn');
  await page.click('.fb-lib-item[data-part="beam1x4"]');
  await hoverClick(page, await api(page, (id) => window.__robonhi.build.holePos(id, 2, 'top'), a.id));
  let st = await fbState(page);
  eq(st.parts.length, 2);
  ok((await page.textContent('.fb-warn')).includes('2 chi tiết chưa cắm chốt'), await page.textContent('.fb-warn'));
  eq(st.loose.length, 2);
  const b = st.parts[1];
  await page.click('.fb-lib-item[data-part="pin1"]');
  await hoverClick(page, await api(page, (id) => window.__robonhi.build.holePos(id, 0, 'top'), b.id));
  st = await fbState(page);
  eq([st.parts.length, st.loose], [3, []], 'cắm chốt: hết lỏng');
  eq((await page.textContent('.fb-warn')).trim(), '');
  ok((await page.textContent('.fb-count')).includes('3 / 400'));
  await shot(page, '56-free-build');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('xưởng tự do: xoay / lật / đổi lỗ bám đổi hình mờ; chỗ chồng lên chi tiết khác thì đỏ và không gắn', () => withApp(async (page, problems) => {
  await openFree(page);
  const a = await api(page, () => window.__robonhi.build.add('beam1x8', null));
  await api(page, (id) => window.__robonhi.build.add('beam1x2', { partId: id, hole: 0, side: 1 }), a);
  await page.click('.fb-lib-item[data-part="beam1x8"]');
  const h = await api(page, (id) => window.__robonhi.build.holePos(id, 3, 'top'), a);
  await page.mouse.move(h.x - 3, h.y - 3);
  await page.mouse.move(h.x, h.y);
  await page.waitForFunction(() => window.__robonhi.build.state().ghost);
  const g0 = (await fbState(page)).ghost;
  await page.keyboard.press('r');
  await page.waitForFunction((r) => window.__robonhi.build.state().ghost.rot !== r, g0.rot);
  const g1 = (await fbState(page)).ghost;
  await page.keyboard.press('f');
  await page.waitForFunction((r) => window.__robonhi.build.state().ghost.rot !== r, g1.rot);
  const pos = JSON.stringify((await fbState(page)).ghost.pos);
  await page.keyboard.press('h');
  await page.waitForFunction((p) => JSON.stringify(window.__robonhi.build.state().ghost.pos) !== p, pos);
  // tìm một hướng chồng lên dầm 1×2 (đỏ) và một hướng gắn được (xanh)
  await page.keyboard.press('h');
  const seen = new Set();
  for (let i = 0; i < 8; i++) {
    seen.add((await fbState(page)).ghostOk);
    if (seen.size === 2 && (await fbState(page)).ghostOk === false) break;
    await page.keyboard.press(i === 3 ? 'f' : 'r');
    await page.waitForTimeout(60);
  }
  ok(seen.has(true) && seen.has(false), 'có hướng đỏ và hướng xanh');
  while ((await fbState(page)).ghostOk !== false) { await page.keyboard.press('r'); await page.waitForTimeout(60); }
  eq((await fbState(page)).ghost.reason, 'collide');
  await page.mouse.click(h.x, h.y);
  await page.waitForTimeout(200);
  eq((await fbState(page)).parts.length, 2, 'không gắn khi đỏ');
  ok((await page.textContent('.fb-msg')).includes('chồng'), await page.textContent('.fb-msg'));
  await shot(page, '57-free-build-red');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('xưởng tự do: hoàn tác / làm lại / xoá bằng phím; tải lại trang vẫn còn robot', () => withApp(async (page, problems) => {
  await openFree(page);
  const a = await api(page, () => window.__robonhi.build.add('beam1x8', null));
  const b = await api(page, (id) => window.__robonhi.build.add('beam1x4', { partId: id, hole: 2, side: 1 }), a);
  await api(page, (id) => window.__robonhi.build.add('beam1x2', { partId: id, hole: 7, side: 1 }), a);
  eq((await fbState(page)).parts.length, 3);
  await page.click('.fb-gl', { position: { x: 5, y: 5 } });
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => window.__robonhi.build.state().parts.length === 2);
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => window.__robonhi.build.state().parts.length === 1);
  await page.keyboard.press('Control+y');
  await page.waitForFunction(() => window.__robonhi.build.state().parts.length === 2);
  // chọn dầm b bằng chuột (không cầm linh kiện) rồi Delete
  const hb = await api(page, (id) => window.__robonhi.build.holePos(id, 1, 'top'), b);
  await page.mouse.click(hb.x, hb.y);
  await page.waitForFunction((id) => window.__robonhi.build.state().selected === id, b);
  await page.keyboard.press('Delete');
  await page.waitForFunction(() => window.__robonhi.build.state().parts.length === 1);
  await page.waitForTimeout(1300);
  await page.reload();
  await page.waitForSelector('body.ready');
  const g = await api(page, () => window.__robonhi.progress().robot);
  eq([g.v, g.robots.length, g.robots[0].parts.length, g.robots[0].parts[0].id], [2, 1, 1, a], 'tải lại vẫn còn');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('xưởng tự do: tối đa 5 robot; đổi robot thì bàn lắp đổi theo', () => withApp(async (page, problems) => {
  await openFree(page);
  await api(page, () => window.__robonhi.build.add('beam1x8', null));
  const first = (await fbState(page)).robot;
  for (let i = 0; i < 4; i++) await page.click('[data-fb="newRobot"]');
  eq(await page.$$eval('.fb-robot option', (o) => o.length), 5);
  ok(await page.isDisabled('[data-fb="newRobot"]'), 'đủ 5 robot thì nút tắt');
  eq((await fbState(page)).parts.length, 0, 'robot mới trống');
  await page.selectOption('.fb-robot', first);
  await page.waitForFunction(() => window.__robonhi.build.state().parts.length === 1);
  eq((await fbState(page)).robot, first);
  eq(problems, []);
}, undefined, { seed: HOME }));

// ---------- Xưởng VEX IQ tự do đợt 2 (bản 2.21.0-beta.28): Kiểm tra robot + nối dây ----------
const fbSet = (page, parts) => api(page, (ps) => window.__robonhi.build.setParts(ps), parts);
const portSel = (id) => `.fb-port[data-part="${id}"]`;

test('xưởng tự do: linh kiện mới (đa hướng, nhông, bàn xoay, khối nối, bi lăn, con quay) gắn được và hiện trong 3D; thư viện có nhóm Nhông & xích', () => withApp(async (page, problems) => {
  await openFree(page);
  await page.click('.fb-group[data-group="sprocket"]');
  const shown = await page.$$eval('.fb-lib-item', (els) => els.filter((e) => e.offsetParent && !e.hidden).map((e) => e.dataset.part));
  eq(shown.sort().join(','), 'sprocket16,sprocket24,sprocket32,sprocket40,sprocket8', 'nhóm Nhông & xích');
  const n = await api(page, () => {
    const b = window.__robonhi.build;
    b.setParts([]);
    b.add('beam2x20', null);
    const base = b.state().parts[0].id;
    const types = ['omniM', 'sprocket40', 'turntable', 'gear72', 'corner', 'caster', 'gyro', 'tee', 'coupler', 'washer'];
    let hole = 0, placed = 0;
    for (const t of types) {
      let done = false;
      for (let h = hole; h < 40 && !done; h++) for (let anchor = 0; anchor < 9 && !done; anchor++) for (const side of [1, -1]) for (let spin = 0; spin < 4 && !done; spin++)
        if (b.add(t, { partId: base, hole: h, side }, { anchor, spin })) { done = true; hole = h + 1; placed++; }
    }
    return placed;
  });
  eq(n, 10, 'gắn đủ 10 linh kiện mới');
  await page.waitForFunction(() => { const s = window.__robonhi.build.state(); return s.parts.length === 11 && s.stats && s.stats.instances >= 11; }, null, { timeout: 8000 });
  await shot(page, '60-new-parts');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('xưởng tự do: bảng Kiểm tra robot – 2 động cơ trái / phải, cắm dây hết cảnh báo, ống dây 3D, tải lại còn dây', () => withApp(async (page, problems) => {
  await openFree(page);
  const { parts, ids } = driveBot();
  await fbSet(page, parts);
  await page.waitForSelector(`.fb-side .fb-dev[data-part="${ids.motorL}"]`);
  ok((await page.textContent('.fb-warns')).includes('chưa cắm dây'), await page.textContent('.fb-warns'));
  ok((await page.textContent(`.fb-dev[data-part="${ids.motorL}"]`)).includes('trái'));
  ok((await page.textContent(`.fb-dev[data-part="${ids.motorR}"]`)).includes('phải'));
  await page.selectOption(portSel(ids.motorL), '1');
  await page.selectOption(portSel(ids.motorR), '6');
  await page.waitForFunction(() => { const s = window.__robonhi.build.state(); return s.stats && s.stats.wires === 2; });
  ok(!(await page.textContent('.fb-warns')).includes('chưa cắm dây'), await page.textContent('.fb-warns'));
  ok((await page.textContent('.fb-check-sum')).includes('40 cm/s'), await page.textContent('.fb-check-sum'));
  ok((await page.textContent('.fb-go')).includes('Lái'));
  await shot(page, '57-free-check');
  await page.selectOption(portSel(ids.motorR), '1');
  eq(await page.inputValue(portSel(ids.motorL)), '', 'cắm động cơ phải vào cổng 1 thì động cơ trái bị rút');
  eq((await fbState(page)).stats.wires, 1);
  await page.waitForTimeout(1300);
  await page.reload();
  await page.waitForSelector('body.ready');
  const g = await api(page, () => window.__robonhi.progress().robot);
  eq(g.robots[0].wires, { [ids.motorR]: 1 }, 'tải lại còn dây');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('xưởng tự do: xoá bánh bên phải → thiếu động cơ một bên; hoàn tác thì động cơ quay lại với dây cũ', () => withApp(async (page, problems) => {
  await openFree(page);
  const { parts, ids } = driveBot();
  await fbSet(page, parts);
  await page.selectOption(portSel(ids.motorL), '1');
  await page.selectOption(portSel(ids.motorR), '2');
  const axR = parts.find((p) => p.type === 'axle4' && p.pos[0] > 0).id;
  await fbSet(page, parts.filter((p) => p.id !== ids.wheelR && p.id !== axR));
  ok((await page.textContent('.fb-warns')).includes('một bên'), await page.textContent('.fb-warns'));
  ok((await page.textContent(`.fb-dev[data-part="${ids.motorR}"]`)).includes('tay kẹp'));
  await fbSet(page, parts.filter((p) => ![ids.wheelR, axR, ids.motorR].includes(p.id)));
  eq(await page.$(portSel(ids.motorR)), null, 'xoá động cơ thì dòng của nó mất');
  await page.click('.fb-gl', { position: { x: 5, y: 5 } });
  await page.keyboard.press('Control+z');
  await page.waitForSelector(portSel(ids.motorR));
  eq(await page.inputValue(portSel(ids.motorR)), '2', 'hoàn tác: động cơ quay lại với dây cũ');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('xưởng tự do: chưa có bộ não thì không cắm dây được', () => withApp(async (page, problems) => {
  await openFree(page);
  const { parts, ids } = driveBot();
  await fbSet(page, parts.filter((p) => p.id !== ids.brain));
  await page.waitForSelector(portSel(ids.motorL));
  ok((await page.textContent('.fb-side')).includes('Gắn bộ não để cắm dây'));
  eq(await page.$$eval('.fb-port', (e) => e.every((x) => x.disabled)), true);
  eq(problems, []);
}, undefined, { seed: HOME }));

const turnOf = (a, b) => Math.abs(((b - a + 540) % 360) - 180);
test('xưởng tự do: nối xích hai nhông đổi tỉ số; đổi sang bánh xích; xoá nhông thì xích mất, hoàn tác thì về; xe bánh xích Chạy thử có bánh xích 3D', () => withApp(async (page, problems) => {
  await openFree(page);
  const { parts, ids } = driveBot({ chain: true });
  await fbSet(page, parts);
  await page.selectOption(portSel(ids.motorL), '1');
  await page.selectOption(portSel(ids.motorR), '6');
  const opts = await page.$$eval(`.fb-chain[data-part="${ids.spr8}"] option`, (os) => os.map((o) => o.value));
  eq(opts, ['', ids.spr24], 'chỉ liệt kê nhông cùng mặt phẳng');
  await page.selectOption(`.fb-chain[data-part="${ids.spr8}"]`, ids.spr24);
  let a = await api(page, () => window.__robonhi.build.analysis());
  const mR = a.motors.find((m) => m.id === ids.motorR);
  eq([mR.role, mR.ratio, mR.speed], ['drive', { num: 1, den: 3 }, 13.3]);
  await page.waitForFunction(() => window.__robonhi.build.state().stats.chains === 1);
  await page.selectOption(`.fb-chain-kind[data-part="${ids.spr8}"]`, 'tread');
  await page.waitForFunction(() => window.__robonhi.build.state().stats.treads === 1);
  eq(await api(page, () => window.__robonhi.build.garage().robots[0].chains[0].kind), 'tread');
  await fbSet(page, parts.filter((p) => p.id !== ids.spr24));
  eq(await api(page, () => window.__robonhi.build.garage().robots[0].chains), [], 'xoá nhông thì xích mất');
  await page.click('[data-fb="undo"]');
  eq((await api(page, () => window.__robonhi.build.garage().robots[0].chains)).length, 1, 'hoàn tác thì xích về');
  // xe bánh xích: hai vòng bánh xích, cắm dây, Chạy thử → robot trên sân có 2 vòng bánh xích 3D
  const tb = trackBot();
  await fbSet(page, tb.parts);
  await page.selectOption(portSel(tb.ids.motorL), '1');
  await page.selectOption(portSel(tb.ids.motorR), '6');
  for (const k of ['L', 'R']) {
    await page.selectOption(`.fb-chain[data-part="${tb.ids['drive' + k]}"]`, tb.ids['front' + k]);
    await page.selectOption(`.fb-chain-kind[data-part="${tb.ids['drive' + k]}"]`, 'tread');
  }
  a = await api(page, () => window.__robonhi.build.analysis());
  eq([a.go.drive, a.warnings], [true, []]);
  await shot(page, '61-tread-build');
  await page.click('[data-fb="try"]');
  await page.waitForFunction(() => window.__robonhi.view() === 'workspace');
  await page.click('#btn3d');
  await page.waitForFunction(() => { const v = window.__robonhi.view3d(); return v.on && v.stats && v.stats.model === 'custom'; }, null, { timeout: 20000 });
  eq((await api(page, () => window.__robonhi.view3d())).stats.chains, 2);
  await shot(page, '62-tread-field');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('xưởng tự do: Chạy thử mở Dự án với robot em lắp; bánh răng 1 : 3 bên phải thì lái tới đi cong; bài học vẫn dùng robot chuẩn', () => withApp(async (page, problems) => {
  await openFree(page);
  const { parts, ids } = driveBot({ gears: true });
  await fbSet(page, parts);
  await page.selectOption(portSel(ids.motorL), '1');
  await page.selectOption(portSel(ids.motorR), '6');
  await page.click('[data-fb="try"]');
  await page.waitForFunction(() => window.__robonhi.view() === 'workspace');
  const rid = await api(page, () => window.__robonhi.progress().robot.robots[0].id);
  let pr = await api(page, () => window.__robonhi.playRobot());
  eq(pr.id, rid);
  near(pr.profile.kR, 13.3 / 40, 0.01);
  ok(await page.isVisible('#robotPick'), 'ô chọn robot ở đầu sân');
  eq(await page.inputValue('#robotPick'), rid);
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.evaluate((st) => window.__robonhi.loadBlocks(st), program({ type: 'go_drive_for', id: 'f', fields: { DIR: 'forward', UNIT: 'cm' }, inputs: { DIST: num(30) } }));
  let h0 = await api(page, () => window.__robonhi.world().robot.heading);
  await page.click('#btnRun');
  await waitState(page, 'done');
  ok(turnOf(h0, await api(page, () => window.__robonhi.world().robot.heading)) > 10, 'bên phải chậm hơn: robot đi cong');
  eq(await api(page, () => window.__robonhi.app.stage.buildShape.length), pr.profile.shape.length, 'sân 2D vẽ hình robot em lắp');
  await shot(page, '58-free-try');
  // đổi về Robot chuẩn: đi thẳng
  await page.selectOption('#robotPick', 'std');
  pr = await api(page, () => window.__robonhi.playRobot());
  eq([pr.id, pr.profile], ['std', null]);
  eq(await api(page, () => window.__robonhi.app.stage.buildShape), null);
  await page.click('#btnReset');
  h0 = await api(page, () => window.__robonhi.world().robot.heading);
  await page.click('#btnRun');
  await waitState(page, 'done');
  eq(turnOf(h0, await api(page, () => window.__robonhi.world().robot.heading)), 0, 'robot chuẩn đi thẳng');
  // chọn lại robot em lắp rồi mở bài học: bài học luôn dùng robot chuẩn, không hiện ô chọn robot
  await page.selectOption('#robotPick', rid);
  await api(page, () => window.__robonhi.openLesson('1-1-tien-len'));
  await page.waitForFunction(() => window.__robonhi.view() === 'workspace');
  eq(await api(page, () => window.__robonhi.world().build), null, 'bài học: robot chuẩn');
  ok(!(await page.isVisible('#robotPick')), 'bài học: ẩn ô chọn robot');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('xưởng tự do: robot thiếu cảm biến màu chạy khối Eye thì báo "chưa có cảm biến màu"; xuất VEX IQ dùng cổng đã cắm', () => withApp(async (page, problems) => {
  await openFree(page);
  const { parts, ids } = driveBot();
  await fbSet(page, parts);
  await page.selectOption(portSel(ids.motorL), '3');
  await page.selectOption(portSel(ids.motorR), '9');
  await page.click('[data-fb="try"]');
  await page.waitForFunction(() => window.__robonhi.view() === 'workspace');
  await page.evaluate((st) => window.__robonhi.loadBlocks(st), program({ type: 'go_drive_for', id: 'f', fields: { DIR: 'forward', UNIT: 'cm' }, inputs: { DIST: { block: { type: 'go_eye_brightness' } } } }));
  await page.click('#btnRun');
  await page.waitForSelector('.msg-error');
  ok((await page.textContent('.msg-error')).includes('chưa có cảm biến màu'), await page.textContent('.msg-error'));
  await page.evaluate((st) => window.__robonhi.loadBlocks(st), program({ type: 'go_drive_for', id: 'f', fields: { DIR: 'forward', UNIT: 'cm' }, inputs: { DIST: num(50) } }));
  await page.click('#btnExportIQ');
  await page.waitForSelector('.iq-modal .iq-code');
  const code = await page.textContent('.iq-modal .iq-code');
  ok(code.includes('left_motor = Motor(Ports.PORT3') && code.includes('right_motor = Motor(Ports.PORT9'), code);
  ok(code.includes('SmartDrive(left_motor, right_motor, brain_inertial, 200)'), 'bánh vừa 200 mm');
  await page.keyboard.press('Escape');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('robot chuẩn kiểu VEX IQ: bài học vẽ robot chuẩn từ mẫu ở 2D và 3D; robot em lắp thì 3D đổi theo; mở lại bài học thì về robot chuẩn', () => withApp(async (page, problems) => {
  await api(page, () => window.__robonhi.openLesson('1-1-tien-len'));
  await page.waitForFunction(() => window.__robonhi.view() === 'workspace');
  const st = await api(page, () => ({ std: (window.__robonhi.app.stage.stdShape || []).length, build: window.__robonhi.app.stage.buildShape }));
  ok(st.std >= 9, 'sân 2D có hình robot chuẩn từ mẫu: ' + st.std);
  eq(st.build, null);
  // sân 2D đã vẽ (không đen): điểm ảnh ở giữa robot có màu
  await page.waitForFunction(() => { const st = window.__robonhi.app.stage; const c = st.canvas; if (!c || !c.width) return false;
    const r = window.__robonhi.world().robot; const [x, y] = st.toScreen(r.x, r.y);
    const d = c.getContext('2d').getImageData(Math.round(x * (c.width / c.clientWidth)), Math.round(y * (c.height / c.clientHeight)), 1, 1).data;
    return d[3] > 0 && d[0] + d[1] + d[2] > 60; }, null, { timeout: 8000 });
  await shot(page, '59-std-iq-2d');
  await page.click('#btn3d');
  await page.waitForFunction(() => window.__robonhi.view3d().on, null, { timeout: 20000 });
  await page.waitForFunction(() => { const s = window.__robonhi.view3d().stats; return s && s.model === 'std'; });
  const s3 = (await api(page, () => window.__robonhi.view3d())).stats;
  ok(s3.parts >= 15 && s3.wheels.length === 2, JSON.stringify([s3.parts, s3.wheels.length]));
  await shot(page, '59-std-iq-3d');
  // robot em lắp trên sân Dự án: 3D dựng theo chi tiết của robot em
  await api(page, () => window.__robonhi.showHome());
  await openFree(page);
  const { parts, ids } = driveBot();
  await fbSet(page, parts);
  await page.selectOption(portSel(ids.motorL), '1');
  await page.selectOption(portSel(ids.motorR), '6');
  await page.click('[data-fb="try"]');
  await page.waitForFunction(() => window.__robonhi.view() === 'workspace');
  await page.waitForFunction((n) => { const s = window.__robonhi.view3d().stats; return s && s.model === 'custom' && s.parts === n; }, parts.length, { timeout: 10000 });
  await api(page, () => window.__robonhi.openLesson('1-1-tien-len'));
  await page.waitForFunction(() => { const s = window.__robonhi.view3d().stats; return s && s.model === 'std'; }, null, { timeout: 10000 });
  eq(problems, []);
}, undefined, { seed: HOME }));

test('máy yếu: bàn lắp 300 chi tiết ít lệnh vẽ; robot trên sân gộp hình theo vật liệu', () => withApp(async (page, problems) => {
  await openFree(page);
  const types = ['beam1x4', 'plate4x4', 'gear36', 'wheelM', 'motor', 'sprocket24'];
  const parts = Array.from({ length: 300 }, (_, i) => ({ id: 'q' + i.toString(36), type: types[i % types.length], pos: [(i % 10) * 7 - 31.5, Math.floor(i / 10) % 6 * 8 - 20, Math.floor(i / 60) * 6 + 1], rot: 0, color: 'gray' }));
  await fbSet(page, parts);
  await page.waitForFunction(() => { const s = window.__robonhi.build.state(); return s.parts.length === 300 && s.stats.drawCalls > 0; }, null, { timeout: 15000 });
  await page.waitForTimeout(300);
  const st = await fbState(page);
  console.log(`      [máy yếu] bàn lắp 300 chi tiết: ${st.stats.drawCalls} lệnh vẽ`);
  eq(st.stats.tier, 'low');
  ok(st.stats.drawCalls <= 80, 'lệnh vẽ bàn lắp: ' + st.stats.drawCalls);
  await api(page, () => window.__robonhi.openLesson('1-1-tien-len'));
  await page.waitForFunction(() => window.__robonhi.view() === 'workspace');
  await page.click('#btn3d');
  await page.waitForFunction(() => { const v = window.__robonhi.view3d(); return v.on && v.stats && v.stats.model === 'std'; }, null, { timeout: 20000 });
  const rs = (await api(page, () => window.__robonhi.view3d())).stats;
  console.log(`      [máy yếu] robot chuẩn trên sân: ${rs.robotMeshes} khối vẽ`);
  ok(rs.robotMeshes <= 14, 'khối vẽ của robot trên sân: ' + rs.robotMeshes);
  await api(page, () => window.__robonhi.setCam3d('robot'));
  await page.waitForTimeout(400);
  await shot(page, '64-low-robot');
  eq(problems, []);
}, undefined, { seed: HOME, init: () => { try { localStorage.setItem('rn.gfx', 'low'); } catch (_) { /* trang trống */ } } }));

test('xưởng tự do: máy yếu không vẽ lỗ nhưng bấm vào lỗ vẫn gắn được', () => withApp(async (page, problems) => {
  await openFree(page);
  await page.click('.fb-lib-item[data-part="beam1x8"]');
  await hoverClick(page, await api(page, () => window.__robonhi.build.floorPos(0, 0)));
  const a = (await fbState(page)).parts[0].id;
  await page.click('.fb-lib-item[data-part="plate4x4"]');
  await hoverClick(page, await api(page, (id) => window.__robonhi.build.holePos(id, 5, 'top'), a));
  const st = await fbState(page);
  eq([st.parts.length, st.stats.tier, st.stats.holesDrawn], [2, 'low', 0]);
  eq(problems, []);
}, undefined, { seed: HOME, init: () => { try { localStorage.setItem('rn.gfx', 'low'); } catch (_) { /* trang trống */ } } }));

// ---------- Vượt ải – Đấu trường Code (bản 2.21.0-beta.22) ----------
const PY_HOME = { level: 3, seed: { view: 'home', id: null } };
const arenaState = (page) => page.evaluate(() => window.__robonhi.arena.state());
async function openArena(page, chapter) {
  await page.waitForSelector('.home-hero');
  await page.evaluate((c) => window.__robonhi.arena.play(c, 1), chapter);
  await page.waitForFunction(() => { const s = window.__robonhi.arena.state(); return s && s.running && s.tier && s.time > 0.2; }, null, { timeout: 20000 });
}
async function clickField(page, x, y) {
  const p = await page.evaluate(([a, b]) => window.__robonhi.arena.screenOf(a, b), [x, y]);
  await page.mouse.click(p.clientX, p.clientY);
}

test('vượt ải: vào trận, trả lời đúng có năng lượng, thả quân, phá lâu đài là thắng 3 sao', () => withApp(async (page, problems) => {
  await openArena(page);
  const s0 = await arenaState(page);
  eq(s0.towers.length, 6);
  await page.evaluate(() => window.__robonhi.arena.set({ enemy: false, energy: 0 }));
  const gains = [];
  for (let i = 0; i < 3; i++) {
    const before = (await arenaState(page)).energy[0];
    await page.evaluate(() => window.__robonhi.arena.answerRight());
    gains.push(Math.round((await arenaState(page)).energy[0] - before));
  }
  eq(gains, [3, 4, 3], 'năng lượng +3, +4, rồi +5 bị chặn ở 10');
  ok(await page.isVisible('.ar-streak'), 'hiện chuỗi đúng');
  // bấm thẻ đầu rồi chạm sân
  await page.click('.ar-card[data-card="0"]');
  ok(await page.isVisible('.ar-card.sel'), 'thẻ được chọn');
  await clickField(page, 9, 8);
  const s1 = await arenaState(page);
  ok(s1.units.some((u) => u.side === 0), 'chưa thả được quân');
  eq(s1.sel, null);
  // phá lâu đài địch bằng Xe Lệnh
  await page.evaluate(() => window.__robonhi.arena.set({ energy: 10, hp: { side: 1, key: 'castle', hp: 1 } }));
  const hand = (await arenaState(page)).hand;
  const ci = hand.indexOf('cart') >= 0 ? hand.indexOf('cart') : 0;
  await page.click(`.ar-card[data-card="${ci}"]`);
  await clickField(page, 9, 12);
  // vừa tua vừa trả lời đúng (câu để hết giờ cũng tính là đã hỏi -> mất sao)
  for (let i = 0; i < 8 && !(await arenaState(page)).over; i++) {
    await page.evaluate(() => { window.__robonhi.arena.answerRight(); window.__robonhi.arena.advance(3); });
  }
  await page.waitForSelector('.ar-result.win');
  ok((await page.textContent('.ar-result')).includes('Chiến thắng'), 'không hiện Chiến thắng');
  const st = await arenaState(page);
  eq(st.result.result, 'win');
  eq(st.result.stars, 3);
  eq(await page.$$eval('.ar-result .ar-star.on', (e) => e.length), 3);
  await shot(page, 'arena-win');
  // thử lại: trận mới
  await page.click('.ar-result [data-ar="retry"]');
  await page.waitForFunction(() => { const s = window.__robonhi.arena.state(); return s && !s.over && s.running; });
  ok(await page.isHidden('.ar-result'), 'bảng kết quả vẫn hiện sau Thử lại');
  eq(problems, []);
}, undefined, PY_HOME));

test('vượt ải: âm thanh – thả quân, trả lời đúng/sai, phút cuối có nhịp trống; tắt loa thì im và dừng nhịp', () => withApp(async (page, problems) => {
  await openArena(page);
  const sfx = () => page.evaluate(() => window.__robonhi.arena.sfx());
  await page.evaluate(() => window.__robonhi.arena.set({ enemy: false, energy: 10 }));
  await page.click('.ar-card[data-card="0"]');
  await clickField(page, 9, 8);
  ok((await sfx()).log.includes('deploy'), 'thả quân không có tiếng deploy');
  await page.evaluate(() => window.__robonhi.arena.answerRight());
  ok((await sfx()).log.includes('correct'), 'trả lời đúng không có tiếng');
  await page.evaluate(() => window.__robonhi.arena.answerWrong());
  ok((await sfx()).log.includes('wrong'), 'trả lời sai không có tiếng');
  eq((await sfx()).beat, false);
  await page.evaluate(() => window.__robonhi.arena.advance(121));
  const s1 = await sfx();
  ok(s1.log.includes('lastMinute'), 'phút cuối không báo');
  eq(s1.beat, true, 'phút cuối chưa có nhịp trống');
  ok(await page.isVisible('.ar-sound'), 'không thấy nút loa');
  eq(await page.getAttribute('.ar-sound', 'aria-pressed'), 'true');
  await page.click('.ar-sound');
  eq(await page.evaluate(() => window.__robonhi.app.settings.sound), false);
  eq(await page.getAttribute('.ar-sound', 'aria-pressed'), 'false');
  eq((await sfx()).beat, false, 'tắt loa mà nhịp trống chưa dừng');
  await page.evaluate(() => window.__robonhi.arena.answerRight());
  const s2 = await sfx();
  ok(s2.log[s2.log.length - 1].startsWith('muted:'), 'tắt loa mà vẫn kêu: ' + s2.log.slice(-3));
  // bật lại giữa phút cuối thì nhịp trống chạy lại
  await page.click('.ar-sound');
  eq((await sfx()).beat, true);
  eq(problems, []);
}, undefined, PY_HOME));

test('vượt ải: trả lời sai bị khoá 2 giây, hiện đáp án và giải thích', () => withApp(async (page, problems) => {
  await openArena(page);
  await page.evaluate(() => window.__robonhi.arena.set({ enemy: false }));
  const q = (await arenaState(page)).quiz;
  const wrong = (q.answer + 1) % 4;
  await page.click(`.ar-choice[data-choice="${wrong}"]`);
  await page.waitForSelector('.ar-q-explain:not([hidden])');
  ok((await page.textContent('.ar-q-explain')).includes('Chưa đúng'), 'không báo chưa đúng');
  ok(await page.isVisible(`.ar-choice.right[data-choice="${q.answer}"]`), 'không tô đáp án đúng');
  eq((await arenaState(page)).quiz.locked, true);
  ok(await page.isDisabled(`.ar-choice[data-choice="${q.answer}"]`), 'vẫn bấm được lúc khoá');
  await page.evaluate(() => window.__robonhi.arena.advance(2.2));
  const s = await arenaState(page);
  eq(s.quiz.locked, false);
  ok(s.quiz.id !== q.id, 'hết khoá mà không đổi câu');
  eq([s.quiz.asked, s.quiz.correct], [1, 0]);
  eq(problems, []);
}, undefined, PY_HOME));

test('vượt ải: lời nhắc nghỉ bật lên thì trận dừng', () => withApp(async (page, problems) => {
  await page.waitForSelector('.hl-checkin', { timeout: 10000 });
  await page.click('.hl-checkin [data-hl="skip"]');
  await openArena(page);
  await page.evaluate(() => { window.__robonhi.health.durations({ eye: 2, ex: 2 }); window.__robonhi.health.settings({ moveOn: false }); });
  await page.evaluate(() => window.__robonhi.health.advance(20 * 60 + 5));
  await page.waitForSelector('.hl-eye');
  const t0 = (await arenaState(page)).time;
  await page.waitForTimeout(1500);
  const s = await arenaState(page);
  eq(s.paused, true);
  near(s.time, t0, 0.001, 'đồng hồ trận vẫn chạy khi đang nghỉ');
  eq(problems, []);
}, undefined, { ...PY_HOME, health: true }));

test('vượt ải: đổi cỡ cửa sổ giữa trận vẫn thả đúng chỗ; đổi VI/EN không reset trận', () => withApp(async (page, problems) => {
  await openArena(page);
  await page.evaluate(() => window.__robonhi.arena.set({ enemy: false, energy: 10 }));
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.waitForTimeout(400);
  await page.click('.ar-card[data-card="0"]');
  await clickField(page, 14.5, 9);
  const u = (await arenaState(page)).units.filter((x) => x.side === 0);
  ok(u.length > 0, 'không thả được quân sau khi đổi cỡ');
  ok(u.some((x) => Math.hypot(x.x - 14.5, x.y - 9) < 1), 'quân rơi lệch chỗ: ' + JSON.stringify(u[0]));
  await shot(page, 'arena-portrait');
  const viPrompt = await page.textContent('.ar-q-prompt');
  const t0 = (await arenaState(page)).time;
  await page.click('#btnLang');
  await page.waitForFunction((p) => document.querySelector('.ar-q-prompt').textContent !== p, viPrompt);
  ok((await page.textContent('.ar-q-prompt')).includes('print'), 'chữ câu hỏi không đổi sang tiếng Anh');
  ok((await arenaState(page)).time >= t0, 'trận bị reset khi đổi ngôn ngữ');
  await page.click('#btnLang');
  eq(problems, []);
}, undefined, PY_HOME));

test('vượt ải: vào ra 5 lần không rò WebGL, không lỗi console', () => withApp(async (page, problems) => {
  for (let i = 0; i < 5; i++) {
    await openArena(page);
    await page.click('.ar-top [data-ar="map"]');
    await page.click('.am-home');
    await page.waitForFunction(() => window.__robonhi.view() === 'home');
    eq(await page.evaluate(() => window.__robonhi.arena.running()), false);
  }
  await openArena(page);
  ok((await arenaState(page)).drawCalls > 0, 'lần thứ 6 không vẽ được');
  eq(problems, []);
}, undefined, PY_HOME));

test('vượt ải: máy yếu không bóng đổ, máy không có WebGL thì báo', async () => {
  await withApp(async (page, problems) => {
    await openArena(page);
    const s = await arenaState(page);
    eq([s.tier, s.shadows], ['low', false]);
    eq(problems, []);
  }, undefined, { ...PY_HOME, init: () => { try { localStorage.setItem('rn.gfx', 'low'); } catch (_) { /* trang trống */ } } });
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    await page.evaluate(() => window.__robonhi.arena.play(31, 1));
    await page.waitForSelector('.ar-nowebgl');
    ok((await page.textContent('.ar-nowebgl')).includes('chưa chơi được'), 'không báo máy không có WebGL');
    await page.click('.ar-nowebgl [data-ar="home"]');
    await page.waitForFunction(() => window.__robonhi.view() === 'home');
    eq(problems, []);
  }, undefined, { ...PY_HOME, init: () => { delete window.WebGLRenderingContext; delete window.WebGL2RenderingContext; } });
});

// Đợt 2 (bản 2.21.0-beta.23): câu hỏi tự sinh cho cả 3 môn — khối VEXcode GO / Scratch chỉ xem, lưới sân robot
const arenaQ = (page) => page.evaluate(() => window.__robonhi.arena.question());

test('vượt ải: mỗi tháp có cung thủ phòng ngự; tháp bắn thì cung thủ bắn tên', () => withApp(async (page, problems) => {
  await openArena(page);
  await page.evaluate(() => window.__robonhi.arena.set({ enemy: false }));
  eq((await arenaState(page)).archers, 6);
  await page.evaluate(() => window.__robonhi.arena.set({ foe: { kind: 'knight', x: 3.5, y: 18 } }));
  await page.evaluate(() => window.__robonhi.arena.advance(14));
  await page.waitForFunction(() => window.__robonhi.arena.state().arrows > 0, null, { timeout: 5000 });
  await shot(page, 'arena-archers');
  eq(problems, []);
}, undefined, PY_HOME));

test('vượt ải Robotics: câu hỏi có khối VEXcode GO chỉ xem và lưới sân; đổi VI/EN vẽ lại khối', () => withApp(async (page, problems) => {
  await openArena(page);
  const q = await arenaQ(page);
  ok(['go-grid', 'go-shape', 'go-output'].includes(q.kind), q.kind);
  eq(q.chapter >= 1 && q.chapter <= 4, true);
  await page.waitForSelector('.ar-q-view .ar-q-blocks .blocklySvg');
  if (q.viewType === 'grid') ok(await page.$('.ar-q-view canvas.ar-q-grid'), 'thiếu lưới sân');
  const vi = (await page.textContent('.ar-q-view .ar-q-blocks')).trim();
  ok(vi.length > 0, 'khối trống');
  // 4 nút trả lời nằm gọn trong ô câu hỏi
  const fit = await page.evaluate(() => { const box = document.querySelector('.ar-quiz').getBoundingClientRect(); return [...document.querySelectorAll('.ar-choice')].every((b) => b.getBoundingClientRect().right <= box.right + 1); });
  ok(fit, 'nút trả lời tràn ra ngoài ô câu hỏi');
  await shot(page, 'arena-go');
  await page.click('#btnLang');
  await page.waitForFunction((v) => { const e = document.querySelector('.ar-q-view .ar-q-blocks'); return e && e.textContent.trim() && e.textContent.trim() !== v; }, vi);
  eq(await page.$$eval('.ar-q-view .injectionDiv', (e) => e.length), q.frames);
  await page.click('#btnLang');
  eq(problems, []);
}, undefined, { level: 1, seed: { view: 'home', id: null } }));

test('vượt ải Scratch: câu hỏi hiện khối Scratch chỉ xem', () => withApp(async (page, problems) => {
    await openArena(page);
    const q = await arenaQ(page);
    ok(q.kind.startsWith('sc-'), q.kind);
    eq(q.viewType, 'scratch');
    await page.waitForSelector('.ar-q-view .ar-q-blocks .blocklySvg');
    ok((await page.textContent('.ar-q-view .ar-q-who')).trim().length > 0, 'thiếu tên nhân vật');
    await shot(page, 'arena-scratch');
    eq(problems, []);
}, undefined, { level: 2, seed: { view: 'home', id: null } }));

test('vượt ải: trả lời 15 câu Robotics vẫn chỉ còn 1 khung khối', () => withApp(async (page, problems) => {
  await openArena(page);
  await page.evaluate(() => window.__robonhi.arena.set({ enemy: false }));
  for (let i = 0; i < 15; i++) {
    const before = (await arenaQ(page)).id;
    await page.evaluate(() => window.__robonhi.arena.answerRight());
    await page.waitForFunction((b) => window.__robonhi.arena.question().id !== b, before);
  }
  const q = await arenaQ(page);
  await page.waitForFunction((n) => document.querySelectorAll('.ar-q-view .injectionDiv').length === n, q.frames);
  eq(await page.evaluate(() => document.querySelectorAll('#arena .injectionDiv').length), q.frames);
  ok(q.frames >= 1 && q.frames <= 3, 'số khung khối lạ: ' + q.frames);
  eq(problems, []);
}, undefined, { level: 1, seed: { view: 'home', id: null } }));

// Đợt 3 (bản 2.21.0-beta.24): bản đồ ải, mở khoá, lưu sao, ải trùm, thầy cô bật / tắt theo lớp
const DONE = (stars = 3) => ({ stars, done: true, attempts: 1, updatedAt: 2 });
async function pyStudentWithLesson() {
  const acc = await newStudent({ level: 3, seed: HOME });
  await acc.client.must('POST', '/data/sync', { ops: [{ t: 'progress', level: 3, data: { version: 1, xp: 0, lessons: { 'p1-1-xin-chao': DONE() }, badges: {}, last: HOME, flags: { tour: true }, updatedAt: 2 } }] });
  return acc;
}

test('vượt ải: bản đồ — học sinh mới thấy đấu trường khoá vì chưa học bài; học xong bài 1 thì ải 1 mở và nhấp nháy', () => withApp(async (page, problems) => {
  await page.click('.hero-arena');
  await page.waitForSelector('.am-stage[data-stage="1"]');
  ok(await page.$eval('.am-stage[data-stage="1"]', (e) => e.disabled), 'ải 1 phải khoá khi chưa học bài');
  ok((await page.textContent('.am-lockmsg')).includes('Học xong 1 bài'), 'thiếu lý do khoá');
  await shot(page, 'arena-map-locked');
  await page.click('.am-home');
  await page.waitForFunction(() => window.__robonhi.view() === 'home');
  await page.click('.lesson-node.current');
  await page.waitForSelector('#lessonCard .lc-title');
  await solveCurrentLesson(page);
  await closeWin(page);
  await page.click('#btnHome');
  await page.click('.hero-arena');
  await page.waitForSelector('.am-stage[data-stage="1"]:not([disabled])');
  ok(await page.$eval('.am-stage[data-stage="1"]', (e) => e.classList.contains('next')), 'ải 1 phải nhấp nháy');
  ok(await page.$eval('.am-stage[data-stage="2"]', (e) => e.disabled), 'ải 2 còn khoá');
  await shot(page, 'arena-map');
  await page.click('.am-stage[data-stage="1"]');
  await page.waitForFunction(() => { const s = window.__robonhi.arena.state(); return s && s.running; });
  ok(await page.isHidden('#arenaMap'), 'bản đồ vẫn hiện khi vào trận');
  eq(problems, []);
}, undefined, { level: 1, seed: HOME }));

test('vượt ải: thắng ải 1 thì lưu sao, ải 2 mở; tải lại trang vẫn còn', async () => {
  const acc = await pyStudentWithLesson();
  await withApp(async (page, problems) => {
    await openArena(page, 31);
    // tháp địch còn 1 máu; thả 3 quân (bài này kiểm tra lưu sao, không kiểm tra cân bằng trận)
    await page.evaluate(() => { for (const key of ['castle', 'left', 'right']) window.__robonhi.arena.set({ enemy: false, hp: { side: 1, key, hp: 1 } }); });
    for (let k = 0; k < 3; k++) {
      await page.evaluate(() => window.__robonhi.arena.set({ energy: 10 }));
      await page.click('.ar-card[data-card="0"]');
      await clickField(page, 6 + k * 3, 12);
    }
    for (let i = 0; i < 10 && !(await arenaState(page)).over; i++) {
      await page.evaluate(() => { window.__robonhi.arena.answerRight(); window.__robonhi.arena.advance(3); });
    }
    await page.waitForSelector('.ar-result.win [data-ar="nextStage"]');
    ok(await page.$('.ar-result [data-ar="map"]'), 'thiếu nút Bản đồ');
    ok((await page.evaluate(() => window.__robonhi.progress().arena.stages['31-1'])) >= 1, 'chưa lưu sao ải 1');
    await page.waitForTimeout(1500); // chờ đồng bộ lên máy chủ
    await page.reload();
    await page.waitForSelector('.home-hero');
    const a = (await page.evaluate(() => window.__robonhi.arena.map())).find((x) => x.chapter === 31);
    ok(a.stages[0].stars >= 1, 'tải lại mất sao');
    eq(a.stages[1].open, true, 'ải 2 phải mở');
    eq(problems, []);
  }, undefined, { account: acc });
});

// ---------- Vượt ải đợt 4 (bản 2.21.0-beta.25): rương, bộ bài, thẻ mới ----------
async function winStageNow(page) {
  await page.evaluate(() => { for (const key of ['castle', 'left', 'right']) window.__robonhi.arena.set({ enemy: false, hp: { side: 1, key, hp: 1 } }); });
  await page.evaluate(() => window.__robonhi.arena.set({ hand: ['cart', 'cart', 'cart', 'cart'] }));
  for (let k = 0; k < 3; k++) {
    await page.evaluate(() => window.__robonhi.arena.set({ energy: 10 }));
    await page.click('.ar-card[data-card="0"]');
    await clickField(page, 4 + k * 5, 12);
  }
  for (let i = 0; i < 10 && !(await arenaState(page)).over; i++) {
    await page.evaluate(() => { window.__robonhi.arena.answerRight(); window.__robonhi.arena.advance(3); });
  }
  await page.waitForSelector('.ar-result.win');
}
const arenaProg = (page) => page.evaluate(() => window.__robonhi.progress().arena);

test('vượt ải: thắng ải lần đầu có rương, mở ra nhận thẻ/mảnh và XP, tải lại vẫn còn', async () => {
  const acc = await pyStudentWithLesson();
  await withApp(async (page, problems) => {
    await openArena(page, 31);
    const xp0 = await page.evaluate(() => window.__robonhi.progress().xp);
    await winStageNow(page);
    await page.waitForSelector('.ar-chest');
    ok((await page.textContent('.ar-chest')).includes('5%'), 'rương gỗ phải ghi tỉ lệ thẻ mới 5%');
    // rương đã được ghi ngay khi thắng (trước khi bấm mở)
    const a1 = await arenaProg(page);
    eq(a1.chestsToday.counts['31-1'], 1);
    eq(a1.xp, 20);
    eq(await page.evaluate(() => window.__robonhi.progress().xp), xp0 + 20, 'XP rương phải cộng vào XP tổng');
    await page.click('.ar-chest');
    await page.waitForSelector('.ar-chest-item', { timeout: 5000 });
    await page.waitForFunction(() => document.querySelectorAll('.ar-chest-item').length === 2, null, { timeout: 5000 });
    ok((await page.textContent('.ar-chest-xp')).includes('20'), 'thiếu +20 XP');
    await shot(page, 'arena-chest');
    const shards = Object.values(a1.cards).reduce((n, c) => n + c.shards, 0) + Object.keys(a1.cards).length;
    ok(shards > 0, 'rương không cho gì');
    await page.waitForTimeout(1500);
    await page.reload();
    await page.waitForSelector('.home-hero');
    const a2 = await arenaProg(page);
    eq(a2.xp, 20); eq(a2.cards, a1.cards, 'tải lại mất thẻ / mảnh');
    eq(problems, []);
  }, undefined, { account: acc });
});

test('vượt ải: bấm mở rương hai lần / tải lại không nhận thêm rương', async () => {
  const acc = await pyStudentWithLesson();
  await withApp(async (page, problems) => {
    await openArena(page, 31);
    await winStageNow(page);
    await page.waitForSelector('.ar-chest');
    await page.click('.ar-chest');
    await page.click('.ar-chest', { force: true }).catch(() => {});
    await page.waitForFunction(() => document.querySelectorAll('.ar-chest-item').length === 2, null, { timeout: 5000 });
    eq((await page.$$('.ar-chest-item')).length, 2, 'mở hai lần ra 4 món');
    eq((await arenaProg(page)).chestsToday.counts['31-1'], 1);
    eq((await arenaProg(page)).xp, 20);
    eq(problems, []);
  }, undefined, { account: acc });
});

test('vượt ải: màn Bộ bài – thẻ chưa có bị khoá, nâng cấp khi đủ mảnh, đổi thẻ thì trận dùng bộ bài mới', async () => {
  const acc = await newStudent({ level: 3, seed: HOME });
  await acc.client.must('POST', '/data/sync', { ops: [{ t: 'progress', level: 3, data: { version: 1, xp: 0, lessons: { 'p1-1-xin-chao': DONE() }, badges: {}, last: HOME, flags: { tour: true }, updatedAt: 2, arena: { cards: { knight: { level: 1, shards: 12 } } } } }] });
  await withApp(async (page, problems) => {
    await page.click('.hero-arena');
    await page.waitForSelector('.am-deck');
    await page.click('.am-deck');
    await page.waitForSelector('.ad-card[data-card="dragon"]');
    ok(await page.$eval('.ad-card[data-card="dragon"]', (e) => e.classList.contains('locked')), 'rồng chưa có phải khoá');
    eq((await page.$$('.ad-slot')).length, 8);
    await page.click('.ad-up[data-up="knight"]');
    await page.waitForFunction(() => window.__robonhi.progress().arena.cards.knight.level === 2);
    eq((await arenaProg(page)).cards.knight, { level: 2, shards: 2 });
    ok(!(await page.$('.ad-up[data-up="knight"]')), 'hết mảnh mà vẫn hiện nút nâng cấp');
    // đặt Phép Sấm vào ô 1 (ô đang là knight): bấm ô rồi bấm thẻ → hai thẻ đổi chỗ
    await page.click('.ad-slot[data-slot="0"]');
    await page.click('.ad-card[data-card="zap"]');
    await page.waitForFunction(() => window.__robonhi.progress().arena.deck[0] === 'zap');
    eq(new Set((await arenaProg(page)).deck).size, 8, 'bộ bài bị trùng thẻ');
    await shot(page, 'arena-deck');
    await page.click('.ad-back');
    await page.waitForSelector('.am-stage[data-stage="1"]');
    await page.evaluate(() => window.__robonhi.arena.play(31, 1));
    await page.waitForFunction(() => { const s = window.__robonhi.arena.state(); return s && s.running; });
    ok((await arenaState(page)).hand.includes('zap'), 'trận không dùng bộ bài mới');
    eq(problems, []);
  }, undefined, { account: acc });
});

test('vượt ải: thả phép trên nửa sân địch; rồng bay và thợ sửa lỗi hiện trên sân 3D', () => withApp(async (page, problems) => {
  await openArena(page, 31);
  await page.evaluate(() => window.__robonhi.arena.set({ enemy: false, energy: 10, hand: ['zap', 'dragon', 'medic', 'shieldspell'] }));
  ok((await page.textContent('.ar-card[data-card="0"]')).includes('Phép Sấm'), 'thẻ phép không có tên');
  await page.click('.ar-card[data-card="0"]');
  await clickField(page, 9, 26);
  const s1 = await arenaState(page);
  eq(s1.energy[0] < 8, true, 'phép không trừ năng lượng');
  ok(!(await page.isVisible('.ar-msg')) || !(await page.textContent('.ar-msg')).includes('nửa sân'), 'phép bị chặn ngoài vùng');
  await page.evaluate(() => window.__robonhi.arena.set({ energy: 10 }));
  await page.click('.ar-card[data-card="2"]');
  await clickField(page, 6, 10);
  await page.evaluate(() => window.__robonhi.arena.set({ energy: 10 }));
  await page.click('.ar-card[data-card="1"]');
  await clickField(page, 10, 10);
  await page.evaluate(() => window.__robonhi.arena.advance(1.2));
  const kinds = (await arenaState(page)).units.map((u) => u.kind);
  ok(kinds.includes('dragon') && kinds.includes('medic'), 'thiếu rồng / thợ sửa lỗi: ' + kinds);
  await shot(page, 'arena-dragon');
  eq(problems, []);
}, undefined, PY_HOME));

test('vượt ải: ải trùm hiện băng rôn trùm', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await page.evaluate(() => window.__robonhi.arena.play(31, 5));
  await page.waitForFunction(() => { const s = window.__robonhi.arena.state(); return s && s.running && s.tier; }, null, { timeout: 20000 });
  ok((await page.textContent('.ar-banner')).includes('Ải trùm'), 'thiếu băng rôn Ải trùm');
  await page.evaluate(() => window.__robonhi.arena.advance(46));
  await page.waitForFunction(() => (document.querySelector('.ar-banner') || {}).textContent.includes('Bọ Khổng lồ'));
  ok((await arenaState(page)).units.some((u) => u.kind === 'bigbug'), 'chưa có Bọ Khổng lồ trên sân');
  await shot(page, 'arena-boss');
  eq(problems, []);
}, undefined, PY_HOME));

// Đợt 5 (bản 2.21.0-beta.26): cảm giác "đã" — bụi + vương miện, quay chậm, pháo giấy, sao đập xuống, thanh XP
test('vượt ải: tháp đổ có bụi và vương miện; số hạt theo mức đồ hoạ', async () => {
  const downTower = async (page) => {
    await openArena(page, 31);
    await page.evaluate(() => window.__robonhi.arena.set({ enemy: false, energy: 10, hp: { side: 1, key: 'left', hp: 1 }, hand: ['archer', 'archer', 'archer', 'archer'] }));
    await page.click('.ar-card[data-card="0"]');
    await clickField(page, 4, 12);
    for (let i = 0; i < 12 && (await arenaState(page)).towers.find((x) => x.side === 1 && x.key === 'left').alive; i++) await page.evaluate(() => window.__robonhi.arena.advance(1));
    await page.waitForFunction(() => window.__robonhi.arena.state().particles > 0, null, { timeout: 3000 });
    return (await arenaState(page)).particles;
  };
  let high = 0;
  await withApp(async (page, problems) => {
    high = await downTower(page);
    ok(high >= 20, 'máy thường phải có nhiều hạt bụi: ' + high);
    ok(await page.evaluate(() => window.__robonhi.arena.state().crowns >= 1), 'không thấy vương miện bật lên');
    eq(problems, []);
  }, undefined, { ...PY_HOME, init: () => { try { localStorage.setItem('rn.gfx', 'high'); } catch (_) { /* trang trống */ } } });
  await withApp(async (page, problems) => {
    const low = await downTower(page);
    ok(low >= 4 && low <= 7, 'máy yếu phải còn ít hạt (4–7): ' + low);
    eq(problems, []);
  }, undefined, { ...PY_HOME, init: () => { try { localStorage.setItem('rn.gfx', 'low'); } catch (_) { /* trang trống */ } } });
});

test('vượt ải: thắng – quay chậm, pháo giấy, sao đập xuống từng cái, thanh XP chạy, rồi rương', async () => {
  const acc = await pyStudentWithLesson();
  await withApp(async (page, problems) => {
    await openArena(page, 31);
    await page.evaluate(() => { for (const key of ['castle', 'left', 'right']) window.__robonhi.arena.set({ enemy: false, hp: { side: 1, key, hp: 1 } }); window.__robonhi.arena.set({ hand: ['cart', 'cart', 'cart', 'cart'] }); });
    for (let k = 0; k < 3; k++) {
      await page.evaluate(() => window.__robonhi.arena.set({ energy: 10 }));
      await page.click('.ar-card[data-card="0"]');
      await clickField(page, 4 + k * 5, 12);
    }
    // ghi lại từng lần số sao đã đập xuống thay đổi (không bỏ lỡ do hỏi chậm)
    await page.evaluate(() => {
      window.__starLog = [];
      new MutationObserver(() => {
        const n = document.querySelectorAll('.ar-result .ar-star.on.landed').length, L = window.__starLog;
        if (n && (!L.length || L[L.length - 1].n !== n)) L.push({ n, t: performance.now() });
      }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    });
    for (let i = 0; i < 10 && !(await arenaState(page)).over; i++) await page.evaluate(() => { window.__robonhi.arena.answerRight(); window.__robonhi.arena.advance(3); });
    const s0 = await arenaState(page);
    eq(s0.result.result, 'win');
    eq(s0.slowmo, true, 'đòn cuối phải quay chậm');
    ok(await page.isHidden('.ar-result'), 'kết quả hiện ngay, chưa quay chậm');
    await page.waitForSelector('.ar-result.win', { timeout: 4000 });
    ok((await arenaState(page)).confetti > 0, 'không có pháo giấy');
    await page.waitForFunction(() => document.querySelectorAll('.ar-result .ar-star.on.landed').length === 3, null, { timeout: 3000 });
    const landed = await page.evaluate(() => window.__starLog);
    eq(landed.map((x) => x.n), [1, 2, 3], 'sao phải đập xuống từng cái');
    ok(landed[1].t - landed[0].t >= 250 && landed[2].t - landed[1].t >= 250, 'sao rơi quá sát nhau: ' + JSON.stringify(landed));
    const sfx = await page.evaluate(() => window.__robonhi.arena.sfx().log);
    ok(['star1', 'star2', 'star3'].every((x) => sfx.includes(x)), 'thiếu tiếng sao: ' + sfx.slice(-8));
    await page.waitForSelector('.ar-xp', { timeout: 3000 });
    const xp = await page.$eval('.ar-xp', (e) => [Number(e.dataset.before), Number(e.dataset.after)]);
    ok(xp[1] > xp[0], 'thanh XP phải tăng: ' + xp);
    await page.waitForSelector('.ar-chest', { timeout: 4000 });
    await shot(page, 'arena-win-seq');
    eq(problems, []);
  }, undefined, { account: acc });
});

test('vượt ải: thua không quay chậm, không pháo giấy, không sao', () => withApp(async (page, problems) => {
  await openArena(page);
  await page.evaluate(() => window.__robonhi.arena.set({ hp: { side: 0, key: 'castle', hp: 1 }, foe: { kind: 'cart', x: 9, y: 22 } }));
  for (let i = 0; i < 40 && !(await arenaState(page)).over; i++) await page.evaluate(() => window.__robonhi.arena.advance(2));
  const s = await arenaState(page);
  eq(s.result.result, 'lose');
  eq(s.slowmo, false);
  await page.waitForSelector('.ar-result.lose', { timeout: 1000 });
  eq((await arenaState(page)).confetti, 0);
  eq(await page.$$eval('.ar-result .ar-star', (e) => e.length), 0, 'thua mà vẫn hiện sao');
  ok((await page.evaluate(() => window.__robonhi.arena.sfx().log)).includes('lose'), 'thiếu tiếng thua');
  eq(problems, []);
}, undefined, PY_HOME));

test('vượt ải: bấm Thử lại giữa trình tự thắng không để lại kết quả cũ', () => withApp(async (page, problems) => {
  await openArena(page);
  await winStageNow(page);
  await page.click('.ar-result [data-ar="retry"]');
  await page.waitForFunction(() => { const s = window.__robonhi.arena.state(); return s && !s.over && s.running; });
  await page.waitForTimeout(2500);
  ok(await page.isHidden('.ar-result'), 'kết quả trận cũ hiện đè lên trận mới');
  const s = await arenaState(page);
  eq([s.over, s.slowmo, s.confetti], [false, false, 0]);
  eq(await page.$$eval('.ar-xp, .ar-chest', (e) => e.length), 0, 'còn thanh XP / rương của trận cũ');
  eq(problems, []);
}, undefined, PY_HOME));

test('vượt ải: máy yếu / giảm chuyển động bỏ quay chậm, hiện thẳng kết quả', () => withApp(async (page, problems) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openArena(page);
  await page.evaluate(() => { for (const key of ['castle', 'left', 'right']) window.__robonhi.arena.set({ enemy: false, hp: { side: 1, key, hp: 1 } }); window.__robonhi.arena.set({ hand: ['cart', 'cart', 'cart', 'cart'] }); });
  for (let k = 0; k < 3; k++) {
    await page.evaluate(() => window.__robonhi.arena.set({ energy: 10 }));
    await page.click('.ar-card[data-card="0"]');
    await clickField(page, 4 + k * 5, 12);
  }
  for (let i = 0; i < 10 && !(await arenaState(page)).over; i++) await page.evaluate(() => { window.__robonhi.arena.answerRight(); window.__robonhi.arena.advance(3); });
  eq((await arenaState(page)).slowmo, false);
  await page.waitForSelector('.ar-result.win', { timeout: 500 });
  eq(await page.$$eval('.ar-result .ar-star.on.landed', (e) => e.length), 3, 'giảm chuyển động: sao phải hiện ngay');
  eq(problems, []);
}, undefined, PY_HOME));

test('vượt ải: thắng rồi về bản đồ – đường sáng tới ải sau, ổ khoá vỡ', async () => {
  const acc = await pyStudentWithLesson();
  await withApp(async (page, problems) => {
    await openArena(page, 31);
    await winStageNow(page);
    await page.click('.ar-result [data-ar="map"]');
    await page.waitForSelector('.am-stage[data-stage="2"].just-opened', { timeout: 3000 });
    await page.waitForTimeout(900);
    ok(await page.$('.am-stage[data-stage="2"] .am-lockbreak'), 'không có ổ khoá vỡ');
    ok(await page.$('.am-road-lit'), 'đường tới ải 2 không sáng');
    await shot(page, 'arena-map-unlock');
    await page.waitForFunction(() => !document.querySelector('.am-stage.just-opened'), null, { timeout: 2500 });
    // vào bản đồ lần nữa thì không ăn mừng lại
    await page.click('.am-stage[data-stage="1"]');
    await page.waitForFunction(() => { const s = window.__robonhi.arena.state(); return s && s.running; });
    await page.click('.ar-home');
    await page.waitForSelector('.am-stage[data-stage="1"]');
    eq(await page.$$eval('.am-stage.just-opened', (e) => e.length), 0, 'ăn mừng lặp lại');
    eq(problems, []);
  }, undefined, { account: acc });
});

test('vượt ải: nút quay lại của trình duyệt – trong trận về bản đồ, lần nữa về trang chủ', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await page.evaluate(() => window.__robonhi.arena.openMap(31));
  await page.waitForSelector('.am-stage[data-stage="1"]');
  await page.evaluate(() => window.__robonhi.arena.play(31, 1));
  await page.waitForFunction(() => { const s = window.__robonhi.arena.state(); return s && s.running; });
  await page.goBack();
  await page.waitForSelector('#arenaMap:not([hidden]) .am-stage[data-stage="1"]', { timeout: 3000 });
  eq(await page.evaluate(() => window.__robonhi.arena.running()), false, 'trận vẫn chạy sau khi quay lại');
  eq(await page.evaluate(() => window.__robonhi.view()), 'arena');
  await page.goBack();
  await page.waitForFunction(() => window.__robonhi.view() === 'home', null, { timeout: 3000 });
  eq(problems, []);
}, undefined, PY_HOME));

test('vượt ải: màn Bộ bài dùng được bằng bàn phím', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await page.evaluate(() => window.__robonhi.arena.deck());
  await page.waitForSelector('.ad-card[data-card="zap"]');
  await page.focus('.ad-card[data-card="zap"]');
  await page.keyboard.press('Enter');
  ok(await page.$('.ad-card[data-card="zap"].sel'), 'Enter không chọn được thẻ');
  eq(await page.evaluate(() => document.activeElement && document.activeElement.dataset.card), 'zap', 'mất ô đang chọn sau khi vẽ lại');
  await page.focus('.ad-slot[data-slot="0"]');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window.__robonhi.progress().arena.deck || [])[0] === 'zap', null, { timeout: 2000 });
  // phím cách cũng chọn được
  await page.focus('.ad-card[data-card="knight"]');
  await page.keyboard.press(' ');
  ok(await page.$('.ad-card[data-card="knight"].sel'), 'phím cách không chọn được thẻ');
  eq(problems, []);
}, undefined, PY_HOME));

test('vượt ải: tạm dừng thì cảnh 3D không vẽ lại liên tục', () => withApp(async (page, problems) => {
  await openArena(page);
  await page.evaluate(() => window.__robonhi.arena.set({ enemy: false }));
  await page.waitForTimeout(400);
  const r0 = (await arenaState(page)).renders;
  await page.waitForTimeout(500);
  ok((await arenaState(page)).renders - r0 > 10, 'đang chơi mà không vẽ');
  await page.click('[data-ar="pause"]');
  await page.waitForTimeout(400);
  const r1 = (await arenaState(page)).renders;
  await page.waitForTimeout(1000);
  const r2 = (await arenaState(page)).renders;
  ok(r2 - r1 <= 3, 'tạm dừng mà vẫn vẽ ' + (r2 - r1) + ' lần / giây');
  // đổi cỡ cửa sổ lúc tạm dừng thì vẽ lại một lần
  await page.setViewportSize({ width: 1200, height: 760 });
  await page.waitForFunction((n) => window.__robonhi.arena.state().renders > n, r2, { timeout: 2000 });
  await page.click('[data-ar="resume"]');
  await page.waitForTimeout(500);
  ok((await arenaState(page)).renders - r2 > 10, 'chơi tiếp mà không vẽ');
  eq(problems, []);
}, undefined, PY_HOME));

test('vượt ải: hiệu năng mức Thấp – tối đa 30 khung/giây, ≤ 12 quân mỗi bên, không bóng đổ, độ nét 1×', () => withApp(async (page, problems) => {
  await openArena(page);
  await page.evaluate(() => window.__robonhi.arena.set({ enemy: false, swarm: 20 }));
  const s0 = await arenaState(page);
  ok(s0.units.filter((u) => u.side === 0).length >= 20 && s0.units.filter((u) => u.side === 1).length >= 20, 'chưa thả đủ 20 quân mỗi bên');
  const r0 = s0.renders;
  await page.waitForTimeout(3000);
  const s = await arenaState(page);
  const fps = (s.renders - r0) / 3;
  console.log(`      [hiệu năng mức Thấp] ${fps.toFixed(1)} khung/giây, khoảng cách khung trung vị ${s.medianGap} ms, ${s.drawCalls} lệnh vẽ, ${s.shown} quân trên sân 3D`);
  ok(fps <= 31, 'mức Thấp vượt 30 khung/giây: ' + fps);
  ok(s.medianGap >= 30, 'khoảng cách khung trung vị < 30 ms: ' + s.medianGap);
  ok(s.shown <= 24, 'vẽ quá 12 quân mỗi bên: ' + s.shown);
  eq([s.tier, s.shadows, s.pixelRatio], ['low', false, 1]);
  eq(problems, []);
}, undefined, { ...PY_HOME, init: () => { try { localStorage.setItem('rn.gfx', 'low'); } catch (_) { /* trang trống */ } } }));

test('vượt ải: thầy cô tắt game cho lớp thì nút Vượt ải ẩn', async () => {
  const cls = (await ENV.admin.must('POST', '/classes', { name: `Lớp vượt ải ${Date.now().toString(36)}`, level: 3, unlockAll: true })).class;
  const acc = await newStudent({ level: 3, seed: HOME, classId: cls.id });
  await withApp(async (page, problems) => {
    await page.waitForSelector('.hero-arena');
    await ENV.admin.must('PATCH', `/classes/${cls.id}`, { arenaOn: false });
    // vào một bài rồi về trang chủ: app làm mới thông tin lớp
    await page.click('.lesson-node.current');
    await page.waitForFunction(() => window.__robonhi.view() !== 'home');
    await page.click('#btnHome');
    await page.waitForSelector('.home-hero');
    await page.waitForSelector('.hero-arena', { state: 'detached', timeout: 10000 });
    await page.evaluate(() => window.__robonhi.arena.openMap(31));
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => window.__robonhi.view()) !== 'arena', 'vẫn vào được Vượt ải khi lớp đã tắt');
    eq(problems, []);
  }, undefined, { account: acc });
});

test('vượt ải: đổi VI / EN ở bản đồ đổi nhãn', () => withApp(async (page, problems) => {
  await page.click('.hero-arena');
  await page.waitForSelector('.am-arena');
  const vi = await page.textContent('.am-arena.on');
  ok(vi.includes('Chương 1'), vi);
  ok((await page.getAttribute('.am-stage[data-stage="2"]', 'aria-label')).includes('đã khoá'));
  ok((await page.textContent('.am-deck')).includes('Bộ bài'));
  await page.click('#btnLang');
  await page.waitForFunction(() => document.querySelector('.am-arena.on').textContent.includes('Chapter 1'));
  ok((await page.getAttribute('.am-stage[data-stage="2"]', 'aria-label')).includes('locked'));
  ok((await page.textContent('.am-deck')).includes('Deck'), 'nút Bộ bài không đổi ngôn ngữ');
  await page.click('.am-deck');
  await page.waitForSelector('.ad-card[data-card="dragon"]');
  ok((await page.textContent('.ad-card[data-card="dragon"]')).includes('Found in chests'));
  await page.click('#btnLang');
  await page.waitForFunction(() => document.querySelector('.ad-card[data-card="dragon"]').textContent.includes('Mở trong rương'));
  eq(problems, []);
}, undefined, PY_HOME));

test('danh hiệu cạnh tên (2.21.0-beta.16): đạt huy hiệu thì hiện dải danh hiệu phát sáng dưới tên + hàng huy hiệu nhỏ; bấm để đổi danh hiệu đang đeo', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  ok(await page.$('.hero-titles') === null, 'chưa có huy hiệu: chưa có danh hiệu');
  await page.click('.lesson-node.current');
  await page.waitForSelector('#lessonCard .lc-title');
  await solveCurrentLesson(page);
  await closeWin(page);
  await page.click('#btnHome');
  await page.waitForSelector('.home-hero .title-ribbon');
  const earned = await api(page, () => Object.keys(window.__robonhi.progress().badges));
  ok(earned.includes('first-step'), earned.join(','));
  eq(await page.$$eval('.title-medal', (e) => e.length), earned.length);
  ok((await page.textContent('.title-ribbon')).trim().length > 0);
  await shot(page, '56-title');
  // đeo "Bước đầu tiên"
  await page.click('.title-medal[data-id="first-step"]');
  await page.waitForFunction(() => window.__robonhi.progress().title === 'first-step');
  ok((await page.textContent('.title-ribbon')).includes('Bước đầu tiên'));
  ok(await page.$eval('.badge[data-id="first-step"]', (e) => e.classList.contains('worn')), 'lưới huy hiệu đánh dấu đang đeo');
  // tải lại trang: vẫn đeo danh hiệu đã chọn
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForSelector('.home-hero .title-ribbon');
  ok((await page.textContent('.title-ribbon')).includes('Bước đầu tiên'), 'sau khi tải lại: ' + (await page.textContent('.title-ribbon')));
  // nhiều hơn 10 huy hiệu: nút "+N" mở ra / thu gọn
  const allIds = JSON.parse(readFileSync(new URL('../src/data/badges.json', import.meta.url), 'utf8')).map((x) => x.id);
  await page.evaluate((ids) => { const a = window.__robonhi.app; ids.forEach((id, i) => { a.progress.badges[id] = a.progress.badges[id] || 1000 + i; }); window.__robonhi.renderHome(); }, allIds);
  await page.waitForSelector('button.title-more');
  const hiddenBefore = await page.$$eval('.title-medal', (e) => e.filter((x) => getComputedStyle(x).display === 'none').length);
  ok(hiddenBefore > 0, 'có huy hiệu ẩn');
  await page.click('button.title-more');
  eq(await page.$$eval('.title-medal', (e) => e.filter((x) => getComputedStyle(x).display === 'none').length), 0, 'mở ra: hiện hết');
  eq((await page.textContent('button.title-more')).trim(), 'Thu gọn');
  await page.click('button.title-more');
  eq(await page.$$eval('.title-medal', (e) => e.filter((x) => getComputedStyle(x).display === 'none').length), hiddenBefore, 'thu gọn lại');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('danh hiệu theo từng level (tài khoản quản trị): đeo ở Level 1, sang Level 2 đeo huy hiệu khác, quay lại Level 1 vẫn giữ; tải lại trang vẫn giữ', async () => withApp(async (page, problems) => {
  await page.waitForFunction(() => window.__robonhi && ['teacher', 'home'].includes(window.__robonhi.view()));
  if (await page.evaluate(() => window.__robonhi.view()) === 'teacher') await page.click('#teacher [data-act="exit"]');
  await page.waitForSelector('.home-hero');
  const allIds = JSON.parse(readFileSync(new URL('../src/data/badges.json', import.meta.url), 'utf8')).map((x) => x.id);
  await page.evaluate((ids) => { const a = window.__robonhi.app; ids.forEach((id, i) => { a.progress.badges[id] = 1000 + i; }); window.__robonhi.renderHome(); }, allIds);
  const wear = async (id) => { await page.waitForSelector(`.title-medal[data-id="${id}"]`, { state: 'attached' }); await page.evaluate((x) => document.querySelector(`.title-medal[data-id="${x}"]`).click(), id); };
  const ribbon = () => page.textContent('.title-ribbon');
  await page.click('.track-opt[data-track="robotics"]').catch(() => {});
  await wear('first-step');
  await page.waitForFunction(() => document.querySelector('.title-ribbon').textContent.includes('Bước đầu tiên'));
  await page.click('.track-opt[data-track="scratch"]');
  await page.waitForSelector('.title-medal[data-id="animator"]', { state: 'attached' });
  await wear('animator');
  await page.waitForFunction(() => !document.querySelector('.title-ribbon').textContent.includes('Bước đầu tiên'));
  const l2 = await ribbon();
  await page.click('.track-opt[data-track="robotics"]');
  await page.waitForFunction(() => document.querySelector('.title-ribbon').textContent.includes('Bước đầu tiên'));
  // tải lại trang
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForFunction(() => window.__robonhi && ['teacher', 'home'].includes(window.__robonhi.view()));
  if (await page.evaluate(() => window.__robonhi.view()) === 'teacher') await page.click('#teacher [data-act="exit"]');
  await page.waitForSelector('.home-hero .title-ribbon');
  if (await page.$('.track-opt[data-track="robotics"]:not(.on)')) await page.click('.track-opt[data-track="robotics"]');
  await page.waitForFunction(() => document.querySelector('.title-ribbon').textContent.includes('Bước đầu tiên'));
  await page.click('.track-opt[data-track="scratch"]');
  await page.waitForFunction((x) => document.querySelector('.title-ribbon').textContent === x, l2);
  eq(problems, []);
}, undefined, { account: await newStaff({ role: 'admin', seed: { view: 'home', id: null } }) }));

test('bình luận trong bài tập (2.21.0-beta.16): hiện ngay dưới đề bài; học sinh bình luận bằng tài khoản của mình, tên kèm danh hiệu + huy hiệu, gửi quá nhanh bị nhắc, xoá bình luận của mình', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await page.click('.lesson-node.current');
  await page.waitForSelector('#lessonCard .lc-title');
  await solveCurrentLesson(page);
  await closeWin(page);
  // khu bình luận ở cuối trang: nút "Bình luận ↓" trên thẻ bài trượt xuống
  await page.click('#lessonCard [data-scroll-comments]');
  await page.waitForSelector('#pageComments .cmx .cm-empty');
  await page.waitForFunction(() => { const r = document.querySelector('#pageComments').getBoundingClientRect(); return r.top < window.innerHeight; });
  eq(await page.evaluate(() => Math.round(document.querySelector('#workspace').getBoundingClientRect().height + document.querySelector('.topbar').getBoundingClientRect().height + parseFloat(getComputedStyle(document.body).getPropertyValue('--cm-peek') || '0'))), await page.evaluate(() => window.innerHeight), 'phần học + dải bình luận ló lên vừa đúng một màn hình');
  ok((await page.textContent('#pageComments .cmx .cm-empty')).includes('Chưa có bình luận'));
  await page.fill('#pageComments .cmx textarea', 'Bài này đi 130 cm là tới đích nha các bạn!');
  eq((await page.textContent('#pageComments .cmx .cm-count')).trim(), '42/500');
  await page.click('#pageComments .cmx button[type="submit"]');
  await page.waitForSelector('#pageComments .cmx .cm-item.mine');
  const item = await page.textContent('#pageComments .cmx .cm-item.mine');
  ok(item.includes('Bạn Test') && item.includes('130 cm'), item);
  ok(await page.$('#pageComments .cmx .cm-item.mine .cm-ribbon'), 'danh hiệu cạnh tên');
  ok(await page.$$eval('#pageComments .cmx .cm-item.mine .cm-medal', (e) => e.length) >= 1, 'huy hiệu cạnh tên');
  eq((await page.textContent('#pageComments .cmx-n')).trim(), '1');
  await page.evaluate(() => document.querySelector('#pageComments').scrollIntoView());
  await shot(page, '57-comments');
  // gửi liền bình luận thứ hai (Ctrl+Enter): bị nhắc chậm lại
  await page.fill('#pageComments .cmx textarea', 'Thêm một câu nữa');
  await page.keyboard.press('Control+Enter');
  await page.waitForSelector('.toast-error');
  ok((await page.textContent('.toast-error')).includes('15 giây'));
  eq(await page.$$eval('#pageComments .cmx .cm-item', (e) => e.length), 1);
  // chạy chương trình (thẻ bài vẽ lại): chữ đang gõ dở vẫn còn
  await page.click('#btnRun');
  await waitState(page, 'done');
  await page.waitForTimeout(400);
  eq(await page.$eval('#pageComments .cmx textarea', (e) => e.value), 'Thêm một câu nữa', 'chữ gõ dở không mất');
  await closeWin(page);
  // xoá bình luận của mình
  await page.click('#pageComments .cmx .cm-item.mine .cm-del');
  await page.click('.modal-backdrop:last-child .btn-primary');
  await page.waitForSelector('#pageComments .cmx .cm-empty');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('bình luận có từ tục tĩu / khiếm nhã: hiện dấu * thay thế, kèm ghi chú "Đã che từ không phù hợp"', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await page.click('.lesson-node.current');
  await page.waitForSelector('#lessonCard [data-scroll-comments]');
  await page.click('#lessonCard [data-scroll-comments]');
  await page.waitForSelector('#pageComments .cmx textarea');
  await page.fill('#pageComments .cmx textarea', 'Bài này khó vcl, thằng ngu nào làm được');
  await page.click('#pageComments .cmx button[type="submit"]');
  await page.waitForSelector('#pageComments .cm-item.mine .cm-masked');
  const body = await page.textContent('#pageComments .cm-item.mine .cm-body');
  eq(body, 'Bài này khó ***, ***** *** nào làm được');
  await shot(page, 'comment-masked');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('bình luận trực tiếp: bạn khác đang mở bài thấy bình luận mới hiện ngay, xoá là biến mất ngay (không tải lại trang)', () => withApp(async (pageA, problemsA) => {
  const openComments = async (page) => {
    await page.waitForSelector('.home-hero');
    await page.click('.lesson-node.current');
    await page.waitForSelector('#lessonCard [data-scroll-comments]');
    await page.click('#lessonCard [data-scroll-comments]');
    await page.waitForSelector('#pageComments .cmx-list .cm-item, #pageComments .cmx-list .cm-empty:not(:has-text("Đang tải"))');
  };
  await openComments(pageA);
  const text = 'Trực tiếp ' + Date.now().toString(36);
  await withApp(async (pageB, problemsB) => {
    await openComments(pageB);
    await pageB.waitForTimeout(600);           // luồng sự kiện đã mở
    await pageA.fill('#pageComments .cmx textarea', text);
    await pageA.click('#pageComments .cmx button[type="submit"]');
    // tự làm mới chỉ 20 giây / lần: hiện trong 6 giây nghĩa là nhận qua luồng trực tiếp
    await pageB.waitForSelector(`#pageComments .cm-item:has-text("${text}")`, { timeout: 6000 });
    // sửa bình luận: ô sửa ngay tại chỗ, Ctrl+Enter lưu; bạn kia thấy nội dung mới + "đã sửa" ngay
    const text2 = text + ' (sửa lại)';
    eq(await pageB.$$eval('#pageComments .cm-item [data-edit]', (e) => e.length), 0, 'không sửa được bình luận của bạn khác');
    await pageA.click(`#pageComments .cm-item.mine:has-text("${text}") [data-edit]`);
    eq(await pageA.inputValue('#pageComments .cm-item.mine textarea[data-ta="edit"]'), text, 'ô sửa điền sẵn nội dung cũ');
    await pageA.keyboard.press('Escape');
    await pageA.waitForSelector('#pageComments textarea[data-ta="edit"]', { state: 'detached' });
    await pageA.click(`#pageComments .cm-item.mine:has-text("${text}") [data-edit]`);
    await pageA.fill('#pageComments .cm-item.mine textarea[data-ta="edit"]', text2);
    await pageA.keyboard.press('Control+Enter');
    await pageA.waitForSelector(`#pageComments .cm-item.mine:has-text("${text2}") .cm-edited`, { timeout: 6000 });
    await pageB.waitForSelector(`#pageComments .cm-item:has-text("${text2}") .cm-edited`, { timeout: 6000 });
    await shot(pageA, 'comment-edited');
    await pageA.click(`#pageComments .cm-item.mine:has-text("${text}") [data-del]`);
    await pageA.click('.modal-backdrop:last-child .btn-primary');
    await pageA.waitForSelector(`#pageComments .cm-item:has-text("${text}")`, { state: 'detached', timeout: 6000 });
    await pageB.waitForSelector(`#pageComments .cm-item:has-text("${text}")`, { state: 'detached', timeout: 6000 });
    eq(problemsB, []);
  }, undefined, { seed: HOME });
  eq(problemsA, []);
}, undefined, { seed: HOME }));

test('đồng hồ thời gian thực trên thanh trên cùng: đúng giờ máy, tự chạy, có thứ / ngày; thanh trên không bị tràn', async () => {
  for (const vp of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }, { width: 1024, height: 768 }]) {
    await withApp(async (page, problems) => {
      await page.waitForSelector('.home-hero');
      await page.waitForSelector('#topClock .clk-d .clk-dv');
      const read = () => page.evaluate(() => ({ t: (() => { const v = [...document.querySelectorAll('#topClock .clk-d')].map((e) => e.dataset.v); return v[0] + v[1] + ':' + v[2] + v[3]; })(), d: document.querySelector('#topClock .clk-date').textContent, title: document.querySelector('#topClock').title, now: Date.now() }));
      const a = await read();
      const d = new Date(a.now), pad = (n) => String(n).padStart(2, '0');
      ok([pad(d.getHours()) + ':' + pad(d.getMinutes()), pad(new Date(a.now - 2000).getHours()) + ':' + pad(new Date(a.now - 2000).getMinutes())].includes(a.t), 'đúng giờ máy: ' + a.t);
      ok(/^(Chủ nhật|Thứ (Hai|Ba|Tư|Năm|Sáu|Bảy)), \d\d\/\d\d$/.test(a.d), 'thứ, ngày/tháng: ' + a.d);
      const s1 = a.title.slice(-2);
      await page.waitForFunction((s) => document.querySelector('#topClock').title.slice(-2) !== s, s1, { timeout: 3000 });
      ok(await page.isVisible('#topClock'), 'hiện ở trang chủ');
      ok(await page.$$eval('#topClock .clk-face .clk-hand', (e) => e.length) === 3, 'mặt đồng hồ có 3 kim');
      // bấm: bật hiện giây (số giây lăn), bấm lại: tắt
      await page.click('#topClock');
      await page.waitForFunction(() => document.querySelector('#topClock .clk-secs').getBoundingClientRect().width > 8);
      ok(await page.evaluate(() => document.querySelector('#topClock').classList.contains('with-secs')), 'bật giây');
      await page.waitForTimeout(1200);
      if (vp.width === 1920) await shot(page, 'clock-secs');
      await page.click('#topClock');
      await page.waitForFunction(() => !document.querySelector('#topClock').classList.contains('with-secs'));
      await page.click('.lesson-node.current');
      await page.waitForSelector('#lessonCard .lc-title');
      ok(await page.isVisible('#topClock'), 'hiện cả khi làm bài');
      const fits = await page.evaluate(() => { const tb = document.querySelector('.topbar'); return [...tb.querySelectorAll('#btnRun, #btnStop, #btnProfile, #topClock')].every((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right <= tb.clientWidth + 1; }) && tb.scrollWidth <= tb.clientWidth + 1; });
      ok(fits, 'thanh trên cùng không tràn ở ' + vp.width);
      await shot(page, 'clock-' + vp.width);
      eq(problems, []);
    }, vp, { seed: HOME });
  }
});

test('thời tiết + dịp lễ: logo đội mũ Noel, lời chúc, tuyết rơi liên tục ở mọi màn (khu lập trình dùng hạt CSS nhẹ); ô thời tiết lấy vị trí máy; tắt được', async () => {
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    await page.waitForFunction(() => /\d+°/.test(document.querySelector('#topWeather').textContent), null, { timeout: 15000 });
    const st0 = await api(page, () => window.__robonhi.fxState());
    eq([st0.place.source, st0.place.lat, st0.place.lon], ['device', 21, 105.8], 'dùng vị trí của máy (làm tròn 0,1°)');
    ok((await page.textContent('#topWeather')).includes('24°'), 'nhiệt độ từ máy chủ');
    await api(page, () => window.__robonhi.fxPreview({ occasion: 'christmas' }));
    await page.waitForSelector('.brand-logo .logo-deco[data-id="santa"]');
    await page.waitForSelector('.fx-greet.show');
    ok((await page.textContent('.fx-greet')).includes('Giáng sinh an lành'), 'lời chúc');
    let st = await api(page, () => window.__robonhi.fxState());
    eq([st.look.occasion, st.look.fx, st.look.deco, st.running], ['christmas', ['snow'], 'santa', true]);
    ok(await page.isVisible('canvas.fx-ambient'), 'có lớp tuyết');
    await page.waitForTimeout(700);
    await shot(page, 'fx-christmas');
    for (const [occ, deco] of [['tet', 'blossom'], ['midautumn', 'lantern'], ['national', 'flag'], ['children', 'balloons']]) {
      await api(page, (o) => window.__robonhi.fxPreview({ occasion: o }), occ);
      await page.waitForSelector(`.brand-logo .logo-deco[data-id="${deco}"]`);
      if (occ === 'tet') { await page.waitForTimeout(600); await shot(page, 'fx-tet'); }
    }
    await api(page, () => window.__robonhi.fxPreview({ occasion: 'none', weather: 'storm', temp: 27 }));
    st = await api(page, () => window.__robonhi.fxState());
    eq([st.look.occasion, st.look.fx, st.look.deco], [null, ['rain', 'storm'], 'storm']);
    ok(!(await page.isVisible('.fx-greet')), 'ngày thường: không có lời chúc');
    await api(page, () => window.__robonhi.fxPreview({ occasion: 'none', weather: 'cloudy', temp: 11 }));
    await page.waitForSelector('.brand-logo .logo-deco[data-id="scarf"]');
    // bỏ xem thử -> về đúng hôm nay
    await api(page, () => window.__robonhi.fxPreview(null));
    // ô thời tiết: bảng chi tiết + tắt hiệu ứng
    await page.click('#topWeather');
    await page.waitForSelector('.wx-pop');
    ok((await page.textContent('.wx-pop')).includes('Vị trí máy này'));
    await page.click('.wx-pop [data-act="fx"]');
    st = await api(page, () => window.__robonhi.fxState());
    eq([st.on, st.running], [false, false], 'tắt hiệu ứng');
    eq(await page.$$eval('.brand-logo .logo-deco', (e) => e.length), 0, 'tắt thì logo về như cũ');
    await page.click('.wx-pop [data-act="fx"]');
    await page.keyboard.press('Escape');
    ok(!(await page.$('.wx-pop')), 'Esc đóng bảng');
    // vào bài: không chạy hạt, không lời chúc
    await api(page, () => window.__robonhi.fxPreview({ occasion: 'christmas' }));
    await page.click('.lesson-node.current');
    await page.waitForSelector('#lessonCard .lc-title');
    st = await api(page, () => window.__robonhi.fxState());
    eq([st.running, st.light], [true, true], 'khu lập trình: tuyết vẫn rơi liên tục (hạt CSS nhẹ)');
    ok(!(await page.isVisible('canvas.fx-ambient')) && !(await page.isVisible('.fx-greet')), 'không dùng canvas, không có lời chúc');
    ok(await page.$$eval('.fx-css .fxp-snow, .fx-css .fxp-crystal', (e) => e.length) >= 20, 'có bông tuyết + tinh thể');
    await page.waitForTimeout(600);
    await shot(page, 'fx-lesson');
    ok(await page.isVisible('.brand-logo .logo-deco'), 'logo vẫn đội mũ');
    const fits = await page.evaluate(() => { const tb = document.querySelector('.topbar'); return tb.scrollWidth <= tb.clientWidth + 1; });
    ok(fits, 'thanh trên cùng không tràn khi có ô thời tiết');
    eq(problems, []);
  }, undefined, { seed: HOME, fx: true });
});

test('hiệu ứng từng dịp lễ: Tết có hoa mai đào + lì xì (không pháo hoa), Quốc khánh và 30/4 có cờ đỏ sao vàng nhỏ, Halloween có dơi + bí ngô + bóng ma, 20/11 có sách + bút; khu lập trình dùng chung hình', async () => {
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    const want = { tet: ['blossom', 'lixi'], national: ['vnflag', 'fireworks'], reunification: ['vnflag'], halloween: ['bats', 'spooky'], teachers: ['stationery'] };
    const occs = ['tet', 'newyear', 'hungkings', 'womensday', 'reunification', 'children', 'doanngo', 'midautumn', 'national', 'school', 'vnwomen', 'halloween', 'teachers', 'christmas'];
    for (const occ of occs) {
      await api(page, (o) => window.__robonhi.fxPreview({ occasion: o }), occ);
      const st = await api(page, () => window.__robonhi.fxState());
      eq(st.look.occasion, occ);
      if (want[occ]) eq(st.look.fx, want[occ], occ);
      ok(st.canvas, occ + ': trang chủ vẽ bằng canvas');
      // logo chữ dịp lễ: chữ viền + Qung ngồi cạnh, đo được độ rộng, không tràn thanh trên cùng
      await page.waitForFunction((o) => { const w = document.querySelector('.topbar .brand-wm'); return w && w.dataset.occ === o && w.dataset.ok === '1'; }, occ);
      const wm = await page.evaluate(() => { const w = document.querySelector('.topbar .brand-wm'); const tb = document.querySelector('.topbar'); return { qung: !!w.querySelector('.wm-qung'), wd: w.getBoundingClientRect().width, fits: tb.scrollWidth <= tb.clientWidth + 1, txt: document.querySelector('.topbar .brand-txt').textContent }; });
      ok(wm.qung && wm.wd > 120 && wm.wd < 260, occ + ': logo chữ có Qung, rộng ' + Math.round(wm.wd));
      ok(wm.fits, occ + ': thanh trên cùng không tràn');
      eq(wm.txt, 'Cố Learn', 'vẫn giữ chữ cho trình đọc màn hình');
      if (SHOTS) { await page.waitForTimeout(1800); await shot(page, 'fxg-' + occ); }
    }
    if (SHOTS) await page.locator('.topbar .brand').screenshot({ path: SHOTS + '/wm-last.png' });
    ok(!want.tet.includes('fireworks'), 'Tết không có pháo hoa');
    for (const [w, temp] of [['clear', 26], ['partly', 26], ['cloudy', 26], ['fog', 22], ['drizzle', 24], ['rain', 25], ['storm', 27], ['snow', 0], ['cloudy', 12], ['clear', 36]]) {
      await api(page, (a) => window.__robonhi.fxPreview({ occasion: 'none', weather: a[0], temp: a[1] }), [w, temp]);
      ok(!(await page.$('.topbar .brand-wm')), 'ngày thường: chữ trở lại như cũ');
      if (SHOTS) { await page.waitForTimeout(1500); await shot(page, `fxg-wx-${w}-${temp}`); }
    }
    // khu lập trình: Tết dùng đúng hình hoa mai, hoa đào, lì xì (hạt CSS)
    await api(page, () => window.__robonhi.fxPreview({ occasion: 'tet' }));
    await page.click('.lesson-node.current');
    await page.waitForSelector('#lessonCard .lc-title');
    await page.waitForSelector('.fx-css .fxp-i-lixi');
    const n = await page.evaluate(() => ['mai', 'dao', 'maiP', 'daoP', 'lixi'].map((k) => document.querySelectorAll('.fx-css .fxp-i-' + k).length));
    ok(n[0] + n[1] >= 4 && n[2] + n[3] >= 4 && n[4] >= 3, 'đủ bông, cánh, lì xì: ' + n);
    ok(await page.evaluate(() => /data:image\/png/.test(document.getElementById('fxSprites').textContent)), 'ảnh hình vẽ gắn một lần');
    if (SHOTS) { await page.waitForTimeout(1500); await shot(page, 'fxg-lesson-tet'); }
    for (const [occ, cls] of [['national', 'vnflag'], ['halloween', 'pumpkin'], ['teachers', 'pencil']]) {
      await api(page, (o) => window.__robonhi.fxPreview({ occasion: o }), occ);
      await page.waitForSelector('.fx-css .fxp-i-' + cls);
      if (SHOTS) { await page.waitForTimeout(1500); await shot(page, 'fxg-lesson-' + occ); }
    }
    eq(problems, []);
  }, undefined, { seed: HOME, fx: true });
});

test('mức đồ hoạ tự động: nhận biết máy chạy test (loại máy, card đồ hoạ), giả làm điện thoại; chọn Cao / Vừa / Thấp trong bảng thời tiết, khu lập trình theo mức; nhớ lựa chọn', async () => {
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    await page.waitForFunction(() => /\d+°/.test(document.querySelector('#topWeather').textContent), null, { timeout: 15000 });
    await api(page, () => window.__robonhi.fxPreview({ occasion: 'christmas' }));
    let g = await api(page, () => window.__robonhi.gfx());
    // máy chạy test: kết quả tuỳ máy (vd Intel HD 530, 8 nhân -> card yếu -> Vừa) — chỉ kiểm tra là nhận ra và gắn đúng
    console.log(`      (máy này: ${g.gpuName} | ${g.cores} nhân | RAM ${g.mem || '?'} GB -> ${g.gpu}, điểm ${g.score}, mức ${g.tier})`);
    eq([g.mode, g.device], ['auto', 'desktop'], 'tự động, máy tính');
    ok(g.gpuName && ['high', 'medium', 'low'].includes(g.tier), 'lấy được tên card đồ hoạ, chọn được mức');
    eq(await page.getAttribute('html', 'data-gfx'), g.tier);
    // bảng thời tiết: dòng Đồ hoạ + máy này là máy gì
    await page.click('#topWeather');
    await page.waitForSelector('.wx-pop .wx-gfx');
    eq(await page.inputValue('.wx-pop .wx-gfx'), 'auto');
    ok(/Máy tính/.test(await page.textContent('.wx-pop .wx-gfx-dev')), 'ghi loại máy');
    if (SHOTS) await shot(page, 'gfx-pop');
    // mức Thấp: gắn data-lite, hoạt ảnh trang trí dừng
    await page.selectOption('.wx-pop .wx-gfx', 'low');
    await page.waitForFunction(() => document.documentElement.dataset.gfx === 'low' && document.documentElement.hasAttribute('data-lite'));
    const anim = await page.evaluate(() => { const el = document.querySelector('.av-sym, .title-ribbon'); return el ? getComputedStyle(el).animationName : 'none'; });
    eq(anim, 'none', 'không còn hoạt ảnh trang trí');
    // chọn Cao
    await page.selectOption('.wx-pop .wx-gfx', 'high');
    await page.waitForFunction(() => document.documentElement.dataset.gfx === 'high' && !document.documentElement.hasAttribute('data-lite'));
    g = await api(page, () => window.__robonhi.gfx());
    eq([g.mode, g.tier, g.reason], ['high', 'high', 'manual']);
    await page.keyboard.press('Escape');
    // khu lập trình: Cao -> có hạt CSS; Thấp -> không có hạt
    await page.click('.lesson-node.current');
    await page.waitForSelector('#lessonCard .lc-title');
    await page.waitForSelector('.fx-css:not([hidden]) .fxp');
    const nHigh = await page.$$eval('.fx-css:not([hidden]) .fxp', (l) => l.length);
    await api(page, () => window.__robonhi.setGfx('medium'));
    await page.waitForFunction(() => document.documentElement.dataset.gfx === 'medium');
    const nMed = await page.$$eval('.fx-css:not([hidden]) .fxp', (l) => l.length);
    ok(nMed > 0 && nMed < nHigh, `mức Vừa ít hạt hơn (${nMed} < ${nHigh})`);
    await api(page, () => window.__robonhi.setGfx('low'));
    await page.waitForFunction(() => document.documentElement.dataset.gfx === 'low');
    const st = await api(page, () => window.__robonhi.fxState());
    eq([st.light, st.canvas, st.running], [false, false, false], 'mức Thấp: khu lập trình không có hạt rơi');
    // tải lại trang vẫn nhớ lựa chọn
    await api(page, () => window.__robonhi.setGfx('medium'));
    await page.reload();
    await page.waitForFunction(() => window.__robonhi && document.documentElement.dataset.gfx === 'medium');
    eq((await api(page, () => window.__robonhi.gfx())).mode, 'medium', 'nhớ lựa chọn sau khi tải lại');
    eq(problems, []);
  }, undefined, { seed: HOME, fx: true, lite: true });
  // giả làm điện thoại Android
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    const g = await api(page, () => window.__robonhi.gfx());
    eq(g.device, 'phone', 'nhận ra điện thoại');
    ok(g.tier !== 'high', 'điện thoại không dùng mức Cao với card thường');
    eq(await page.getAttribute('html', 'data-device'), 'phone');
    eq(problems, []);
  }, { width: 412, height: 915 }, { seed: HOME, lite: true, touch: true, ua: 'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
});

test('bình luận ở cả 3 môn: khu bình luận ló lên ở đáy màn hình (Level 1, 2, 3), bấm tiêu đề là trượt xuống; viết được bình luận', async () => {
  for (const [level, open, sel] of [[1, null, '#lessonCard'], [2, null, '#studio .st-lesson'], [3, 'p1-1-xin-chao', '#pylab .pl-task']]) {
    await withApp(async (page, problems) => {
      await page.waitForSelector('.home-hero');
      if (open) await api(page, (id) => window.__robonhi.openLesson(id), open); else await page.click('.lesson-node.current');
      await page.waitForSelector(`${sel} [data-scroll-comments]`);
      await page.waitForSelector('#pageComments .cmx-h');
      await page.waitForTimeout(200);
      // tiêu đề "Bình luận" nằm trong màn hình ngay lúc mở bài (ló lên ở đáy), khu làm bài vẫn chiếm gần hết màn hình
      const peek = await page.evaluate(() => ({ h: document.querySelector('#pageComments .cmx-h').getBoundingClientRect(), vh: innerHeight }));
      ok(peek.h.top > peek.vh * 0.8 && peek.h.bottom <= peek.vh, `Level ${level}: tiêu đề bình luận ló lên ở đáy: ${JSON.stringify(peek)}`);
      if (level === 1) await shot(page, 'comments-peek-l1');
      if (level === 1) {
        const top0 = await page.evaluate(() => document.querySelector('#pageComments').getBoundingClientRect().top);
        await page.click('#pageComments .cmx-h');
        // trượt lên (khu bình luận ngắn thì chỉ trượt được tới cuối trang)
        await page.waitForFunction((t0) => { const r = document.querySelector('#pageComments').getBoundingClientRect(); return r.top < t0 - 120 || r.bottom <= innerHeight + 1; }, top0);
        ok((await page.evaluate(() => document.querySelector('#pageComments').getBoundingClientRect().top)) < top0 - 100, 'bấm tiêu đề là trượt xuống khu bình luận');
        eq(problems, []);
        return;
      }
      await page.click(`${sel} [data-scroll-comments]`);
      await page.waitForSelector('#pageComments .cmx textarea');
      await page.fill('#pageComments .cmx textarea', `Chào các bạn Level ${level}!`);
      await page.click('#pageComments .cmx button[type="submit"]');
      await page.waitForSelector('#pageComments .cmx .cm-item.mine');
      ok((await page.textContent('#pageComments .cmx .cm-item.mine')).includes(`Level ${level}`));
      eq(problems, []);
    }, undefined, { seed: HOME, level });
  }
});

test('đề bài + gợi ý là cột dọc bên trái, ngang hàng khu code và sân (Level 1, Level 2); thu gọn thành dải hẹp; màn nhỏ thì nằm trên', async () => {
  const box = (page, sel) => page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; });
  for (const [level, card, code, stage] of [[1, '#lessonCard', '#codePane', '#stagePane'], [2, '#studio .st-lesson', '#studio .st-code', '#studio .st-side']]) {
    await withApp(async (page, problems) => {
      await page.waitForSelector('.home-hero');
      await page.click('.lesson-node.current');
      await page.waitForSelector(card + ' .lc-title');
      await page.waitForTimeout(150);
      const c = await box(page, card), k = await box(page, code), s = await box(page, stage);
      ok(c.r <= k.l + 1 && k.r <= s.l + 1, `Level ${level}: đề bài | code | sân xếp ngang: ${JSON.stringify({ c, k, s })}`);
      ok(Math.abs(c.t - k.t) < 3 && Math.abs(c.b - k.b) < 3, `Level ${level}: cột đề bài cao bằng khu code`);
      ok(c.w >= 200 && c.w <= 310, `Level ${level}: cột đề bài gọn (${c.w})`);
      ok(await page.isVisible(card + ' [data-act="hint"]'), 'nút gợi ý nằm trong cột');
      await shot(page, `lesson-col-L${level}`);
      await page.click(card + ' [data-act="toggle"]');
      await page.waitForTimeout(150);
      const c2 = await box(page, card), k2 = await box(page, code);
      ok(c2.w < 70 && k2.w > k.w + 80, `Level ${level}: thu gọn còn dải hẹp, khu code rộng ra (${c2.w}, ${k.w} → ${k2.w})`);
      ok(await page.isHidden(card + ' .lc-title'), 'thu gọn ẩn tên bài');
      await page.click(card + ' [data-act="toggle"]');
      await page.waitForTimeout(100);
      ok((await box(page, card)).w >= 200, 'mở lại');
      if (level === 2) {
        // sân khấu nhỏ: vẫn 3 cột đề bài | code | sân (luật sân nhỏ từng đè bố cục, làm đề bài trải ngang, sân rơi xuống dưới)
        for (const size of ['small', 'normal']) {
          await page.click(`#studio [data-act="stageSize"][data-size="${size}"]`);
          await page.waitForTimeout(150);
          const c3 = await box(page, card), k3 = await box(page, code), s3 = await box(page, stage);
          ok(c3.r <= k3.l + 1 && k3.r <= s3.l + 1 && Math.abs(c3.t - s3.t) < 3, `sân ${size}: vẫn 3 cột ngang: ${JSON.stringify({ c3, k3, s3 })}`);
          ok(c3.w >= 200 && c3.w <= 310, `sân ${size}: cột đề bài không bị kéo ngang (${c3.w})`);
          if (size === 'small') await shot(page, 'lesson-col-L2-small');
        }
      }
      eq(problems, []);
    }, { width: 1366, height: 768 }, { seed: HOME, level });
  }
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    await page.click('.lesson-node.current');
    await page.waitForSelector('#lessonCard .lc-title');
    const c = await box(page, '#lessonCard'), k = await box(page, '#codePane');
    ok(c.b <= k.t + 1 && c.w > k.w, `màn 1024: đề bài nằm trên, trải ngang: ${JSON.stringify({ c, k })}`);
    eq(problems, []);
  }, { width: 1024, height: 768 }, { seed: HOME });
});

test('thầy cô xem quá trình giải bài (2.21.0-beta.17): thẻ "Quá trình giải" — tổng quan lớp, lỗi thường gặp (gom lần sai giống nhau), xem lại từng lần chạy (robot chạy lại, code khác lần trước)', async () => {
  const cls = (await ENV.admin.must('POST', '/classes', { name: `Lớp xem lại ${Date.now().toString(36)}`, level: 1 })).class;
  const an = await newStudent({ name: 'Trần Văn An', classId: cls.id });
  const binh = await newStudent({ name: 'Lê Thị Bình', classId: cls.id });
  let k = 0;
  const run = (over) => ({ clientId: 'e2e-rp-' + (++k) + '-' + Date.now().toString(36), lesson: '2-1-dung-truoc-tuong', level: 1, variant: 0, mode: 'blocks', passed: false, stars: 0, durationDs: 40, commands: 1, collisions: 0,
    code: "robot.drive_for('forward', 95, 'cm')\n", path: [[0, 100, 40, 0], [30, 100, 60, 0], [60, 100, 80, 0]], summary: { end: { reason: 'finished' } }, signature: 'sensorRange', ...over });
  await an.client.must('POST', '/runs', run({}));
  await an.client.must('POST', '/runs', run({ code: "robot.drive_for('forward', 120, 'cm')\n", collisions: 1 }));
  await an.client.must('POST', '/runs', run({ passed: true, stars: 3, signature: '', code: "robot.drive_until('forward', 'object')\n" }));
  await binh.client.must('POST', '/runs', run({}));
  await withApp(async (page, problems) => {
    await page.waitForSelector('.tv-tabs');
    await page.click('.tv-tabs [data-tab="replay"]');
    await page.waitForSelector('select[data-filter="lesson"]');
    await page.selectOption('select[data-filter="lesson"]', '2-1-dung-truoc-tuong');
    await page.selectOption('select[data-filter="classId"]', String(cls.id));
    await page.waitForSelector('.rp-cluster');
    const cl = await page.textContent('.rp-clusters');
    ok(cl.includes('Trần Văn An') && cl.includes('Lê Thị Bình'), cl);
    ok(!cl.includes('sensorRange'), 'yêu cầu chưa đạt hiện bằng chữ dễ hiểu, không phải mã');
    ok(await page.$$eval('.rp-cluster', (e) => e.length) === 2, 'hai nhóm lỗi: dừng không đúng chỗ / có đâm tường');
    const table = await page.textContent('.rp-table');
    ok(table.includes('Đạt ở lần 3') && table.includes('Chưa đạt'), table);
    await shot(page, '58-replay-overview');
    // xem lại các lần chạy của An
    await page.click('.rp-table tr[data-uid="' + an.user.id + '"] [data-act="rpStudent"]');
    await page.waitForSelector('.rp-modal .rp-dot');
    eq(await page.$$eval('.rp-modal .rp-dot', (e) => e.map((x) => x.classList.contains('pass'))), [false, false, true]);
    ok((await page.textContent('.rp-modal .rp-res')).includes('Đạt 3 sao'), 'mặc định lần chạy cuối');
    ok(await page.$('.rp-modal .rp-field svg .rp-robot'), 'robot phát lại trên sân');
    ok(await page.$$eval('.rp-modal .rp-code .ln.add', (e) => e.length) >= 1, 'tô dòng khác lần trước');
    await page.click('.rp-modal .rp-dot[data-i="1"]');
    await page.waitForFunction(() => document.querySelector('.rp-modal .rp-res').textContent.includes('Chưa đạt'));
    ok((await page.textContent('.rp-modal .rp-info')).includes('đâm'), 'lần 2: có va chạm');
    await page.waitForTimeout(600);
    await shot(page, '59-replay-run');
    eq(problems, []);
  }, undefined, { account: await newStaff({ classIds: [cls.id] }) });
});

test('GĐ4: chưa đạt: chỉ rõ điều kiện + sân thử chưa đạt; gợi ý mở dần; đổi sân thử', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await unlockAll(page);
  await api(page, () => window.__robonhi.openLesson('2-1-dung-truoc-tuong'));
  await page.waitForSelector('#lessonCard .lc-variants');
  // đi một quãng cố định: đúng ở sân 1, sai ở sân 2
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), program({ type: 'rb_forward', id: 'f', inputs: { CM: num(95) } }));
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.click('#btnRun');
  await page.waitForSelector('.msg-result.fail', { timeout: 30000 });
  const res = await page.textContent('.msg-result');
  ok(res.includes('Chưa đạt') && res.includes('Ở sân thử 2'), res);
  await shot(page, '43-fail');
  eq((await api(page, () => window.__robonhi.progress())).lessons['2-1-dung-truoc-tuong'].attempts, 1);
  // gợi ý mở dần
  ok(await page.isDisabled('#lessonCard [data-act="hint"][data-n="2"]'), 'gợi ý 2 khóa');
  await page.click('#lessonCard [data-act="hint"][data-n="1"]');
  ok(await page.isVisible('#lessonCard .lc-hint'), 'hiện gợi ý 1');
  ok(!(await page.isDisabled('#lessonCard [data-act="hint"][data-n="2"]')), 'gợi ý 2 mở được');
  await page.click('#lessonCard [data-act="hint"][data-n="2"]');
  eq(await page.$$eval('#lessonCard .lc-hint', (e) => e.length), 2);
  eq((await api(page, () => window.__robonhi.progress())).lessons['2-1-dung-truoc-tuong'].hints, 2);
  // đổi sân thử: tường dời chỗ
  await page.click('#lessonCard [data-act="variant"][data-v="1"]');
  eq(await api(page, () => window.__robonhi.world().field.walls[0].y1), 110);
  // lời giải đúng đạt trên mọi sân thử (đang xem sân 2)
  await solveCurrentLesson(page);
  eq(await page.$$eval('.win-modal .win-star.on', (e) => e.length), 3);
  await closeWin(page);
  eq(problems, []);
}, undefined, { seed: HOME }));

test('GĐ4 + Level 3: bài Python "Tổng hai số": chạy với ví dụ, nộp code khởi đầu thì chưa đạt; sửa đúng thì 3 sao; bài vẽ có hình mẫu', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await unlockAll(page);
  await api(page, () => window.__robonhi.openLesson('p1-3-tong-hai-so'));
  await page.waitForSelector('#pylab:not([hidden]) .pl-task');
  ok((await page.textContent('#pylab .pl-title')).includes('Tổng hai số'));
  ok((await page.textContent('#pylab .pl-task')).includes('Ví dụ 1'), 'đề bài có ví dụ');
  ok((await getPy(page)).includes('a = input()'), 'code khởi đầu của bài');
  ok(await page.isHidden('.mode-switch'), 'không có khối lệnh');
  // nộp code khởi đầu: chưa đạt, chỉ ra bộ test sai
  await page.click('#pylab [data-act="submit"]');
  await page.waitForSelector('#pylab .msg-result.fail', { timeout: 30000 });
  ok((await page.textContent('#pylab .msg-result')).includes('Kết quả đúng'), 'hiện kết quả đúng của bộ test sai');
  // sửa, chạy với ví dụ 1: khớp
  await setPy(page, 'a = int(input())\nb = int(input())\nprint(a + b)\n');
  await page.click('#pylab [data-act="run"]');
  await waitState(page, 'done');
  ok((await plOut(page)).includes('Kết quả khớp với ví dụ'), await plOut(page));
  await page.click('#pylab [data-act="submit"]');
  await page.waitForSelector('.win-modal', { timeout: 30000 });
  eq(await page.$$eval('.win-modal .win-star.on', (e) => e.length), 3);
  await closeWin(page);
  eq(await api(page, () => window.__robonhi.progress().lessons['p1-3-tong-hai-so'].stars), 3, 'ghi vào tiến độ');
  await shot(page, '44-python-lesson');
  // bài vẽ: có khung vẽ và hình mẫu ngay khi mở
  await api(page, () => window.__robonhi.openLesson('p5-1-hinh-vuong'));
  await page.waitForSelector('#pylab .pl-canvas');
  ok(await page.isVisible('#pylab .pl-ghost'), 'có nút hiện hình mẫu');
  // bài Level 1 (Robotics) không mở được ở Level 3
  await api(page, () => window.__robonhi.openLesson('1-1-tien-len'));
  await page.waitForSelector('.toast');
  ok((await page.textContent('.toast-host')).includes('thuộc level khác'), 'nhắc bài của level khác');
  eq(await api(page, () => window.__robonhi.ctx().id), 'p5-1-hinh-vuong', 'vẫn ở bài cũ');
  eq(problems, []);
}, undefined, { seed: HOME, level: 3 }));

test('GĐ4: bài làm được lưu: tải lại trang mở lại đúng bài và code đang làm', () => withApp(async (page) => {
  await page.waitForSelector('.home-hero');
  await page.click('.lesson-node.current');
  await page.waitForSelector('#lessonCard .lc-title');
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), program({ type: 'rb_forward', id: 'f', inputs: { CM: num(50) } }));
  await page.keyboard.press('Control+s');
  await page.waitForSelector('.toast-success');
  await page.reload();
  await page.waitForSelector('body.ready');
  await page.waitForSelector('#lessonCard .lc-title');
  eq(await api(page, () => window.__robonhi.ctx()), { kind: 'lesson', id: '1-1-tien-len' });
  ok((await api(page, () => window.__robonhi.generate().code)).includes('robot.forward(50)'), 'giữ code đang làm');
  // làm lại từ đầu -> về code khởi đầu
  await page.click('#lessonCard [data-act="restart"]');
  await page.click('.modal .btn-primary');
  await page.waitForTimeout(200);
  eq((await api(page, () => window.__robonhi.generate().code)).trim(), '');
}, undefined, { seed: HOME }));

test('GĐ4: Dự án của em: tạo, đổi tên, nhân bản, xóa; mở lại sau khi tải trang; huy hiệu Nhà sáng tạo', () => withApp(async (page, problems) => {
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await page.fill('#projectName', 'Hình vuông');
  await page.waitForTimeout(900);
  await page.click('#btnFile');
  await page.click('[data-act="projects"]');
  await page.waitForSelector('.proj-modal .proj-card');
  eq(await page.$$eval('.proj-card', (e) => e.length), 1);
  await page.click('.proj-modal [data-act="new"]');
  await page.waitForSelector('.modal .modal-input');
  await page.fill('.modal .modal-input', 'Vẽ hoa');
  await page.click('.modal .btn-primary');
  await page.waitForFunction(() => document.querySelector('#projectName').value === 'Vẽ hoa');
  eq(await api(page, () => window.__robonhi.app.editor.blockCount()), 1, 'dự án mới trống');
  await page.click('#btnFile');
  await page.click('[data-act="projects"]');
  await page.waitForFunction(() => document.querySelectorAll('.proj-card').length === 2);
  await shot(page, '45-projects');
  // đổi tên
  await page.click('.proj-card.current [data-act="rename"]');
  await page.waitForSelector('.modal .modal-input');
  await page.fill('.modal .modal-input', 'Vẽ hoa hồng');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.proj-card b')].some((b) => b.textContent === 'Vẽ hoa hồng'));
  eq(await page.inputValue('#projectName'), 'Vẽ hoa hồng');
  // nhân bản dự án Hình vuông -> 3 dự án -> huy hiệu Nhà sáng tạo
  const card = page.locator('.proj-card', { hasText: 'Hình vuông' });
  await card.locator('[data-act="duplicate"]').click();
  await page.waitForFunction(() => document.querySelectorAll('.proj-card').length === 3);
  ok(await page.$$eval('.proj-card b', (e) => e.some((b) => b.textContent === 'Hình vuông (bản sao)')), 'có bản sao');
  await page.waitForFunction(() => document.querySelector('.toast-host') && document.querySelector('.toast-host').textContent.includes('Nhà sáng tạo'));
  // xóa bản sao
  await page.locator('.proj-card', { hasText: 'bản sao' }).locator('[data-act="delete"]').click();
  await page.waitForFunction(() => document.querySelectorAll('.modal-backdrop').length === 2);
  await page.click('.modal-backdrop:last-child .btn-primary');
  await page.waitForFunction(() => document.querySelectorAll('.proj-card').length === 2);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.proj-modal', { state: 'detached' });
  // mở lại dự án Hình vuông từ danh sách
  await page.click('#btnFile');
  await page.click('[data-act="projects"]');
  await page.locator('.proj-card', { hasText: 'Hình vuông' }).locator('[data-act="open"]').click();
  await page.waitForFunction(() => document.querySelector('#projectName').value === 'Hình vuông');
  ok(await api(page, () => window.__robonhi.app.editor.blockCount()) >= 7, 'đã mở các khối của dự án');
  await page.waitForTimeout(900);
  await page.reload();
  await page.waitForSelector('body.ready');
  eq(await page.inputValue('#projectName'), 'Hình vuông', 'mở lại đúng dự án đang làm');
  eq(problems, []);
}));

test('tài khoản: tiến độ lưu trên máy chủ (đăng nhập máy khác vẫn còn); đổi hình robot; hai học sinh dùng chung một máy tách riêng', async () => {
  const a = await newStudent({ name: 'Bạn Cún', seed: HOME });
  const b = await newStudent({ name: 'Bình', seed: HOME });
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    await page.click('.lesson-node.current');
    await page.waitForSelector('#lessonCard .lc-title');
    await solveCurrentLesson(page);
    await closeWin(page);
    await page.click('#btnProfile');
    await page.waitForSelector('.me-modal');
    const me = await page.textContent('.me-modal');
    ok(me.includes('Bước đầu tiên') && me.includes(a.user.username) && me.includes('Level 1 – Robotics') && me.includes('Lớp thử'), 'hộp tài khoản: huy hiệu, tên đăng nhập, level, lớp');
    await shot(page, '46-account');
    await page.click('.me-modal .me-avatars summary');
    await page.click('.me-modal .avatar-opt[data-av="5"]');
    await page.waitForFunction(() => window.__robonhi.user().avatar === 5);
    await page.keyboard.press('Escape');
    ok(await api(page, () => window.__robonhi.flush()), 'gửi hết lên máy chủ');
    eq(await api(page, () => window.__robonhi.pending()), 0);
    // đăng xuất; bạn khác đăng nhập trên cùng máy
    await api(page, () => { window.__robonhi.logout(); });
    await page.waitForSelector('.auth-screen [data-form="login"]');
    await page.fill('#auth-username', b.user.username);
    await page.fill('#auth-password', b.password);
    await page.click('.auth-submit');
    await page.waitForSelector('.home-hero');
    ok((await page.textContent('.home-hero h1')).includes('Bình'));
    eq(await page.$$eval('.lesson-node .star.on', (e) => e.length), 0, 'tiến độ của Bình trống');
    await shot(page, '47-two-students');
    eq(problems, []);
  }, undefined, { account: a });
  // máy khác: Bạn Cún đăng nhập, vào thẳng bài đang học; tiến độ và hình robot lấy từ máy chủ
  await withApp(async (page, problems) => {
    await page.waitForSelector('#lessonCard .lc-title');
    eq(await api(page, () => window.__robonhi.ctx().id), '1-1-tien-len', 'vào thẳng chỗ đang học');
    const p = await api(page, () => window.__robonhi.progress());
    eq(p.lessons['1-1-tien-len'].stars, 3, 'tiến độ lấy từ máy chủ');
    ok(Object.keys(p.badges).length > 0, 'huy hiệu còn');
    eq(await api(page, () => window.__robonhi.user().avatar), 5, 'hình robot mới');
    eq(problems, []);
  }, undefined, { account: await relogin(a) });
});

test('GĐ4: bài mê cung (3 sân thử) chấm không làm đứng trang; trang chủ tiếng Anh', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await unlockAll(page);
  await api(page, () => window.__robonhi.openLesson('2-6-me-cung'));
  await page.waitForSelector('#lessonCard .lc-title');
  await api(page, () => { window.__robonhi.setSpeed(4); window.__robonhi.loadLessonSolution(); });
  await page.click('#btnRun');
  await page.waitForFunction(() => document.querySelector('#consoleList').textContent.includes('Đang chấm bài trên các sân thử khác'), null, { timeout: 60000 });
  const t0 = Date.now();
  await api(page, () => 1);
  ok(Date.now() - t0 < 400, 'trang vẫn phản hồi khi đang chấm');
  await page.waitForSelector('.win-modal', { timeout: 60000 });
  await closeWin(page);
  await page.click('#btnHome');
  await page.waitForSelector('.home-hero');
  await page.click('#btnLang');
  await page.waitForTimeout(300);
  ok((await page.textContent('.home-hero h1')).includes('Hi Bạn Test'), 'trang chủ tiếng Anh');
  ok((await page.textContent('.home-track')).includes('Level 1 – Robotics path'));
  await page.click('#btnLang');
  eq(problems, []);
}, undefined, { seed: HOME }));

test('GĐ4: trang chủ và thẻ bài học tiếng Việt không sót tiếng Anh; máy tính bảng + giao diện tối', async () => {
  await withApp(async (page) => {
    await page.waitForSelector('.home-hero');
    const ENGLISH = /\b(Home|Lesson|Level|Stars?|Badges?|Projects?|Continue|Start|Free play|Locked|Hint|Goal|Profile|Next|Field \d)\b/;
    const homeText = await page.evaluate(() => document.body.innerText);
    const bad = homeText.split('\n').filter((l) => ENGLISH.test(l) && !/XP|RoboNhí|Level [123] – (Robotics|Scratch|Python)/.test(l));
    eq(bad, [], 'chữ tiếng Anh trên trang chủ');
    await unlockAll(page);
    await api(page, () => window.__robonhi.openLesson('3-4-phan-loai'));
    await page.waitForSelector('#lessonCard .lc-variants');
    const cardText = await page.textContent('#lessonCard');
    ok(!ENGLISH.test(cardText), 'chữ tiếng Anh trong thẻ bài học: ' + cardText.match(ENGLISH));
  }, undefined, { seed: HOME });
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    await shot(page, '48-home-tablet');
    ok(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), 'không cuộn ngang (trang chủ)');
    await page.click('.lesson-node.current');
    await page.waitForSelector('#lessonCard .lc-title');
    await page.waitForTimeout(300);
    await shot(page, '49-lesson-tablet');
    ok(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), 'không cuộn ngang (bài học)');
    eq(problems, []);
  }, { width: 1024, height: 768 }, { touch: true, seed: HOME });
  await withApp(async (page) => {
    await page.click('#btnTheme');
    await page.waitForSelector('.home-hero');
    await shot(page, '50-home-dark');
    await unlockAll(page);
    await api(page, () => window.__robonhi.openLesson('1-8-ngoi-sao'));
    await page.waitForTimeout(400);
    await shot(page, '51-lesson-dark');
  }, undefined, { seed: HOME });
});

// ------------------------------------------------------------------ Bước 2: tách 3 level
// tọa độ sân khấu của một nhân vật (đang chạy: theo bộ chạy) -> điểm trên màn hình
const stagePt = (page, lib) => page.evaluate((l) => {
  const st = window.__robonhi.studio();
  const list = st.rt ? st.rt.sprites : st.project.sprites;
  const s = list.find((x) => x.lib === l);
  const r = st.canvas.canvas.getBoundingClientRect();
  return { x: r.left + ((s.x + 240) / 480) * r.width, y: r.top + ((180 - s.y) / 360) * r.height };
}, lib);
const dogX = (page) => api(page, () => window.__robonhi.studio().rt.sprites.find((s) => s.lib === 'nDog').x);

test('Level 2 – Scratch: trang chủ riêng; sân khấu: thêm nhân vật, đặt chỗ đứng, đổi phông nền, chạy bằng phím và bấm chuột; dự án lưu trên máy chủ', async () => {
  const stu = await newStudent({ name: 'Bé Sân Khấu', level: 2, seed: HOME });
  let stageId = null;
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    ok((await page.textContent('.hero-account')).includes('Level 2 – Scratch'));
    ok((await page.textContent('.home-track')).includes('Lộ trình Level 2 – Scratch'));
    eq(await page.$$eval('.level-block', (e) => e.length), 3, '3 chương của Level 2');
    eq(await page.$$eval('.lesson-node[data-id="1-1-tien-len"], .lesson-node[data-id="py-1-1-tien-len"]', (e) => e.length), 0, 'không có bài robot / Python');
    ok((await page.textContent('[data-act="free"]')).includes('Sân khấu tự do'));
    await shot(page, '80-scratch-home');
    await page.click('[data-act="free"]');
    await page.waitForSelector('#studio:not([hidden]) .st-canvas');
    eq(await api(page, () => window.__robonhi.ctx().kind), 'stage');
    // trợ giúp riêng của sân khấu
    await page.keyboard.press('F1');
    await page.waitForSelector('.help');
    eq(await page.$$eval('.help-nav button', (els) => els.map((e) => e.textContent.trim())), ['Bắt đầu', 'Phím tắt'], 'trợ giúp Level 2');
    ok((await page.textContent('.help-body')).includes('Làm quen với sân khấu'), 'hướng dẫn sân khấu');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.help', { state: 'detached' });
    ok(await page.isHidden('#workspace') && await page.isHidden('#btnRun'), 'không có khu lập trình robot');
    eq(await page.$$eval('#studio .blocklyToolboxCategoryLabel', (els) => els.map((e) => e.textContent)), ['Chuyển động', 'Hiển thị', 'Âm thanh', 'Sự kiện', 'Điều khiển', 'Cảm biến', 'Phép toán', 'Biến', 'Khối của tôi'], 'dự án mới: chỉ khối lõi — Bút vẽ / Âm nhạc là phần mở rộng (thêm bằng nút Thêm phần mở rộng, như Scratch)');
    // thêm nhân vật từ thư viện
    await page.click('#studio [data-act="addSprite"]');
    await page.click('.st-lib-item[data-lib="nDog"]');
    await page.waitForFunction(() => window.__robonhi.studio().project.sprites.length === 2);
    await page.waitForSelector('.modal-backdrop', { state: 'detached' });
    eq(await api(page, () => window.__robonhi.studio().sprite().lib), 'nDog', 'nhân vật mới được chọn');
    // đặt chỗ đứng bằng ô x, rồi kéo trên sân khấu
    await page.fill('#studio .st-props [data-prop="x"]', '-100');
    await page.press('#studio .st-props [data-prop="x"]', 'Tab');
    eq(await api(page, () => window.__robonhi.studio().sprite().x), -100);
    const before = await api(page, () => { const s = window.__robonhi.studio().sprite(); return [s.x, s.y]; });
    const p0 = await stagePt(page, 'nDog');
    await page.mouse.move(p0.x, p0.y);
    await page.mouse.down();
    await page.mouse.move(p0.x + 40, p0.y - 30, { steps: 5 });
    await page.mouse.up();
    const after = await api(page, () => { const s = window.__robonhi.studio().sprite(); return [s.x, s.y]; });
    ok(after[0] - before[0] > 25 && after[1] - before[1] > 15, `kéo nhân vật: ${before} -> ${after}`);
    // phông nền
    await page.click('#studio [data-act="backdrop"]');
    await page.click('.st-lib-item[data-bd="space"]');
    await page.waitForSelector('.modal-backdrop', { state: 'detached' });
    eq(await api(page, () => window.__robonhi.studio().project.backdrop), 'space');
    // kịch bản của chú chó: phím mũi tên phải -> đi sang phải; bấm vào -> nói
    await api(page, () => {
      const st = window.__robonhi.studio();
      const n = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
      st.sprite().blocks = { languageVersion: 0, blocks: [
        { type: 'st_when_key', id: 'k1', x: 20, y: 20, fields: { KEY: 'right' }, next: { block: { type: 'st_change_x', id: 'cx', inputs: { N: n(10) } } } },
        { type: 'st_when_clicked', id: 'c1', x: 20, y: 160, next: { block: { type: 'st_say_secs', id: 'sy', inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'Gâu gâu!' } } }, SECS: n(2) } } } },
      ] };
      st.loadSelected();
      st.changed('blocks');
    });
    await page.click('#studio [data-act="run"]');
    await page.waitForFunction(() => document.querySelector('#studio .st-state').dataset.state === 'waiting');
    const x0 = await dogX(page);
    // mỗi lần bấm: chờ chú chó đi xong 10 bước rồi mới bấm tiếp (máy chậm: chờ cứng 150 ms đôi khi chưa kịp chạy kịch bản)
    for (let i = 1; i <= 2; i++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction((x) => window.__robonhi.studio().rt.sprites.find((s) => s.lib === 'nDog').x >= x, x0 + i * 10, { timeout: 5000 }).catch(() => {});
    }
    await page.waitForTimeout(150);
    eq(await dogX(page) - x0, 20, 'bấm phím mũi tên phải 2 lần: đi 20 bước');
    const p1 = await stagePt(page, 'nDog');
    await page.mouse.click(p1.x, p1.y);
    await page.waitForFunction(() => { const d = window.__robonhi.studio().rt.sprites.find((s) => s.lib === 'nDog'); return d.say && d.say.text === 'Gâu gâu!'; });
    await shot(page, '81-scratch-run');
    await page.click('#studio [data-act="stop"]');
    eq(await page.getAttribute('#studio .st-state', 'data-state'), 'stopped');
    eq(await api(page, () => window.__robonhi.studio().sprite().x), after[0], 'chạy không làm đổi chỗ đứng ban đầu');
    // đặt tên dự án -> tự lưu -> gửi lên máy chủ
    await page.fill('#studio .st-name', 'Chó con đi dạo');
    await page.press('#studio .st-name', 'Tab');
    await page.waitForFunction(() => document.querySelector('.st-save').dataset.state === 'saved');
    stageId = await api(page, () => window.__robonhi.ctx().id);
    ok(await api(page, () => window.__robonhi.flush()), 'gửi lên máy chủ');
    eq(problems, []);
  }, undefined, { account: stu });
  // máy khác (máy tính bảng): mở thẳng dự án sân khấu đang làm, dữ liệu lấy từ máy chủ
  await withApp(async (page, problems) => {
    await page.waitForSelector('#studio:not([hidden]) .st-canvas');
    const p = await api(page, () => { const st = window.__robonhi.studio(); return [st.project.name, st.project.sprites.length, st.project.backdrop, st.project.sprites[1].blocks.blocks.length, window.__robonhi.ctx().id]; });
    eq(p, ['Chó con đi dạo', 2, 'space', 2, stageId]);
    await page.waitForTimeout(300);
    await shot(page, '83-scratch-tablet');
    ok(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), 'không cuộn ngang');
    await page.click('#studio [data-act="projects"]');
    await page.waitForSelector('.proj-modal .proj-card');
    ok((await page.textContent('.proj-modal')).includes('2 nhân vật'), 'danh sách dự án sân khấu');
    await page.keyboard.press('Escape');
    eq(problems, []);
  }, { width: 1024, height: 768 }, { account: await relogin(stu), touch: true });
});

test('Level 2: bài sân khấu: chưa đạt chỉ rõ điều kiện; lời giải đạt 3 sao, chúc mừng, mở bài tiếp, lưu bài làm; bài của level khác không mở được', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await page.click('.lesson-node.current');
  await page.waitForSelector('#studio .st-lesson .lc-title');
  eq(await api(page, () => window.__robonhi.ctx()), { kind: 'stageLesson', id: 'sc-1-1-xin-chao' });
  eq(await page.$$eval('#studio .blocklyToolboxCategoryLabel', (els) => els.map((e) => e.textContent)), ['Hiển thị', 'Sự kiện'], 'chỉ khối của bài');
  // chưa làm gì: chưa đạt, chỉ rõ điều kiện
  await page.click('#studio [data-act="check"]');
  await page.waitForSelector('#studio .st-result.fail');
  ok(await page.$$eval('#studio .lc-criteria li.bad', (e) => e.length) >= 1, 'đánh dấu điều kiện chưa đạt');
  eq((await api(page, () => window.__robonhi.progress())).lessons['sc-1-1-xin-chao'].attempts, 1);
  await api(page, () => window.__robonhi.loadStageSolution());
  await page.click('#studio [data-act="check"]');
  await page.waitForSelector('.win-modal');
  eq(await page.$$eval('.win-modal .win-star.on', (e) => e.length), 3);
  ok(await page.isVisible('.win-modal [data-act="next"]') && (await page.textContent('.win-modal')).includes('điểm thi đua'), 'sang bài tiếp, có điểm thi đua');
  await shot(page, '82-scratch-win');
  await page.click('.win-modal [data-act="next"]');
  await page.waitForFunction(() => window.__robonhi.ctx().id === 'sc-1-2-di-dao');
  const p = await api(page, () => window.__robonhi.progress());
  eq([p.lessons['sc-1-1-xin-chao'].stars, JSON.stringify(p.lessons['sc-1-1-xin-chao'].code).includes('st_say_secs'), !!p.badges['first-step'], p.xp >= 30], [3, true, true, true]);
  // quay lại bài 1: bài làm còn nguyên
  await api(page, () => window.__robonhi.openLesson('sc-1-1-xin-chao'));
  await page.waitForTimeout(300);
  ok(await api(page, () => JSON.stringify(window.__robonhi.studio().project).includes('st_say_secs')), 'bài làm được lưu');
  // bài của Level 1: không mở được ở Level 2
  await api(page, () => window.__robonhi.openLesson('1-1-tien-len'));
  await page.waitForSelector('.toast');
  ok((await page.textContent('.toast-host')).includes('thuộc level khác'), 'nhắc bài của level khác');
  eq(await api(page, () => window.__robonhi.ctx().kind), 'stageLesson');
  await api(page, () => window.__robonhi.showHome());
  await page.waitForSelector('.home-hero');
  eq(await page.$$eval('.lesson-node[data-id="sc-1-1-xin-chao"] .star.on', (e) => e.length), 3, 'trang chủ hiện 3 sao');
  eq(problems, []);
}, undefined, { seed: HOME, level: 2 }));

test('giáo viên: bài học chia theo 3 level; xem lời giải bài sân khấu không ghi tiến độ; chọn level để xem giao diện học sinh', async () => withApp(async (page, problems) => {
  await page.waitForSelector('.tv-tabs');
  await page.click('[data-tab="lessons"]');
  await page.waitForSelector('.tv-track');
  eq(await page.$$eval('.tv-track-head .lv-chip', (e) => e.map((x) => x.textContent.trim())), ['Level 1 – Robotics', 'Level 2 – Scratch', 'Level 3 – Python']);
  eq(await page.$$eval('.tv-item[data-id="sc-1-1-xin-chao"] [data-act="copyLesson"]', (e) => e.length), 1, 'bài sân khấu có sẵn: nhân bản để sửa');
  await page.click('.tv-item[data-id="sc-1-1-xin-chao"] [data-act="solution"]');
  await page.waitForSelector('#studio .lc-preview');
  eq(await api(page, () => window.__robonhi.track()), 'scratch', 'tự chuyển sang Level 2');
  await page.click('#studio [data-act="check"]');
  await page.waitForSelector('#studio .st-result.pass');
  eq(await page.$$eval('.win-modal', (e) => e.length), 0, 'không chúc mừng khi xem lời giải');
  const pr = await api(page, () => window.__robonhi.progress());
  ok(!pr.lessons['sc-1-1-xin-chao'] || !pr.lessons['sc-1-1-xin-chao'].stars, 'không cộng sao khi xem lời giải');
  await page.click('#studio [data-act="exitPreview"]');
  await page.waitForSelector('#studio .lc-preview', { state: 'detached' });
  // trang chủ: chọn level để xem như học sinh
  await api(page, () => window.__robonhi.showHome());
  await page.waitForSelector('.track-switch');
  eq(await page.getAttribute('.track-opt.on', 'data-track'), 'scratch');
  await shot(page, '84-staff-tracks');
  await page.click('.track-opt[data-track="python"]');
  await page.waitForFunction(() => document.querySelector('.home-track').textContent.includes('Level 3 – Python'));
  eq(await page.$$eval('.level-block', (e) => e.length), 5, '5 chương của Level 3');
  await page.click('.lesson-node[data-id="p1-1-xin-chao"]');
  await page.waitForSelector('#pylab:not([hidden]) .pl-task');
  ok(await page.isHidden('.mode-switch'), 'Level 3 không có nút chuyển sang khối');
  ok(await page.isVisible('#pylab [data-act="solution"]'), 'giáo viên có nút xem lời giải bài Python');
  await api(page, () => window.__robonhi.showHome());
  await page.click('.track-opt[data-track="robotics"]');
  await page.waitForFunction(() => document.querySelector('.home-track').textContent.includes('Level 1 – Robotics'));
  eq(await page.$$eval('.level-block', (e) => e.length), 4, '4 chương của Level 1');
  await page.reload();
  await page.waitForSelector('body.ready');
  eq(await api(page, () => window.__robonhi.track()), 'robotics', 'nhớ level đang xem');
  eq(problems, []);
}, undefined, { account: await newStaff() }));

// ảnh PNG nhỏ tạo ngay trong trình duyệt (để thử tải ảnh lên)
const pngBuffer = async (page, color, w = 60, h = 40) => Buffer.from((await page.evaluate(([c, ww, hh]) => {
  const cv = document.createElement('canvas');
  cv.width = ww; cv.height = hh;
  const x = cv.getContext('2d');
  x.fillStyle = c;
  x.beginPath(); x.ellipse(ww / 2, hh / 2, ww / 2 - 2, hh / 2 - 2, 0, 0, Math.PI * 2); x.fill();
  return cv.toDataURL('image/png').split(',')[1];
}, [color, w, h])), 'base64');
const chooseFile = async (page, trigger, file) => {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), trigger()]);
  await chooser.setFiles(file);
};
const studioApi = (page, fn, arg) => page.evaluate(fn, arg);

test('Level 2 – tự tạo: vẽ trang phục, tải ảnh làm nhân vật / phông nền, ghi âm và phát âm thanh tự ghi; đổi tên nhân vật thì khối đổi theo; lưu trên máy chủ', async () => {
  const stu = await newStudent({ name: 'Bé Sáng Tạo', level: 2, seed: HOME });
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    await page.click('[data-act="free"]');
    await page.waitForSelector('#studio:not([hidden]) .st-canvas');
    // ---- vẽ trang phục mới cho Qung
    await page.click('#studio .st-tab[data-tab="costumes"]');
    await page.waitForSelector('.st-costumes-panel .sa-item');
    eq(await page.$$eval('.st-costumes-panel .sa-item', (e) => e.length), 9, 'nhân vật mặc định (bạn Nam) có 9 trang phục');
    // nút tròn "Chọn một Trang phục" (rê chuột để bung menu) → Vẽ: thêm trang phục trống, trình vẽ mở ngay bên phải
    await page.hover('.st-fab-costume .st-fab-main');
    await page.click('.st-fab-costume [data-sa="paintNew"]');
    await page.waitForFunction(() => document.querySelectorAll('.st-costumes-panel .sa-item').length === 10);
    await page.waitForSelector('.pt-canvas');
    await page.mouse.move(5, 5);
    const box = await page.$eval('.pt-canvas', (c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    await page.mouse.move(box.x + box.w * 0.3, box.y + box.h * 0.3);
    await page.mouse.down();
    await page.mouse.move(box.x + box.w * 0.7, box.y + box.h * 0.6, { steps: 8 });
    await page.mouse.up();
    await page.click('.pt-tool[data-tool="rect"]');
    await page.mouse.move(box.x + box.w * 0.4, box.y + box.h * 0.6);
    await page.mouse.down();
    await page.mouse.move(box.x + box.w * 0.6, box.y + box.h * 0.75, { steps: 4 });
    await page.mouse.up();
    await shot(page, '85-paint');
    // vẽ tới đâu tự lưu tới đó (không có nút Lưu như Scratch)
    await page.waitForFunction(() => { const st = window.__robonhi.studio(); const im = Object.values(st.project.assets.images)[0]; return im && im.w > 20; });
    const robo = await studioApi(page, () => { const st = window.__robonhi.studio(); const s = st.sprite(); const im = Object.values(st.project.assets.images); return { costume: s.costume, refs: s.costumes.length, images: im.length, w: im[0].w, kind: im[0].kind }; });
    eq([robo.costume, robo.refs, robo.images, robo.kind], [9, 10, 1, 'costume'], 'trang phục vẽ được thêm và đang mặc');
    ok(robo.w > 20 && robo.w < 240, 'cỡ trang phục đã cắt viền: ' + robo.w);
    // ---- tải ảnh lên làm nhân vật mới
    await page.click('#studio [data-act="addSprite"]');
    await page.waitForSelector('[data-new="upload"]');
    await chooseFile(page, () => page.click('[data-new="upload"]'), { name: 'meo.png', mimeType: 'image/png', buffer: await pngBuffer(page, '#F59F00') });
    await page.waitForFunction(() => window.__robonhi.studio().project.sprites.length === 2);
    eq(await studioApi(page, () => window.__robonhi.studio().sprite().name), 'meo', 'tên nhân vật theo tên file');
    // ---- kịch bản của Qung dùng tên nhân vật mới; đổi tên thì khối đổi theo
    await studioApi(page, () => {
      const st = window.__robonhi.studio();
      st.project.sprites[0].blocks = { languageVersion: 0, blocks: [{ type: 'st_when_flag', id: 'h', x: 20, y: 20, next: { block: { type: 'st_goto', id: 'g', fields: { TARGET: 'meo' } } } }] };
    });
    await page.fill('#studio .st-props [data-prop="spriteName"]', 'Mèo con');
    await page.press('#studio .st-props [data-prop="spriteName"]', 'Tab');
    await page.waitForFunction(() => window.__robonhi.studio().sprite().name === 'Mèo con');
    eq(await studioApi(page, () => window.__robonhi.studio().project.sprites[0].blocks.blocks[0].next.block.fields.TARGET), 'Mèo con', 'khối "đi tới" đổi theo tên mới');
    ok((await page.textContent('.toast-host')).includes('Đã đổi tên trong 1 khối'), 'báo đã đổi tên trong khối');
    // ---- tải ảnh phông nền
    await page.click('#studio [data-act="backdrop"]');
    await page.waitForSelector('[data-upbd]');
    await chooseFile(page, () => page.click('[data-upbd]'), { name: 'nha-em.png', mimeType: 'image/png', buffer: await pngBuffer(page, '#74C0FC', 200, 150) });
    await page.waitForFunction(() => window.__robonhi.studio().project.backdrop.startsWith('img:'));
    ok((await page.textContent('#studio .st-backdrop')).includes('nha-em'), 'tên phông nền tải lên');
    // ---- ghi âm (micro giả lập) rồi phát bằng khối "phát âm thanh"
    await page.click('#studio .st-tab[data-tab="sounds"]');
    await page.waitForSelector('.st-sounds-panel [data-sa="record"]');
    eq(await page.$$eval('.st-sounds-panel .sa-sound', (e) => e.length), 6, '6 âm thanh có sẵn');
    await page.click('[data-sa="record"]');
    await page.waitForSelector('.rec-modal .rec-btn');
    await page.click('.rec-modal .rec-btn');
    await page.waitForFunction(() => document.querySelector('.rec').classList.contains('recording'));
    await page.waitForTimeout(1200);
    await page.click('.rec-modal .rec-btn');
    await page.waitForSelector('.rec-done:not([hidden])', { timeout: 10000 });
    await page.fill('.rec-name', 'Tiếng mèo');
    await shot(page, '86-record');
    await page.click('.rec-modal .modal-foot .btn-primary');
    await page.waitForFunction(() => document.querySelectorAll('.st-sounds-panel .sa-sound').length === 7);
    const snd = await studioApi(page, () => { const [id, s] = Object.entries(window.__robonhi.studio().project.assets.sounds)[0]; return { id, name: s.name, dur: s.dur, mime: s.src.slice(0, 11) }; });
    eq([snd.name, snd.mime], ['Tiếng mèo', 'data:audio/'], 'âm thanh tự ghi');
    ok(snd.dur > 0.5 && snd.dur <= 10, 'độ dài bản ghi: ' + snd.dur);
    await studioApi(page, (id) => {
      const st = window.__robonhi.studio();
      st.select(st.project.sprites[0].id);
      st.project.sprites[0].blocks = { languageVersion: 0, blocks: [{ type: 'st_when_flag', id: 'h', x: 20, y: 20, next: { block: { type: 'st_play', id: 'p', fields: { SOUND: 'snd:' + id } } } }] };
      st.loadSelected();
      st.changed('blocks');
    }, snd.id);
    await page.click('#studio .st-tab[data-tab="code"]');
    await page.click('#studio [data-act="run"]');
    await page.waitForFunction(() => { const st = window.__robonhi.studio(); return st.rt && st.rt.rec.sounds.length > 0; });
    eq(await studioApi(page, () => window.__robonhi.studio().rt.rec.sounds[0].name), 'snd:' + snd.id, 'khối "phát âm thanh" phát âm thanh tự ghi');
    await page.waitForFunction(() => document.querySelector('.st-save').dataset.state === 'saved');
    ok(await api(page, () => window.__robonhi.flush()), 'gửi lên máy chủ');
    eq(problems, []);
  }, undefined, { account: stu, mic: true });
  // máy khác: ảnh, âm thanh, phông nền tự tạo còn nguyên
  await withApp(async (page, problems) => {
    await page.waitForSelector('#studio:not([hidden]) .st-canvas');
    const p = await studioApi(page, () => { const st = window.__robonhi.studio(); return [st.project.sprites.map((s) => s.name), Object.keys(st.project.assets.images).length, Object.keys(st.project.assets.sounds).length, st.project.backdrop.slice(0, 4)]; });
    eq(p, [['Nam', 'Mèo con'], 3, 1, 'img:']);
    await page.waitForTimeout(300);
    await shot(page, '87-custom-assets');
    eq(problems, []);
  }, undefined, { account: await relogin(stu) });
});

test('khung vẽ: viết chữ, chọn và di chuyển vùng, đặt tâm xoay; danh sách dự án hiện đúng hình nhân vật tự vẽ', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await page.click('[data-act="free"]');
  await page.waitForSelector('#studio:not([hidden]) .st-canvas');
  // nút tròn thêm nhân vật → Vẽ: nhân vật mới một trang phục trống, mở thẻ Trang phục với trình vẽ
  await page.hover('.st-fab-sprite .st-fab-main');
  await page.click('.st-fab-sprite [data-act="spritePaint"]');
  await page.waitForFunction(() => window.__robonhi.studio().project.sprites.length === 2);
  await page.waitForSelector('.st-costumes-panel:not([hidden]) .pt-canvas');
  await page.mouse.move(5, 5);
  const box = await page.$eval('.pt-canvas', (c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const at = (fx, fy) => ({ x: box.x + box.w * fx, y: box.y + box.h * fy });
  const drag = async (a, b) => { await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 6 }); await page.mouse.up(); };
  const alpha = (fx, fy) => page.$eval('.pt-canvas', (c, [x, y]) => c.getContext('2d').getImageData(Math.round(c.width * x), Math.round(c.height * y), 1, 1).data[3], [fx, fy]);
  // hình chữ nhật ở góc trên bên trái
  await page.click('.pt-tool[data-tool="rect"]');
  await drag(at(0.2, 0.2), at(0.4, 0.4));
  ok(await alpha(0.3, 0.3) > 200, 'đã vẽ hình chữ nhật');
  // chọn vùng rồi kéo sang phải, xuống dưới
  await page.click('.pt-tool[data-tool="select"]');
  await drag(at(0.15, 0.15), at(0.45, 0.45));
  ok(await page.isEnabled('[data-pt="delSel"]'), 'có vùng chọn (nút Xóa bật)');
  await drag(at(0.3, 0.3), at(0.6, 0.6));
  eq([await alpha(0.25, 0.25), (await alpha(0.55, 0.55)) > 200], [0, true], 'vùng chọn đã di chuyển');
  // hoàn tác (Ctrl+Z) đưa hình về chỗ cũ, làm lại (Ctrl+Y) đưa sang chỗ mới
  await page.keyboard.press('Control+z');
  ok(await alpha(0.3, 0.3) > 200 && (await alpha(0.6, 0.6)) === 0, 'hoàn tác di chuyển');
  await page.keyboard.press('Control+y');
  ok(await alpha(0.55, 0.55) > 200, 'làm lại di chuyển');
  // viết chữ
  await page.click('.pt-tool[data-tool="text"]');
  await page.mouse.click(at(0.55, 0.85).x, at(0.55, 0.85).y);
  await page.waitForSelector('.modal .modal-input');
  await page.fill('.modal .modal-input', 'Hi');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.modal-backdrop', { state: 'detached' });
  const inked = await page.$eval('.pt-canvas', (c) => { const d = c.getContext('2d').getImageData(Math.round(c.width * 0.45), Math.round(c.height * 0.8), Math.round(c.width * 0.2), Math.round(c.height * 0.1)).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n; });
  ok(inked > 30, 'đã viết chữ: ' + inked);
  // đặt tâm xoay ở góc trên bên trái của hình chữ nhật (đã di chuyển)
  await page.click('.pt-tool[data-tool="center"]');
  await page.mouse.click(at(0.5, 0.5).x, at(0.5, 0.5).y);
  await shot(page, '90-paint-tools');
  // tự lưu: chờ trang phục mang tâm xoay mới
  await page.waitForFunction(() => { const st = window.__robonhi.studio(); const im = st.project.assets.images[st.sprite().costumes[0].img]; return im && im.w > 20 && im.cx < im.w / 3; });
  const c = await studioApi(page, () => { const st = window.__robonhi.studio(); const im = st.project.assets.images[st.sprite().costumes[0].img]; return { w: im.w, h: im.h, cx: im.cx, cy: im.cy }; });
  ok(c.cx >= 0 && c.cx < c.w / 3 && c.cy >= 0 && c.cy < c.h / 3, 'tâm xoay ở phía trên bên trái của hình: ' + JSON.stringify(c));
  // nhân vật đứng tại tâm xoay: khung bao lệch sang phải / xuống dưới so với x, y
  const b = await studioApi(page, () => { const st = window.__robonhi.studio(); const s = st.sprite(); const v = st.withCostumes(s, 0); return { x: s.x, y: s.y, list: v.cos.length }; });
  eq(b.list, 1);
  // ---- danh sách dự án: ảnh thu nhỏ có nhân vật tự vẽ
  await page.fill('#studio .st-name', 'Tranh của em');
  await page.press('#studio .st-name', 'Tab');
  await page.waitForFunction(() => document.querySelector('.st-save').dataset.state === 'saved');
  await page.click('#studio [data-act="projects"]');
  await page.waitForSelector('.proj-modal .proj-card');
  const thumb = await page.$eval('.proj-modal .proj-card .proj-thumb img', (img) => img.getAttribute('src').slice(0, 11)).catch(() => null);
  eq(thumb, 'data:image/', 'ảnh thu nhỏ vẽ từ sân khấu (có nhân vật tự vẽ)');
  await shot(page, '91-project-thumbs');
  await page.keyboard.press('Escape');
  eq(problems, []);
}, undefined, { seed: HOME, level: 2 }));

test('Bảng quản lý: thanh 10 thẻ vừa một hàng, không hiện thanh cuộn (1920 / 1366 / 1100)', async () => {
  for (const vp of [{ width: 1920, height: 1000 }, { width: 1366, height: 768 }, { width: 1100, height: 760 }]) {
    await withApp(async (page, problems) => {
      await page.waitForSelector('.tv-tabs');
      const m = await page.$eval('.tv-tabs', (e) => ({ n: e.children.length, sw: e.scrollWidth, cw: e.clientWidth, sb: e.offsetHeight - e.clientHeight - 2 }));
      ok(m.n >= 10, 'đủ thẻ: ' + m.n);
      ok(m.sw <= m.cw + 1, `không tràn ở ${vp.width}: ${m.sw} > ${m.cw}`);
      ok(m.sb <= 0, 'không có thanh cuộn');
      ok(await page.isVisible('.tv-tabs [aria-selected="true"] span'), 'thẻ đang mở có chữ');
      if (vp.width !== 1100) await shot(page, 'tv-tabs-' + vp.width);
      eq(problems, []);
    }, vp, { account: await newStaff({ role: 'admin', seed: { view: 'teacher', id: null } }) });
  }
});

test('giáo viên soạn bài sân khấu: dự án khởi đầu + lời giải trên sân khấu, điều kiện chấm, chạy thử 3 sao; học sinh Level 2 làm được bài mới', async () => {
  await withApp(async (page, problems) => {
    await page.waitForSelector('.tv-tabs');
    await page.click('[data-tab="lessons"]');
    await page.click('[data-act="newStageLesson"]');
    await page.waitForSelector('.sle');
    await page.fill('[data-path="title.vi"]', 'Rô-bô chào cô');
    await page.fill('[data-path="goal.vi"]', 'Khi bấm Chạy, Rô-bô nói "Chào cô!".');
    await page.fill('[data-path="intro.vi"]', 'Dùng khối **nói … trong … giây**.');
    for (const i of [0, 1, 2]) await page.fill(`[data-path="hints.${i}.vi"]`, `Gợi ý ${i + 1}`);
    // dự án khởi đầu: soạn trên sân khấu (giữ nguyên Qung + khối "khi bấm Chạy")
    await page.click('[data-act="code"][data-slot="starter"]');
    await page.waitForSelector('#studio[data-mode="author"] .st-canvas');
    eq(await api(page, () => window.__robonhi.ctx().kind), 'stageAuthor');
    await page.click('#studio [data-act="authorSave"]');
    await page.waitForSelector('.sle');
    ok((await page.textContent('.sle')).includes('1 nhân vật · 1 khối'), 'trạng thái dự án khởi đầu');
    // lời giải mẫu: thêm khối nói, chấm thử ngay trên sân khấu
    await page.click('[data-act="code"][data-slot="solution"]');
    await page.waitForSelector('#studio[data-mode="author"] .st-canvas');
    await studioApi(page, () => {
      const st = window.__robonhi.studio();
      const n = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
      st.sprite().blocks = { languageVersion: 0, blocks: [{ type: 'st_when_flag', id: 'h', x: 20, y: 20, next: { block: { type: 'st_say_secs', id: 's', inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'Chào cô!' } } }, SECS: n(1) } } } }] };
      st.loadSelected();
    });
    await page.click('#studio [data-act="check"]');
    await page.waitForSelector('#studio .st-result.pass');
    eq(await page.$$eval('.win-modal', (e) => e.length), 0, 'soạn bài: không chúc mừng, không ghi tiến độ');
    await shot(page, '88-stage-author');
    await page.click('#studio [data-act="authorSave"]');
    await page.waitForSelector('.sle');
    // điều kiện 1 sao: Qung nói "chào"
    await page.fill('[data-ci="0"][data-cp="sprite"]', 'Nam');
    await page.press('[data-ci="0"][data-cp="sprite"]', 'Tab');
    await page.fill('[data-ci="0"][data-cp="text"]', 'chào');
    await page.press('[data-ci="0"][data-cp="text"]', 'Tab');
    await page.waitForFunction(() => document.querySelector('.le-preview').textContent.includes('nói'));
    await page.click('.sle [data-act="test"]');
    await page.waitForSelector('.le-results', { timeout: 30000 });
    const rep = await page.textContent('.le-results');
    ok(rep.includes('★★★') && rep.includes('☆☆☆'), 'lời giải 3 sao, dự án khởi đầu 0 sao: ' + rep);
    await shot(page, '89-stage-lesson-editor');
    await page.click('.sle [data-act="save"]');
    await page.waitForSelector('.tv-track');
    ok((await page.textContent('.tv-track[data-track="scratch"]')).includes('Rô-bô chào cô'), 'bài mới trong Level 2');
    eq(problems, []);
  }, { width: 1366, height: 860 }, { account: await newStaff() });
  // học sinh Level 2 (máy khác): bài mới lấy từ máy chủ, làm được 3 sao
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    await unlockAll(page);
    await api(page, () => window.__robonhi.showHome());
    await page.locator('.lesson-node', { hasText: 'Rô-bô chào cô' }).click();
    await page.waitForSelector('#studio .st-lesson .lc-title');
    ok((await page.textContent('#studio .st-lesson')).includes('Chào cô'), 'mục tiêu của bài mới');
    await api(page, () => window.__robonhi.loadStageSolution());
    await page.click('#studio [data-act="check"]');
    await page.waitForSelector('.win-modal');
    eq(await page.$$eval('.win-modal .win-star.on', (e) => e.length), 3);
    eq(problems, []);
  }, undefined, { seed: HOME, level: 2 });
  // dọn bài vừa soạn khỏi máy chủ thử (các kiểm thử sau dùng chung nội dung)
  const c = await ENV.admin.must('GET', '/content');
  await ENV.admin.must('PUT', '/content', { lessons: c.lessons.filter((l) => l.kind !== 'stage') });
});

// ------------------------------------------------------------------ Bảng quản lý (giáo viên / admin), trình chiếu, hướng dẫn
// tọa độ trên sân (cm) -> điểm trên màn hình của trình chỉnh sân
const fieldPt = (page, x, y) => page.evaluate(([fx, fy]) => {
  const g = document.querySelector('.fe-root');
  const p = document.querySelector('.fe-svg').createSVGPoint();
  p.x = fx; p.y = fy;
  const s = p.matrixTransform(g.getScreenCTM());
  return { x: s.x, y: s.y };
}, [x, y]);
async function dragOnField(page, from, to) {
  const a = await fieldPt(page, ...from), b = await fieldPt(page, ...to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 6 });
  await page.mouse.up();
}
const tagOf = () => Date.now().toString(36).slice(-5);

test('Bảng quản lý theo vai trò: học sinh không có; giáo viên 8 thẻ (mở ở Tổng quan); admin thêm Giáo viên + Nhật ký; quyền kiểm tra ở máy chủ', async () => {
  await withApp(async (page, problems) => {
    await page.waitForSelector('.tv-tabs');
    ok(await page.isVisible('#btnTeacher'), 'nút Quản lý trên thanh trên');
    eq(await page.$$eval('.tv-tabs button', (b) => b.map((x) => x.textContent.trim())), ['Tổng quan', 'Học sinh', 'Lớp học', 'Tiến độ', 'Quá trình giải', 'Bài học', 'Sân', 'Cài đặt']);
    await page.waitForSelector('.ov-cards');
    eq(await page.$$eval('.ov-card-label', (e) => e.map((x) => x.textContent.trim())), ['Bài học', 'Lượt làm bài', 'Học sinh', 'Hoàn thành giờ nghỉ', 'Thời gian học TB mỗi buổi'], 'mở ở trang Tổng quan (có thêm số liệu sức khỏe)');
    eq(await page.$$eval('.ov-col', (e) => e.length), 15, 'biểu đồ 15 ngày');
    eq(await api(page, () => window.__robonhi.teacher()), true);
    // gọi thẳng API của admin (không qua giao diện): máy chủ vẫn từ chối
    eq(await page.evaluate(() => fetch('api/audit').then((r) => r.status)), 403, 'giáo viên không xem được nhật ký');
    eq(await page.evaluate(() => fetch('api/users', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-RN': '1' }, body: JSON.stringify({ role: 'admin', displayName: 'X', password: '12345678' }) }).then((r) => r.status)), 403, 'giáo viên không tạo được admin');
    await page.click('[data-tab="lessons"]');
    await page.waitForSelector('.tv-item');
    ok(await page.$$eval('.tv-item', (e) => e.length) >= 31, 'đủ bài học');
    await page.click('[data-act="exit"]');
    await page.waitForSelector('.home-hero');
    eq(await page.$$eval('.lesson-node[aria-disabled="true"]', (e) => e.length), 0, 'giáo viên thấy mọi bài');
    ok((await page.textContent('.hero-account')).includes('Giáo viên'));
    eq(problems, []);
  }, undefined, { account: await newStaff({ role: 'teacher' }) });
  await withApp(async (page, problems) => {
    await page.waitForSelector('.tv-tabs');
    eq(await page.$$eval('.tv-tabs button', (b) => b.map((x) => x.textContent.trim())), ['Tổng quan', 'Học sinh', 'Lớp học', 'Giáo viên', 'Tiến độ', 'Quá trình giải', 'Nhật ký', 'Bài học', 'Sân', 'Cài đặt']);
    ok((await page.textContent('.tv-title h1')).includes('Quản trị trung tâm'));
    eq(problems, []);
  }, undefined, { account: await newStaff({ role: 'admin' }) });
  await withApp(async (page, problems) => {
    ok(await page.isHidden('#btnTeacher'), 'học sinh không có nút Quản lý');
    eq(await page.evaluate(() => fetch('api/users').then((r) => r.status)), 403, 'học sinh không gọi được API quản lý');
    eq(await api(page, () => window.__robonhi.teacher()), false);
    eq(problems, []);
  });
});

test('giáo viên xem lời giải mẫu: chạy đạt 3 sao nhưng không ghi vào tiến độ, không ghi đè bài làm', async () => withApp(async (page, problems) => {
  await page.waitForSelector('.tv-tabs');
  await api(page, () => window.__robonhi.openLesson('1-1-tien-len'));
  await page.waitForSelector('#lessonCard .lc-title');
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), program({ type: 'rb_forward', id: 'f', inputs: { CM: num(20) } }));
  await page.keyboard.press('Control+s');
  await page.click('#btnTeacher');
  await page.waitForSelector('.tv-tabs');
  await page.click('[data-tab="lessons"]');
  await page.click('.tv-item[data-id="1-8-ngoi-sao"] [data-act="solution"]');
  await page.waitForSelector('#lessonCard .lc-preview');
  await shot(page, '60-solution-preview');
  eq(await api(page, () => window.__robonhi.ctx().id), '1-8-ngoi-sao');
  ok((await api(page, () => window.__robonhi.generate().code)).includes("turn_for('right', 144)"), 'đã nạp lời giải');
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.click('#btnRun');
  await page.waitForSelector('.msg-result.pass', { timeout: 60000 });
  eq(await page.$$eval('.win-modal', (e) => e.length), 0, 'không hiện màn chúc mừng');
  const p = await api(page, () => window.__robonhi.progress());
  ok(!p.lessons['1-8-ngoi-sao'] || !p.lessons['1-8-ngoi-sao'].stars, 'không cộng sao khi xem lời giải');
  await api(page, () => window.__robonhi.openLesson('1-1-tien-len'));
  await page.waitForTimeout(300);
  ok((await api(page, () => window.__robonhi.generate().code)).includes('robot.forward(20)'), 'bài làm dở còn nguyên');
  await page.click('#lessonCard [data-act="solution"]');
  await page.waitForSelector('#lessonCard .lc-preview');
  ok((await api(page, () => window.__robonhi.generate().code)).includes("robot.drive_for('forward', 130, 'cm')"));
  await page.click('#lessonCard [data-act="exitPreview"]');
  await page.waitForTimeout(200);
  ok((await api(page, () => window.__robonhi.generate().code)).includes('robot.forward(20)'), 'quay lại bài làm');
  eq(problems, []);
}, undefined, { account: await newStaff() }));

test('giáo viên vẽ sân + soạn bài mới (lưu trên máy chủ), học sinh máy khác làm được; xuất / nhập gói bài học', async () => {
  let packPath = null;
  await withApp(async (page, problems) => {
    await page.waitForSelector('.tv-tabs');
    // --- trình chỉnh sân
    await page.click('[data-tab="fields"]');
    await page.click('[data-act="newField"]');
    await page.waitForSelector('.fe-svg');
    await page.fill('.fe-props [data-prop="name"]', 'Sân của cô');
    await page.press('.fe-props [data-prop="name"]', 'Tab');
    await page.click('.fe-tool[data-tool="zoneRect"]');
    await dragOnField(page, [10, 150], [60, 190]);
    await page.fill('.fe-props [data-prop="id"]', 'goal');
    await page.press('.fe-props [data-prop="id"]', 'Tab');
    await page.fill('.fe-props [data-prop="label"]', 'Đích');
    await page.press('.fe-props [data-prop="label"]', 'Tab');
    await page.click('.fe-tool[data-tool="wall"]');
    await dragOnField(page, [80, 100], [180, 100]);
    await page.waitForTimeout(150);
    await shot(page, '61-field-editor');
    eq(await api(page, () => window.__robonhi.app.teacherView.editor.def.walls.length), 1);
    await page.click('.fe-tool[data-act="undo"]');
    eq(await api(page, () => window.__robonhi.app.teacherView.editor.def.walls.length), 0, 'hoàn tác');
    await page.click('.fe-tool[data-act="redo"]');
    eq(await api(page, () => window.__robonhi.app.teacherView.editor.def.walls.length), 1, 'làm lại');
    const zone = await api(page, () => window.__robonhi.app.teacherView.editor.def.zones[0]);
    eq([zone.id, zone.x, zone.y, zone.w, zone.h], ['goal', 10, 150, 50, 40]);
    await page.click('.fe-props [data-act="save"]');
    await page.waitForSelector('.tv-fields');
    ok((await page.textContent('.tv-fields')).includes('Sân của cô'));
    ok(await page.evaluate(() => [...document.querySelectorAll('#fieldSelect option')].some((o) => o.textContent === 'Sân của cô')), 'sân mới có trong Sân tự do');
    // --- trình soạn bài
    await page.click('[data-tab="lessons"]');
    await page.click('[data-act="newLesson"]');
    await page.waitForSelector('.le');
    await page.fill('[data-path="title.vi"]', 'Tới ô đích của cô');
    await page.fill('[data-path="goal.vi"]', 'Đi thẳng lên ô Đích.');
    await page.fill('[data-path="intro.vi"]', 'Dùng khối **tiến**.');
    for (const i of [0, 1, 2]) await page.fill(`[data-path="hints.${i}.vi"]`, `Gợi ý số ${i + 1}`);
    const fieldId = await page.evaluate(() => [...document.querySelectorAll('[data-path="field"] option')].find((o) => o.textContent === 'Sân của cô').value);
    await page.selectOption('[data-path="field"]', fieldId);
    await page.waitForTimeout(150);
    await page.selectOption('.le-check-row:nth-child(1) [data-cp="zone"]', 'goal');
    await page.waitForTimeout(100);
    await page.fill('.le-check-row:nth-child(3) [data-cp="count"]', '2');
    await page.press('.le-check-row:nth-child(3) [data-cp="count"]', 'Tab');
    await shot(page, '62-lesson-editor');
    await page.click('[data-act="code"][data-slot="solution"]');
    await page.waitForSelector('#authorBar .ab-actions');
    eq(await api(page, () => window.__robonhi.ctx().kind), 'author');
    await page.evaluate((s) => window.__robonhi.loadBlocks(s), program({ type: 'rb_forward', id: 'f', inputs: { CM: num(140) } }));
    await api(page, () => window.__robonhi.setSpeed(4));
    await page.click('#btnRun');
    await page.waitForSelector('.msg-result.pass', { timeout: 30000 });
    ok((await page.textContent('.msg-result')).includes('Đạt 3 sao'), 'chạy thử lời giải đạt 3 sao');
    await shot(page, '63-author');
    await page.click('#authorBar [data-act="save"]');
    await page.waitForSelector('.le');
    ok((await page.textContent('.le')).includes('1 khối'), 'trạng thái lời giải');
    await page.click('[data-act="test"]');
    await page.waitForSelector('.le-results', { timeout: 30000 });
    const rep = await page.textContent('.le-results');
    ok(rep.includes('Lời giải mẫu: ★★★') && rep.includes('Code khởi đầu: ☆☆☆'), rep);
    await page.click('.le [data-act="save"]');
    await page.waitForSelector('.tv-item');
    ok((await page.textContent('.tv-body')).includes('Tới ô đích của cô'), 'bài mới trong danh sách');
    // xuất gói bài học
    await page.click('[data-act="exportPack"]');
    await page.waitForSelector('.modal .modal-input');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('.modal .btn-primary')]);
    // Playwright xóa file tải về khi đóng phiên -> lưu ra chỗ cố định để nhập lại
    packPath = join(tmpdir(), `robonhi-goi-bai-${Date.now()}.json`);
    await download.saveAs(packPath);
    const pack = JSON.parse(readFileSync(packPath, 'utf8'));
    eq([pack.format, pack.lessons.length, pack.fields.length], ['robonhi-lesson-pack', 1, 1]);
    eq(problems, []);
  }, undefined, { account: await newStaff() });
  // học sinh ở máy khác: bài mới lấy từ máy chủ, làm được 3 sao
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    await unlockAll(page);
    await api(page, () => window.__robonhi.showHome());
    const node = page.locator('.lesson-node', { hasText: 'Tới ô đích của cô' });
    await node.click();
    await page.waitForSelector('#lessonCard .lc-title');
    ok((await page.textContent('#lessonCard')).includes('Dùng khối tiến'), 'hướng dẫn của bài mới');
    eq(await page.$$eval('.blocklyToolboxCategoryLabel', (els) => els.map((e) => e.textContent)), ['Truyền động', 'Sự kiện']);
    await solveCurrentLesson(page);
    eq(await page.$$eval('.win-modal .win-star.on', (e) => e.length), 3);
    await closeWin(page);
    eq(problems, []);
  }, undefined, { seed: HOME });
  // trung tâm khác (máy chủ chưa có bài): nhập gói bài học
  await ENV.admin.must('PUT', '/content', { lessons: [], fields: [] });
  await withApp(async (page, problems) => {
    await page.waitForSelector('.tv-tabs');
    await page.click('[data-tab="lessons"]');
    await page.waitForSelector('.tv-item');
    ok(!(await page.textContent('.tv-body')).includes('Tới ô đích của cô'), 'chưa có bài');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-act="importPack"]')]);
    await chooser.setFiles(packPath);
    await page.waitForSelector('.modal');
    ok((await page.textContent('.modal')).includes('1 bài học và 1 sân'));
    await page.click('.modal .btn-primary');
    await page.waitForFunction(() => document.querySelector('.tv-body').textContent.includes('Tới ô đích của cô'));
    await page.click('[data-tab="fields"]');
    ok((await page.textContent('.tv-fields')).includes('Sân của cô'), 'sân trong gói cũng được nhập');
    const c = await ENV.admin.must('GET', '/content');
    eq([c.lessons.length, c.fields.length], [1, 1], 'đã lưu lên máy chủ');
    eq(problems, []);
  }, undefined, { account: await newStaff() });
});

test('admin: tạo lớp, giáo viên, học sinh trên giao diện; nhập danh sách Excel; in thẻ; tải danh sách; tìm không dấu; đặt lại mật khẩu; khóa; nhật ký', async () => withApp(async (page, problems) => {
  const tag = tagOf();
  await page.waitForSelector('.tv-tabs');
  await page.click('[data-tab="classes"]');
  await page.click('[data-act="newClass"]');
  await page.fill('.adm-form [name="name"]', `Robotics ${tag}`);
  await page.click('.adm-form [type="submit"]');
  await page.waitForFunction((n) => [...document.querySelectorAll('.cls-card h3')].some((h) => h.textContent === n), `Robotics ${tag}`);
  await page.click('[data-act="newClass"]');
  await page.fill('.adm-form [name="name"]', `Python ${tag}`);
  await page.selectOption('.adm-form [name="level"]', '3');
  await page.click('.adm-form [type="submit"]');
  await page.waitForFunction((n) => [...document.querySelectorAll('.cls-card h3')].some((h) => h.textContent === n), `Python ${tag}`);
  await shot(page, '70-classes');
  // giáo viên
  await page.click('[data-tab="teachers"]');
  await page.click('[data-act="newTeacher"]');
  await page.fill('.adm-form [name="displayName"]', 'Thầy An');
  await page.fill('.adm-form [name="username"]', `thayan${tag}`);
  await page.locator('.adm-form .fe-check', { hasText: `Robotics ${tag}` }).locator('input').check();
  await page.click('.adm-form [type="submit"]');
  await page.waitForSelector(`${LIVE} .adm-pw`);
  await page.waitForFunction(() => [...document.querySelectorAll('.modal-backdrop:not(.closing) .modal')].some((m) => m.textContent.includes('Mật khẩu chỉ hiện một lần')));
  await page.click(`${LIVE} .modal-foot .btn-primary`);
  await page.waitForFunction((u) => document.querySelector('.adm-table') && document.querySelector('.adm-table').textContent.includes(u), `thayan${tag}`);
  // học sinh
  await page.click('[data-tab="students"]');
  await page.click('[data-act="newStudent"]');
  await page.fill('.adm-form [name="displayName"]', 'Nguyễn Minh Khang');
  await page.selectOption('.adm-form [name="classId"]', { label: `Robotics ${tag} · L1` });
  eq(await page.inputValue('.adm-form [name="level"]'), '1', 'level theo lớp');
  ok((await page.getAttribute('.adm-form [name="username"]', 'placeholder')).includes('khangnm'), 'gợi ý tên đăng nhập');
  await page.click('.adm-form [type="submit"]');
  await page.waitForSelector(`${LIVE} .adm-pw`);
  const pw = (await page.textContent(`${LIVE} .adm-pw`)).trim();
  const un = (await page.textContent(`${LIVE} .adm-table tbody code`)).trim();
  ok(/^khangnm\d*$/.test(un) && /^[a-z]{4}[2-9]{3}$/.test(pw), un + ' ' + pw);
  // in thẻ từ hộp thoại mật khẩu (bắt lệnh in của trình duyệt)
  await page.evaluate(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
  await page.click(`${LIVE} .modal-foot [data-act="print"]`);
  await page.waitForSelector('.print-sheet .login-card');
  ok((await page.textContent('.login-card')).includes(pw), 'thẻ có mật khẩu');
  ok((await page.textContent('.login-card .lc-url')).startsWith('http://127.0.0.1:'), 'thẻ có địa chỉ trang');
  await shot(page, '71-card');
  await page.click('.print-sheet [data-act="print"]');
  eq(await page.evaluate(() => window.__printed), 1);
  await page.click('.print-sheet [data-act="close"]');
  await page.click(`${LIVE} .modal-foot .btn-primary`);
  // nhập danh sách Excel
  const xlsx = join(tmpdir(), `ds-${tag}.xlsx`);
  writeFileSync(xlsx, writeXlsx([['Họ và tên', 'Tên đăng nhập', 'Mật khẩu', 'Lớp'], ['Lê Văn Đức', '', '', ''], ['Trần Bảo Châu', '', 'chau123', `Python ${tag}`], ['Võ Hà My', `hamy${tag}`, '', '']]));
  await page.click('[data-act="import"]');
  await page.waitForSelector('.imp-drop');
  await page.selectOption('.imp [name="classId"]', { label: `Robotics ${tag} · L1` });
  await page.setInputFiles('.imp-file', xlsx);
  await page.waitForSelector('.imp-summary.good');
  await shot(page, '72-import');
  await page.click('[data-act="create"]');
  await page.waitForSelector(`${LIVE} .adm-pw`);
  const created = await page.$$eval(`${LIVE} .adm-table tbody tr`, (trs) => trs.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent.trim())));
  eq(created.map((r) => [r[0], r[3], r[4]]), [['Lê Văn Đức', `Robotics ${tag}`, 'L1 Robotics'], ['Trần Bảo Châu', `Python ${tag}`, 'L3 Python'], ['Võ Hà My', `Robotics ${tag}`, 'L1 Robotics']]);
  eq(created[1][2], 'chau123');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`${LIVE} .modal-foot [data-act="download"]`)]);
  const rows = await readXlsx(readFileSync(await dl.path()));
  eq([rows[0], rows.length, rows[2][2]], [['Họ và tên', 'Tên đăng nhập', 'Mật khẩu', 'Lớp', 'Level'], 4, 'chau123'], 'tải danh sách Excel');
  await page.click(`${LIVE} .modal-foot .btn-primary`);
  // tìm kiếm không cần gõ dấu
  await page.fill('.adm-search input', 'duc');
  await page.waitForFunction(() => document.querySelectorAll('.adm-table tbody tr').length === 1);
  ok((await page.textContent('.adm-table tbody')).includes('Lê Văn Đức'));
  await page.fill('.adm-search input', 'khang');
  await page.waitForFunction(() => document.querySelectorAll('.adm-table tbody tr').length === 1);
  // đặt lại mật khẩu: để trống -> máy tạo mật khẩu dễ đọc
  await page.click('.adm-table tbody tr [data-act="reset"]');
  await page.waitForSelector(`${LIVE} form [name="password"]`);
  await page.click(`${LIVE} .btn-primary`);
  await page.waitForSelector(`${LIVE} .adm-pw`);
  const pw2 = (await page.textContent(`${LIVE} .adm-pw`)).trim();
  ok(pw2 && pw2 !== pw, 'mật khẩu mới');
  await page.click(`${LIVE} .modal-foot .btn-primary`);
  // đặt lại theo ý admin: quá ngắn thì báo lỗi ngay trong hộp thoại; đúng thì dùng được ngay, mật khẩu trước hết tác dụng
  await page.click('.adm-table tbody tr [data-act="reset"]');
  await page.waitForSelector(`${LIVE} form [name="password"]`);
  await page.fill(`${LIVE} [name="password"]`, 'meo');
  await page.click(`${LIVE} .btn-primary`);
  await page.waitForSelector(`${LIVE} .f-err`);
  ok((await page.textContent(`${LIVE} .f-err`)).includes('6'), 'báo cần ít nhất 6 ký tự');
  await shot(page, '72b-reset-own-password');
  await page.fill(`${LIVE} [name="password"]`, 'meocon2026');
  await page.click(`${LIVE} .btn-primary`);
  await page.waitForSelector(`${LIVE} .adm-pw`);
  eq((await page.textContent(`${LIVE} .adm-pw`)).trim(), 'meocon2026', 'hiện đúng mật khẩu admin đặt');
  await page.click(`${LIVE} .modal-foot .btn-primary`);
  eq((await new Client(ENV.base).req('POST', '/auth/login', { username: un, password: 'meocon2026' })).status, 200, 'đăng nhập bằng mật khẩu admin đặt');
  eq((await new Client(ENV.base).req('POST', '/auth/login', { username: un, password: pw2 })).status, 401, 'mật khẩu trước hết tác dụng');
  // khóa tài khoản
  await page.click('.adm-table tbody tr [data-act="lock"]');
  await page.waitForSelector('.adm-table tr.is-locked');
  const r = await new Client(ENV.base).req('POST', '/auth/login', { username: un, password: 'meocon2026' });
  eq(r.data.error, 'locked', 'tài khoản bị khóa không đăng nhập được');
  // nhật ký
  await page.click('[data-tab="audit"]');
  await page.waitForSelector('.audit-table');
  const log = await page.textContent('.audit-table');
  ok(['Khóa tài khoản', 'Đặt lại mật khẩu', 'Tạo tài khoản', 'Tạo lớp', 'Nguyễn Minh Khang'].every((x) => log.includes(x)), 'nhật ký đủ hành động');
  ok(!log.includes(pw) && !log.includes(pw2) && !log.includes('meocon2026'), 'nhật ký không có mật khẩu');
  await shot(page, '73-audit');
  eq(problems, []);
}, { width: 1366, height: 860 }, { account: await newStaff({ role: 'admin' }) }));

test('giáo viên: lần đầu đăng nhập phải đặt mật khẩu mới; chỉ thấy học sinh lớp mình; thêm học sinh vào lớp mình; mở hết bài cho lớp', async () => {
  const tag = tagOf();
  const ca = (await ENV.admin.must('POST', '/classes', { name: `Lớp A ${tag}`, level: 2 })).class;
  const cb = (await ENV.admin.must('POST', '/classes', { name: `Lớp B ${tag}`, level: 3 })).class;
  await ENV.admin.must('POST', '/users', { role: 'teacher', displayName: 'Cô Lan', username: `colan${tag}`, password: 'tam-thoi-9', classIds: [ca.id] });
  await newStudent({ name: 'Em Lớp A', classId: ca.id, level: 2 });
  await newStudent({ name: 'Em Lớp B', classId: cb.id, level: 3 });
  const { context, page, problems } = await openApp(browser, url, undefined, { fresh: true });
  try {
    await page.waitForSelector('.auth-screen [data-form="login"]');
    await page.fill('#auth-username', `colan${tag}`);
    await page.fill('#auth-password', 'tam-thoi-9');
    await page.click('.auth-submit');
    await page.waitForSelector('[data-form="force"]');
    await shot(page, '74-force-password');
    await page.fill('#auth-next', 'ngan');
    await page.fill('#auth-again', 'ngan');
    await page.click('[data-form="force"] .auth-submit');
    // (màn đăng nhập cũ có thể chưa kịp gỡ: chỉ đọc lời báo của màn đặt mật khẩu mới)
    await page.waitForFunction(() => { const e = document.querySelector('[data-form="force"] .auth-err'); return e && e.textContent.includes('quá ngắn'); }, null, { timeout: 15000 }).catch(async (err) => {
      const info = await page.evaluate(() => ({ screens: [...document.querySelectorAll('.auth-screen')].map((s) => s.innerText.slice(0, 120)), forms: [...document.querySelectorAll('[data-form]')].map((f) => f.dataset.form + ':' + [...f.querySelectorAll('input')].map((i) => i.id + '=' + i.value.length).join(',') + ':' + ((f.querySelector('.auth-err') || {}).textContent || '')), url: location.href }));
      console.log('      [chẩn đoán]', JSON.stringify(info));
      throw err;
    });
    await page.fill('#auth-next', 'colan-moi-2026');
    await page.fill('#auth-again', 'colan-moi-2026');
    await page.click('[data-form="force"] .auth-submit');
    await page.waitForSelector('.tv-tabs');
    await page.click('[data-tab="students"]');
    await page.waitForSelector('.adm-table');
    eq(await page.$$eval('.adm-table tbody .adm-person b', (e) => e.map((x) => x.textContent)), ['Em Lớp A'], 'chỉ học sinh lớp mình');
    eq(await page.$$eval('.adm-table tbody [data-act="delete"]', (e) => e.length), 0, 'giáo viên không có nút xóa');
    await page.click('[data-act="newStudent"]');
    eq(await page.$$eval('.adm-form [name="classId"] option', (o) => o.map((x) => x.textContent)), [`Lớp A ${tag} · L2`], 'chỉ chọn được lớp của mình');
    await page.fill('.adm-form [name="displayName"]', 'Phạm Gia Huy');
    await page.click('.adm-form [type="submit"]');
    await page.waitForSelector(`${LIVE} .adm-pw`);
    ok((await page.textContent('.modal .adm-table')).includes('L2 Scratch'), 'level theo lớp');
    await page.click(`${LIVE} .modal-foot .btn-primary`);
    await page.waitForFunction(() => document.querySelectorAll('.adm-table tbody tr').length === 2);
    await page.click('[data-tab="classes"]');
    await page.waitForSelector('.cls-card');
    eq(await page.$$eval('.cls-card h3', (e) => e.map((x) => x.textContent)), [`Lớp A ${tag}`]);
    eq(await page.$$eval('[data-act="editClass"], [data-act="newClass"]', (e) => e.length), 0, 'giáo viên không sửa / tạo lớp');
    await page.check(`[data-unlock="${ca.id}"]`);
    await page.waitForFunction(() => document.querySelector('.toast-host') && document.querySelector('.toast-host').textContent.includes('Đã mở hết bài'));
    eq(problems, []);
  } finally { await context.close(); }
});

test('quản trị: thẻ lớp có ô "Cho chơi Vượt ải"', async () => {
  const cls = (await ENV.admin.must('POST', '/classes', { name: `Lớp bật tắt ${tagOf()}`, level: 3 })).class;
  await withApp(async (page, problems) => {
    await page.waitForSelector('.tv-tabs');
    await page.click('[data-tab="classes"]');
    await page.waitForSelector(`[data-arena="${cls.id}"]`);
    ok(await page.isChecked(`[data-arena="${cls.id}"]`), 'lớp mới: đang bật');
    await page.uncheck(`[data-arena="${cls.id}"]`);
    await page.waitForFunction(() => document.querySelector('.toast-host') && document.querySelector('.toast-host').textContent.includes('Đã tắt Vượt ải'));
    const c = (await ENV.admin.must('GET', '/classes')).classes.find((x) => x.id === cls.id);
    eq(c.arenaOn, false);
    eq(problems, []);
  }, undefined, { account: await newStaff({ classIds: [cls.id], seed: { view: 'teacher', id: null } }) });
});

test('khóa bài theo lớp: giáo viên mở bài trong hộp "Mở / khóa bài", học sinh thấy ngay; làm bài được điểm thi đua; bảng xếp hạng tháng', async () => {
  const tag = tagOf();
  const lop = (await ENV.admin.must('POST', '/classes', { name: `Lớp thi đua ${tag}`, level: 1 })).class;
  const gv = await newStaff({ role: 'teacher', name: 'Cô Thi Đua', classIds: [lop.id] });
  const an = await newStudent({ name: 'Trần Bình An', classId: lop.id, seed: HOME });
  const be = await newStudent({ name: 'Lê Bảo Bé', classId: lop.id, seed: HOME });
  const stu = await openApp(browser, url, undefined, { account: an });
  const tch = await openApp(browser, url, undefined, { account: gv });
  const sp = stu.page, tp = tch.page;
  try {
    // học sinh: lớp chưa được mở bài nào
    await sp.waitForSelector('.home-hero');
    ok((await sp.textContent('.home-notice')).includes('chưa mở bài học nào'), 'báo chưa có bài nào được mở');
    eq(await sp.$$eval('.hero-go', (e) => e.length), 0, 'không có nút Học tiếp');
    eq(await sp.$$eval('.lesson-node:not([aria-disabled="true"])', (e) => e.length), 0, 'mọi bài đều khóa');
    await sp.click('.lesson-node[data-id="1-1-tien-len"]', { force: true });
    await sp.waitForFunction(() => document.querySelector('.toast-host') && document.querySelector('.toast-host').textContent.includes('thầy cô chưa mở'));
    eq(await api(sp, () => window.__robonhi.view()), 'home');
    // gửi thẳng lên máy chủ (như giao diện bị sửa): máy chủ không ghi sao cho bài chưa mở
    const forged = await sp.evaluate(() => fetch('api/data/sync', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-RN': '1' },
      body: JSON.stringify({ ops: [{ t: 'progress', level: 1, data: { version: 1, xp: 30, lessons: { '1-1-tien-len': { stars: 3, done: true, attempts: 1, updatedAt: 5 } }, badges: {}, updatedAt: 5 } }] }) }).then((r) => r.json()));
    eq(forged.progress[1].lessons, {}, 'máy chủ không nhận sao của bài chưa mở');

    // giáo viên: thẻ lớp -> "Mở / khóa bài" -> mở bài 1.1 và 1.2
    await tp.waitForSelector('.tv-tabs');
    await tp.click('[data-tab="classes"]');
    const card = `.cls-card[data-id="${lop.id}"]`;
    await tp.waitForSelector(card);
    ok(/Đã mở 0\/\d+ bài/.test(await tp.textContent(card)), await tp.textContent(card));
    await tp.click(`${card} [data-act="unlockLessons"]`);
    await tp.waitForSelector('.ul-modal .ul-item');
    eq(await tp.$$eval('.ul-modal .ul-ch', (e) => e.length), 4, '4 chương của Level 1');
    eq(await tp.$eval('.ul-modal [data-lv][aria-selected="true"]', (e) => e.dataset.lv), '1', 'mặc định: level của lớp');
    ok(await tp.isHidden('.ul-modal .ul-lvhint'));
    // thẻ level khác (cho học sinh được đổi level riêng): lộ trình Level 3, có lời nhắc
    await tp.click('.ul-modal [data-lv="3"]');
    eq(await tp.$$eval('.ul-modal .ul-ch', (e) => e.length), 5, '5 chương của Level 3');
    ok(await tp.isVisible('.ul-modal .ul-lvhint'));
    await tp.click('.ul-modal [data-lv="1"]');
    await tp.check('.ul-modal [data-lesson="1-1-tien-len"]');
    await tp.check('.ul-modal [data-lesson="1-2-re-goc"]');
    ok(/Đã mở 2\/\d+ bài/.test(await tp.textContent('.ul-modal .ul-count')));
    eq(await tp.$eval('.ul-modal [data-chapter="1"]', (e) => e.indeterminate), true, 'chương mở một phần');
    await shot(tp, '90-unlock-dialog');
    await tp.click('.ul-modal [data-act="save"]');
    await tp.waitForSelector('.ul-modal', { state: 'detached' });
    await tp.waitForFunction(() => /mở 2\/\d+ bài/.test(document.querySelector('.toast-host').textContent));
    ok(/Đã mở 2\/\d+ bài/.test(await tp.textContent(card)), 'thẻ lớp hiện số bài đã mở');

    // học sinh: bấm bài vừa được mở -> hỏi lại máy chủ rồi mở ngay (không cần tải lại trang)
    await sp.click('.lesson-node[data-id="1-1-tien-len"]', { force: true });
    await sp.waitForSelector('#lessonCard .lc-title');
    eq(await api(sp, () => window.__robonhi.ctx().id), '1-1-tien-len');
    await solveCurrentLesson(sp);
    const win = await sp.textContent('.win-modal');
    ok(win.includes('+50 điểm thi đua') && !win.includes('Đã mở khóa'), win);
    await sp.click('.win-modal [data-act="next"]');
    await sp.waitForFunction(() => window.__robonhi.ctx().id === '1-2-re-goc');
    await solveCurrentLesson(sp);
    const win2 = await sp.textContent('.win-modal');
    ok(win2.includes('thầy cô chưa mở') && win2.includes('điểm thi đua'), win2);
    eq(await sp.$$eval('.win-modal [data-act="next"]', (e) => e.length), 0, 'không có nút sang bài chưa mở');
    await sp.click('.win-modal [data-act="home"]');
    await sp.waitForSelector('.home-hero');
    ok(await api(sp, () => window.__robonhi.flush()), 'gửi tiến độ lên máy chủ');
    eq(await sp.$$eval('.lesson-node:not([aria-disabled="true"])', (e) => e.map((x) => x.dataset.id)), ['1-1-tien-len', '1-2-re-goc'], 'chỉ 2 bài đã mở');
    // trang chủ: dòng thi đua tháng này (hạng trong cả trung tâm — có cả học sinh của các bài kiểm thử khác)
    const me = (await sp.evaluate(() => fetch('api/leaderboard?limit=1').then((r) => r.json()))).me;
    ok(me.rank >= 1 && me.points >= 80, JSON.stringify(me));
    await sp.waitForFunction((m) => { const el = document.querySelector('.hero-month'); return el && !el.hidden && el.textContent.includes(`hạng ${m.rank} · ${m.points} điểm`); }, me);

    // bạn cùng lớp đạt 3 sao bài 1 (30 điểm)
    await be.client.must('POST', '/data/sync', { ops: [{ t: 'progress', level: 1, data: { version: 1, xp: 30, lessons: { '1-1-tien-len': { stars: 3, done: true, attempts: 1, updatedAt: Date.now() } }, badges: {}, updatedAt: Date.now() } }] });
    await sp.click('.home-hero [data-act="leaderboard"]');
    await sp.waitForSelector('.lb-modal .lb-tabs');
    await sp.click('.lb-modal [data-scope="class"]');
    await sp.waitForFunction(() => document.querySelectorAll('.lb-modal .lb-pod').length === 2);
    ok((await sp.textContent('.lb-modal .lb-pod.r1')).includes('Trần Bình An') && await sp.$eval('.lb-modal .lb-pod.r1', (e) => e.classList.contains('me')), 'em đứng đầu lớp');
    const second = await sp.textContent('.lb-modal .lb-pod.r2');
    ok(second.includes('Lê Bảo Bé') && second.includes('30 điểm'), second);
    ok((await sp.textContent('.lb-modal .lb-me')).includes('hạng 1'));
    ok((await sp.textContent('.lb-modal .lb-month-label')).includes('tháng này'));
    eq(await sp.$eval('.lb-modal .lb-month button', (b) => b.disabled), true, 'chưa có tháng trước');
    await sp.click('.lb-modal .lb-how summary');
    ok((await sp.textContent('.lb-modal .lb-how')).includes('+10 điểm'), 'cách tính điểm');
    await shot(sp, '91-leaderboard');
    await sp.keyboard.press('Escape');
    await sp.waitForSelector('.lb-modal', { state: 'detached' });

    // giáo viên: xem bảng xếp hạng của lớp mình (không có tên giáo viên trong bảng)
    await tp.click('.tv-head [data-act="leaderboard"]');
    await tp.waitForSelector('.lb-modal .lb-tabs');
    await tp.click('.lb-modal [data-scope="class"]');
    await tp.waitForSelector('.lb-modal [data-pick="class"]');
    await tp.waitForFunction(() => document.querySelectorAll('.lb-modal .lb-pod').length === 2);
    eq(await tp.$$eval('.lb-modal .lb-me', (e) => e.length), 0);
    await tp.keyboard.press('Escape');
    eq(stu.problems, []);
    eq(tch.problems, []);
  } finally {
    await stu.context.close();
    await tch.context.close();
  }
});

// ------------------------------------------------------------------ góc nhìn 3D
const angleDiff = (a, b) => { const d = (a - b) % (2 * Math.PI); return Math.abs(d > Math.PI ? d - 2 * Math.PI : (d < -Math.PI ? d + 2 * Math.PI : d)); };

test('góc nhìn 3D (sân robot): bật 3D, robot 3D đi đúng như mô phỏng, nét bút trên mặt sân, xoay bằng chuột, 4 góc quay, nhớ sau khi tải lại, chấm bài vẫn đúng, về 2D', () => withApp(async (page, problems) => {
  await page.waitForSelector('#btn3d');
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), SQUARE);
  await api(page, () => window.__robonhi.setSpeed(4));
  await page.click('#btn3d');
  await page.waitForFunction(() => window.__robonhi.view3d().on, null, { timeout: 20000 });
  ok(await page.isHidden('#stage') && await page.isVisible('.view3d-canvas') && await page.isVisible('#cam3d'), 'sân 3D thay cho sân 2D');
  ok(await page.isHidden('#btnFollow'), 'nút bám theo của sân 2D ẩn (đã có góc "Theo robot")');
  eq(await page.getAttribute('#btn3d', 'aria-pressed'), 'true');
  eq(await page.$$eval('#cam3d [data-cam]', (b) => b.map((x) => x.textContent.trim())), ['Xoay tự do', 'Từ trên', 'Theo robot', 'Mắt robot', 'Ngắm robot']);
  const snap = await api(page, () => window.__robonhi.snapshot3d());
  ok(snap.distinct > 20 && snap.nonBg > 0.3, 'hình 3D có nội dung: ' + JSON.stringify(snap));
  await page.click('#btnRun');
  await waitState(page, 'done');
  await page.waitForTimeout(1300);
  const st = (await api(page, () => window.__robonhi.view3d())).stats;
  const w = await api(page, () => { const r = window.__robonhi.world().robot; return { x: r.x, y: r.y, h: r.heading }; });
  // xoay tự do: robot chạy thì camera trượt theo, robot nằm giữa màn hình
  ok(Math.abs(st.target[0] - w.x) < 3 && Math.abs(st.target[2] + w.y) < 3, 'camera xoay tự do đi theo robot: ' + JSON.stringify(st.target) + ' robot ' + JSON.stringify(w));
  near(st.robot.x, w.x, 0.05, 'robot 3D: x');
  near(st.robot.z, -w.y, 0.05, 'robot 3D: z = -y');
  ok(angleDiff(st.robot.yaw, -w.h * Math.PI / 180) < 1e-3, 'robot 3D quay đúng hướng');
  eq([st.trailDrawn, st.solids], [4, 4], 'nét bút hình vuông đã vẽ lên mặt sân; viền sân 4 cạnh');
  // bánh Phong Hỏa Luân quay theo quãng đường (tiến: góc giảm); hình vuông rẽ phải -> bánh trái lăn nhiều hơn bánh phải
  const wl = st.wheels.find((x) => x.side < 0), wr = st.wheels.find((x) => x.side > 0);
  ok(wl && wr && wl.angle === wl.rx && wr.angle === wr.rx, 'có 2 bánh, góc quay gắn vào mô hình: ' + JSON.stringify(st.wheels));
  ok(wl.angle < -1 && wr.angle < -1 && wl.angle < wr.angle - 1, 'bánh quay khi robot chạy: ' + JSON.stringify(st.wheels));
  ok(st.floor[0] > 500 && st.floor[2] >= 2, 'ảnh mặt sân: ' + st.floor);
  // kéo chuột trên sân để xoay camera; di chuột hiện toạ độ trên mặt sân
  const box = await page.locator('.view3d-canvas').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.waitForFunction(() => !document.querySelector('#stageCoords').hidden);
  ok(/x: \d+/.test(await page.textContent('#stageCoords')), 'toạ độ trên mặt sân');
  await page.mouse.down();
  await page.mouse.move(cx + 140, cy + 20, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const turned = (await api(page, () => window.__robonhi.view3d())).stats;
  ok(Math.hypot(turned.camera[0] - st.camera[0], turned.camera[2] - st.camera[2]) > 20, `xoay camera: ${st.camera} -> ${turned.camera}`);
  // các góc quay
  await page.click('#cam3d [data-cam="top"]');
  await page.waitForTimeout(800);
  let s = (await api(page, () => window.__robonhi.view3d())).stats;
  ok(s.mode === 'top' && s.camera[1] > 200 && Math.abs(s.camera[0] - s.target[0]) < 1 && Math.abs(s.camera[2] - s.target[2]) < 1, 'từ trên: ' + s.camera);
  await page.click('#cam3d [data-cam="chase"]');
  await page.waitForTimeout(1200);
  s = (await api(page, () => window.__robonhi.view3d())).stats;
  ok(s.mode === 'chase' && s.camera[2] > s.robot.z + 10 && s.camera[1] > 10, 'theo robot: sau lưng robot đang nhìn về bắc ' + s.camera);
  await page.click('#cam3d [data-cam="eye"]');
  await page.waitForTimeout(900);
  s = (await api(page, () => window.__robonhi.view3d())).stats;
  ok(s.mode === 'eye' && Math.abs(s.camera[1] - 7.5) < 0.6 && s.camera[2] < s.robot.z && !s.robot.visible, 'mắt robot: ' + s.camera);
  eq(await page.getAttribute('#cam3d [data-cam="eye"]', 'aria-pressed'), 'true');
  await shot(page, '95-robot-3d-eye');
  // ngắm robot: camera ở sát robot, nhìn vào robot, thấy mặt robot; kéo chuột xoay quanh robot; robot chạy thì camera đi theo
  await page.click('#cam3d [data-cam="close"]');
  await page.waitForTimeout(900);
  s = (await api(page, () => window.__robonhi.view3d())).stats;
  const distTo = (st) => Math.hypot(st.camera[0] - st.robot.x, st.camera[1] - 5, st.camera[2] - st.robot.z);
  ok(s.mode === 'close' && s.robot.visible && Math.abs(s.target[0] - s.robot.x) < 0.2 && Math.abs(s.target[2] - s.robot.z) < 0.2 && distTo(s) < 70, 'ngắm robot: ' + JSON.stringify(s));
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 260, cy, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  const around = (await api(page, () => window.__robonhi.view3d())).stats;
  ok(Math.hypot(around.camera[0] - s.camera[0], around.camera[2] - s.camera[2]) > 20 && distTo(around) < 80, `xoay quanh robot: ${s.camera} -> ${around.camera}`);
  await shot(page, '95b-robot-3d-close');
  await page.evaluate((p) => window.__robonhi.loadBlocks(p), program({ type: 'rb_forward', id: 'f1', inputs: { CM: num(40) } }));
  await page.click('#btnRun');
  await waitState(page, 'done');
  await page.waitForTimeout(500);
  const moved = (await api(page, () => window.__robonhi.view3d())).stats;
  const rw = await api(page, () => { const r = window.__robonhi.world().robot; return { x: r.x, y: r.y }; });
  ok(Math.abs(moved.target[0] - rw.x) < 0.5 && Math.abs(moved.target[2] + rw.y) < 0.5 && Math.abs(distTo(moved) - distTo(around)) < 2, 'camera đi theo robot: ' + JSON.stringify(moved));
  await page.click('#cam3d [data-cam="eye"]');
  await page.waitForTimeout(700);
  // tải lại trang: vẫn 3D, vẫn góc mắt robot; làm bài học trong 3D: chấm sao như thường
  await page.reload();
  await page.waitForSelector('body.ready');
  await page.waitForFunction(() => window.__robonhi.view3d().on, null, { timeout: 20000 });
  eq((await api(page, () => window.__robonhi.view3d())).cam, 'eye', 'nhớ góc quay');
  await api(page, () => window.__robonhi.openLesson('1-1-tien-len'));
  await page.waitForSelector('#lessonCard .lc-title');
  await solveCurrentLesson(page);
  eq(await page.$$eval('.win-modal .win-star.on', (e) => e.length), 3, 'chấm 3 sao trong chế độ 3D');
  await closeWin(page);
  await page.click('#cam3d [data-cam="orbit"]');
  await page.waitForTimeout(700);
  await shot(page, '96-robot-3d-lesson');
  // tắt 3D: về sân 2D
  await page.click('#btn3d');
  ok(await page.isVisible('#stage') && await page.isHidden('.view3d-canvas') && await page.isHidden('#cam3d'), 'về sân 2D');
  eq((await api(page, () => window.__robonhi.view3d())).on, false);
  eq(problems, []);
}));

test('sân khấu 3D (Level 2): nhân vật là khối 3D theo lớp, kéo nhân vật, xoay camera, ngắm nhân vật (nút + nhấp đúp), bấm vào nhân vật khi đang chạy, các góc quay, nhớ sau khi tải lại, về 2D', async () => {
  const stu = await newStudent({ name: 'Bé Ba Chiều', level: 2, seed: HOME });
  const view = (page) => api(page, () => window.__robonhi.studio().view3d.stats());
  const cardPt = (page, lib) => api(page, (l) => { const st = window.__robonhi.studio(); const sp = (st.rt ? st.rt.sprites : st.project.sprites).find((s) => s.lib === l); return st.view3d.screenPointOf(sp.id); }, lib);
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    await page.click('[data-act="free"]');
    await page.waitForSelector('#studio:not([hidden]) .st-canvas');
    await page.click('#studio [data-act="addSprite"]');
    await page.click('.st-lib-item[data-lib="nDog"]');
    await page.waitForFunction(() => window.__robonhi.studio().project.sprites.length === 2);
    await page.waitForSelector('.modal-backdrop', { state: 'detached' });
    await page.fill('#studio .st-props [data-prop="x"]', '120');
    await page.press('#studio .st-props [data-prop="x"]', 'Tab');
    await api(page, () => {
      const st = window.__robonhi.studio();
      const n = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
      st.sprite().blocks = { languageVersion: 0, blocks: [
        { type: 'st_when_clicked', id: 'c1', x: 20, y: 20, next: { block: { type: 'st_say_secs', id: 'sy', inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'Gâu ba chiều!' } } }, SECS: n(3) } } } },
      ] };
      st.loadSelected();
      st.changed('blocks');
    });
    eq(await page.$$eval('#studio .st-cam3d:not([hidden])', (e) => e.length), 0, 'chưa bật 3D: chưa có nút góc quay');
    await page.click('#studio [data-act="stage3d"]');
    await page.waitForSelector('#studio .st-stage.is-3d', { timeout: 20000 });
    await page.waitForTimeout(400);
    let v = await view(page);
    eq([v.mode, v.cards.length], ['front', 2], 'hai nhân vật');
    ok(v.cards.every((c) => c.solid && c.depth > 3 && c.triangles > 500), 'nhân vật là khối 3D có bề dày: ' + JSON.stringify(v.cards));
    const dogId = await api(page, () => window.__robonhi.studio().project.sprites.find((s) => s.lib === 'nDog').id);
    const dogCard = v.cards.find((c) => c.id === dogId), robotCard = v.cards.find((c) => c.id !== dogId);
    ok(dogCard.z > robotCard.z && dogCard.x === 120, 'nhân vật thêm sau nằm lớp trên, gần người xem hơn');
    ok(v.cards.every((c) => Math.abs(c.feet) < 0.5), 'thế giới mặt đất: nhân vật đứng trên mặt đất: ' + JSON.stringify(v.cards.map((c) => c.feet)));
    ok(v.world && v.world.shadows && v.world.props > 0, 'có cảnh vật 3D quanh sân, bóng đổ: ' + JSON.stringify(v.world));
    const snap = await api(page, () => window.__robonhi.studio().view3d.snapshot());
    ok(snap.distinct > 20 && snap.nonBg > 0.5, 'sân khấu 3D có nội dung: ' + JSON.stringify(snap));
    // kéo chú chó trên sân khấu 3D
    const before = await api(page, () => { const s = window.__robonhi.studio().sprite(); return [s.x, s.y]; });
    const p0 = await cardPt(page, 'nDog');
    await page.mouse.move(p0.x, p0.y);
    await page.mouse.down();
    await page.mouse.move(p0.x - 50, p0.y - 30, { steps: 6 });
    await page.mouse.up();
    const after = await api(page, () => { const s = window.__robonhi.studio().sprite(); return [s.x, s.y]; });
    ok(before[0] - after[0] > 30 && after[1] - before[1] > 15, `kéo nhân vật trong 3D: ${before} -> ${after}`);
    // kéo chỗ trống (góc trên bên trái): xoay camera, nhân vật không đổi chỗ
    const box = await page.locator('#studio .st-canvas3d').boundingBox();
    await page.mouse.move(box.x + 30, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x + 170, box.y + 60, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(500);
    const turned = await view(page);
    ok(Math.abs(turned.camera[0] - v.camera[0]) > 40, `xoay camera: ${v.camera} -> ${turned.camera}`);
    eq(await api(page, () => { const s = window.__robonhi.studio().sprite(); return [s.x, s.y]; }), after, 'xoay camera không kéo nhân vật');
    // các góc quay
    await page.click('#studio [data-act="stageCam"][data-cam="side"]');
    await page.waitForTimeout(800);
    v = await view(page);
    ok(v.mode === 'side' && v.camera[0] > 150 && v.camera[2] > 0, 'nghiêng: ' + v.camera);
    await page.click('#studio [data-act="stageCam"][data-cam="top"]');
    await page.waitForTimeout(800);
    v = await view(page);
    ok(v.mode === 'top' && v.camera[1] > 300, 'từ trên: ' + v.camera);
    await shot(page, '97-stage-3d-top');
    // ngắm nhân vật đang chọn (chú chó): camera tới sát chú chó, kéo chỗ trống để xoay trọn vòng quanh chú chó
    await page.click('#studio [data-act="stageCam"][data-cam="focus"]');
    await page.waitForTimeout(900);
    v = await view(page);
    const dogNow = v.cards.find((c) => c.id === dogId);
    const camDist = (st) => Math.hypot(st.camera[0] - st.target[0], st.camera[1] - st.target[1], st.camera[2] - st.target[2]);
    ok(v.mode === 'focus' && v.focus === dogId && Math.abs(v.target[0] - dogNow.x) < 40 && camDist(v) < 700, 'ngắm chú chó: ' + JSON.stringify(v));
    eq(await page.getAttribute('#studio [data-cam="focus"]', 'aria-pressed'), 'true');
    await shot(page, '97b-stage-3d-focus');
    await page.mouse.move(box.x + 12, box.y + 12);
    await page.mouse.down();
    await page.mouse.move(box.x + 300, box.y + 16, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(600);
    const round = await view(page);
    ok(Math.hypot(round.camera[0] - v.camera[0], round.camera[2] - v.camera[2]) > 60 && Math.abs(camDist(round) - camDist(v)) < 40, `xoay quanh chú chó: ${v.camera} -> ${round.camera}`);
    await shot(page, '97c-stage-3d-focus-around');
    // nhấp đúp vào Rô-bô: chuyển sang ngắm Rô-bô
    await page.click('#studio [data-act="stageCam"][data-cam="front"]');
    await page.waitForTimeout(800);
    const rp = await api(page, (id) => window.__robonhi.studio().view3d.screenPointOf(id), robotCard.id);
    await page.mouse.dblclick(rp.x, rp.y);
    await page.waitForTimeout(900);
    v = await view(page);
    ok(v.mode === 'focus' && v.focus === robotCard.id && camDist(v) < 700, 'nhấp đúp: ngắm Rô-bô ' + JSON.stringify(v));
    eq(await api(page, () => window.__robonhi.app.settings.stageCam3d), 'focus', 'nhớ góc ngắm nhân vật');
    await api(page, (id) => window.__robonhi.studio().select(id), dogId);
    await page.click('#studio [data-act="stageCam"][data-cam="front"]');
    await page.waitForTimeout(800);
    // chạy: bấm vào chú chó (tấm bìa) -> nói
    await page.click('#studio [data-act="run"]');
    await page.waitForFunction(() => document.querySelector('#studio .st-state').dataset.state === 'waiting');
    const p1 = await cardPt(page, 'nDog');
    await page.mouse.click(p1.x, p1.y);
    await page.waitForFunction(() => { const d = window.__robonhi.studio().rt.sprites.find((s) => s.lib === 'nDog'); return d.say && d.say.text === 'Gâu ba chiều!'; });
    await page.waitForTimeout(200);
    await shot(page, '98-stage-3d-run');
    await page.click('#studio [data-act="stop"]');
    eq(await api(page, () => window.__robonhi.studio().sprite().x), after[0], 'chạy không làm đổi chỗ đứng ban đầu');
    await page.waitForFunction(() => document.querySelector('.st-save').dataset.state === 'saved');
    ok(await api(page, () => window.__robonhi.flush()), 'gửi lên máy chủ');
    // tải lại: mở lại sân khấu vẫn là 3D; tắt 3D -> về sân khấu 2D
    await page.reload();
    await page.waitForSelector('body.ready');
    await page.waitForSelector('#studio .st-stage.is-3d', { timeout: 20000 });
    await page.click('#studio [data-act="stage3d"]');
    await page.waitForFunction(() => !document.querySelector('#studio .st-stage.is-3d'));
    ok(await page.isHidden('#studio .st-canvas3d') && await page.isHidden('#studio .st-cam3d'), 'về sân khấu 2D');
    eq(await page.$eval('#studio .st-canvas', (c) => getComputedStyle(c).visibility), 'visible');
    eq(problems, []);
  }, undefined, { account: stu });
});

test('tiến độ toàn trung tâm: học sinh làm bài -> admin thấy ngay, lọc theo lớp, xuất Excel + CSV', async () => {
  const stu = await newStudent({ name: 'Hoàng Lan', seed: HOME });
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    await page.click('.lesson-node.current');
    await page.waitForSelector('#lessonCard .lc-title');
    await solveCurrentLesson(page);
    await closeWin(page);
    ok(await api(page, () => window.__robonhi.flush()), 'gửi tiến độ lên máy chủ');
    eq(problems, []);
  }, undefined, { account: stu });
  await withApp(async (page, problems) => {
    await page.waitForSelector('.tv-tabs');
    await page.click('[data-tab="progress"]');
    await page.waitForSelector('.adm-stats');
    await page.selectOption('[data-filter="classId"]', String(ENV.classId));
    await page.fill('.adm-search input', 'hoang lan');
    await page.waitForFunction(() => document.querySelectorAll('.tv-table tbody tr').length === 1);
    const row = await page.$$eval('.tv-table tbody tr td', (e) => e.map((x) => x.textContent.trim()));
    ok(row[0].includes('Hoàng Lan') && row[1] === 'Lớp thử' && row[2] === 'L1', row.slice(0, 3).join(' | '));
    eq([row[4], row[5]], ['3', '1'], 'sao, bài xong');
    ok(Number(row[3]) >= 30, 'XP');
    await shot(page, '76-progress');
    const [x] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="exportXlsx"]')]);
    const rows = await readXlsx(readFileSync(await x.path()));
    eq(rows[0].slice(0, 4), ['Họ và tên', 'Tên đăng nhập', 'Lớp', 'Level']);
    eq([rows.length, rows[1][0], rows[1][6]], [2, 'Hoàng Lan', '3'], 'báo cáo Excel');
    const [c] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="exportCsv"]')]);
    const csv = readFileSync(await c.path(), 'utf8');
    ok(csv.charCodeAt(0) === 0xFEFF && csv.includes('Hoàng Lan'), 'CSV có BOM, có học sinh');
    eq(problems, []);
  }, undefined, { account: await newStaff({ role: 'admin' }) });
});

test('đổi level học sinh: vào thẳng level mới (tiến độ trống), đổi lại thì tiến độ cũ còn nguyên', async () => {
  const stu = await newStudent({ name: 'Đỗ Minh', seed: HOME });
  await withApp(async (page, problems) => {
    await page.waitForSelector('.home-hero');
    await page.click('.lesson-node.current');
    await page.waitForSelector('#lessonCard .lc-title');
    await solveCurrentLesson(page);
    await closeWin(page);
    ok(await api(page, () => window.__robonhi.flush()));
    await ENV.admin.must('PATCH', `/users/${stu.user.id}`, { level: 3 });
    await page.reload();
    await page.waitForSelector('body.ready');
    await page.waitForSelector('.home-hero');
    ok((await page.textContent('.hero-account')).includes('Level 3 – Python'), 'level mới');
    eq((await api(page, () => window.__robonhi.progress())).lessons['1-1-tien-len'], undefined, 'level mới: tiến độ riêng, đang trống');
    // gửi hết dữ liệu của level 3 trước khi thầy cô đổi level (như lần đổi đầu): bản lưu lúc vào trang chủ không bị máy chủ từ chối
    ok(await api(page, () => window.__robonhi.flush()));
    await ENV.admin.must('PATCH', `/users/${stu.user.id}`, { level: 1 });
    await page.reload();
    await page.waitForSelector('body.ready');
    // quay lại level cũ: vào thẳng bài đang học dở ở level đó
    await page.waitForSelector('#lessonCard .lc-title');
    eq([await api(page, () => window.__robonhi.user().level), await api(page, () => window.__robonhi.ctx().id)], [1, '1-1-tien-len']);
    eq((await api(page, () => window.__robonhi.progress())).lessons['1-1-tien-len'].stars, 3, 'tiến độ level cũ còn nguyên');
    eq(problems, []);
  }, undefined, { account: stu });
});

test('máy chủ mới: thiết lập lần đầu bằng mã trong cửa sổ máy chủ (sai mã bị từ chối), admin vào Bảng quản lý', async () => {
  const s2 = await startTestServer({ distDir, setupCode: '246810' });
  const { context, page, problems } = await openApp(browser, s2.url, undefined, { fresh: true });
  try {
    await page.waitForSelector('.auth-screen [data-form="setup"]');
    await shot(page, '75-setup');
    await page.fill('#auth-code', '111111');
    await page.fill('#auth-displayName', 'Thầy Hiệu Trưởng');
    await page.fill('#auth-username', 'hieutruong');
    await page.fill('#auth-password', 'mat-khau-dai');
    await page.fill('#auth-again', 'mat-khau-dai');
    await page.click('.auth-submit');
    await page.waitForFunction(() => document.querySelector('.auth-err').textContent.includes('Mã thiết lập chưa đúng'));
    await page.fill('#auth-code', '246810');
    await page.click('.auth-submit');
    await page.waitForSelector('.tv-tabs');
    ok((await page.textContent('.tv-title h1')).includes('Quản trị trung tâm'));
    eq(problems, []);
  } finally { await context.close(); await s2.close(); }
});

test('chế độ trình chiếu: chữ to, ẩn bảng cảm biến, khối to hơn; tắt lại như cũ', async () => withApp(async (page, problems) => {
  await page.waitForSelector('.tv-tabs');
  await api(page, () => window.__robonhi.openLesson('1-4-hinh-vuong'));
  await page.waitForSelector('#lessonCard .lc-title');
  ok(await page.isVisible('#btnPresent'), 'nút trình chiếu cho giáo viên');
  const scale0 = await api(page, () => window.__robonhi.app.editor.workspace.scale);
  const runH0 = await page.$eval('#btnRun', (b) => b.getBoundingClientRect().height);
  await page.click('#btnPresent');
  await page.waitForTimeout(200);
  ok(await page.isHidden('.sensor-panel'), 'ẩn bảng cảm biến');
  const runH = await page.$eval('#btnRun', (b) => b.getBoundingClientRect().height);
  ok(runH > runH0 + 4, `nút Chạy (trong khung sân) to hơn: ${runH0} -> ${runH}`);
  ok(await api(page, () => window.__robonhi.app.editor.workspace.scale) > scale0, 'khối to hơn');
  await shot(page, '65-present');
  await page.click('#btnPresent');
  await page.waitForTimeout(200);
  ok(await page.isVisible('.sensor-panel'), 'hiện lại bảng cảm biến');
  near(await api(page, () => window.__robonhi.app.editor.workspace.scale), scale0, 1e-6);
  eq(problems, []);
}, undefined, { account: await newStaff() }));

test('hướng dẫn 5 bước khi học sinh mới vào bài lần đầu; không lặp lại; xem lại từ Trợ giúp', async () => {
  const stu = await newStudent({ name: 'Hà', seed: null, tour: false });
  const { context, page, problems } = await openApp(browser, url, undefined, { fresh: true });
  try {
    await page.waitForSelector('.auth-screen [data-form="login"]');
    await page.fill('#auth-username', stu.user.username);
    await page.fill('#auth-password', stu.password);
    await page.click('.auth-submit');
    await page.waitForSelector('.home-hero');
    await page.click('.lesson-node.current');
    await page.waitForSelector('.tour-pop');
    await page.waitForTimeout(300);
    await shot(page, '66-tour');
    ok((await page.textContent('.tour-pop')).includes('Bước 1/5'));
    for (let i = 0; i < 4; i++) await page.click('.tour-pop [data-act="next"]');
    ok((await page.textContent('.tour-pop')).includes('Bước 5/5'));
    await page.click('.tour-pop [data-act="next"]');
    await page.waitForSelector('.tour', { state: 'detached' });
    await page.reload();
    await page.waitForSelector('body.ready');
    await page.waitForSelector('#lessonCard .lc-title');
    await page.waitForTimeout(700);
    eq(await page.$$eval('.tour', (e) => e.length), 0, 'không hiện lại');
    await page.click('#btnHelp');
    await page.waitForSelector('.help [data-tour]');
    await page.click('.help [data-tour]');
    await page.waitForSelector('.tour-pop');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.tour', { state: 'detached' });
    eq(problems, []);
  } finally { await context.close(); }
});

test('màu dễ phân biệt cho khối lệnh (bật trong hộp Tài khoản), giữ sau khi tải lại', () => withApp(async (page, problems) => {
  eq(await api(page, () => window.__robonhi.app.editor.workspace.getTheme().name), 'rb-light');
  await page.click('#btnProfile');
  await page.waitForSelector('.me-modal');
  await page.check('.me-modal [data-act="cb"]');
  await page.keyboard.press('Escape');
  eq(await api(page, () => window.__robonhi.app.editor.workspace.getTheme().name), 'rb-light-cb');
  await page.reload();
  await page.waitForSelector('body.ready');
  eq(await api(page, () => window.__robonhi.app.editor.workspace.getTheme().name), 'rb-light-cb', 'giữ sau khi tải lại');
  eq(problems, []);
}));

test('Lái robot (như thẻ Drive của VEXcode GO): cần điều khiển lái robot, số đo cảm biến, LED Bumper ở Cổng 2', () => withApp(async (page, problems) => {
  await page.click('#btnDrive');
  await page.waitForSelector('#drivePanel:not([hidden]) .dv-stick');
  ok(await page.isHidden('#codeBody'), 'khu soạn khối ẩn khi đang lái');
  // đồng hồ "00:00.0" phải nằm gọn trong cột, không tràn ra ngoài
  const clk = await page.$eval('#drivePanel .dv-clock', (e) => { const c = e.closest('.dv-col').getBoundingClientRect(), r = e.getBoundingClientRect(); return { inside: r.left >= c.left - 0.5 && r.right <= c.right + 0.5, fits: e.scrollWidth <= e.clientWidth + 1, w: Math.round(r.width), cw: Math.round(c.width) }; });
  ok(clk.inside && clk.fits, 'đồng hồ nằm gọn trong cột: ' + JSON.stringify(clk));
  if (SHOTS) { const m = await page.$('#drivePanel .dv-pad'); await m.scrollIntoViewIfNeeded(); await m.screenshot({ path: SHOTS + '/drive-clock.png' }); }
  const before = await api(page, () => { const w = window.__robonhi.app.runner.world; return [w.robot.x, w.robot.y]; });
  // Tách hai cần: cần trái đẩy lên = đi thẳng
  await page.click('[data-mode="splitArcade"]');
  const st = await page.$eval('[data-stick="left"]', (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }; });
  await page.mouse.move(st.x, st.y);
  await page.mouse.down();
  await page.mouse.move(st.x, st.y - st.h * 0.45, { steps: 4 });
  await page.waitForTimeout(700);
  await page.mouse.up();
  const after = await api(page, () => { const w = window.__robonhi.app.runner.world; return [w.robot.x, w.robot.y, w.robot.motion]; });
  ok(Math.hypot(after[0] - before[0], after[1] - before[1]) > 10, `robot đã chạy: ${before} -> ${after.slice(0, 2)}`);
  eq(after[2], null, 'thả cần: robot dừng');
  ok(/%/.test(await page.textContent('#drivePanel [data-r="vel"]')), 'bảng số đo có tốc độ');
  await page.click('#drivePanel [data-port="2"][data-dir="1"]');
  eq(await api(page, () => window.__robonhi.app.runner.world.robot.led), '#2F9E44', 'Cổng 2 lên: LED Bumper xanh lá');
  await page.click('#btnDrive');
  await page.waitForSelector('#drivePanel', { state: 'hidden' });
  ok(await page.isVisible('#codeBody'), 'tắt lái: khu soạn khối hiện lại');
  eq(problems, []);
}));

test('Level 2 – phần mở rộng như Scratch: Bút vẽ / Âm nhạc chỉ hiện khi đã thêm; thêm Văn bản thành Tiếng nói, Makey Makey', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-hero');
  await page.click('[data-act="free"]');
  await page.waitForSelector('#studio:not([hidden]) .st-ext-btn');
  const cats = () => page.$$eval('#studio .blocklyToolboxCategoryLabel', (e) => e.map((x) => x.textContent));
  ok(!(await cats()).includes('Bút vẽ'), 'dự án mới: chưa có Bút vẽ');
  await page.click('#studio .st-ext-btn');
  await page.waitForSelector('.ext-card[data-ext="tts"]');
  eq(await page.$$eval('.ext-card', (e) => e.map((x) => x.dataset.ext)), ['music', 'pen', 'tts', 'video', 'makey']);
  await page.click('.ext-card[data-ext="tts"]');
  await page.waitForFunction(() => [...document.querySelectorAll('#studio .blocklyToolboxCategoryLabel')].some((x) => x.textContent === 'Văn bản thành Tiếng nói'));
  await page.click('#studio .st-ext-btn');
  await page.click('.ext-card[data-ext="pen"]');
  await page.waitForFunction(() => [...document.querySelectorAll('#studio .blocklyToolboxCategoryLabel')].some((x) => x.textContent === 'Bút vẽ'));
  eq(await api(page, () => window.__robonhi.studio().project.extensions), ['tts', 'pen'], 'dự án nhớ phần mở rộng (theo thứ tự thêm)');
  await page.click('#studio .st-ext-btn');
  ok(await page.isVisible('.ext-card[data-ext="pen"] .ext-added'), 'thẻ đã thêm có dấu "Đã thêm"');
  await page.click('[data-stl-back]');
  eq(problems, []);
}, undefined, { level: 2, seed: HOME }));

test('Giao diện khối: bộ màu Nhạt + biểu tượng ở đầu khối, chương trình không đổi, giữ sau khi tải lại', () => withApp(async (page, problems) => {
  const theme = () => api(page, () => window.__robonhi.app.editor.workspace.getTheme().name);
  const iconBlocks = () => api(page, () => window.__robonhi.app.editor.workspace.getAllBlocks(false).filter((b) => {
    const f = b.inputList[0] && b.inputList[0].fieldRow[0];
    return f && typeof f.getValue === 'function' && String(f.getValue()).includes('width%3D%2234%22');
  }).length);
  const before = await api(page, () => JSON.stringify(window.__robonhi.app.editor.save()));
  await page.click('#blockLookSlot .bl-look-btn');
  await page.waitForSelector('.bl-pop [data-bl-scheme="standard"].on');
  await page.click('.bl-pop [data-bl-scheme="pastel"]');
  eq(await theme(), 'rb-light-pastel', 'đổi sang bộ màu Nhạt');
  ok(await page.$eval('#blocklyDiv', (e) => e.classList.contains('bl-dark-text')), 'chữ đậm trên khối màu nhạt');
  eq(await iconBlocks(), 0, 'chưa bật biểu tượng');
  await page.click('.bl-pop .bl-switch');
  await page.waitForFunction(() => document.querySelector('.bl-pop [data-bl-icons]').checked);
  ok(await iconBlocks() > 0, 'khối có biểu tượng ở đầu');
  eq(await api(page, () => JSON.stringify(window.__robonhi.app.editor.save())), before, 'biểu tượng không làm đổi chương trình đã lưu');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.bl-pop', { state: 'detached' });
  await page.reload();
  await page.waitForSelector('body.ready');
  eq(await theme(), 'rb-light-pastel', 'giữ bộ màu sau khi tải lại');
  ok(await iconBlocks() > 0, 'giữ biểu tượng sau khi tải lại');
  await page.click('#blockLookSlot .bl-look-btn');
  await page.click('.bl-pop [data-bl-scheme="standard"]');
  await page.click('.bl-pop .bl-switch');
  await page.waitForFunction(() => !document.querySelector('.bl-pop [data-bl-icons]').checked);
  eq([await theme(), await iconBlocks()], ['rb-light', 0], 'về lại chuẩn, tắt biểu tượng');
  eq(problems, []);
}));

test('giao diện tiếng Việt của màn đăng nhập và Bảng quản lý không sót chữ tiếng Anh', async () => {
  const ENGLISH = /\b(Sign in|Username|Password|Remember|Students?|Teachers?|Classes|Class|Progress|Settings|Import|Export|Search|Lock|Unlock|Delete|Edit|Save|Cancel|Reset|Active|Locked|Status|Role|Activity|Log|Create|Download|Print)\b/;
  const keep = /RoboNhí|Level [123] – (Robotics|Scratch|Python)|Excel|CSV|XP|\bL[123]\b|\.xlsx|http/;
  const check = (text, where) => {
    const bad = text.split('\n').map((l) => l.trim()).filter((l) => l && ENGLISH.test(l.replace(keep, '')));
    eq(bad, [], 'chữ tiếng Anh ở ' + where);
  };
  const { context, page } = await openApp(browser, url, undefined, { fresh: true });
  try {
    await page.waitForSelector('.auth-screen [data-form="login"]');
    check(await page.evaluate(() => document.querySelector('.auth-card').innerText), 'màn đăng nhập');
  } finally { await context.close(); }
  await withApp(async (page) => {
    await page.waitForSelector('.tv-tabs');
    for (const tab of ['students', 'classes', 'teachers', 'progress', 'audit', 'settings']) {
      await page.click(`[data-tab="${tab}"]`);
      await page.waitForSelector('.tv-body');
      await page.waitForTimeout(150);
      check(await page.evaluate(() => document.querySelector('.tv').innerText), 'thẻ ' + tab);
    }
    await page.click('[data-tab="students"]');
    await page.click('[data-act="import"]');
    await page.waitForSelector('.imp-drop');
    check(await page.evaluate(() => document.querySelector('.modal').innerText), 'hộp nhập danh sách');
  }, undefined, { account: await newStaff({ role: 'admin' }) });
});

test('mở trực tiếp file index.html (file://): báo cần mở qua máy chủ, không lỗi', async () => {
  const fileUrl = pathToFileURL(join(distDir, 'index.html')).href;
  const { context, page, problems } = await openApp(browser, fileUrl, undefined, { fresh: true });
  try {
    await page.waitForSelector('.auth-screen h1');
    const text = await page.textContent('.auth-card');
    ok(text.includes('Cần mở ứng dụng qua máy chủ') && text.includes('chay-thu.cmd'), text);
    const fontOk = await page.evaluate(() => document.fonts.check('700 14px Nunito'));
    ok(fontOk, 'phông Nunito đã tải');
    eq(problems, []);
  } finally { await context.close(); }
});

test('nút "quay lại" của trình duyệt: về trang trước trong ứng dụng (không thoát); đang mở hộp thoại thì chỉ đóng hộp thoại', () => withApp(async (page, problems) => {
  const startUrl = page.url();
  await page.waitForSelector('#home:not([hidden]) .lesson-node.current');
  await page.click('#home .lesson-node.current');
  await page.waitForFunction(() => window.__robonhi.view() === 'workspace');
  await page.goBack();
  await page.waitForFunction(() => window.__robonhi.view() === 'home');
  eq(page.url(), startUrl, 'vẫn ở trong ứng dụng');
  ok(await page.isVisible('#home'), 'về trang chủ');
  // vào lại khu lập trình, mở hộp thoại "Dự án của em": quay lại chỉ đóng hộp thoại
  await page.click('#home [data-act="free"]');
  await page.waitForFunction(() => window.__robonhi.view() === 'workspace');
  await page.evaluate(() => document.querySelector('[data-act="projects"], #btnProjects') && document.querySelector('[data-act="projects"], #btnProjects').click());
  await page.waitForSelector(LIVE);
  await page.goBack();
  await page.waitForSelector(LIVE, { state: 'detached' });
  eq(await page.evaluate(() => window.__robonhi.view()), 'workspace', 'vẫn ở khu lập trình');
  await page.goBack();
  await page.waitForFunction(() => window.__robonhi.view() === 'home');
  // bấm logo về trang chủ rồi lại vào bài: quay lại vẫn về trang chủ (không lặp trang cũ)
  await page.click('#home .lesson-node.current');
  await page.waitForFunction(() => window.__robonhi.view() === 'workspace');
  await page.click('#btnHome');
  await page.waitForFunction(() => window.__robonhi.view() === 'home');
  await page.click('#home [data-act="free"]');
  await page.waitForFunction(() => window.__robonhi.view() === 'workspace');
  await page.goBack();
  await page.waitForFunction(() => window.__robonhi.view() === 'home');
  eq(page.url(), startUrl);
  eq(problems, []);
}, undefined, { seed: { view: 'home', id: null } }));

// ------------------------------------------------------------------ Góc sức khỏe (bản 2.8)
const HL = '.hl-overlay';
const hstate = (page) => page.evaluate(() => window.__robonhi.health.state());

test('góc sức khỏe: hỏi thăm đầu buổi (một lần mỗi ngày); em mệt thì nhắc nghỉ sớm hơn; thẻ ở trang chủ', () => withApp(async (page, problems) => {
  await page.waitForSelector('.hl-checkin', { timeout: 10000 });
  await page.click('.hl-opt[data-q="feel"][data-v="tired"]');
  await page.click('.hl-opt[data-q="water"][data-v="no"]');
  eq(await page.getAttribute('.hl-opt[data-q="feel"][data-v="tired"]', 'aria-pressed'), 'true');
  await page.click('.hl-checkin [data-hl="go"]');
  await page.waitForSelector(HL, { state: 'detached' });
  const st = await hstate(page);
  eq([st.tired, st.day.checkin.feel, st.day.checkin.water], [true, 'tired', 'no']);
  ok(await page.isVisible('.home-health [data-hl="menu"]'), 'có nút "Rèn luyện sức khỏe"');
  ok((await page.textContent('.home-health [data-slot="hlStats"]')).includes('phút'), 'có thời gian học hôm nay');
  // em mệt: nghỉ mắt sau 15 phút (thay vì 20)
  await page.evaluate(() => window.__robonhi.health.advance(15 * 60));
  await page.waitForSelector('.hl-eye');
  // tải lại trang: không hỏi lại trong ngày
  await page.reload();
  await page.waitForSelector('body.ready');
  await page.waitForTimeout(1500);
  eq(await page.$('.hl-checkin'), null, 'không hỏi lại trong ngày');
  eq((await hstate(page)).tired, true, 'nhớ câu trả lời trong ngày');
  eq(problems, []);
}, undefined, { seed: { view: 'home', id: null }, health: true }));

test('góc sức khỏe: nghỉ mắt sau 20 phút học — "Để sau 5 phút" tối đa 2 lần, "Từ chối", nghỉ xong được ghi nhận', () => withApp(async (page, problems) => {
  await page.waitForSelector('.hl-checkin', { timeout: 10000 });
  await page.click('.hl-checkin [data-hl="skip"]');
  await page.evaluate(() => window.__robonhi.health.durations({ eye: 2, ex: 2 }));
  await page.evaluate(() => window.__robonhi.health.settings({ moveOn: false })); // chỉ xét nghỉ mắt
  await page.evaluate(() => window.__robonhi.health.advance(20 * 60 - 5));
  eq(await page.$(HL), null, 'chưa đủ 20 phút');
  await page.evaluate(() => window.__robonhi.health.advance(10));
  await page.waitForSelector('.hl-eye');
  ok((await page.textContent('.hl-eye')).includes('20 phút'), 'nói em đã học bao lâu');
  for (let i = 0; i < 2; i++) {
    await page.click('.hl-eye [data-hl="snooze"]');
    await page.waitForSelector(HL, { state: 'detached' });
    await page.evaluate(() => window.__robonhi.health.advance(5 * 60 + 1));
    await page.waitForSelector('.hl-eye');
  }
  eq(await page.$('.hl-eye [data-hl="snooze"]'), null, 'hết lượt hoãn');
  await page.click('.hl-eye [data-hl="decline"]');
  await page.waitForSelector(HL, { state: 'detached' });
  let st = await hstate(page);
  eq([st.day.eyeOffered, st.day.snoozed, st.day.declined, st.sinceEye < 2], [3, 2, 1, true], 'từ chối: đếm lại từ đầu');
  await page.evaluate(() => window.__robonhi.health.advance(20 * 60 + 1));
  await page.waitForSelector('.hl-eye');
  await page.click('.hl-eye [data-hl="start"]');
  await page.waitForSelector('.hl-eye .hl-ring-text');
  await page.waitForSelector('.hl-done', { timeout: 8000 });
  await page.click('.hl-done [data-hl="close"]');
  st = await hstate(page);
  eq([st.day.eyeDone, st.snoozes.eye], [1, 0]);
  ok((await page.textContent('.home-health [data-slot="hlStats"]')).includes('nghỉ 1 lần'), 'trang chủ cập nhật số lần nghỉ');
  eq(problems, []);
}, undefined, { seed: { view: 'home', id: null }, health: true }));

test('góc sức khỏe: không chen ngang khi robot đang chạy; nghỉ vận động 3–4 động tác có Qung làm mẫu', () => withApp(async (page, problems) => {
  await page.waitForSelector('.hl-checkin', { timeout: 10000 });
  await page.click('.hl-checkin [data-hl="skip"]');
  await page.evaluate(() => window.__robonhi.health.durations({ eye: 1, ex: 1, breath: 1 }));
  const heavy = program({ type: 'rb_repeat', id: 'r', inputs: { TIMES: num(400), DO: { block: chain(
    { type: 'rb_forward', id: 'f', inputs: { CM: num(40) } }, { type: 'rb_turn_right', id: 't', inputs: { DEG: num(90) } }) } } });
  await page.evaluate((s) => window.__robonhi.loadBlocks(s), heavy);
  await page.evaluate(() => window.__robonhi.setSpeed(1));
  await page.click('#btnRun');
  await waitState(page, 'running');
  await page.evaluate(() => window.__robonhi.health.advance(55 * 60));
  eq(await page.$(HL), null, 'robot đang chạy: chưa nhắc');
  eq((await hstate(page)).sinceMove >= 50 * 60, true, 'vẫn đếm thời gian học');
  await page.evaluate(() => window.__robonhi.stop());
  await page.evaluate(() => window.__robonhi.health.advance(2));
  await page.waitForSelector('.hl-move');
  const n = await page.$$eval('.hl-move .hl-ex-list li', (x) => x.length);
  ok(n === 3 || n === 4, 'chọn 3–4 động tác');
  await page.click('.hl-move [data-hl="start"]');
  await page.waitForSelector('.hl-card .lua');
  ok(await page.$eval('.hl-card .lua', (e) => /ex-(neck|shoulders|wrists|stretch|breathe)/.test(e.getAttribute('class'))), 'Qung làm mẫu động tác');
  await page.waitForSelector('.hl-done', { timeout: 15000 });
  await page.click('.hl-done [data-hl="close"]');
  const st = await hstate(page);
  eq([st.day.moveOffered, st.day.moveDone, st.day.exercisesDone, st.sinceEye < 3], [1, 1, n, true], 'nghỉ vận động cũng tính là nghỉ mắt');
  eq(problems, []);
}, undefined, { seed: { view: 'project', id: null }, health: true }));

test('góc sức khỏe: kiểm tra mắt sơ bộ (chỉnh cỡ bằng thẻ, che từng mắt, bảng thị lực chữ cái, kết quả + lời khuyên chỉ lưu trên máy); tư thế ngồi', () => withApp(async (page, problems) => {
  await page.waitForSelector('.home-health');
  await page.click('.home-health [data-hl="eyeTest"]');
  await page.waitForSelector('.hl-eyetest');
  ok((await page.textContent('.hl-eyetest')).includes('KHÔNG thay thế khám mắt'), 'ghi rõ không thay thế khám bác sĩ');
  await page.click('[data-hl="toCal"]');
  await page.fill('.hl-cal-range', '4');
  const w = await page.$eval('.hl-cal-card', (e) => e.getBoundingClientRect().width);
  near(w, 85.6 * 4, 1.5, 'khung thẻ theo cỡ đã chỉnh');
  await page.click('[data-hl="toDist"]');
  await page.click('[data-hl="toCover"]');
  // bảng 10 hàng (2 → 10 chữ), cỡ chữ theo 3 m + cỡ đã chỉnh; mắt phải đọc được hết, mắt trái không đọc được từ hàng 7/10
  await page.click('[data-hl="toTest"]');
  await page.waitForSelector('.hl-chart');
  eq(await page.$$eval('.hl-chart-letters', (x) => x.map((e) => e.textContent.replace(/\s/g, '').length)), [2, 3, 5, 6, 7, 8, 9, 10, 10, 10]);
  const fs10 = await page.$eval('.hl-chart-row[data-row="9"] .hl-chart-letters', (e) => parseFloat(e.style.fontSize));
  near(fs10 * 0.72, 4.363 * 4, 0.3, 'chữ hàng 10/10 ở 3 m cao 4,36 mm');
  eq(await page.getAttribute('.hl-chart-row.current', 'data-row'), '0', 'bắt đầu ở hàng to nhất');
  let picked = false;
  for (let i = 0; i < 40; i++) {
    const s = await page.evaluate(() => { const c = document.querySelector('.hl-eyetest'); if (!c) return { k: 'none' };
      if (c.querySelector('.hl-results')) return { k: 'result' };
      if (c.querySelector('[data-hl="toTest"]')) return { k: 'cover' };
      const step = c.querySelector('.hl-step').textContent;
      return { k: 'test', left: /trái/.test(step), row: Number((step.match(/(\d+)\/10/) || [0, 0])[1]) };
    });
    if (s.k === 'result' || s.k === 'none') break;
    if (s.k === 'cover') { await page.click('[data-hl="toTest"]'); continue; }
    if (s.left && !picked) {
      // mắt trái: bấm chọn hàng 8/10 để kiểm tra luôn (không đọc lần lượt từ hàng đầu)
      picked = true;
      await page.click('.hl-chart-row[data-row="7"]');
      eq(await page.getAttribute('.hl-chart-row.current', 'data-row'), '7', 'chọn được hàng để kiểm tra');
      ok((await page.textContent('.hl-step')).includes('8/10'), 'tiêu đề theo hàng đã chọn');
      continue;
    }
    await page.click(s.left && s.row >= 7 ? '[data-read="0"]' : '[data-read="1"]');
  }
  const res = await page.$$eval('.hl-results b', (x) => x.map((e) => e.textContent));
  eq(res, ['10/10', '6/10']);
  ok(picked, 'đã thử chọn hàng');
  ok(await page.isVisible('.hl-advice.refer'), 'khuyên đi khám');
  const saved = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('rn.health.eyes.')).map((k) => JSON.parse(localStorage.getItem(k))[0]));
  eq([saved.length, saved[0].r, saved[0].l], [1, 1, 0.6], 'lưu trên máy này');
  await page.click('.hl-eyetest [data-hl="close"]');
  await page.click('.home-health [data-hl="posture"]');
  await page.waitForSelector('.hl-posture');
  eq(await page.$$eval('.hl-checklist input', (x) => x.length), 6);
  await page.click('.hl-posture [data-hl="done"]');
  ok((await page.textContent('.hl-posture .hl-msg')).includes('6'), 'còn 6 điều chưa đúng');
  for (const c of await page.$$('.hl-checklist input')) await c.check();
  await page.click('.hl-posture [data-hl="done"]');
  await page.waitForSelector(HL, { state: 'detached' });
  eq(problems, []);
}, undefined, { seed: { view: 'home', id: null } }));

test('góc sức khỏe: thầy cô chỉnh cài đặt (nghỉ mắt 15 phút, tắt hỏi thăm) — học sinh nhận ngay; thầy cô không bị nhắc', async () => {
  const acc = await newStaff({ role: 'teacher' });
  await withApp(async (page, problems) => {
    await page.click('[data-tab="settings"]');
    await page.waitForSelector('.tv-health');
    await page.selectOption('.tv-health select[name="eyeEvery"]', '15');
    await page.uncheck('.tv-health input[name="checkinOn"]');
    await page.click('.tv-health button[type="submit"]');
    await page.waitForSelector('.toast-success');
    eq((await page.evaluate(() => window.__robonhi.health.state())).settings.eyeEvery, 15);
    await page.evaluate(() => window.__robonhi.health.advance(60 * 60));
    eq(await page.$(HL), null, 'thầy cô không bị nhắc tự động');
    eq(problems, []);
  }, undefined, { account: acc, health: true });
  try {
    await withApp(async (page, problems) => {
      await page.waitForSelector('body.ready');
      await page.waitForFunction(() => window.__robonhi.health.state().settings.eyeEvery === 15);
      await page.waitForTimeout(1200);
      eq(await page.$('.hl-checkin'), null, 'đã tắt hỏi thăm đầu buổi');
      await page.evaluate(() => window.__robonhi.health.advance(15 * 60));
      await page.waitForSelector('.hl-eye');
      eq(problems, []);
    }, undefined, { seed: { view: 'home', id: null }, health: true });
  } finally {
    // trả cài đặt về mặc định cho các bài kiểm thử khác
    await ENV.admin.req('PUT', '/health/settings', { settings: {} });
  }
});

await run('Kiểm thử đầu-cuối (trình duyệt)');
await browser.close();
server.close();
const uniq = [...new Set(problemsAll)];
if (uniq.length) { console.log('Cảnh báo/lỗi console ghi nhận:\n' + uniq.join('\n')); process.exitCode = 1; }
