// Kiểm thử sân khấu (Level 2) chạy trong Node: bộ chạy (chuyển động, chờ, lặp, sự kiện, phím, bấm chuột, gửi tin,
// bản sao, va chạm, nảy ở cạnh, bút vẽ, biến), tất định, máy chấm, MỌI bài học sân khấu (lời giải đạt 3 sao, code khởi đầu chưa đạt),
// ảnh / âm thanh tự tạo, đổi tên nhân vật trong khối, bài sân khấu giáo viên soạn và gói bài học.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { test, eq, ok, near, run } from './lib/assert.mjs';
import { expandProject, countBlocks, walkScripts } from '../src/studio/compact.js';
import { StageRuntime, normDir, boundsOf } from '../src/studio/runtime.js';
import { runStage, gradeStage } from '../src/studio/grader.js';
import { normalizeStageLesson } from '../src/studio/lessonModel.js';
import { normalizeStageProject, newStageProject, replaceFieldValues } from '../src/studio/model.js';
import { buildPack, parsePack } from '../src/lessons/pack.js';
import { SPRITES, BACKDROPS } from '../src/studio/library.js';
import { BY_TYPE, STMTS, EXPRS } from '../src/studio/spec.js';

const proj = (sprites, extra = {}) => expandProject({ backdrop: 'blank', sprites, ...extra });
const steps = (rt, n) => { for (let i = 0; i < n; i++) rt.step(); };
const sp = (rt, name) => rt.sprites.find((s) => s.name === name && !s.isClone);

