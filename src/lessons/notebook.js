// Sổ tay khối lệnh (bản 2.21.0-beta.10): tự tạo thẻ ghi nhớ từ những khối em ĐÃ DÙNG trong bài làm của mình.
// Mỗi loại khối một thẻ: mặt trước là chính khối đó (lấy từ code của em, có số / lựa chọn em đã đặt), mặt sau là
// khối làm gì + em dùng lần đầu ở bài nào, bao nhiêu lần. Ôn theo kiểu hộp Leitner: nhớ -> lên hộp, quên -> về hộp 0.
// Hàm thuần — dễ kiểm thử; trạng thái thẻ nằm trong tiến độ (progress.cards), được đồng bộ như sao.

// khối không làm thẻ: khối bắt đầu, số / chữ, ghi chú
const SKIP = new Set(['rb_start', 'math_number', 'text', 'go_when_started', 'go_comment', 'rb_comment']);
export const BOX_DAYS = [0, 1, 2, 4, 8, 16];       // hộp 0: ôn lại ngay trong buổi; hộp 5: 16 ngày sau
const DAY = 86400_000;
const SOON = 10 * 60_000;                         // quên: ôn lại sau 10 phút

const clone = (x) => JSON.parse(JSON.stringify(x));

// khối mẫu để vẽ trên thẻ: bỏ khối nối phía dưới và khối nằm trong miệng khối chữ C (chỉ giữ ô giá trị)
export function cardSample(block, statements) {
  const b = clone(block);
  delete b.next;
  delete b.id;
  for (const [name, inp] of Object.entries(b.inputs || {})) {
    if (inp.block && statements && statements.has(inp.block.type)) delete b.inputs[name];
  }
  const strip = (x) => { if (!x || typeof x !== 'object') return; delete x.id; for (const i of Object.values(x.inputs || {})) { strip(i.block); strip(i.shadow); } };
  strip(b);
  return b;
}

// Các khối em đã dùng: duyệt code của từng bài (theo thứ tự bài) -> Map loại khối -> { count, lessons, firstLesson, sample }
export function usedBlocks(progress, lessons, { statements, extra = [] } = {}) {
  const out = new Map();
  const visit = (b, lessonId, vars) => {
    if (!b || typeof b !== 'object') return;
    if (!SKIP.has(b.type) && typeof b.type === 'string') {
      let e = out.get(b.type);
      if (!e) { e = { type: b.type, count: 0, lessons: [], firstLesson: lessonId, sample: cardSample(b, statements), vars: vars || [] }; out.set(b.type, e); }
      e.count++;
      if (lessonId && !e.lessons.includes(lessonId)) e.lessons.push(lessonId);
    }
    for (const inp of Object.values(b.inputs || {})) visit(inp.block, lessonId, vars);
    if (b.next) visit(b.next.block, lessonId, vars);
  };
  const codeBlocks = (code) => (code && code.blocks && code.blocks.blocks && code.blocks.blocks.blocks) || [];
  for (const l of lessons || []) {
    const e = progress.lessons[l.id];
    if (!e || !e.code || e.code.mode === 'python') continue;
    for (const b of codeBlocks(e.code)) visit(b, l.id, e.code.blocks.variables);
  }
  // dự án tự do của em (không thuộc bài nào)
  for (const doc of extra) for (const b of (doc && doc.blocks && doc.blocks.blocks) || []) visit(b, null, doc.variables);
  return out;
}

// Thứ tự ôn: thẻ đến hạn (hộp thấp trước), rồi thẻ mới, rồi thẻ chưa đến hạn (gần hạn trước)
export function deck(used, cards, now = Date.now()) {
  const list = [...used.values()].map((u) => ({ ...u, card: cards[u.type] || null }));
  const rank = (x) => (!x.card ? 1 : x.card.due <= now ? 0 : 2);
  return list.sort((a, b) => rank(a) - rank(b)
    || (rank(a) === 0 ? a.card.box - b.card.box || a.card.due - b.card.due : 0)
    || (rank(a) === 2 ? a.card.due - b.card.due : 0)
    || (a.firstLesson && b.firstLesson ? 0 : a.firstLesson ? -1 : b.firstLesson ? 1 : 0));
}

export function dueCount(used, cards, now = Date.now()) {
  let n = 0;
  for (const u of used.values()) { const c = cards[u.type]; if (!c || c.due <= now) n++; }
  return n;
}

// Em bấm "Nhớ rồi" (remembered = true) hoặc "Chưa nhớ"
export function reviewCard(progress, type, remembered, now = Date.now()) {
  const cur = progress.cards[type] || { box: 0, due: 0, seen: 0, updatedAt: 0 };
  const box = remembered ? Math.min(5, cur.box + 1) : 0;
  const due = remembered ? now + BOX_DAYS[box] * DAY : now + SOON;
  progress.cards[type] = { box, due, seen: cur.seen + 1, updatedAt: now };
  progress.updatedAt = now;
  return progress.cards[type];
}
