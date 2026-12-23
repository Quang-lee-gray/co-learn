// "Code bị nguyền" – Debug Rush (bản 2.21.0-beta.10): lấy lời giải mẫu (khối lệnh) của một bài, cài 1–3 "lời nguyền"
// (lỗi) rồi giao cho em sửa trong thời gian giới hạn. Các kiểu lỗi — đúng những lỗi học sinh hay mắc:
//   num   đổi một con số (quãng đường, góc, số lần lặp…)
//   pick  đổi một lựa chọn trong ô thả xuống (tiến ↔ lùi, phải ↔ trái, < ↔ >, màu…)
//   drop  xóa mất một khối lệnh
//   swap  đổi chỗ hai khối lệnh liền nhau
// Hàm thuần, tất định theo "hạt giống" (seed): cùng bài + cùng seed -> cùng bản bị nguyền. Bên gọi đưa vào hàm
// fails(state) để kiểm tra bản bị nguyền THẬT SỰ chưa đạt bài (chạy bộ chấm) — lỗi vô hại thì chọn lỗi khác.

const STATEMENT_EXTRA = new Set(['variables_set', 'math_change', 'procedures_callnoreturn', 'text_print', 'controls_if', 'controls_repeat_ext']);
const OPPOSITE = {
  forward: 'reverse', reverse: 'forward', right: 'left', left: 'right', LT: 'GT', GT: 'LT', LTE: 'GTE', GTE: 'LTE',
  AND: 'OR', OR: 'AND', open: 'close', close: 'open', up: 'down', down: 'up', object: 'crash', crash: 'object',
};
const SKIP_FIELDS = new Set(['VAR', 'UNIT', 'NAME', 'TEXT']);   // biến, đơn vị đo, tên hàm, chữ in: đổi không có ý nghĩa

