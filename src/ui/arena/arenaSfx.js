// Đấu trường Code (đợt 5, bản 2.21.0-beta.26): tiếng động trận đấu — tự tổng hợp bằng WebAudio, không dùng file âm thanh nào.
// planSfx: hàm thuần đổi sự kiện trận thành mã tiếng (mỗi mã tối đa 1 lần / SFX_GAP ms để bầy quân đánh cùng lúc không ầm ĩ).
// createArenaSfx: bộ phát (tiếng lẻ + nhịp trống phút cuối), có nhật ký `log` cho kiểm thử.
import { unlockAudio, audioCtx } from '../audio.js';

export const SFX_GAP = 120;

function sfxIdOf(e) {
  switch (e.t) {
    case 'spawn': return e.side === 0 ? 'deploy' : 'enemySpawn';
    case 'spell': return e.side === 0 ? (e.kind === 'shieldspell' ? 'shield' : 'zap') : 'enemySpawn';
    case 'hit': return e.target === 'tower' ? 'towerHit' : null;
    case 'towerDown': return 'towerDown';
    case 'heal': return 'heal';
    case 'boss': return 'boss';
    case 'lastMinute': return 'lastMinute';
    default: return null;
  }
}

// events: sự kiện trận (drainEvents); now: ms; last: { mã: lần kêu gần nhất } — không sửa đối tượng truyền vào
export function planSfx(events, { now = 0, last = {} } = {}) {
  const next = { ...last };
  const ids = [];
  for (const e of events || []) {
    const id = sfxIdOf(e);
    if (!id || ids.includes(id)) continue;
    if (next[id] !== undefined && now - next[id] < SFX_GAP) continue;
    next[id] = now;
    ids.push(id);
  }
  return { ids, last: next };
}

// ---------- tổng hợp tiếng ----------
function osc(ctx, out, { type = 'sine', f0, f1, t0 = 0, dur = 0.15, vol = 0.2 }) {
  const t = ctx.currentTime + t0;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.03);
}

let noiseBuf = null;
function noise(ctx, out, { t0 = 0, dur = 0.2, vol = 0.2, freq = 1200, q = 0.8, type = 'lowpass' }) {
  if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff) - 1; }
  }
  const t = ctx.currentTime + t0;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(out);
  src.start(t); src.stop(t + Math.min(dur + 0.05, 0.6));
}

const notes = (ctx, out, list, { type = 'triangle', step = 0.09, dur = 0.18, vol = 0.16 } = {}) =>
  list.forEach((f, i) => osc(ctx, out, { type, f0: f, t0: i * step, dur, vol }));

