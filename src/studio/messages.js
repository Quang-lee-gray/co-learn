// Nhãn điều kiện chấm của bài sân khấu (tiếng Việt / tiếng Anh). **đậm** được hiện đậm trên giao diện.
import { blockTypeOf } from './grader.js';
import { T_EDGE } from './spec.js';

const BLOCK_NAMES = {
  vi: {
    st_say_secs: 'nói … trong … giây', st_repeat: 'lặp lại', st_forever: 'lặp lại mãi mãi', st_bounce: 'nếu chạm cạnh, bật lại',
    st_rotation_style: 'kiểu xoay', st_wait: 'đợi', st_glide_xy: 'lướt', st_broadcast_wait: 'gửi tin … và đợi', st_delete_clone: 'xóa bản sao này',
    st_when_flag: 'khi bấm Chạy', st_backdrop: 'đổi phông nền', variables_set: 'đặt biến', st_show_var: 'hiện biến', math_random_int: 'số ngẫu nhiên',
    st_next_costume: 'trang phục tiếp theo', st_when_key: 'khi bấm phím', st_key_pressed: 'phím … đang được bấm?', st_create_clone: 'tạo bản sao',
  },
  en: {
    st_say_secs: 'say … for … seconds', st_repeat: 'repeat', st_forever: 'forever', st_bounce: 'if on edge, bounce',
    st_rotation_style: 'rotation style', st_wait: 'wait', st_glide_xy: 'glide', st_broadcast_wait: 'broadcast … and wait', st_delete_clone: 'delete this clone',
    st_when_flag: 'when Run pressed', st_backdrop: 'switch backdrop', variables_set: 'set variable', st_show_var: 'show variable', math_random_int: 'pick random',
    st_next_costume: 'next costume', st_when_key: 'when key pressed', st_key_pressed: 'key … pressed?', st_create_clone: 'create clone',
  },
};
// giao diện đặt hàm lấy tên khối đầy đủ (từ chữ trên khối); chạy trong Node thì dùng bảng ngắn ở trên
let namer = null;
export function setStageBlockNamer(fn) { namer = fn; }
const blockName = (b, lang) => {
  const type = blockTypeOf(b);
  return BLOCK_NAMES[lang][type] || (namer && namer(type, lang)) || b;
};
const list = (arr, lang) => arr.map((b) => `**${blockName(b, lang)}**`).join(lang === 'en' ? ' and ' : ' và ');

function region(c, lang) {
  const parts = [];
  if (c.x1 !== undefined) parts.push(`x ≥ ${c.x1}`);
  if (c.x2 !== undefined) parts.push(`x ≤ ${c.x2}`);
  if (c.y1 !== undefined) parts.push(`y ≥ ${c.y1}`);
  if (c.y2 !== undefined) parts.push(`y ≤ ${c.y2}`);
  return parts.join(lang === 'en' ? ', ' : ', ');
}

export function stageCheckLabel(c, lang = 'vi') {
  const en = lang === 'en';
  const sp = c.sprite ? `**${c.sprite}**` : (en ? 'a character' : 'một nhân vật');
  switch (c.type) {
    case 'said': return c.text ? (en ? `${sp} says “${c.text}”` : `${sp} nói “${c.text}”`) : (en ? `${sp} says something` : `${sp} nói gì đó`) + (c.from ? (en ? ' (after the right moment)' : ' (đúng lúc)') : '');
    case 'costumeChanges': return en ? `${sp} changes costume at least ${c.min || 1} times` : `${sp} đổi trang phục ít nhất ${c.min || 1} lần`;
    case 'moved': return en ? `${sp} moves at least ${c.min} steps` : `${sp} di chuyển ít nhất ${c.min} bước`;
    case 'reached': return en ? `${sp} reaches ${region(c, lang)}` : `${sp} tới được chỗ ${region(c, lang)}`;
    case 'endIn': return en ? `${sp} ends at ${region(c, lang)}` : `${sp} dừng ở chỗ ${region(c, lang)}`;
    case 'axisMoved': {
      const dir = c.axis === 'y' ? (c.min >= 0 ? (en ? 'up' : 'lên') : (en ? 'down' : 'xuống')) : (c.min >= 0 ? (en ? 'right' : 'sang phải') : (en ? 'left' : 'sang trái'));
      return en ? `${sp} moves ${dir} when the key is pressed` : `${sp} đi ${dir} khi bấm phím`;
    }
    case 'soundPlayed': return en ? `Plays a sound${(c.min || 1) > 1 ? ` (${c.min} times)` : ''}` : `Phát âm thanh${(c.min || 1) > 1 ? ` (${c.min} lần)` : ''}`;
    case 'broadcast': return en ? 'Broadcasts a message' : 'Gửi tin nhắn';
    case 'received': return en ? `${sp} receives the message` : `${sp} nhận được tin nhắn`;
    case 'touched': return en ? `${sp} touches **${c.target === T_EDGE ? 'the edge' : c.target}**` : `${sp} chạm **${c.target === T_EDGE ? 'cạnh sân khấu' : c.target}**`;
    case 'varEquals': return en ? `Variable **${c.name}** equals ${c.value} at the end` : `Cuối cùng biến **${c.name}** bằng ${c.value}`;
    case 'varAtLeast': return en ? `Variable **${c.name}** reaches at least ${c.min}` : `Biến **${c.name}** đạt ít nhất ${c.min}`;
    case 'clones': return en ? `Creates at least ${c.min} clones` : `Tạo ít nhất ${c.min} bản sao`;
    case 'penLength': return en ? `Draws with the pen (at least ${c.min} steps of line)` : `Vẽ bằng bút (nét dài ít nhất ${c.min} bước)`;
    case 'backdropChanged': return en ? `Changes the backdrop at least ${c.min || 1} times` : `Đổi phông nền ít nhất ${c.min || 1} lần`;
    case 'sizeChanged': return en ? `${sp} changes size` : `${sp} đổi kích thước`;
    case 'uses': return en ? `Uses ${list(c.blocks || [], lang)}` : `Dùng khối ${list(c.blocks || [], lang)}`;
    case 'usesAny': return en ? `Uses ${(c.blocks || []).map((b) => `**${blockName(b, lang)}**`).join(' or ')}` : `Dùng khối ${(c.blocks || []).map((b) => `**${blockName(b, lang)}**`).join(' hoặc ')}`;
    case 'maxBlocks': return en ? `At most **${c.count}** blocks` : `Dùng tối đa **${c.count}** khối`;
    case 'noErrors': return en ? 'No errors' : 'Không có lỗi';
    default: return c.type;
  }
}
