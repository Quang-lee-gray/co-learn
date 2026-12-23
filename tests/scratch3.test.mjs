// Kiểm thử bộ khối Scratch 3 của Level 2 (bản 2.21): bảng lệnh đúng nhóm và thứ tự của Scratch (lõi + Bút vẽ + Âm nhạc),
// các khối mới chạy đúng: hiệu ứng, lớp, âm lượng / hiệu ứng âm thanh, hỏi – trả lời, danh sách, khối của tôi,
// phép toán kiểu Scratch, khi phông nền đổi / khi đồng hồ >, dừng kịch bản khác, đóng dấu, màu bút, âm nhạc (nhịp).
// Chạy: node tests/scratch3.test.mjs
import { test, eq, ok, near, run } from './lib/assert.mjs';
import { HATS, STMTS, EXPRS } from '../src/studio/spec.js';
import { expandProject } from '../src/studio/compact.js';
import { StageRuntime } from '../src/studio/runtime.js';

const visible = (cat) => [
  ...Object.entries(HATS).filter(([, s]) => s.cat === cat).map(([op]) => op),
  ...Object.entries(STMTS).filter(([op, s]) => s.cat === cat && !s.hidden && !op.startsWith('list_') && !['show_var', 'hide_var'].includes(op)).map(([op]) => op),
  ...Object.entries(EXPRS).filter(([op, s]) => s.cat === cat && !s.hidden && !op.startsWith('list_')).map(([op]) => op),
];

test('bảng lệnh theo đúng Scratch 3: Chuyển động, Hiển thị, Âm thanh, Sự kiện, Điều khiển, Cảm biến, Phép toán + Bút vẽ, Âm nhạc', () => {
  eq(visible('motion').length, 18, 'Chuyển động 18 khối');
  eq(visible('looks'), ['say_secs', 'say', 'think_secs', 'think', 'switch_costume', 'next_costume', 'backdrop', 'next_backdrop', 'change_size', 'set_size', 'effect_change', 'effect_set', 'effect_clear', 'show', 'hide', 'layer_go', 'layer_move', 'costume_of', 'backdrop_of', 'size']);
  eq(visible('sound'), ['play_wait', 'play', 'stop_sounds', 'sound_effect_change', 'sound_effect_set', 'sound_effects_clear', 'volume_change', 'volume_set', 'volume']);
  eq(visible('events'), ['flag', 'key', 'click', 'backdrop_switch', 'greater', 'receive', 'broadcast', 'broadcast_wait']);
  eq(visible('control'), ['clone', 'wait', 'repeat', 'forever', 'if', 'if_else', 'wait_until', 'repeat_until', 'stop', 'create_clone', 'delete_clone']);
  eq(visible('sensing'), ['ask', 'set_drag', 'reset_timer', 'touching', 'touching_color', 'color_touching', 'distance_to', 'answer', 'key_pressed', 'mouse_down', 'mouse_x', 'mouse_y', 'loudness', 'timer', 'of', 'current', 'days_since', 'username']);
  eq(visible('operators'), ['add', 'sub', 'mul', 'div', 'random', 'gt', 'lt', 'eq', 'and', 'or', 'not', 'join', 'letter', 'length', 'contains', 'mod', 'round', 'mathop']);
  eq(visible('pen'), ['pen_clear', 'stamp', 'pen_down', 'pen_up', 'pen_color', 'pen_param_change', 'pen_param_set', 'pen_size_change', 'pen_size']);
  eq(visible('music'), ['drum', 'rest', 'note', 'instrument', 'tempo_set', 'tempo_change', 'tempo']);
});

// dự án một nhân vật; scripts: [{ hat, do }]
const proj = (scripts, extra = {}) => expandProject({ backdrop: 'sky', sprites: [{ name: 'Mèo', lib: 'quang', x: 0, y: 0, scripts }, ...(extra.sprites || [])], variables: extra.variables || [] });
const L = (name) => ({ id: 'L_' + name });
function runFor(project, secs, opts = {}) {
  const rt = new StageRuntime(project, { seed: 1, ...opts });
  rt.start();
  for (let i = 0; i < secs * 30; i++) rt.step();
  return rt;
}

