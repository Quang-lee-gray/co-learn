// Ghép phông nền sân khấu từ bộ "Background Elements Redux" của Kenney (CC0, www.kenney.nl — tải từ OpenGameArt.org).
// Mỗi phông là một cảnh 960 × 720 (gấp đôi sân khấu 480 × 360 cho sắc nét) ghép từ trời, mây, đồi núi, mặt đất và
// các chi tiết (cây, nhà, lâu đài, kim tự tháp, trăng…), xuất WebP vào public/backdrops/kenney và sinh src/studio/kenneyBackdrops.js.
// Ảnh nguồn là dữ liệu tải về (không tin cậy): chỉ đọc PNG, vẽ trong trình duyệt bằng canvas.
// Cách dùng: node tools/backdrop-import.mjs <thư mục đã giải nén "Background Elements Redux">
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../tests/lib/browser.mjs';

const SRC = process.argv[2];
if (!SRC) { console.error('Thiếu thư mục nguồn'); process.exit(1); }
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'public/backdrops/kenney');
mkdirSync(OUT, { recursive: true });

const files = {};
const add = (dir) => { for (const f of readdirSync(dir)) if (f.endsWith('.png')) files[f.replace('.png', '')] = 'data:image/png;base64,' + readFileSync(join(dir, f)).toString('base64'); };
add(join(SRC, 'Backgrounds'));
add(join(SRC, 'Backgrounds/Elements'));
add(join(SRC, 'PNG/Default'));