test('thư viện: mọi nhân vật / phông nền có hình SVG hợp lệ; dự án mới chuẩn hóa được', () => {
  for (const [id, s] of Object.entries(SPRITES)) {
    ok(s.name.vi && s.name.en && s.costumes.length >= 1, id);
    for (const c of s.costumes) {
      if (c.src) {
        // ảnh PNG (nhân vật Kenney): tệp có thật trong public/, kích thước khai báo đúng với ảnh
        const buf = readFileSync(new URL('../public/' + c.src, import.meta.url));
        if (c.src.endsWith('.svg')) {
          // hình Noto Emoji (SVG, bản 2.21): tệp có thật, là SVG, không chứa mã chạy
          const txt = buf.toString('utf8');
          ok(txt.includes('<svg') && !/<script|onload=|javascript:/i.test(txt) && c.w > 10 && c.h > 10, `${id}: ${c.src}`);
        } else ok(buf.readUInt32BE(16) === c.w && buf.readUInt32BE(20) === c.h && c.w > 10 && c.h > 10, `${id}: ${c.src} ${c.w}x${c.h}`);
      } else ok(c.svg.startsWith('<svg') && c.w > 10 && c.h > 10, id);
    }
  }
  for (const [id, b] of Object.entries(BACKDROPS)) ok(((b.svg && b.svg.includes('width="480"')) || (b.src && /^backdrops\/kenney\/\w+\.webp$/.test(b.src))) && b.name.vi, id);
  ok(Object.keys(SPRITES).length >= 26 && Object.keys(BACKDROPS).length >= 15, 'đủ nhân vật / phông nền bổ sung (bản 2.5)');
  // mỗi phông nền là một ảnh SVG riêng — id của dải màu không trùng nhau giữa các phông nền
  const ids = Object.values(BACKDROPS).flatMap((b) => [...(b.svg || '').matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  ok(ids.filter((x, i) => ids.indexOf(x) !== i).length === 0 || ids.length < 3, 'id trong phông nền: ' + ids.join(','));
  // nhân vật mặc định (bản 2.21): bạn Nam có tay chân (beta.4) (Qung, hình tự vẽ bị ẩn); nhân vật cũ vẫn còn để dự án đã lưu mở được
  const p = normalizeStageProject(newStageProject('Thử'));
  eq([p.kind, p.sprites.length, p.sprites[0].lib, p.sprites[0].name, p.backdrop], ['stage', 1, 'kidNam', 'Nam', 'sky']);
  ok(SPRITES.robo && SPRITES.robo2 && SPRITES.dog, 'giữ nhân vật cũ');
  eq(normalizeStageProject({ sprites: [{ name: 'Cũ', lib: 'robo' }] }).sprites[0].lib, 'robo');
  const dup = normalizeStageProject({ sprites: [{ name: 'A' }, { name: 'a' }, { name: '' }] });
  eq(dup.sprites.map((s) => s.name), ['A', 'a 2', 'Nhân vật']);
});

test('chuyển động: đi, quay, đi tới, lướt; hướng 90° = sang phải, 0° = lên trên', () => {
  const rt = new StageRuntime(proj([{ name: 'R', lib: 'ball', scripts: [{ hat: 'flag', do: [['move', 50], ['turn_left', 90], ['move', 30], ['glide_xy', 1, -100, 0], ['point_dir', 180], ['move', 20]] }] }]));
  rt.start();
  rt.step();
  eq([sp(rt, 'R').x, sp(rt, 'R').y, sp(rt, 'R').dir], [50, 30, 0]);
  steps(rt, 15);
  near(sp(rt, 'R').x, -25, 0.01, 'lướt được nửa đường sau 0,5 giây');
  steps(rt, 20);
  eq([sp(rt, 'R').x, sp(rt, 'R').y, sp(rt, 'R').dir], [-100, -20, 180]);
  eq([normDir(270), normDir(-180), normDir(540)], [-90, 180, 180]);
  ok(!rt.running, 'chạy xong');
});

test('chờ, lặp, đổi trang phục, nói trong vài giây: đúng thời gian của đồng hồ mô phỏng', () => {
  const rt = new StageRuntime(proj([{ name: 'R', lib: 'robo', scripts: [{ hat: 'flag', do: [['say_secs', 'Chào!', 1], ['repeat', 4, [['next_costume'], ['wait', 0.5]]]] }] }]));
  rt.start();
  rt.step();
  eq(sp(rt, 'R').say.text, 'Chào!');
  steps(rt, 29);
  ok(sp(rt, 'R').say, 'vẫn đang nói ở 0,97 giây');
  steps(rt, 2);
  eq(sp(rt, 'R').say, null, 'hết 1 giây thì thôi nói');
  while (rt.running && rt.frame < 300) rt.step();
  eq(rt.rec.costumes.R, 4);
  near(rt.time, 3.13, 0.1, 'tổng thời gian ≈ 1 + 4 × (0,5 giây + 1 khung hình)');
});

test('lặp mãi mãi không treo; Dừng tất cả xóa bản sao; bút vẽ ghi nét', () => {
  const rt = new StageRuntime(proj([{ name: 'B', lib: 'ball', scripts: [{ hat: 'flag', do: [['pen_down'], ['forever', [['move', 5], ['bounce']]]] }] }]));
  rt.start();
  steps(rt, 300);
  ok(rt.running, 'vẫn chạy');
  const b = sp(rt, 'B');
  ok(b.x <= 240 && b.x >= -240, 'nảy ở cạnh, không ra khỏi sân khấu');
  ok(rt.rec.penLength >= 300 * 5 - 50, 'bút vẽ theo đường đi: ' + rt.rec.penLength);
  rt.stopAll();
  ok(!rt.running);
});

test('phím và bấm chuột: khi bấm phím / khi bấm vào nhân vật; đang chạy thì không chạy chồng', () => {
  const rt = new StageRuntime(proj([
    { name: 'R', lib: 'robo', x: 0, y: 0, scripts: [{ hat: 'key', key: 'right', do: [['change_x', 10]] }, { hat: 'click', do: [['say_secs', 'Ui!', 1]] }] },
  ]));
  rt.start();
  rt.keyDown('right'); rt.step(); rt.keyUp('right');
  rt.keyDown('right'); rt.step(); rt.keyUp('right');
  eq(sp(rt, 'R').x, 20);
  eq(rt.click(0, 0).name, 'R');
  rt.step();
  rt.click(0, 0);
  rt.step();
  eq(rt.rec.says.length, 1, 'bấm lần 2 khi đang nói: không chạy chồng');
  eq(rt.click(200, 150), null, 'bấm chỗ trống');
});

test('gửi tin: nhân vật khác nhận và làm; gửi tin rồi đợi', () => {
  const rt = new StageRuntime(proj([
    { name: 'A', lib: 'robo', scripts: [{ hat: 'flag', do: [['say_secs', 'Bạn ơi', 0.5], ['broadcast_wait', 'Đến lượt bạn'], ['say', 'Xong!']] }] },
    { name: 'B', lib: 'dog', scripts: [{ hat: 'receive', msg: 'đến lượt bạn', do: [['say_secs', 'Gâu gâu', 1]] }] },
  ]));
  rt.start();
  steps(rt, 20);
  eq(rt.rec.received.B, 1, 'tên tin không phân biệt hoa thường');
  steps(rt, 20);
  ok(!rt.rec.says.some((s) => s.text === 'Xong!'), 'A còn đợi B nói xong');
  steps(rt, 15);
  ok(rt.rec.says.some((s) => s.sprite === 'A' && s.text === 'Xong!'));
});

test('bản sao: tạo bản sao, khi bắt đầu là bản sao, xóa bản sao; va chạm giữa nhân vật', () => {
  const rt = new StageRuntime(proj([
    { name: 'Sao', lib: 'star', x: 0, y: 150, visible: false, scripts: [
      { hat: 'flag', do: [['repeat', 3, [['create_clone', '_myself_'], ['wait', 0.3]]]] },
      { hat: 'clone', do: [['show'], ['repeat_until', ['or', ['touching', 'Rổ'], ['<', ['y'], -150]], [['change_y', -10]]], ['delete_clone']] },
    ] },
    { name: 'Rổ', lib: 'heart', x: 0, y: -100 },
  ]), { watch: [['Sao', 'Rổ']] });
  rt.start();
  steps(rt, 12);
  eq(rt.sprites.filter((s) => s.isClone).length, 2, 'đang có 2 bản sao');
  steps(rt, 60);
  eq(rt.rec.clones, 3);
  eq(rt.sprites.filter((s) => s.isClone).length, 0, 'bản sao tự xóa khi chạm rổ');
  ok(rt.rec.touches['Sao|Rổ'] > 0, 'ghi nhận đã chạm');
  ok(!rt.running);
});

test('biến, phép toán, so sánh chữ / số, số ngẫu nhiên có hạt giống (tất định)', () => {
  const p = proj([{ name: 'R', lib: 'robo', scripts: [{ hat: 'flag', do: [
    ['set_var', 'điểm', 0], ['repeat', 5, [['change_var', 'điểm', 2]]],
    ['if', ['and', ['=', ['var', 'điểm'], 10], ['=', 'Xin', 'xin']], [['say', ['join', 'Điểm: ', ['var', 'điểm']]]]],
    ['set_var', 'n', ['random', 1, 100]], ['go_dummy_skip_never'] === undefined ? ['wait', 0] : ['wait', 0],
  ] }] }]);
  const a = new StageRuntime(p, { seed: 3 }); a.start(); steps(a, 20);
  const b = new StageRuntime(p, { seed: 3 }); b.start(); steps(b, 20);
  eq(a.vars.get('điểm'), 10);
  ok(a.rec.says.some((s) => s.text === 'Điểm: 10'));
  eq(a.vars.get('n'), b.vars.get('n'), 'cùng hạt giống -> cùng số ngẫu nhiên');
  ok(a.vars.get('n') >= 1 && a.vars.get('n') <= 100);
});

test('máy chấm: thao tác giả lập (giữ phím, bấm chuột) và các điều kiện', () => {
  const p = proj([{ name: 'R', lib: 'robo', x: 0, y: 0, scripts: [
    { hat: 'flag', do: [['forever', [['if', ['key_pressed', 'right'], [['change_x', 5]]], ['if', ['key_pressed', 'up'], [['change_y', 5]]]]]] },
    { hat: 'click', do: [['play', 'pop'], ['say_secs', 'A!', 0.5]] },
  ] }]);
  const lesson = normalizeStageLesson({
    id: 't', level: 22, starter: { sprites: [] },
    run: { time: 4, inputs: [{ t: 0.5, key: 'right', dur: 1 }, { t: 2, key: 'up', dur: 0.5 }, { t: 3, click: 'R' }] },
    pass: [{ type: 'axisMoved', sprite: 'R', axis: 'x', min: 100, from: 0.4, to: 1.6 }, { type: 'axisMoved', sprite: 'R', axis: 'y', min: 50, from: 1.9, to: 2.6 }],
    stars2: [{ type: 'said', sprite: 'R', text: 'a', from: 3 }, { type: 'soundPlayed' }],
    stars3: [{ type: 'maxBlocks', count: 4 }],
  });
  const r = gradeStage(lesson, p);
  eq([r.passed, r.stars, r.blocks], [true, 2, 11]);
  eq(r.items.stars3[0].ok, false, 'quá 4 khối');
});

test('mọi loại khối trong bảng mô tả đều được bộ chạy xử lý', () => {
  const src = readFileSync(new URL('../src/studio/runtime.js', import.meta.url), 'utf8');
  for (const op of Object.keys(STMTS)) ok(src.includes(`'st_${op}'`), 'thiếu lệnh ' + op);
  for (const op of Object.keys(EXPRS)) ok(src.includes(`'st_${op}'`), 'thiếu giá trị ' + op);
  ok(Object.keys(BY_TYPE).length >= 60);
});

// ---------------------------------------------------------------- bài học
const dir = new URL('../src/data/stage-lessons/', import.meta.url);
const lessonDefs = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'))) : [];
const levels = JSON.parse(readFileSync(new URL('../src/data/levels.json', import.meta.url), 'utf8'));

test('bài học sân khấu: đủ 3 chương, dữ liệu hợp lệ, đủ song ngữ, 3 gợi ý', () => {
  ok(lessonDefs.length >= 10, 'ít nhất 10 bài: ' + lessonDefs.length);
  const chapters = levels.filter((c) => c.track === 'scratch').map((c) => c.level);
  for (const ch of chapters) ok(lessonDefs.some((d) => d.level === ch), 'chương ' + ch + ' có bài');
  for (const d of lessonDefs) {
    const l = normalizeStageLesson(d);
    ok(chapters.includes(l.level), l.id + ': chương thuộc Level 2');
    ok(l.title.vi && l.title.en && l.goal.vi && l.goal.en && l.intro.vi && l.intro.en, l.id + ': song ngữ');
    eq(l.hints.length, 3, l.id + ': 3 gợi ý');
    ok(l.hints.every((h) => h.vi && h.en), l.id + ': gợi ý song ngữ');
    ok(l.pass.length >= 1 && l.solution && l.starter, l.id);
    eq(l.pass.length + l.stars2.length + l.stars3.length, [...(d.pass || []), ...(d.stars2 || []), ...(d.stars3 || [])].length, l.id + ': điều kiện hợp lệ');
  }
});

test('MỌI bài sân khấu: lời giải mẫu đạt 3 sao, chỉ dùng khối được phép; code khởi đầu chưa đạt', () => {
  for (const d of lessonDefs) {
    const l = normalizeStageLesson(d);
    const sol = gradeStage(l, l.solution);
    const failed = [...sol.items.pass, ...sol.items.stars2, ...sol.items.stars3].filter((x) => !x.ok).map((x) => JSON.stringify(x.check));
    eq([l.id, sol.stars], [l.id, 3], `${l.id}: lời giải chưa đạt — ${failed.join(' ')}`);
    eq(sol.rt.errors, [], l.id + ': không lỗi');
    if (l.allowed) {
      const allowed = new Set(l.allowed);
      const bad = [];
      for (const s of l.solution.sprites) for (const top of s.blocks.blocks) {
        const walk = (b) => { if (!b) return; if (!allowed.has(b.type)) bad.push(b.type); for (const i of Object.values(b.inputs || {})) { if (i.block) walk(i.block); } if (b.next) walk(b.next.block); };
        walk(top);
      }
      eq(bad, [], l.id + ': khối ngoài danh sách được phép');
    }
    const st = gradeStage(l, l.starter);
    ok(!st.passed, l.id + ': code khởi đầu không được đạt sẵn');
  }
});


// ---------------------------------------------------------------- ảnh / âm thanh tự tạo, đổi tên, bài giáo viên soạn
const IMG_SRC = 'data:image/png;base64,iVBORw0KGgo=';
const ASSETS = {
  images: { c1: { name: 'Mèo', kind: 'costume', src: IMG_SRC, w: 60, h: 40 }, c2: { name: 'Mèo 2', kind: 'costume', src: IMG_SRC, w: 30, h: 30 }, bg: { name: 'Nhà', kind: 'backdrop', src: IMG_SRC, w: 480, h: 360 }, bad: { name: 'x', kind: 'costume', src: 'javascript:alert(1)', w: 1, h: 1 } },
  sounds: { s1: { name: 'Meo', src: 'data:audio/webm;base64,AAAA', dur: 0.8 }, s2: { name: 'Hỏng', src: 'http://x/y.mp3', dur: 1 } },
};

test('ảnh và âm thanh tự tạo: chuẩn hóa (bỏ dữ liệu lạ), trang phục từ ảnh, phông nền tải lên, âm thanh tự ghi có độ dài', () => {
  const p = normalizeStageProject({
    backdrop: 'img:bg', assets: ASSETS,
    sprites: [
      { id: 'a', name: 'Mèo', costumes: [{ img: 'c1' }, { img: 'c2' }, { lib: 'dog', i: 1 }, { img: 'mat' }, { lib: 'khong-co', i: 0 }], blocks: { languageVersion: 0, blocks: [
        { type: 'st_when_flag', id: 'h', next: { block: { type: 'st_play_wait', id: 'p', fields: { SOUND: 'snd:s1' }, next: { block: { type: 'st_next_costume', id: 'n', next: { block: { type: 'st_next_backdrop', id: 'nb' } } } } } } }] } },
      { id: 'b', name: 'Chó', lib: 'dog', costumes: [{ img: 'bg' }] },
    ],
  });
  eq(Object.keys(p.assets.images).sort(), ['bg', 'c1', 'c2'], 'bỏ ảnh có địa chỉ lạ');
  eq(Object.keys(p.assets.sounds), ['s1'], 'bỏ âm thanh không phải data:');
  eq(p.sprites[0].costumes, [{ img: 'c1' }, { img: 'c2' }, { lib: 'dog', i: 1 }], 'bỏ trang phục không tồn tại');
  eq(p.sprites[1].costumes, undefined, 'ảnh phông nền không dùng làm trang phục được');
  eq(p.backdrop, 'img:bg');
  eq(normalizeStageProject({ backdrop: 'img:khong-co', sprites: [] }).backdrop, 'blank');
  const sounds = [];
  const rt = new StageRuntime(p, { onSound: (n, info) => sounds.push([n, info && info.dur]) });
  rt.start();
  eq([rt.sprites[0].ncost, Math.round(boundsOf(rt.sprites[0]).w)], [3, 60], 'cỡ theo ảnh');
  steps(rt, 20);
  eq([sounds[0], rt.sprites[0].costume], [['snd:s1', 0.8], 0], 'đang chờ phát xong âm thanh tự ghi (0,8 giây)');
  steps(rt, 10);
  eq([rt.sprites[0].costume, rt.backdrop], [1, 'blank'], 'trang phục tiếp theo; phông nền tiếp theo quay vòng cả phông tải lên');
  const g = gradeStage(normalizeStageLesson({ id: 't', level: 21, starter: p, solution: p, run: { time: 2 }, pass: [{ type: 'soundPlayed', sound: 'snd:s1' }, { type: 'costumeChanges', sprite: 'Mèo', min: 1 }] }), p);
  eq(g.stars, 3, 'máy chấm nhận âm thanh tự ghi');
});

test('tâm xoay của trang phục tự vẽ: nhân vật đứng tại tâm xoay; khung bao (va chạm), lật và xoay theo tâm', () => {
  const p = normalizeStageProject({ assets: { images: { c: { name: 'c', kind: 'costume', src: IMG_SRC, w: 60, h: 40, cx: 0, cy: 40 } } }, sprites: [{ id: 'a', name: 'A', costumes: [{ img: 'c' }], x: 10, y: 20, dir: 90 }] });
  eq([p.assets.images.c.cx, p.assets.images.c.cy], [0, 40]);
  const rt = new StageRuntime(p);
  const s = rt.sprites[0];
  const b = boundsOf(s);
  eq([b.l, b.r, b.b, b.t], [10, 70, 20, 60], 'tâm ở góc dưới trái: hình nằm phía trên bên phải điểm (x, y)');
  s.dir = -90; s.rotation = 'left-right';
  const f = boundsOf(s);
  eq([f.l, f.r, f.b, f.t], [-50, 10, 20, 60], 'lật trái / phải quanh tâm');
  s.rotation = 'all'; s.dir = 180;
  const r = boundsOf(s);
  eq([Math.round(r.l), Math.round(r.r), Math.round(r.b), Math.round(r.t)], [10, 50, -40, 20], 'quay xuống dưới (90° theo chiều kim đồng hồ) quanh tâm: hình sang phải và xuống dưới');
  const q = normalizeStageProject({ assets: { images: { c: { name: 'c', kind: 'costume', src: IMG_SRC, w: 60, h: 40 } } }, sprites: [] });
  eq([q.assets.images.c.cx, q.assets.images.c.cy], [30, 20], 'không ghi tâm: giữa hình');
});

test('đổi tên nhân vật / xóa âm thanh, phông nền: các ô chọn trong mọi kịch bản đổi theo', () => {
  const p = proj([
    { name: 'Mèo', lib: 'ball', scripts: [{ hat: 'flag', do: [['goto', 'Chuột'], ['create_clone', 'Chuột'], ['if', ['touching', 'Chuột'], [['say', 'Bắt được!']]], ['play', 'pop']] }] },
    { name: 'Chuột', lib: 'star', scripts: [{ hat: 'flag', do: [['point_towards', 'Mèo'], ['backdrop', 'sea']] }] },
  ]);
  eq(replaceFieldValues(p, 'target', 'Chuột', 'Chuột nhắt'), 3);
  const types = [];
  walkScripts(p, (b) => { if (b.fields && b.fields.TARGET) types.push(b.fields.TARGET); });
  eq(types, ['Chuột nhắt', 'Chuột nhắt', 'Chuột nhắt', 'Mèo']);
  eq(replaceFieldValues(p, 'sound', 'pop', 'ding'), 1);
  eq(replaceFieldValues(p, 'backdrop', 'sea', 'blank'), 1);
  eq(replaceFieldValues(p, 'target', 'Không có', 'X'), 0);
});

test('bài sân khấu giáo viên soạn (dự án đầy đủ, khối được phép ghi bằng tên đầy đủ): chuẩn hóa, chấm 3 sao; gói bài học nhận bài sân khấu', () => {
  const starter = normalizeStageProject(newStageProject('', 'vi'));
  const solution = JSON.parse(JSON.stringify(starter));
  solution.sprites[0].blocks.blocks[0].next = { block: { type: 'st_say_secs', id: 'say', inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'Chào cô!' } } }, SECS: { shadow: { type: 'math_number', fields: { NUM: 1 } } } } } };
  const def = {
    kind: 'stage', id: 'gv-sk', level: 21, order: 100,
    title: { vi: 'Rô-bô chào cô', en: '' }, goal: { vi: 'Nói chào', en: '' }, intro: { vi: '', en: '' },
    hints: [{ vi: 'a', en: '' }, { vi: 'b', en: '' }, { vi: 'c', en: '' }],
    blocks: ['@events', 'st_say_secs', 'st_wait'], starter, solution, run: { time: 3, inputs: [{ t: 0.5, key: 'space', dur: 0.2 }] },
    pass: [{ type: 'said', sprite: 'Nam', text: 'chào' }], stars2: [{ type: 'uses', blocks: ['st_say_secs'] }], stars3: [{ type: 'maxBlocks', count: 3 }],
  };
  const l = normalizeStageLesson(def);
  ok(l.allowed.includes('st_say_secs') && l.allowed.includes('st_when_flag') && !l.allowed.includes('st_move'), 'khối được phép');
  eq([gradeStage(l, l.solution).stars, gradeStage(l, l.starter).stars], [3, 0]);
  eq(normalizeStageLesson({ ...def, solution: null }).solution.sprites.length, 1, 'chưa có lời giải: dùng tạm dự án khởi đầu');
  const pack = parsePack(JSON.parse(JSON.stringify(buildPack({ name: 'Gói sân khấu', lessons: [def], fields: [] }))));
  eq(pack.lessons[0].kind, 'stage');
  let code = null;
  try { parsePack(buildPack({ name: 'Hỏng', lessons: [{ kind: 'stage', id: 'x', starter: 'hỏng' }], fields: [] })); } catch (e) { code = e.code; }
  eq(code, 'lesson', 'bài sân khấu hỏng bị từ chối');
});

await run('Sân khấu (Level 2): bộ chạy, máy chấm, bài học');