// số ngẫu nhiên tất định (mulberry32)
export function rng(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickOne = (r, arr) => arr[Math.floor(r() * arr.length)];

// bảng tra ô thả xuống: { loại khối: { tên ô: [giá trị...] } } và các loại khối là "lệnh" (có chỗ nối trên)
export function blockInfo(defs) {
  const dropdowns = {}, statements = new Set(STATEMENT_EXTRA), chain = new Set(STATEMENT_EXTRA);
  for (const d of defs || []) {
    if (d.previousStatement !== undefined) statements.add(d.type);
    if (d.nextStatement !== undefined) chain.add(d.type);   // có chỗ nối dưới ("mãi mãi" thì không)
    for (let i = 0; i < 4; i++) {
      for (const a of d['args' + i] || []) {
        if (a.type === 'field_dropdown' && Array.isArray(a.options) && !SKIP_FIELDS.has(a.name)) {
          (dropdowns[d.type] ||= {})[a.name] = a.options.map((o) => o[1]);
        }
      }
    }
  }
  return { dropdowns, statements, chain };
}

const clone = (x) => JSON.parse(JSON.stringify(x));

// gán id cho mọi khối (để tô sáng chỗ lỗi khi em xin gợi ý) — id ổn định theo thứ tự duyệt
export function assignIds(state, prefix = 'cz') {
  let n = 0;
  const visit = (b) => {
    if (!b || typeof b !== 'object') return;
    b.id = `${prefix}${++n}`;
    for (const inp of Object.values(b.inputs || {})) { visit(inp.block); visit(inp.shadow); }
    if (b.next) visit(b.next.block);
  };
  for (const b of (state.blocks && state.blocks.blocks) || []) visit(b);
  return state;
}

// Liệt kê mọi chỗ có thể cài lỗi. Mỗi mục: { kind, apply(state) -> mô tả lỗi } (apply sửa trên bản sao do bên gọi tạo).
export function curseCandidates(state, info) {
  const out = [];
  // chương trình chỉ có một lệnh: không xóa (xóa hết thì chẳng còn gì để sửa)
  let stmtCount = 0;
  const count = (b) => { if (!b || typeof b !== 'object') return; if (info.statements.has(b.type)) stmtCount++; for (const inp of Object.values(b.inputs || {})) count(inp.block); if (b.next) count(b.next.block); };
  ((state.blocks && state.blocks.blocks) || []).forEach(count);
  // duyệt theo đường dẫn để apply() tìm lại đúng khối trên bản sao
  const walk = (b, path, slot) => {
    if (!b || typeof b !== 'object') return;
    const isStmt = info.statements.has(b.type) && !/^(rb_start|go_when_|rb_when_|rb_on_)/.test(b.type);
    // số trong ô nhập (khối bóng math_number)
    for (const [name, inp] of Object.entries(b.inputs || {})) {
      const sh = inp.shadow;
      if (sh && sh.type === 'math_number' && sh.fields && !inp.block) {
        out.push({ kind: 'num', block: b.type, id: b.id, path: [...path, 'inputs', name, 'shadow'] });
      }
    }
    // ô thả xuống
    const dd = info.dropdowns[b.type] || {};
    for (const [name, opts] of Object.entries(dd)) {
      if (b.fields && typeof b.fields[name] === 'string' && opts.length > 1) out.push({ kind: 'pick', block: b.type, id: b.id, field: name, options: opts, path });
    }
    if (isStmt && slot) {
      if (stmtCount >= 2) out.push({ kind: 'drop', block: b.type, id: b.id, slot });
      const nx = b.next && b.next.block;
      // đổi chỗ: khối lên trước phải có chỗ nối dưới; khối xuống sau cũng vậy nếu còn khối phía sau
      const okChain = (t) => !info.chain || info.chain.has(t);
      if (nx && info.statements.has(nx.type) && okChain(nx.type) && (!(nx.next && nx.next.block) || okChain(b.type))) {
        const strip = (x) => { const c = clone(x); delete c.next; delete c.id; return JSON.stringify(c); };
        if (strip(b) !== strip(nx)) out.push({ kind: 'swap', block: b.type, other: nx.type, id: b.id, otherId: nx.id, slot });
      }
    }
    for (const [name, inp] of Object.entries(b.inputs || {})) {
      if (inp.block) walk(inp.block, [...path, 'inputs', name, 'block'], { path: [...path, 'inputs', name] });
    }
    if (b.next && b.next.block) walk(b.next.block, [...path, 'next', 'block'], { path: [...path, 'next'] });
  };
  ((state.blocks && state.blocks.blocks) || []).forEach((b, i) => walk(b, ['blocks', 'blocks', i], null));
  return out;
}

const at = (root, path) => path.reduce((o, k) => (o == null ? o : o[k]), root);

// số mới cho lỗi "đổi số": số lần lặp ±1..2, góc đổi sang góc khác, quãng đường đổi rõ ràng
export function cursedNumber(v, r) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 3;
  if (Number.isInteger(n) && n >= 1 && n <= 12) {
    const d = pickOne(r, [-1, 1, 2, -2].filter((x) => n + x >= 1));
    return n + d;
  }
  if ([30, 45, 60, 72, 90, 120, 135, 144, 180, 270, 360].includes(n)) return pickOne(r, [45, 60, 90, 120, 180].filter((x) => x !== n));
  if (n === 0) return pickOne(r, [1, 5, 10]);
  const k = pickOne(r, [0.5, 0.7, 1.4, 1.6]);
  const m = Math.round(n * k * 10) / 10;
  return m === n ? n + 10 : m;
}