// [mã, tên vi, tên en, nhóm (cách nhau dấu cách), cảnh]
// cảnh: danh sách lệnh vẽ, chạy trong trình duyệt (xem hàm draw bên dưới)
const SCENES = [
  ['kbMeadow', 'Đồng cỏ', 'Meadow', 'outdoors', [['crop', 'backgroundColorGrass', 40]]],
  ['kbPines', 'Rừng thông', 'Pine forest', 'outdoors', [['crop', 'backgroundColorForest', 40]]],
  ['kbAutumn', 'Mùa thu', 'Autumn', 'outdoors', [['crop', 'backgroundColorFall', 60]]],
  ['kbPyramids', 'Kim tự tháp', 'Pyramids', 'outdoors fantasy', [['crop', 'backgroundColorDesert', 40]]],
  ['kbVillage', 'Làng quê', 'Village', 'outdoors', [
    ['sky', '#BFE9FA', '#EAF8FD'], ['band', 'cloudLayerB1', 150, 0.9], ['band', 'hills', 300, 1, '#9BE0B4', 0.9], ['band', 'hillsLarge', 360, 1, '#6FD39A', 0.85],
    ['img', 'treeLong', 90, 520, 0.9], ['img', 'houseAlt1', 230, 522, 0.95], ['img', 'tree', 380, 520, 0.9], ['img', 'house2', 560, 525, 0.95], ['img', 'treeSmall_green1', 690, 518, 1.2], ['img', 'houseSmallAlt2', 820, 520, 1.1],
    ['ground', '#3FCB7E', 500], ['img', 'fence', 330, 565, 1], ['img', 'fence', 450, 565, 1], ['img', 'bush1', 90, 600, 1.2], ['img', 'bush3', 760, 610, 1.3], ['img', 'bushAlt2', 880, 640, 1.2]]],
  ['kbFarm', 'Nông trại', 'Farm', 'outdoors', [
    ['sky', '#A9E2FA', '#E3F6FD'], ['img', 'sun', 820, 210, 1.3], ['band', 'cloudLayer2', 170, 0.7], ['band', 'hills', 330, 1, '#B5E89A', 0.9],
    ['img', 'houseAlt2', 330, 522, 1.25], ['img', 'treeLong', 560, 520, 1.1], ['img', 'treeSmall_green3', 620, 515, 1.2],
    ['ground', '#7BCB4A', 505], ['img', 'fence', 90, 575, 1.2], ['img', 'fence', 230, 575, 1.2], ['img', 'fence', 700, 575, 1.2], ['img', 'fence', 840, 575, 1.2],
    ['img', 'bushOrange1', 470, 620, 1.2], ['img', 'bush2', 150, 660, 1.4], ['img', 'bush3', 880, 670, 1.4]]],
  ['kbMountains', 'Núi cao', 'Mountains', 'outdoors', [
    ['sky', '#9FD8F5', '#E6F6FD'], ['band', 'cloudLayerB2', 110, 0.8], ['img', 'mountainC', 230, 520, 1.15, '#8DB6D6', 0.9], ['img', 'mountainA', 560, 520, 1.25, '#7FA9CB', 0.92], ['img', 'mountainB', 820, 520, 1, '#97BEDB', 0.9],
    ['band', 'hills', 400, 1, '#5CC28C', 0.95], ['img', 'treePine', 120, 560, 1], ['img', 'treePine', 200, 575, 0.85], ['img', 'treePine', 760, 565, 1.05], ['img', 'treePine', 860, 580, 0.9],
    ['ground', '#3DB878', 540], ['img', 'bush4', 450, 650, 1.3]]],
  ['kbWinter', 'Mùa đông', 'Winter', 'outdoors', [
    ['sky', '#CFE6F5', '#F2FAFF'], ['band', 'cloudLayer1', 140, 0.9], ['band', 'mountains', 260, 1, '#DCEFFA', 1], ['img', 'treePineSnow', 110, 540, 1.05], ['img', 'treeSnow', 230, 535, 1],
    ['img', 'houseSmall2', 470, 530, 1.4, '#FFFFFF', 0.12], ['img', 'treePineFrozen', 680, 540, 1], ['img', 'treeLongSnow', 800, 540, 1.05], ['img', 'treeFrozen', 900, 545, 0.9],
    ['ground', '#F4FBFF', 520], ['snow', 70]]],
  ['kbSunset', 'Hoàng hôn', 'Sunset', 'outdoors', [
    ['sky', '#FF9A62', '#FFE1A8'], ['img', 'sun', 480, 470, 2.2, '#FFF2C4', 0.6], ['band', 'cloudLayer2', 190, 0.35, '#FFD0B0', 0.6], ['band', 'hillsLarge', 360, 1, '#C86B7A', 0.95],
    ['band', 'hills', 420, 1, '#9E4F6E', 0.95], ['img', 'treePine', 120, 600, 1.1, '#5E3050', 0.95], ['img', 'treeLong', 220, 600, 1, '#5E3050', 0.95], ['img', 'treePine', 820, 610, 1.2, '#5E3050', 0.95],
    ['ground', '#6E3A5E', 600]]],
  ['kbOasis', 'Ốc đảo', 'Oasis', 'outdoors', [
    ['sky', '#9FDCF7', '#F3FBFE'], ['img', 'sun', 160, 190, 1.2], ['band', 'cloudLayer2', 200, 0.5], ['img', 'pyramid', 700, 500, 1.4], ['img', 'pyramid', 860, 505, 0.9],
    ['ground', '#F1DCA7', 480], ['img', 'treePalm', 180, 600, 1.15], ['img', 'treePalm', 300, 580, 0.9], ['img', 'cactus1', 560, 610, 0.9], ['img', 'cactus3', 640, 600, 0.6], ['img', 'bush3', 380, 630, 1.1]]],
  ['kbCastleBlue', 'Lâu đài xanh', 'Blue castle', 'fantasy', [
    ['sky', '#B8E3FA', '#ECF8FE'], ['band', 'cloudLayerB1', 120, 0.85], ['band', 'hills', 330, 1, '#A8E2BF', 0.9],
    ['img', 'castleWall', 330, 520, 1.6], ['img', 'castleWall', 630, 520, 1.6], ['img', 'castleSmall', 480, 520, 1.9], ['img', 'tower', 210, 520, 1.3], ['img', 'tower', 750, 520, 1.3],
    ['ground', '#46C985', 505], ['img', 'bush1', 120, 600, 1.2], ['img', 'treeSmall_green3', 880, 590, 1.4], ['img', 'bushAlt1', 470, 660, 1.2]]],
  ['kbCastleRed', 'Lâu đài đỏ', 'Red castle', 'fantasy', [
    ['sky', '#FFE2B6', '#FFF6E6'], ['band', 'cloudLayer2', 160, 0.7], ['band', 'hillsLarge', 330, 1, '#EBCB8E', 0.9],
    ['img', 'castleWallAlt', 300, 520, 1.6], ['img', 'castleWallAlt', 660, 520, 1.6], ['img', 'castleSmallAlt', 480, 520, 2.1], ['img', 'towerAlt', 170, 520, 1.3], ['img', 'towerSmallAlt', 800, 520, 1.5],
    ['ground', '#D9B26A', 505], ['img', 'bushOrange1', 120, 600, 1.2], ['img', 'treeOrange', 880, 600, 0.9], ['img', 'bushOrange2', 560, 650, 1.2]]],
  ['kbMaya', 'Rừng Maya', 'Mayan jungle', 'fantasy outdoors', [
    ['sky', '#A3E4E0', '#E8FBF8'], ['band', 'cloudLayerB2', 130, 0.75], ['img', 'pyramidMayan', 520, 515, 2.2], ['band', 'hills', 420, 1, '#1FB08F', 0.85],
    ['img', 'treePalm', 120, 560, 1.2], ['img', 'treePalm', 860, 565, 1.25], ['img', 'treePalm', 240, 570, 0.9],
    ['ground', '#18A985', 540], ['img', 'bushAlt1', 380, 620, 1.4], ['img', 'bushAlt3', 700, 640, 1.5], ['img', 'bushAlt2', 120, 680, 1.4]]],
  ['kbSpooky', 'Rừng ma', 'Spooky woods', 'fantasy', [
    ['sky', '#2D1B4E', '#6A4C93'], ['stars', 40, 360], ['img', 'moonFull', 740, 220, 1.6], ['band', 'hillsLarge', 360, 1, '#3B2A5C', 0.95],
    ['img', 'treeDead', 170, 560, 1.4, '#22163A', 0.92], ['img', 'treeDead', 820, 560, 1.2, '#22163A', 0.92], ['img', 'houseSmall1', 480, 545, 1.5, '#4B2F78', 0.6],
    ['ground', '#2A1D44', 540], ['img', 'fenceIron', 330, 600, 0.9, '#160E26', 0.85], ['img', 'fenceIron', 630, 600, 0.9, '#160E26', 0.85]]],
  ['kbNightTown', 'Làng đêm', 'Night village', 'outdoors', [
    ['sky', '#1B2A5C', '#3F5DA8'], ['stars', 60, 380], ['img', 'moon', 790, 190, 1.3], ['band', 'hills', 360, 1, '#2C4580', 0.95],
    ['img', 'house1', 230, 540, 0.85, '#1B2A5C', 0.45], ['img', 'houseSmallAlt1', 470, 540, 1.15, '#1B2A5C', 0.45], ['img', 'house2', 700, 545, 0.85, '#1B2A5C', 0.45],
    ['img', 'treePine', 90, 560, 1, '#16264E', 0.8], ['img', 'treePine', 880, 565, 1.05, '#16264E', 0.8], ['ground', '#22356A', 530], ['windows']]],
  ['kbIceCastle', 'Lâu đài băng', 'Ice castle', 'fantasy', [
    ['sky', '#A9D3F2', '#EAF6FE'], ['band', 'cloudLayer1', 120, 0.8], ['band', 'mountains', 300, 1, '#CFE6F6', 1],
    ['img', 'castleWall', 330, 520, 1.6, '#BFE3FA', 0.3], ['img', 'castleWall', 630, 520, 1.6, '#BFE3FA', 0.3], ['img', 'castleSmall', 480, 520, 1.9, '#BFE3FA', 0.25],
    ['img', 'treePineFrozen', 140, 545, 1.1], ['img', 'treeLongFrozen', 840, 545, 1.1], ['ground', '#F4FBFF', 515], ['snow', 60]]],
];

