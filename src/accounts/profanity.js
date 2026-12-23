// Che từ tục tĩu / khiếm nhã trong bình luận (bản 2.21.0-beta.18): thay mỗi chữ của từ bị cấm bằng dấu *.
// Dùng chung ở máy chủ (che khi trả bình luận về) và ở trình duyệt (kiểm thử, xem trước).
//
// Nguyên tắc tránh che nhầm:
//  - từ có dấu được so đúng dấu: "đụ" bị che nhưng "du lịch" thì không, "đĩ" bị che nhưng "đi" thì không;
//  - dạng không dấu chỉ dùng khi không trùng từ thường: "dm", "vcl", "dit me"… (KHÔNG dùng "deo" vì trùng "đeo huy hiệu",
//    "cac" trùng "các", "buoi" trùng "buổi", "lon" trùng "lon nước");
//  - chỉ khớp trọn từ (trước và sau không dính chữ / số).
// Bắt được các kiểu lách thường gặp: VIẾT HOA, kéo dài chữ ("đụuuu"), chèn dấu chấm / gạch / sao giữa các chữ ("đ.m", "f*ck").

// từ / cụm từ có dấu (so đúng dấu)
const VI_EXACT = [
  'đụ', 'đù má', 'đụ má', 'đụ mẹ', 'địt', 'đĩ', 'đĩ mẹ', 'đéo', 'lồn', 'buồi', 'cặc', 'cứt',
  'mẹ mày', 'bố mày', 'con mẹ mày', 'mả mẹ', 'tổ sư', 'tiên sư', 'cha mày',
  'ngu', 'đồ ngu', 'thằng ngu', 'con ngu', 'ngu học', 'óc chó', 'óc lợn', 'óc trâu', 'đần', 'đần độn', 'thằng đần',
  'mất dạy', 'vô học', 'khốn nạn', 'chó má', 'đồ chó', 'thằng chó', 'súc vật', 'đồ điên', 'thằng điên',
  'câm mồm', 'câm miệng', 'im mồm', 'cút đi', 'đồ khốn', 'thằng khốn', 'chết đi', 'vãi lồn', 'vãi cả lồn',
];
// dạng không dấu / viết tắt không trùng từ thường
const VI_PLAIN = [
  'dm', 'đm', 'dmm', 'đmm', 'dcm', 'đcm', 'dkm', 'đkm', 'đmcs', 'dmcs', 'vcl', 'vkl', 'vcc', 'vl', 'vler', 'cl', 'clgt', 'cmnr', 'cc', 'loz',
  // "lon" / "cac" đứng riêng KHÔNG che (trùng "các bạn", "lớn", "lon nước" khi gõ không dấu) — chỉ che dạng lách và cụm tục rõ ràng
  'l0n', 'lìn', 'c4c', 'c@c', 'cặk', 'kặc', 'kac', 'cak', 'con cac', 'cai cac', 'vai cac', 'vai lon', 'vai ca lon', 'lon me', 'lon ma', 'an loz',
  'dit', 'dit me', 'ditme', 'du ma', 'du me', 'dume', 'duma', 'dmay', 'đmay', 'do ngu', 'oc cho', 'oc lon', 'mat day', 'khon nan', 'suc vat', 'cam mom', 'im mom',
];
// tiếng Anh: gốc từ — được che cả khi có đuôi (fucking, shitty…)
const EN_ROOT = ['fuck', 'fck', 'fuk', 'shit', 'bitch', 'asshole', 'bastard', 'motherfucker', 'cunt', 'dumbass', 'jackass'];
const EN_EXACT = ['ass', 'dick', 'pussy', 'wtf', 'stfu', 'idiot', 'moron', 'retard'];

const SEP = '[._\\-*~+]*';           // ký tự chèn giữa các chữ để lách
const esc = (c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function termPattern(term, suffix) {
  // mỗi chữ được lặp lại (kể cả lặp bằng chữ không dấu: "đụuuu")
  const rep = (ch) => { const base = ch.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC'); return base && base !== ch ? `${esc(ch)}(?:${esc(ch)}|${esc(base)})*` : `${esc(ch)}+`; };
  const words = term.split(' ').map((w) => [...w].map(rep).join(SEP));
  return words.join('[\\s._\\-*~+]+') + (suffix ? '[\\p{L}]*' : '');
}

const ALL = [
  ...VI_EXACT.map((t) => termPattern(t, false)),
  ...VI_PLAIN.map((t) => termPattern(t, false)),
  ...EN_ROOT.map((t) => termPattern(t, true)),
  ...EN_EXACT.map((t) => termPattern(t, false)),
].sort((a, b) => b.length - a.length);   // cụm dài khớp trước

const RE = new RegExp(`(?<![\\p{L}\\p{N}])(?:${ALL.join('|')})(?![\\p{L}\\p{N}])`, 'giu');

// Trả về { text, masked }: text đã thay chữ / số trong từ bị cấm bằng '*', giữ nguyên khoảng trắng.
export function maskProfanity(input) {
  if (typeof input !== 'string' || !input) return { text: input || '', masked: false };
  const src = input.normalize('NFC');
  let masked = false;
  const text = src.replace(RE, (m) => { masked = true; return m.replace(/[^\s]/gu, '*'); });
  return { text, masked };
}

export const hasProfanity = (s) => maskProfanity(s).masked;