export function applyCurse(state, c, r) {
  if (c.kind === 'num') {
    const sh = at(state, c.path);
    const from = sh.fields.NUM;
    const to = cursedNumber(from, r);
    sh.fields.NUM = to;
    return { kind: 'num', block: c.block, id: c.id, from, to };
  }
  if (c.kind === 'pick') {
    const b = at(state, c.path);
    const from = b.fields[c.field];
    const opp = OPPOSITE[from];
    const to = opp && c.options.includes(opp) ? opp : pickOne(r, c.options.filter((o) => o !== from));
    b.fields[c.field] = to;
    return { kind: 'pick', block: c.block, id: c.id, field: c.field, from, to };
  }
  const holder = at(state, c.slot.path);   // { block } — chỗ đang chứa khối (next của khối trước, hoặc miệng khối chữ C)
  const b = holder.block;
  const sp = c.slot.path;
  const owner = at(state, sp[sp.length - 1] === 'next' ? sp.slice(0, -1) : sp.slice(0, -2));   // khối phía trên / khối chữ C chứa nó
  if (c.kind === 'drop') {
    if (b.next && b.next.block) holder.block = b.next.block;
    else {
      const parent = at(state, c.slot.path.slice(0, -1));
      delete parent[c.slot.path[c.slot.path.length - 1]];
    }
    return { kind: 'drop', block: c.block, id: c.id, parentId: owner && owner.id ? owner.id : null };
  }
  if (c.kind === 'swap') {
    const nx = b.next.block;
    b.next = nx.next ? { block: nx.next.block } : undefined;
    if (!b.next) delete b.next;
    nx.next = { block: b };
    holder.block = nx;
    return { kind: 'swap', block: c.block, other: c.other, id: c.id, otherId: c.otherId };
  }
  return null;
}

// Các bản bị nguyền lần lượt để thử (tất định theo seed). Bên gọi kiểm tra từng bản bằng bộ chấm.
function* cursedCandidates(solution, { info, seed = 1, count = 2, tries = 14 }) {
  const base = assignIds(clone(solution));
  const r = rng(seed);
  for (let attempt = 0; attempt < tries; attempt++) {
    const state = clone(base);
    const bugs = [];
    const usedIds = new Set();
    const kinds = new Set();
    for (let i = 0; i < count; i++) {
      // chọn lại danh sách sau mỗi lỗi (cấu trúc đã đổi); ưu tiên kiểu lỗi chưa dùng và khối chưa bị đụng
      const cands = curseCandidates(state, info).filter((c) => !usedIds.has(c.id) && (!c.otherId || !usedIds.has(c.otherId)));
      if (!cands.length) break;
      const fresh = cands.filter((c) => !kinds.has(c.kind));
      const c = pickOne(r, fresh.length ? fresh : cands);
      const bug = applyCurse(state, c, r);
      if (!bug) continue;
      bugs.push(bug);
      usedIds.add(c.id);
      if (c.otherId) usedIds.add(c.otherId);
      kinds.add(c.kind);
    }
    if (bugs.length) yield { state, bugs, seed, attempt };
  }
}

// Tạo bản bị nguyền. count: số lời nguyền (1–3). fails(state) -> true nếu bản này chưa đạt bài.
// Không tìm được bản nào chưa đạt thì trả về null.
export function makeCursed(solution, { info, seed = 1, count = 2, fails, tries = 14 } = {}) {
  if (!solution || !solution.blocks) return null;
  for (const c of cursedCandidates(solution, { info, seed, count, tries })) {
    let bad = true;
    try { bad = fails ? fails(c.state) : true; } catch (_) { bad = true; }
    if (bad) return c;
  }
  return null;
}

// Như trên nhưng fails có thể là hàm async (trình duyệt: chấm từng phần nhỏ, không làm đứng trang)
export async function makeCursedAsync(solution, { info, seed = 1, count = 2, fails, tries = 14 } = {}) {
  if (!solution || !solution.blocks) return null;
  for (const c of cursedCandidates(solution, { info, seed, count, tries })) {
    let bad = true;
    try { bad = fails ? await fails(c.state) : true; } catch (_) { bad = true; }
    if (bad === null) return null;   // bên gọi hủy
    if (bad) return c;
  }
  return null;
}

// số lời nguyền theo độ dài lời giải; thời gian giới hạn (giây)
export function curseCount(solution, info) {
  const stmts = curseCandidates(solution, info).filter((c) => c.kind === 'drop').length;
  return stmts >= 6 ? 3 : stmts >= 3 ? 2 : 1;
}
export const rushSeconds = (count) => Math.min(300, 90 + count * 45);

// dấu vân tay của lời giải (FNV-1a): dữ liệu tạo sẵn còn khớp với lời giải hiện tại không
export function solutionHash(solution) {
  const s = JSON.stringify(solution || null);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