// Vẽ lại các phông cũ (bản 2.21.0-beta.7) cùng phong cách — giữ nguyên mã phông để bài học / dự án cũ không đổi
const REDRAW = [
  ['sky', [['sky', '#8ED6F8', '#DDF3FC'], ['img', 'sun', 800, 210, 1.3], ['band', 'cloudLayerB1', 250, 0.85], ['img', 'cloud1', 200, 170, 1.1], ['img', 'cloud3', 560, 120, 0.9],
    ['band', 'hills', 540, 1, '#8FDDA6', 0.9], ['ground', '#4CC985', 640], ['img', 'bush2', 120, 700, 1.2], ['img', 'bush4', 850, 705, 1.1]]],
  ['park', [['sky', '#A6DDF8', '#E3F6FD'], ['img', 'cloud2', 220, 150, 0.9], ['img', 'cloud5', 700, 110, 0.8], ['band', 'cloudLayer2', 260, 0.55], ['band', 'hills', 330, 1, '#A8E2B5', 0.9],
    ['ground', '#5ACB6E', 460], ['poly', '#EED9A4', [430, 450, 530, 450, 700, 720, 260, 720]], ['poly', '#E2C88C', [470, 450, 490, 450, 520, 720, 440, 720]],
    ['img', 'tree', 170, 560, 1.15], ['img', 'treeLong', 820, 560, 1.1], ['img', 'treeSmall_green3', 320, 490, 1], ['img', 'treeSmall_green1', 640, 488, 1],
    ['img', 'bush1', 90, 640, 1.1], ['img', 'bushAlt1', 880, 660, 1], ['img', 'fence', 330, 600, 0.9], ['img', 'fence', 650, 600, 0.9]]],
  ['forest', [['sky', '#BDEBF5', '#EBFAF6'], ['img', 'sun', 150, 170, 1], ['band', 'cloudLayerB2', 150, 0.75], ['band', 'hills', 330, 1, '#7ED0A0', 0.9],
    ['img', 'treePine', 90, 470, 0.9], ['img', 'treeLong', 230, 470, 0.85], ['img', 'treePine', 380, 465, 1], ['img', 'tree', 540, 470, 0.85], ['img', 'treePine', 700, 470, 0.95], ['img', 'treeLong', 860, 470, 0.9],
    ['ground', '#3DB878', 470], ['img', 'treePine', 160, 600, 1.2], ['img', 'tree', 470, 610, 1.2], ['img', 'treePine', 790, 605, 1.25],
    ['img', 'bush1', 330, 650, 1.1], ['img', 'bushAlt3', 620, 660, 1.2], ['img', 'bush3', 920, 690, 1.2]]],
  ['beach', [['sky', '#7CCBF5', '#D7F0FC'], ['img', 'sun', 780, 170, 1.2], ['band', 'cloudLayer2', 180, 0.6], ['rect', '#2E9BE0', 0, 370, 960, 140], ['waves', 390, 500, '#8FD3F7'],
    ['ground', '#F5DFA6', 500], ['img', 'treePalm', 150, 640, 1.15], ['img', 'treePalm', 270, 600, 0.85], ['umbrella', 640, 640], ['img', 'bush3', 860, 660, 1]]],
  ['desert', [['sky', '#FFC98A', '#FFF1D8'], ['img', 'sun', 480, 330, 1.9, '#FFF6D6', 0.4], ['band', 'cloudLayer2', 200, 0.4, '#FFFFFF', 0.4], ['band', 'hillsLarge', 330, 1, '#F2C77E', 0.95],
    ['img', 'pyramid', 760, 470, 0.9], ['ground', '#E9B868', 470], ['img', 'cactus1', 220, 620, 1.1], ['img', 'cactus3', 330, 600, 0.8], ['img', 'cactus2', 820, 640, 1],
    ['img', 'bushOrange3', 520, 640, 1.1], ['img', 'bushOrange4', 640, 690, 1.2]]],
  ['snow', [['sky', '#BFE0F5', '#F2FAFF'], ['band', 'cloudLayer1', 120, 0.8], ['band', 'mountains', 280, 1, '#E3F2FB', 1], ['img', 'treePineSnow', 120, 520, 1], ['img', 'treeSnow', 820, 520, 1],
    ['ground', '#F6FCFF', 500], ['img', 'treePineFrozen', 230, 600, 1.1], ['snowman', 640, 640], ['img', 'treeLongSnow', 880, 640, 1], ['snow', 60]]],
  ['castle', [['sky', '#B8B2F2', '#EDEBFF'], ['band', 'cloudLayer2', 150, 0.7], ['band', 'hills', 330, 1, '#A7DDB6', 0.9],
    ['img', 'towerSmall', 120, 535, 1.7], ['img', 'towerSmall', 840, 535, 1.7], ['img', 'castleWall', 250, 535, 2.4], ['img', 'castleWall', 710, 535, 2.4], ['img', 'castleSmall', 480, 535, 3.1],
    ['ground', '#54C77C', 515], ['img', 'bush1', 140, 620, 1.1], ['img', 'treeSmall_green3', 840, 610, 1.3], ['img', 'bushAlt2', 520, 680, 1.1]]],
  ['night', [['sky', '#191A4A', '#3E5BD6'], ['stars', 70, 400], ['img', 'moonFull', 760, 180, 1.3], ['band', 'hills', 380, 1, '#2B3A67', 0.95],
    ['img', 'houseSmallAlt1', 210, 560, 1.2, '#191A4A', 0.4], ['img', 'houseAlt1', 470, 560, 0.85, '#191A4A', 0.4], ['img', 'houseSmallAlt2', 720, 560, 1.2, '#191A4A', 0.4],
    ['img', 'treePine', 90, 575, 1, '#16264E', 0.8], ['img', 'treeLong', 880, 575, 1, '#16264E', 0.8], ['ground', '#1F2B54', 560], ['windows']]],
];
const ALL = [...SCENES, ...REDRAW.map(([id, cmds]) => [id, null, null, null, cmds])];