test('hiệu ứng, lớp, âm lượng, hiệu ứng âm thanh, đổi trang phục theo ô chọn', () => {
  const rt = runFor(proj([{ hat: 'flag', do: [['effect_change', 'ghost', 30], ['effect_set', 'color', 250], ['effect_change', 'brightness', 500], ['volume_change', -30], ['sound_effect_set', 'pitch', 50], ['switch_costume', '2']] }]), 0.2);
  const sp = rt.sprites[0];
  eq([sp.effects.ghost, sp.effects.color, sp.effects.brightness, sp.volume, sp.soundFx.pitch, sp.costume], [30, 50, 100, 70, 50, 1]);
  const rt2 = runFor(expandProject({ backdrop: 'sky', sprites: [{ name: 'A', lib: 'quang', scripts: [{ hat: 'flag', do: [['layer_go', 'back']] }] }, { name: 'B', lib: 'quang', scripts: [{ hat: 'flag', do: [['layer_move', 'backward', 1]] }] }] }), 0.1);
  const [a, b] = rt2.sprites;
  ok(a.layer < b.layer || b.layer < a.layer, 'đổi lớp');
});

test('hỏi – trả lời (đợi đến khi có câu trả lời), phép toán kiểu Scratch, chữ', () => {
  const prj = proj([{ hat: 'flag', do: [['ask', 'Tên?'], ['say', ['join', ['answer'], ['letter', 2, 'abc']]], ['set_var', 'k', ['mathop', 'sqrt', 16]], ['change_var', 'k', ['mod', -7, 3]]] }], { variables: ['k'] });
  const rt = new StageRuntime(prj, { seed: 1 });
  rt.start();
  for (let i = 0; i < 10; i++) rt.step();
  ok(rt.asking && rt.sprites[0].say && rt.sprites[0].say.text === 'Tên?', 'đang hỏi, nhân vật nói câu hỏi');
  rt.provideAnswer('An');
  for (let i = 0; i < 5; i++) rt.step();
  eq(rt.sprites[0].say.text, 'Anb');
  eq(rt.vars.get('k'), 6, 'sqrt(16) + (−7 mod 3 = 2)');
});

test('danh sách: thêm, chèn, thay, xóa, vị trí, độ dài, có chứa; hiện danh sách', () => {
  const prj = proj([{ hat: 'flag', do: [['list_add', 'táo', 'quả'], ['list_add', 'cam', 'quả'], ['list_insert', 'mít', 1, 'quả'], ['list_replace', 3, 'quả', 'ổi'], ['list_delete', 2, 'quả'], ['list_show', 'quả'],
    ['say', ['join', ['list_item', 1, 'quả'], ['list_length', 'quả']]], ['set_var', 'v', ['list_index', 'ổi', 'quả']]] }], { variables: ['v'] });
  ok(prj.variables.some((v) => v.name === 'quả' && v.type === 'list'), 'danh sách là biến loại list');
  const rt = runFor(prj, 0.3);
  eq(rt.lists.get('quả'), ['mít', 'ổi']);
  eq(rt.sprites[0].say.text, 'mít2');
  eq(rt.vars.get('v'), 2);
  eq(rt.monitorList().find((m) => m.list).list, ['mít', 'ổi']);
});

test('khối của tôi có tham số; khi phông nền đổi thành …; khi đồng hồ > …; dừng kịch bản khác; đóng dấu; màu bút', () => {
  const prj = proj([{ hat: 'flag', do: [['backdrop', 'space'], ['pen_param_set', 'color', 0], ['pen_param_change', 'brightness', -50], ['stamp']] }]);
  // khối của tôi: định nghĩa "nhảy (n)" + gọi
  const sb = prj.sprites[0].blocks.blocks;
  sb.push({ type: 'procedures_defnoreturn', x: 300, y: 30, fields: { NAME: 'nhảy' }, extraState: { params: [{ name: 'n', id: 'pn' }] }, inputs: { STACK: { block: { type: 'st_change_y', inputs: { N: { block: { type: 'variables_get', fields: { VAR: { id: 'pn' } } } } } } } } });
  sb[0].next.block.next.block.next.block.next.block.next = { block: { type: 'procedures_callnoreturn', extraState: { name: 'nhảy', params: ['n'] }, inputs: { ARG0: { shadow: { type: 'math_number', fields: { NUM: 25 } } } } } };
  sb.push({ type: 'st_when_backdrop', x: 600, y: 30, fields: { BACKDROP: 'space' }, next: { block: { type: 'st_say', inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'Vũ trụ!' } } } } } } });
  sb.push({ type: 'st_when_greater', x: 600, y: 200, fields: { WHAT: 'timer' }, inputs: { N: { shadow: { type: 'math_number', fields: { NUM: 0.3 } } } }, next: { block: { type: 'st_change_x', inputs: { N: { shadow: { type: 'math_number', fields: { NUM: 40 } } } } } } });
  prj.variables.push({ id: 'pn', name: 'n' });
  const rt = runFor(prj, 0.6);
  const sp = rt.sprites[0];
  eq([sp.y, sp.x], [25, 40], 'khối của tôi (y + 25) và khi đồng hồ > 0,3 (x + 40)');
  eq(sp.say && sp.say.text, 'Vũ trụ!');
  ok(rt.penLines.some((l) => l.stamp), 'đã đóng dấu');
  eq(sp.penColor, '#800000', 'màu bút: đỏ (màu 0), độ sáng 50');
  const rt2 = runFor(proj([{ hat: 'flag', do: [['forever', [['change_x', 1]]]] }, { hat: 'flag', do: [['wait', 0.2], ['stop', 'other']] }]), 0.6);
  ok(rt2.sprites[0].x < 10 && rt2.sprites[0].x > 3, 'dừng kịch bản khác của nhân vật: ' + rt2.sprites[0].x);
});

