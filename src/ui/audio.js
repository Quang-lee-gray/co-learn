// Âm thanh nhỏ: tiếng bíp và tiếng va chạm (tạo bằng WebAudio, không cần file âm thanh).
let ctx = null;
let enabled = true;
let lastBeep = 0;
let lastBump = 0;

export function unlockAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    } catch (_) { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function setSoundEnabled(on) { enabled = !!on; }
export function isSoundEnabled() { return enabled; }
// ngữ cảnh âm thanh dùng chung (đấu trường tự tổng hợp tiếng trên cùng ngữ cảnh này)
export function audioCtx() { return ctx; }

function tone(freq, dur, type, vol) {
  if (!enabled || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function playBeep() {
  const now = performance.now();
  if (now - lastBeep < 90) return;
  lastBeep = now;
  tone(880, 0.16, 'sine', 0.22);
}

export function playBump() {
  const now = performance.now();
  if (now - lastBump < 150) return;
  lastBump = now;
  tone(140, 0.12, 'triangle', 0.28);
}

// Âm thanh của sân khấu (Level 2): mỗi âm là vài nốt ngắn tạo bằng WebAudio.
// fx (bản 2.21, khối âm thanh của Scratch): { volume 0–100, pitch (−360…360, 10 = nửa cung), pan (−100…100) }
const active = new Set();
function track(node, until) {
  active.add(node);
  node.onended = () => active.delete(node);
  return node;
}
// ngừng mọi âm thanh đang phát (khối "ngừng mọi âm thanh")
export function stopAllSounds() {
  for (const n of active) { try { n.stop(); } catch (_) { /* đã dừng */ } }
  active.clear();
}
function output(fx) {
  let node = ctx.destination;
  if (fx && fx.pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, fx.pan / 100));
    p.connect(node);
    node = p;
  }
  return node;
}
const fxVol = (fx) => (fx && fx.volume !== undefined ? Math.max(0, Math.min(100, fx.volume)) / 100 : 1);
const fxRate = (fx) => (fx && fx.pitch ? 2 ** (fx.pitch / 120) : 1);
function toneAt(freq, dur, type, vol, delay, endFreq, force, fx) {
  if ((!enabled && !force) || !ctx || ctx.state !== 'running') return;
  vol *= fxVol(fx);
  if (vol <= 0.00011) return;
  freq *= fxRate(fx);
  if (endFreq) endFreq *= fxRate(fx);
  const t = ctx.currentTime + (delay || 0);
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(output(fx));
  track(o);
  o.start(t);
  o.stop(t + dur + 0.02);
}

const STAGE_SOUNDS = {
  pop: [[700, 0.07, 'sine', 0.25, 0, 1100]],
  ding: [[1318, 0.45, 'triangle', 0.2], [2637, 0.3, 'sine', 0.05]],
  boing: [[160, 0.35, 'square', 0.1, 0, 480]],
  drum: [[140, 0.2, 'triangle', 0.4, 0, 60]],
  laser: [[1500, 0.3, 'sawtooth', 0.08, 0, 200]],
  win: [[523, 0.16, 'triangle', 0.2], [659, 0.16, 'triangle', 0.2, 0.15], [784, 0.16, 'triangle', 0.2, 0.3], [1046, 0.4, 'triangle', 0.22, 0.45]],
};
// force: phát cả khi đang tắt âm thanh (nghe thử trong thẻ Âm thanh)
export function playStageSound(name, force, fx) {
  if (force) unlockAudio();
  for (const [f, d, type, vol, delay, end] of STAGE_SOUNDS[name] || STAGE_SOUNDS.pop) toneAt(f, d, type, vol, delay, end, force, fx);
}

// ---------------------------------------------------------------- tiện ích Âm nhạc (Music) của Scratch
// 21 nhạc cụ: [dạng sóng, thời gian lên (s), tắt dần (s), mức giữ (0–1), quãng tám dịch]
const INSTRUMENTS = [null,
  ['triangle', 0.005, 0.9, 0.0, 0], ['sine', 0.01, 1.2, 0.2, 0], ['square', 0.02, 0.1, 0.7, 0], ['triangle', 0.003, 0.7, 0.0, 0],
  ['sawtooth', 0.005, 0.6, 0.3, 0], ['triangle', 0.005, 0.5, 0.2, -1], ['triangle', 0.002, 0.25, 0.0, 0], ['sawtooth', 0.08, 0.3, 0.7, -1],
  ['sawtooth', 0.05, 0.2, 0.7, -1], ['square', 0.03, 0.2, 0.6, 0], ['sawtooth', 0.04, 0.2, 0.6, 0], ['sine', 0.05, 0.2, 0.7, 1],
  ['sine', 0.03, 0.2, 0.6, 0], ['square', 0.05, 0.2, 0.6, -1], ['sine', 0.15, 0.3, 0.8, 0], ['sine', 0.002, 1.0, 0.0, 1],
  ['sine', 0.002, 0.6, 0.0, 2], ['triangle', 0.002, 0.5, 0.0, 1], ['sine', 0.002, 0.35, 0.0, 1], ['sawtooth', 0.01, 0.1, 0.8, 0],
  ['sawtooth', 0.3, 0.5, 0.7, -1]];
export function playNote(note, secs, instrument, fx) {
  if (!enabled || !ctx || ctx.state !== 'running') return;
  const [type, att, dec, sus, oct] = INSTRUMENTS[instrument] || INSTRUMENTS[1];
  const vol = 0.22 * fxVol(fx);
  if (vol <= 0.0001) return;
  const freq = 440 * 2 ** ((note - 69) / 12 + oct) * fxRate(fx);
  const t = ctx.currentTime, end = t + Math.max(0.05, secs);
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + att);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * Math.max(sus, 0.02)), t + att + dec);
  g.gain.setValueAtTime(Math.max(0.0001, vol * Math.max(sus, 0.02)), Math.max(t + att + dec, end - 0.03));
  g.gain.exponentialRampToValueAtTime(0.0001, end + 0.08);
  o.connect(g);
  g.connect(output(fx));
  track(o);
  o.start(t);
  o.stop(end + 0.1);
}
let noiseBuf = null;
function noise(dur, vol, fx, filterType, filterFreq, delay = 0) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = filterType;
  f.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol * fxVol(fx), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(output(fx));
  track(src);
  src.start(t);
  src.stop(t + dur + 0.02);
}
// 18 tiếng trống của Scratch (tổng hợp gần đúng)
export function playDrum(n, fx) {
  if (!enabled || !ctx || ctx.state !== 'running') return;
  const T = (f, d, type, v, end, delay) => toneAt(f, d, type, v, delay || 0, end, false, fx);
  switch (n) {
    case 1: noise(0.18, 0.5, fx, 'highpass', 1500); T(190, 0.1, 'triangle', 0.3, 120); break;          // trống lẫy
    case 2: T(120, 0.35, 'sine', 0.6, 45); break;                                                       // trống bass
    case 3: T(900, 0.05, 'square', 0.2); break;                                                         // que gõ
    case 4: noise(1.2, 0.35, fx, 'highpass', 4000); break;                                              // chũm chọe
    case 5: noise(0.4, 0.25, fx, 'highpass', 7000); break;                                              // hi-hat mở
    case 6: noise(0.06, 0.3, fx, 'highpass', 7000); break;                                              // hi-hat đóng
    case 7: noise(0.25, 0.25, fx, 'bandpass', 6000); T(5200, 0.08, 'square', 0.04); break;              // trống lắc tay
    case 8: noise(0.08, 0.5, fx, 'bandpass', 1500); noise(0.08, 0.4, fx, 'bandpass', 1200, 0.012); break; // vỗ tay
    case 9: T(2500, 0.06, 'sine', 0.3); break;                                                          // phách gỗ
    case 10: T(800, 0.08, 'triangle', 0.35); break;                                                     // mõ gỗ
    case 11: T(560, 0.25, 'square', 0.12); T(845, 0.25, 'square', 0.1); break;                          // chuông bò
    case 12: T(3000, 0.9, 'sine', 0.15); break;                                                         // tam giác
    case 13: T(420, 0.15, 'sine', 0.4, 330); break;                                                     // bongo
    case 14: T(300, 0.2, 'sine', 0.45, 240); break;                                                     // conga
    case 15: noise(0.15, 0.3, fx, 'highpass', 5000); break;                                             // cabasa
    case 16: for (let i = 0; i < 6; i++) noise(0.03, 0.25, fx, 'bandpass', 3000, i * 0.035); break;     // guiro
    case 17: for (let i = 0; i < 8; i++) T(2200, 0.05, 'square', 0.06, 0, i * 0.06); break;             // vibraslap
    default: T(600, 0.25, 'sine', 0.3, 1200); break;                                                    // cuíca
  }
}

