// Chế độ máy yếu (bản 2.21.0-beta.19): giữ app mượt trên máy cấu hình thấp.
//  - "Tự động" (mặc định): bật khi máy ít nhân CPU / ít RAM / bật tiết kiệm dữ liệu, hoặc khi đo thấy khung hình tụt
//    (mỗi 15 giây đo nhanh 20 khung hình; hai lần liền chậm hơn 20 khung/giây thì bật, chỉ trong phiên này).
//  - "Bật" / "Tắt": em hoặc thầy cô tự chọn trong bảng thời tiết.
// Khi bật: <html data-lite>, hiệu ứng thời tiết thưa hơn và chậm nhịp hơn (khu lập trình không có hạt rơi),
// dừng các hoạt ảnh trang trí chạy liên tục (huy hiệu, avatar, linh vật), bỏ làm mờ nền, góc nhìn 3D giảm độ nét.
const LS_MODE = 'rn.lite';          // 'auto' | 'on' | 'off'
const SS_SLOW = 'rn.liteSlow';      // đo thấy chậm trong phiên này

const listeners = new Set();
const readMode = () => { try { const v = localStorage.getItem(LS_MODE); return v === 'on' || v === 'off' ? v : 'auto'; } catch (_) { return 'auto'; } };
let slow = (() => { try { return sessionStorage.getItem(SS_SLOW) === '1'; } catch (_) { return false; } })();

export function weakDevice() {
  const n = navigator.hardwareConcurrency || 8;
  const mem = navigator.deviceMemory || 8;
  const save = !!(navigator.connection && navigator.connection.saveData);
  return n <= 4 || mem <= 4 || save;
}

export const liteSetting = () => readMode();
export function isLite() {
  const m = readMode();
  if (m === 'on') return true;
  if (m === 'off') return false;
  return slow || weakDevice();
}
// lý do đang bật (để hiện cho người dùng): 'manual' | 'device' | 'slow' | null
export function liteReason() {
  const m = readMode();
  if (m === 'on') return 'manual';
  if (m === 'off') return null;
  return weakDevice() ? 'device' : slow ? 'slow' : null;
}

export function onLiteChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

let applied = null;
export function applyLite() {
  const on = isLite();
  document.documentElement.toggleAttribute('data-lite', on);
  if (on === applied) return;
  applied = on;
  for (const fn of listeners) { try { fn(on); } catch (_) { /* bỏ qua */ } }
}

export function setLiteSetting(v) {
  try { localStorage.setItem(LS_MODE, v === 'on' || v === 'off' ? v : 'auto'); } catch (_) { /* chế độ riêng tư */ }
  applyLite();
}

export function reportSlow() {
  if (slow) return;
  slow = true;
  try { sessionStorage.setItem(SS_SLOW, '1'); } catch (_) { /* bỏ qua */ }
  applyLite();
}

// đo nhanh: trung vị khoảng cách giữa 20 khung hình liên tiếp
function sample() {
  return new Promise((resolve) => {
    const gaps = [];
    let last = 0;
    const tick = (t) => {
      if (last) gaps.push(t - last);
      last = t;
      if (gaps.length < 20) requestAnimationFrame(tick);
      else { gaps.sort((a, b) => a - b); resolve(gaps[10]); }
    };
    requestAnimationFrame(tick);
  });
}

let probeTimer = 0;
export function startPerfProbe({ every = 15000, limitMs = 50 } = {}) {
  if (probeTimer) return;
  let bad = 0;
  probeTimer = setInterval(async () => {
    if (document.hidden || readMode() !== 'auto' || isLite()) { bad = 0; return; }
    const med = await sample();
    if (document.hidden) return;
    bad = med > limitMs ? bad + 1 : 0;
    if (bad >= 2) reportSlow();
  }, every);
}