test('âm nhạc: chơi nốt / trống / nghỉ theo nhịp độ, đổi nhạc cụ, nhịp độ', () => {
  const notes = [];
  const prj = proj([{ hat: 'flag', do: [['tempo_set', 120], ['instrument', '3'], ['note', 60, 1], ['drum', '2', 0.5], ['rest', 0.5], ['tempo_change', 30], ['say', ['tempo']]] }]);
  const rt = new StageRuntime(prj, { seed: 1, onNote: (n, s, i) => notes.push(['note', n, s, i]), onDrum: (d) => notes.push(['drum', d]) });
  rt.start();
  let t = 0;
  while (rt.running && t < 300) { rt.step(); t++; }
  eq(notes, [['note', 60, 0.5, 3], ['drum', 2]]);
  near(rt.time, 1.0, 0.1, '1 nhịp + 0,5 + 0,5 nhịp ở 120 nhịp/phút = 1 giây');
  eq(rt.sprites[0].say.text, '150');
});

test('phần mở rộng (bản 2.21.0-beta.8): Makey Makey, Văn bản thành Tiếng nói, Cảm biến Video; dự án nhớ phần mở rộng', async () => {
  // Makey Makey: khi bấm phím, khi bấm theo thứ tự, phím được bấm?
  const mk = proj([{ hat: 'makey_key', key: 'space', do: [['change_x', 10]] }, { hat: 'makey_seq', key: 'left up right', do: [['change_y', 10]] }]);
  const rt = new StageRuntime(mk, { seed: 1 });
  rt.start();
  const tap = (k) => { rt.keyDown(k); for (let i = 0; i < 3; i++) rt.step(); rt.keyUp(k); };
  tap('space');
  eq(rt.sprites[0].x, 10, 'khi bấm phím cách');
  tap('right'); tap('left'); tap('up');
  eq(rt.sprites[0].y, 0, 'chưa đủ chuỗi ← ↑ →');
  tap('right');
  eq(rt.sprites[0].y, 10, 'bấm ← ↑ → theo thứ tự');
  // Văn bản thành Tiếng nói: đặt giọng, ngôn ngữ; đọc xong mới chạy tiếp
  const said = [];
  let finish = null;
  const tts = proj([{ hat: 'flag', do: [['tts_voice', 'giant'], ['tts_lang', 'en'], ['tts_speak', 'hello'], ['say', 'xong']] }]);
  const rt2 = new StageRuntime(tts, { seed: 1, onSpeak: (text, o, done) => { said.push([text, o.voice, o.lang]); finish = done; } });
  rt2.start();
  for (let i = 0; i < 10; i++) rt2.step();
  eq(said, [['hello', 'giant', 'en']]);
  ok(!rt2.sprites[0].say, 'đang đọc: chưa chạy khối tiếp theo');
  finish();
  for (let i = 0; i < 3; i++) rt2.step();
  eq(rt2.sprites[0].say && rt2.sprites[0].say.text, 'xong', 'đọc xong mới nói "xong"');
  // Cảm biến Video: không có camera -> chuyển động 0, hướng 90
  const vid = proj([{ hat: 'flag', do: [['say', ['video_sense', 'motion', 'sprite']]] }]);
  const rt3 = runFor(vid, 0.2);
  eq(rt3.sprites[0].say.text, '0');
  const rt4 = runFor(vid, 0.2, { videoState: 'on', video: { motion: (r) => (r ? 42 : 7), direction: () => 90 } });
  eq(rt4.sprites[0].say.text, '42', 'chuyển động trên nhân vật (camera giả)');
  // dự án nhớ phần mở rộng: đã thêm + đang có khối trong kịch bản (dự án cũ)
  const { normalizeStageProject } = await import('../src/studio/model.js');
  const p = normalizeStageProject({ ...proj([{ hat: 'flag', do: [['pen_down']] }]), extensions: ['tts', 'bogus'] });
  eq(p.extensions, ['pen', 'tts']);
});

await run('Scratch 3 (Level 2)');