const browser = await launch();
const page = await browser.newPage();
await page.setContent('<body></body>');
const out = await page.evaluate(async ({ files, SCENES }) => {
  const W = 960; const H = 720;
  const imgs = {};
  await Promise.all(Object.entries(files).map(([k, src]) => new Promise((res) => { const im = new Image(); im.onload = () => { imgs[k] = im; res(); }; im.onerror = res; im.src = src; })));
  const tinted = (im, color, a) => {
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    if (color) { x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a == null ? 1 : a; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); }
    return c;
  };
  let seed = 5;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const res = {};
  for (const [id, , , , cmds] of SCENES) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const houses = [];
    for (const c of cmds) {
      const [op, ...a] = c;
      if (op === 'crop') { const im = imgs[a[0]]; const sy = a[1]; g.drawImage(im, 0, sy, 1024, 768, 0, 0, W, H); }
      else if (op === 'sky') { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, a[0]); gr.addColorStop(0.75, a[1]); gr.addColorStop(1, a[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      else if (op === 'band') { // lớp ngang cả chiều rộng (mây, đồi, núi): [tên, y đỉnh, độ đậm, màu, mức nhuộm]
        const im = imgs[a[0]]; const src = a[3] ? tinted(im, a[3], a[4]) : im;
        const h = im.height * (W / im.width);
        g.globalAlpha = a[2] == null ? 1 : a[2]; g.drawImage(src, 0, a[1], W, h); g.globalAlpha = 1;
        if (a[0].startsWith('hills') || a[0] === 'mountains') { g.fillStyle = a[3] || '#B7E5F8'; g.globalAlpha = a[2] == null ? 1 : a[2]; g.fillRect(0, a[1] + h - 2, W, H); g.globalAlpha = 1; }
      } else if (op === 'img') { // chi tiết đặt theo đáy giữa: [tên, x, y đáy, tỉ lệ, màu nhuộm, mức]
        const im = imgs[a[0]]; const s = a[3] || 1; const src = a[4] ? tinted(im, a[4], a[5]) : im;
        const w = im.width * s; const h = im.height * s;
        g.drawImage(src, a[1] - w / 2, a[2] - h, w, h);
        if (/^house/.test(a[0])) houses.push([a[1], a[2], w, h]);
      } else if (op === 'ground') { // mặt đất lượn sóng: [màu, y]
        const im = imgs.groundLayer1; const src = tinted(im, a[0], 1); const h = im.height * (W / im.width);
        g.drawImage(src, 0, a[1] - 18, W, h); g.fillStyle = a[0]; g.fillRect(0, a[1] - 18 + h - 2, W, H);
      } else if (op === 'stars') { for (let i = 0; i < a[0]; i++) { g.fillStyle = `rgba(255,255,255,${0.45 + rnd() * 0.55})`; g.beginPath(); g.arc(rnd() * W, rnd() * a[1], 1 + rnd() * 2.2, 0, 7); g.fill(); } }
      else if (op === 'snow') { for (let i = 0; i < a[0]; i++) { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(rnd() * W, rnd() * H * 0.8, 2 + rnd() * 3.5, 0, 7); g.fill(); } }
      else if (op === 'rect') { g.fillStyle = a[0]; g.fillRect(a[1], a[2], a[3], a[4]); }
      else if (op === 'poly') { const p = a[1]; g.fillStyle = a[0]; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); }
      else if (op === 'waves') { // sóng biển: các nét cong lệch hàng
        g.strokeStyle = a[2]; g.lineWidth = 4; g.lineCap = 'round';
        for (let y = a[0], row = 0; y < a[1]; y += 34, row++) for (let x = row % 2 ? 40 : 0; x < W; x += 120) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 20, y - 8, x + 40, y); g.stroke(); }
      } else if (op === 'umbrella') { // ô che nắng sọc đỏ trắng
        const [x, y] = a; const cx = x + 30; const cy = y - 190;
        g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.ellipse(cx, y + 6, 110, 16, 0, 0, 7); g.fill();
        g.strokeStyle = '#7A5C44'; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y); g.lineTo(cx, cy); g.stroke();
        for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#FFFFFF' : '#F25C5C'; g.beginPath(); g.moveTo(cx, cy + 6); g.arc(cx, cy + 6, 110, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6); g.closePath(); g.fill(); }
      } else if (op === 'snowman') { // người tuyết
        const [x, y] = a;
        const ball = (cx, cy, r) => { g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = '#CFE3F0'; g.lineWidth = 4; g.stroke(); };
        g.fillStyle = 'rgba(120,160,200,.18)'; g.beginPath(); g.ellipse(x, y + 4, 70, 12, 0, 0, 7); g.fill();
        ball(x, y - 50, 56); ball(x, y - 140, 40);
        g.fillStyle = '#33334D'; for (const [dx, dy] of [[-13, -150], [13, -150], [0, -70], [0, -45], [0, -20]]) { g.beginPath(); g.arc(x + dx, y + dy, 5, 0, 7); g.fill(); }
        g.fillStyle = '#FF8C1A'; g.beginPath(); g.moveTo(x, y - 140); g.lineTo(x + 34, y - 134); g.lineTo(x, y - 128); g.fill();
        g.strokeStyle = '#E6394A'; g.lineWidth = 14; g.beginPath(); g.moveTo(x - 36, y - 104); g.quadraticCurveTo(x, y - 92, x + 36, y - 104); g.stroke();
        g.fillStyle = '#E6394A'; g.fillRect(x + 14, y - 102, 14, 40);
      } else if (op === 'windows') { // cửa sổ sáng đèn cho làng đêm
        for (const [x, y, w, h] of houses) { g.fillStyle = 'rgba(255, 214, 102, .85)'; g.fillRect(x - w * 0.16, y - h * 0.34, w * 0.1, h * 0.12); g.fillRect(x + w * 0.08, y - h * 0.34, w * 0.1, h * 0.12); }
      }
    }
    res[id] = cv.toDataURL('image/webp', 0.86);
  }
  return res;
}, { files, SCENES: ALL });
await browser.close();

