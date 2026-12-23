// Bộ kiểm thử tối giản (không cần thư viện ngoài)
const results = [];
let current = null;

export function test(name, fn) {
  results.push({ name, fn });
}

export function eq(actual, expected, msg) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${msg || 'eq'}: mong đợi ${e}, nhận ${a}`);
}

export function near(actual, expected, tol = 1e-6, msg) {
  if (!(Math.abs(actual - expected) <= tol)) throw new Error(`${msg || 'near'}: mong đợi ≈${expected}, nhận ${actual}`);
}

export function ok(cond, msg) {
  if (!cond) throw new Error(msg || 'điều kiện sai');
}

export async function run(title) {
  let pass = 0, fail = 0;
  // TEST_ONLY="chuỗi 1|chuỗi 2": chỉ chạy các bài có tên chứa một trong các chuỗi (để dò lỗi nhanh)
  const only = (process.env.TEST_ONLY || '').split('|').map((x) => x.trim()).filter(Boolean);
  for (const t of results) {
    if (only.length && !only.some((o) => t.name.includes(o))) continue;
    current = t.name;
    try {
      await t.fn();
      pass++;
    } catch (e) {
      fail++;
      console.log(`  ✗ ${t.name}\n      ${e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n      ') : e}`);
    }
  }
  console.log(`${title}: ${pass} đạt, ${fail} lỗi`);
  if (fail) process.exitCode = 1;
  results.length = 0;
  return { pass, fail };
}
