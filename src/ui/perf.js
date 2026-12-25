// Mức đồ hoạ tự động (bản 2.21.0-beta.20; thay "chế độ máy yếu" bật / tắt của beta.19).
//  - "Tự động" (mặc định): nhận biết máy — máy tính / máy tính bảng / điện thoại, số nhân CPU, RAM, card đồ hoạ (tên lấy từ
//    WebGL), độ phân giải màn hình, chế độ tiết kiệm dữ liệu — rồi chọn mức Cao / Vừa / Thấp (src/ui/gfxCore.js).
//    Trong lúc dùng, cứ 15 giây đo nhanh 20 khung hình; hai lần liền bị giật thì tự hạ một bậc (chỉ trong phiên này).
//  - "Cao" / "Vừa" / "Thấp": em hoặc thầy cô tự chọn trong bảng thời tiết; máy nhớ lựa chọn.
// Kết quả gắn lên <html data-gfx="high|medium|low">; mức Thấp còn gắn thêm data-lite (các luật CSS máy yếu của beta.19).
import { detectProfile, stepDown, minTier, TIER_OPTS, TIERS } from './gfxCore.js';

const LS_MODE = 'rn.gfx';          // 'auto' | 'high' | 'medium' | 'low'
const LS_OLD = 'rn.lite';          // beta.19: 'on' | 'off' | 'auto'
const SS_CAP = 'rn.gfxCap';        // mức tối đa sau khi đo thấy giật trong phiên này

const listeners = new Set();
function readMode() {
  try {
    const v = localStorage.getItem(LS_MODE);
    if (v === 'high' || v === 'medium' || v === 'low') return v;
    if (v === 'auto') return 'auto';
    const old = localStorage.getItem(LS_OLD); // chuyển lựa chọn cũ của bản beta.19
    if (old === 'on') return 'low';
    if (old === 'off') return 'high';
  } catch (_) { /* chế độ riêng tư */ }
  return 'auto';
}
let cap = (() => { try { const v = sessionStorage.getItem(SS_CAP); return TIERS.includes(v) ? v : null; } catch (_) { return null; } })();

function gpuName() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) return 'Software (no WebGL)';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext(); // trả lại ngữ cảnh WebGL ngay, không giữ bộ nhớ card
    return String(name || '');
  } catch (_) { return ''; }
}

let profile = null;
export function deviceProfile() {
  if (profile) return profile;
  const n = navigator;
  const gpu = gpuName();
  profile = detectProfile({
    cores: n.hardwareConcurrency || 0,
    mem: n.deviceMemory || 0,
    gpuName: gpu,
    ua: n.userAgent || '',
    mobileHint: n.userAgentData ? !!n.userAgentData.mobile : null,
    touchPoints: n.maxTouchPoints || 0,
    screenW: (window.screen && screen.width) || window.innerWidth,
    screenH: (window.screen && screen.height) || window.innerHeight,
    dpr: window.devicePixelRatio || 1,
    saveData: !!(n.connection && n.connection.saveData),
  });
  profile.gpuName = gpu;
  profile.cores = n.hardwareConcurrency || 0;
  profile.mem = n.deviceMemory || 0;
  return profile;
}

export const gfxSetting = () => readMode();
export function gfxTier() {
  const m = readMode();
  if (m !== 'auto') return m;
  const t = deviceProfile().tier;
  return cap ? minTier(t, cap) : t;
}
// lý do của mức hiện tại: 'manual' | 'slow' | 'device'
export function gfxReason() {
  if (readMode() !== 'auto') return 'manual';
  return cap && TIERS.indexOf(cap) < TIERS.indexOf(deviceProfile().tier) ? 'slow' : 'device';
}
// thông số cho mức hiện tại (máy cảm ứng ở mức Vừa: bỏ bóng đổ 3D cho đỡ nóng máy)
export function gfxOpts() {
  const t = gfxTier();
  const o = { ...TIER_OPTS[t], tier: t };
  if (t === 'medium' && deviceProfile().device !== 'desktop') o.shadows = false;
  return o;
}

// tương thích các chỗ đang hỏi "máy yếu?" (beta.19)
export const isLite = () => gfxTier() === 'low';

export function onGfxChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export const onLiteChange = onGfxChange;

let applied = null;
export function applyGfx() {
  const t = gfxTier();
  const root = document.documentElement;
  root.dataset.gfx = t;
  root.toggleAttribute('data-lite', t === 'low');
  root.dataset.device = deviceProfile().device;
  if (t === applied) return;
  applied = t;
  for (const fn of listeners) { try { fn(t); } catch (_) { /* bỏ qua */ } }
}
export const applyLite = applyGfx;

export function setGfxSetting(v) {
  const val = v === 'high' || v === 'medium' || v === 'low' ? v : 'auto';
  try { localStorage.setItem(LS_MODE, val); localStorage.removeItem(LS_OLD); } catch (_) { /* chế độ riêng tư */ }
  applyGfx();
}

// đo thấy giật: hạ một bậc so với mức đang dùng (chỉ trong phiên này, chỉ khi để "Tự động")
export function reportSlow() {
  const now = gfxTier();
  if (now === 'low') return;
  cap = stepDown(now);
  try { sessionStorage.setItem(SS_CAP, cap); } catch (_) { /* bỏ qua */ }
  applyGfx();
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

// ngưỡng giật: mức Cao cần ≥ 30 khung/giây (33 ms), mức Vừa cần ≥ 20 (50 ms)
const LIMIT = { high: 34, medium: 50 };
let probeTimer = 0;
export function startPerfProbe({ every = 15000 } = {}) {
  if (probeTimer) return;
  let bad = 0;
  probeTimer = setInterval(async () => {
    const t = gfxTier();
    if (document.hidden || readMode() !== 'auto' || t === 'low') { bad = 0; return; }
    const med = await sample();
    if (document.hidden) return;
    bad = med > LIMIT[t] ? bad + 1 : 0;
    if (bad >= 2) { bad = 0; reportSlow(); }
  }, every);
}