let total = 0;
const lib = {};
for (const [id, vi, en, cat] of SCENES) {
  const buf = Buffer.from(out[id].split(',')[1], 'base64');
  total += buf.length;
  writeFileSync(join(OUT, id + '.webp'), buf);
  lib[id] = { name: { vi, en }, cat, src: `backdrops/kenney/${id}.webp` };
}
const redrawn = {};
for (const [id] of REDRAW) {
  const buf = Buffer.from(out[id].split(',')[1], 'base64');
  total += buf.length;
  writeFileSync(join(OUT, id + '.webp'), buf);
  redrawn[id] = `backdrops/kenney/${id}.webp`;
}
copyFileSync(join(SRC, 'License.txt'), join(OUT, 'LICENSE-Kenney-CC0.txt'));
writeFileSync(join(ROOT, 'src/studio/kenneyBackdrops.js'),
  '// Sinh tự động bởi tools/backdrop-import.mjs — phông nền ghép từ "Background Elements Redux" của Kenney (CC0). Không sửa tay.\n'
  + `export const KENNEY_BACKDROPS = ${JSON.stringify(lib, null, 2)};\n`
  + '// phông cũ vẽ lại cùng phong cách (giữ nguyên mã phông): mã -> ảnh\n'
  + `export const KENNEY_REDRAWN = ${JSON.stringify(redrawn, null, 2)};\n`);
console.log('ok', SCENES.length, 'phông +', REDRAW.length, 'phông vẽ lại,', Math.round(total / 1024), 'KB');