const SOUNDS = {
  deploy: (c, o) => { osc(c, o, { type: 'square', f0: 420, f1: 860, dur: 0.11, vol: 0.07 }); noise(c, o, { dur: 0.06, vol: 0.05, freq: 3000, type: 'highpass' }); },
  enemySpawn: (c, o) => osc(c, o, { type: 'triangle', f0: 240, f1: 180, dur: 0.09, vol: 0.05 }),
  towerHit: (c, o) => { osc(c, o, { type: 'sine', f0: 150, f1: 70, dur: 0.14, vol: 0.18 }); noise(c, o, { dur: 0.08, vol: 0.08, freq: 900 }); },
  towerDown: (c, o) => { osc(c, o, { type: 'sine', f0: 110, f1: 32, dur: 0.7, vol: 0.32 }); noise(c, o, { dur: 0.55, vol: 0.22, freq: 600 }); notes(c, o, [523, 659, 784], { t0: 0.25, step: 0.07, vol: 0.08 }); },
  zap: (c, o) => { osc(c, o, { type: 'sawtooth', f0: 1400, f1: 180, dur: 0.22, vol: 0.09 }); noise(c, o, { dur: 0.18, vol: 0.12, freq: 2500, type: 'bandpass', q: 1.5 }); },
  shield: (c, o) => { osc(c, o, { type: 'sine', f0: 520, f1: 1040, dur: 0.35, vol: 0.1 }); osc(c, o, { type: 'sine', f0: 780, f1: 1560, t0: 0.05, dur: 0.3, vol: 0.06 }); },
  heal: (c, o) => notes(c, o, [660, 880], { type: 'sine', step: 0.07, dur: 0.14, vol: 0.06 }),
  boss: (c, o) => { osc(c, o, { type: 'sawtooth', f0: 98, f1: 92, dur: 0.7, vol: 0.12 }); osc(c, o, { type: 'sawtooth', f0: 147, f1: 139, t0: 0.05, dur: 0.65, vol: 0.08 }); },
  lastMinute: (c, o) => notes(c, o, [880, 660, 880, 660], { type: 'square', step: 0.12, dur: 0.1, vol: 0.06 }),
  correct: (c, o) => notes(c, o, [988, 1319], { type: 'sine', step: 0.07, dur: 0.2, vol: 0.14 }),
  wrong: (c, o) => osc(c, o, { type: 'square', f0: 170, f1: 120, dur: 0.26, vol: 0.08 }),
  star1: (c, o) => { noise(c, o, { dur: 0.09, vol: 0.18, freq: 700 }); notes(c, o, [784], { type: 'triangle', dur: 0.3, vol: 0.18 }); },
  star2: (c, o) => { noise(c, o, { dur: 0.09, vol: 0.18, freq: 700 }); notes(c, o, [988], { type: 'triangle', dur: 0.3, vol: 0.18 }); },
  star3: (c, o) => { noise(c, o, { dur: 0.09, vol: 0.2, freq: 700 }); notes(c, o, [1175, 1568], { type: 'triangle', step: 0.08, dur: 0.4, vol: 0.18 }); },
  win: (c, o) => notes(c, o, [523, 659, 784, 1047], { type: 'triangle', step: 0.1, dur: 0.3, vol: 0.16 }),
  lose: (c, o) => notes(c, o, [392, 330, 262], { type: 'sine', step: 0.16, dur: 0.3, vol: 0.1 }),
  chest: (c, o) => { noise(c, o, { dur: 0.3, vol: 0.1, freq: 1800, type: 'bandpass' }); notes(c, o, [784, 1175, 1568], { type: 'sine', t0: 0.15, step: 0.06, dur: 0.3, vol: 0.12 }); },
  card: (c, o) => notes(c, o, [1319, 1760, 2093], { type: 'sine', step: 0.05, dur: 0.2, vol: 0.08 }),
  levelUp: (c, o) => notes(c, o, [523, 659, 784, 1047, 1319], { type: 'square', step: 0.07, dur: 0.16, vol: 0.06 }),
  beat: (c, o) => { osc(c, o, { type: 'sine', f0: 140, f1: 45, dur: 0.16, vol: 0.28 }); noise(c, o, { dur: 0.04, vol: 0.05, freq: 4000, type: 'highpass' }); },
};
export const SFX_IDS = Object.keys(SOUNDS);

// opts: { enabled(): bool (nút âm thanh chung của app), active(): bool (trận đang chạy, không tạm dừng) }
export function createArenaSfx({ enabled = () => true, active = () => true } = {}) {
  const log = [];
  let beatT = 0;
  let beatStart = 0;
  let master = null;
  const out = (ctx) => {
    if (!master || master.context !== ctx) { master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination); }
    return master;
  };
  const sfx = {
    log,
    beating: false,
    play(id) {
      const on = enabled();
      log.push(on ? id : 'muted:' + id);
      if (log.length > 300) log.splice(0, log.length - 300);
      if (!on || !SOUNDS[id]) return;
      unlockAudio();
      const ctx = audioCtx();
      if (!ctx || ctx.state !== 'running') return;
      try { SOUNDS[id](ctx, out(ctx)); } catch (_) { /* thiết bị âm thanh bận: bỏ qua tiếng này */ }
    },
    // nhịp trống phút cuối: 2 nhịp/giây, nhanh dần tới 3 nhịp/giây sau 60 giây
    startBeat() {
      if (sfx.beating || !enabled()) return;
      sfx.beating = true;
      beatStart = performance.now();
      const tick = () => {
        if (!sfx.beating) return;
        if (active()) sfx.play('beat');
        const k = Math.min(1, (performance.now() - beatStart) / 60000);
        beatT = setTimeout(tick, 500 - 167 * k);
      };
      tick();
    },
    stopBeat() { sfx.beating = false; clearTimeout(beatT); beatT = 0; },
    dispose() { sfx.stopBeat(); },
  };
  return sfx;
}
