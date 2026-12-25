// Nhận biết máy và chọn mức đồ hoạ (bản 2.21.0-beta.20) — phần tính toán thuần, không đụng tới DOM (chạy được trong Node
// để kiểm thử). src/ui/perf.js gom thông tin thật của trình duyệt rồi gọi detectProfile().
//
// Mức đồ hoạ:
//   high   — đầy đủ: hiệu ứng dày, 3D khử răng cưa + bóng đổ, độ nét tới 2×
//   medium — vừa: hiệu ứng thưa hơn, 3D độ nét tối đa 1,5×, máy cảm ứng không có bóng đổ
//   low    — máy yếu: hiệu ứng rất thưa (khu lập trình không có hạt rơi), dừng hoạt ảnh trang trí, 3D độ nét 1×
export const TIERS = ['low', 'medium', 'high'];

// card đồ hoạ: chuỗi tên lấy từ WebGL (WEBGL_debug_renderer_info). Không lấy được thì để 'unknown'.
export function classifyGpu(name) {
  const s = String(name || '');
  if (!s) return 'unknown';
  // vẽ bằng phần mềm (máy ảo, driver lỗi, Chrome tắt tăng tốc phần cứng)
  if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render|Microsoft Basic/i.test(s)) return 'software';
  if (/RTX|GTX|Radeon\s*(RX|Pro|VII)|Radeon\(TM\) (RX|Pro)|Apple M\d|Apple GPU|Iris(\(R\))?\s*Xe|Intel\(R\) Arc|Arc\(TM\)|Adreno[^0-9]*(6[4-9]\d|[7-9]\d\d)|Mali-G(7[1-9]|[89]\d|7\d\d)|Immortalis|Xclipse/i.test(s)) return 'strong';
  if (/GMA|Intel\(R\) HD Graphics( [2-5]\d{2,3})?(?!\s*6)|HD Graphics [2-5]\d{2,3}\b|Mali-(4\d\d|T\d+|G(3\d|5[0-2]))\b|Adreno[^0-9]*([2-5]\d\d|6[0-1]\d)\b|PowerVR|Vivante|VideoCore|Radeon\s*HD\s*[2-7]\d{3}|GeForce\s*(8|9|[1-7]\d\d)\d*M?\b/i.test(s)) return 'weak';
  return 'normal';
}

// loại thiết bị từ user-agent + màn hình cảm ứng
export function classifyDevice({ ua = '', mobileHint = null, touchPoints = 0, screenW = 1366, screenH = 768 } = {}) {
  const ipadOS = /Macintosh/.test(ua) && touchPoints > 1; // iPad đời mới giả làm máy Mac
  const tabletUA = /iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua) || ipadOS;
  const phoneUA = /iPhone|iPod|Android.*Mobile|Windows Phone|Mobile Safari|Opera Mini|IEMobile/i.test(ua);
  const short = Math.min(screenW, screenH);
  if (tabletUA) return 'tablet';
  if (phoneUA || mobileHint === true) return short >= 600 ? 'tablet' : 'phone';
  return 'desktop';
}

// Chấm điểm cấu hình rồi đổi ra mức đồ hoạ. Trả về { tier, device, gpu, score, reasons[] }.
// info: { cores, mem (GB, có thể null), gpuName, ua, mobileHint, touchPoints, screenW, screenH, dpr, saveData }
export function detectProfile(info = {}) {
  const reasons = [];
  const device = classifyDevice(info);
  const gpu = classifyGpu(info.gpuName);
  const cores = info.cores || 0;
  const mem = info.mem || 0; // trình duyệt không cho biết (Safari, Firefox) -> 0 = không tính
  let score = 0;

  if (cores >= 8) score += 2; else if (cores >= 6) score += 1; else if (cores && cores <= 2) { score -= 2; reasons.push('cores'); } else if (cores === 3) score -= 1;
  if (mem >= 8) score += 2; else if (mem >= 6) score += 1; else if (mem && mem <= 2) { score -= 2; reasons.push('mem'); } else if (mem && mem < 4) score -= 1;
  if (cores && cores <= 4 && mem && mem <= 4) { score -= 1; reasons.push('cores'); }
  if (gpu === 'strong') score += 2;
  else if (gpu === 'weak') { score -= 2; reasons.push('gpu'); }
  else if (gpu === 'software') { score -= 4; reasons.push('gpu'); }
  if (device !== 'desktop') { score -= 1; reasons.push(device); }
  // màn hình rất nhiều điểm ảnh (2K/4K, độ nét cao) mà card không mạnh -> nặng hơn
  const px = (info.screenW || 0) * (info.screenH || 0) * Math.pow(info.dpr || 1, 2);
  if (px > 7e6 && gpu !== 'strong') { score -= 1; reasons.push('pixels'); }

  let tier = score >= 3 ? 'high' : score >= 0 ? 'medium' : 'low';
  // điện thoại / máy tính bảng: tối đa "vừa" để đỡ nóng máy, tốn pin (trừ khi card rất mạnh)
  if (device !== 'desktop' && tier === 'high' && gpu !== 'strong') tier = 'medium';
  if (gpu === 'software') tier = 'low';
  if (info.saveData) { tier = 'low'; reasons.push('saveData'); }
  return { tier, device, gpu, score, reasons: [...new Set(reasons)] };
}

// hạ một bậc (khi đo thấy khung hình tụt)
export const stepDown = (tier) => TIERS[Math.max(0, TIERS.indexOf(tier) - 1)] || 'low';
export const minTier = (a, b) => TIERS[Math.min(TIERS.indexOf(a), TIERS.indexOf(b))];

// thông số dùng cho từng mức
export const TIER_OPTS = {
  high: { density: 1, frameMs: 31, codingFx: 1, pixelRatio: 2, antialias: true, shadows: true },
  medium: { density: 0.65, frameMs: 40, codingFx: 0.6, pixelRatio: 1.5, antialias: true, shadows: true },
  low: { density: 0.45, frameMs: 48, codingFx: 0, pixelRatio: 1, antialias: false, shadows: false },
};