// Âm thanh tự ghi / tải lên của sân khấu (data:audio/...): giải mã một lần rồi nhớ lại
const decoded = new Map();
function decodeSound(src) {
  if (!ctx) return Promise.resolve(null);
  if (!decoded.has(src)) {
    const p = fetch(src).then((r) => r.arrayBuffer()).then((buf) => new Promise((res, rej) => {
      const ret = ctx.decodeAudioData(buf, res, rej);
      if (ret && ret.then) ret.then(res, rej);
    })).catch(() => null);
    decoded.set(src, p);
    if (decoded.size > 60) decoded.delete(decoded.keys().next().value);
  }
  return decoded.get(src);
}

// nạp trước (khi mở dự án) để lúc chạy phát được ngay
export function preloadDataSounds(list) {
  unlockAudio();
  for (const src of list) decodeSound(src);
}

export function playDataSound(src, force, fx) {
  if (!enabled && !force) return;
  unlockAudio();
  decodeSound(src).then((buffer) => {
    if (!buffer || !ctx || ctx.state !== 'running') return;
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.playbackRate.value = fxRate(fx);
    const g = ctx.createGain();
    g.gain.value = fxVol(fx);
    node.connect(g);
    g.connect(output(fx));
    track(node);
    node.start();
  });
}

// độ dài (giây) của một file âm thanh; null nếu không đọc được
export async function soundDuration(src) {
  unlockAudio();
  const b = await decodeSound(src);
  return b ? b.duration : null;
}
