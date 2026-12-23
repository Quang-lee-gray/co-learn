// Góc sức khỏe (bản 2.8) — phần giao diện: đếm thời gian học, nhắc nghỉ mắt / nghỉ vận động / đủ giờ học mỗi ngày,
// bài vận động có nhân vật Qung làm mẫu, câu hỏi đầu buổi, bảng tư thế ngồi, kiểm tra thị lực sơ bộ, thẻ "Góc sức khỏe" ở trang chủ.
// - Nhắc tự động chỉ dành cho học sinh; không bao giờ chen ngang khi chương trình đang chạy hoặc đang có hộp thoại.
// - Câu trả lời đầu buổi và kết quả kiểm tra mắt chỉ lưu trên máy này. Máy chủ chỉ nhận số đếm trong ngày (để thống kê chung).
// - Đây là phần nhắc nhở – rèn thói quen, không phải công cụ chẩn đoán.
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, toast } from '../dialogs.js';
import { apiGet, apiPost } from '../api.js';
import {
  HealthClock, normalizeSettings, DEFAULT_SETTINGS, EYE_BREAK_SEC, EXERCISE_SEC, IDLE_SEC,
  pickExercises, emptyDay, breaksTaken, dailyPayload, localDay,
  ChartTest, chartRows, ACUITY_ROWS, CARD_MM, letterMm, acuityLabel, eyeAdvice,
} from '../../health/healthCore.js';
import { mascotFigure, ringSvg, RING_LEN, farViewSvg } from './lua.js';

const SETTINGS_KEY = 'rn.health.settings';
const dayKey = (uid) => `rn.health.day.${uid}`;
const eyesKey = (uid) => `rn.health.eyes.${uid}`;
const CAL_KEY = 'rn.health.pxPerMm';
const QUIET_KEY = 'rn.e2e.quietHealth'; // kiểm thử tự động: không tự bật nhắc / câu hỏi đầu buổi
const SAVE_EVERY = 15, SYNC_EVERY = 60, SETTINGS_EVERY = 15 * 60;
const BREATH_SEC = 4;

const readJson = (k, def = null) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (_) { return def; } };
const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* hết chỗ / chế độ riêng tư: bỏ qua */ } };
const minutes = (sec) => Math.floor((sec || 0) / 60);
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------ hình nhỏ cho câu hỏi đầu buổi (không dùng emoji)
function faceSvg(kind) {
  const mouth = { good: 'M14 25 Q20 31 26 25', ok: 'M14 26 L26 26', tired: 'M14 28 Q20 24 26 28' }[kind];
  const eyes = kind === 'tired'
    ? '<path d="M12 18 Q15 20 18 18 M22 18 Q25 20 28 18" fill="none"/>'
    : '<circle cx="15" cy="17" r="2.2" fill="#26324A" stroke="none"/><circle cx="25" cy="17" r="2.2" fill="#26324A" stroke="none"/>';
  const fill = { good: '#FFE066', ok: '#FFD8A8', tired: '#D0EBFF' }[kind];
  return `<svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><g stroke="#26324A" stroke-width="2.4" stroke-linecap="round"><circle cx="20" cy="20" r="16" fill="${fill}"/>${eyes}<path d="${mouth}" fill="none"/></g></svg>`;
}
function eyeSvg(kind) {
  const lid = { no: '', bit: '<path d="M6 16 Q20 10 34 16" fill="#FFD8A8"/>', yes: '<path d="M6 20 Q20 6 34 20 L34 18 Q20 13 6 18 Z" fill="#FFD8A8"/><path d="M6 20 Q20 14 34 20" fill="none"/>' }[kind];
  return `<svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><g stroke="#26324A" stroke-width="2.2" stroke-linejoin="round"><path d="M4 20 Q20 6 36 20 Q20 34 4 20 Z" fill="#fff"/><circle cx="20" cy="20" r="6" fill="#4DABF7"/><circle cx="20" cy="20" r="2.6" fill="#26324A" stroke="none"/>${lid}</g></svg>`;
}
function glassSvg(full) {
  return `<svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><g stroke="#26324A" stroke-width="2.2" stroke-linejoin="round">${full ? '<path d="M12.6 16 L27.4 16 L26 33 L14 33 Z" fill="#74C0FC" stroke="none"/>' : ''}<path d="M11 7 L29 7 L26.5 34 L13.5 34 Z" fill="none"/></g></svg>`;
}
// minh họa tư thế ngồi: bàn, ghế, màn hình, em ngồi thẳng, mũi tên khoảng cách 50–70 cm
function postureSvg() {
  return `<svg class="hl-posture-art" width="260" height="170" viewBox="0 0 260 170" aria-hidden="true" focusable="false">
    <g stroke="#26324A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
      <rect x="150" y="98" width="100" height="8" rx="3" fill="#D4A373"/><path d="M160 106 L160 160 M240 106 L240 160" />
      <rect x="196" y="44" width="10" height="54" fill="#868E96"/><rect x="186" y="96" width="30" height="5" rx="2" fill="#868E96"/>
      <rect x="198" y="28" width="46" height="40" rx="5" fill="#E7F5FF" transform="skewY(-4)"/>
      <path d="M40 112 L104 112 L104 120 L40 120 Z" fill="#74C0FC"/><path d="M48 120 L48 160 M98 120 L98 160 M40 112 L40 60" />
      <rect x="62" y="118" width="12" height="40" rx="5" fill="#495057"/><path d="M62 156 L84 156" stroke-width="5"/>
      <path d="M58 70 Q56 92 62 116 L90 116 Q96 96 90 70 Z" fill="#40C057"/>
      <path d="M86 84 Q104 92 130 96" fill="none" stroke-width="7" stroke="#26324A"/><path d="M86 84 Q104 92 130 96" fill="none" stroke-width="4" stroke="#FFE0C7"/>
      <circle cx="76" cy="48" r="17" fill="#FFE0C7"/><path d="M59 46 Q60 28 78 30 Q94 32 93 46 Q86 38 76 40 Q66 40 59 46 Z" fill="#5C3A21"/>
      <circle cx="84" cy="48" r="2" fill="#26324A" stroke="none"/>
    </g>
    <path d="M90 48 L194 48" stroke="#059669" stroke-width="2.4" stroke-dasharray="5 4"/>
    <path d="M100 43 L90 48 L100 53 M184 43 L194 48 L184 53" fill="none" stroke="#059669" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="114" y="30" width="56" height="16" rx="8" fill="#ECFDF5" stroke="#059669" stroke-width="1.5"/>
    <text x="142" y="42" text-anchor="middle" font-size="11" font-weight="700" fill="#065F46" font-family="inherit">${escapeHtml(t('hl.pDist'))}</text>
  </svg>`;
}
// Bảng thị lực chữ cái (như bảng treo ở phòng khám): mỗi hàng một cỡ chữ đúng theo khoảng cách + cỡ màn hình đã chỉnh;
// hàng đang đọc có mũi tên và nền nhạt; hàng đọc được có dấu ✓, hàng không đọc được có dấu ✗. Mỗi hàng là một nút:
// người giúp bấm vào hàng nào thì kiểm tra hàng đó. Chiều cao chữ in hoa của phông không chân ≈ 0,72 cỡ chữ.
const CAP = 0.72;
function chartHtml(rows, test, dist, pxPerMm) {
  return `<div class="hl-chart" role="group" aria-label="${escapeHtml(t('hl.etPickRow'))}">${rows.map((letters, i) => {
    const px = Math.max(4, letterMm(ACUITY_ROWS[i], dist) * pxPerMm / CAP);
    const cur = i === test.row, ok = test.passed.has(i), bad = test.failed.has(i);
    const cls = cur ? 'current' : ok ? 'passed' : bad ? 'failed' : '';
    const mark = cur ? icon('play', 18) : ok ? icon('check', 16) : bad ? icon('close', 16) : '';
    return `<button type="button" class="hl-chart-row ${cls}" data-row="${i}" aria-pressed="${cur}" aria-label="${escapeHtml(t('hl.etRowBtn', { row: acuityLabel(ACUITY_ROWS[i]) }))}">
      <span class="hl-chart-mark" aria-hidden="true">${mark}</span>
      <span class="hl-chart-letters" style="font-size:${px.toFixed(1)}px">${letters}</span>
      <span class="hl-chart-lab">${escapeHtml(acuityLabel(ACUITY_ROWS[i]))}</span></button>`;
  }).join('')}</div>`;
}

export class HealthCoach {
  constructor(deps = {}) {
    this.deps = deps;           // isBusy(): chương trình đang chạy; user(): tài khoản đang đăng nhập
    this.user = null;
    this.settings = normalizeSettings(readJson(SETTINGS_KEY));
    this.clock = new HealthClock(this.settings);
    this.day = emptyDay(localDay());
    this.overlay = null;
    this.timer = 0;
    this.durations = { eye: EYE_BREAK_SEC, ex: EXERCISE_SEC, breath: BREATH_SEC };
    this.onInput = () => { this.lastInput = performance.now(); };
    this.onHide = () => { if (document.visibilityState === 'hidden') { this.save(); this.sync(true); } };
    this.homeEl = null;
    // phím tắt trong khung đang mở (vd phím mũi tên ở bài kiểm tra mắt) — nghe trên cả trang, không phụ thuộc tiêu điểm
    this.onKey = (e) => { if (this.overlay && this.keyHandler) this.keyHandler(e); };
  }

  // ------------------------------------------------------------ vòng đời (đăng nhập / đăng xuất)
  start(user) {
    this.stop();
    if (!user) return;
    this.user = user;
    this.quiet = (() => { try { return localStorage.getItem(QUIET_KEY) === '1'; } catch (_) { return false; } })();
    this.loadDay();
    this.clock = new HealthClock(this.settings, { learnedToday: this.day.learnedSec });
    this.applyCheckin();
    this.lastInput = performance.now();
    this.lastTick = performance.now();
    this.sinceSave = 0; this.sinceSync = 0; this.sinceSettings = 0;
    this.dirty = false;
    for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) document.addEventListener(ev, this.onInput, { passive: true, capture: true });
    document.addEventListener('visibilitychange', this.onHide);
    this.timer = setInterval(() => this.tick(), 1000);
    this.refreshSettings().then(() => this.maybeCheckin());
  }

  stop() {
    if (!this.user) return;
    this.save();
    this.sync(true);
    clearInterval(this.timer);
    this.timer = 0;
    for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) document.removeEventListener(ev, this.onInput, { capture: true });
    document.removeEventListener('visibilitychange', this.onHide);
    this.close();
    this.user = null;
    this.homeEl = null;
  }

  student() { return !!this.user && this.user.role === 'student'; }
  auto() { return this.student() && !this.quiet; }

  async refreshSettings() {
    try {
      const r = await apiGet('health/settings');
      this.settings = normalizeSettings({ ...r.settings, ...(this.pinned || {}) });
      writeJson(SETTINGS_KEY, this.settings);
    } catch (_) { /* mất mạng: dùng cài đặt đã lưu trên máy */ }
    this.clock.setSettings(this.settings);
  }

  // ------------------------------------------------------------ số liệu trong ngày
  loadDay() {
    const today = localDay();
    const d = readJson(dayKey(this.user.id));
    this.day = d && d.day === today ? { ...emptyDay(today), ...d } : emptyDay(today);
  }
  save() { if (this.user) writeJson(dayKey(this.user.id), this.day); }
  bump(field, n = 1) { this.day[field] = (this.day[field] || 0) + n; this.dirty = true; this.save(); this.renderHomeStats(); }

  // gửi số cộng dồn của hôm nay (gửi lại nhiều lần không bị cộng trùng); lỗi / mất mạng: thử lại lần sau
  sync(keepalive = false) {
    if (!this.student() || !this.dirty) return;
    const body = dailyPayload(this.day);
    this.dirty = false;
    apiPost('health/daily', body, { keepalive, timeout: 10000 }).catch(() => { this.dirty = true; });
  }

  applyCheckin() {
    const c = this.day.checkin;
    this.clock.setTired(!!(c && (c.feel === 'tired' || c.eyes === 'yes')));
  }

  // ------------------------------------------------------------ đồng hồ (mỗi giây)
  tick(dt) {
    const now = performance.now();
    if (dt === undefined) { dt = (now - this.lastTick) / 1000; this.lastTick = now; }
    if (localDay() !== this.day.day) { // qua ngày mới
      this.sync(); this.day = emptyDay(localDay()); this.clock = new HealthClock(this.settings); this.save();
    }
    const busy = !!(this.deps.isBusy && this.deps.isBusy());
    const visible = typeof document === 'undefined' || document.visibilityState !== 'hidden';
    const active = visible && (busy || now - this.lastInput < IDLE_SEC * 1000 || this.forceActive);
    const blocked = busy || !!this.overlay || !this.auto() || !!document.querySelector('.modal-backdrop:not(.closing), .auth-screen');
    const kind = this.clock.tick(dt, { active, busy: blocked });
    if (active) { this.day.learnedSec = this.clock.today; this.dirty = true; }
    this.sinceSave += dt; this.sinceSync += dt; this.sinceSettings += dt;
    if (this.sinceSave >= SAVE_EVERY) { this.sinceSave = 0; this.save(); this.renderHomeStats(); }
    if (this.sinceSync >= SYNC_EVERY) { this.sinceSync = 0; this.sync(); }
    if (this.sinceSettings >= SETTINGS_EVERY) { this.sinceSettings = 0; this.refreshSettings(); }
    if (kind) this.prompt(kind);
  }

  // kiểm thử tự động: tua nhanh thời gian học (giây), như em đang thao tác liên tục
  advance(sec) {
    this.forceActive = true;
    try { for (let i = 0; i < sec && !this.overlay; i++) this.tick(1); } finally { this.forceActive = false; }
  }

  prompt(kind) {
    if (kind === 'eye') { this.bump('eyeOffered'); this.eyeBreak({ auto: true }); }
    else if (kind === 'move') { this.bump('moveOffered'); this.moveBreak({ auto: true }); }
    else if (kind === 'limit') this.limitNotice();
  }

  // ------------------------------------------------------------ khung hiện lời nhắc / bài tập (một khung mỗi lúc)
  open(cls, html) {
    this.close();
    const el = document.createElement('div');
    el.className = 'hl-overlay';
    el.innerHTML = `<div class="hl-card ${cls}" role="dialog" aria-modal="true" aria-labelledby="hlTitle">${html}</div>`;
    document.body.appendChild(el);
    this.overlay = el;
    this.keyHandler = null;
    document.addEventListener('keydown', this.onKey, true);
    setTimeout(() => { const f = el.querySelector('[data-focus]') || el.querySelector('button'); if (f) f.focus(); }, 30);
    return el;
  }
  close() {
    clearInterval(this.countdown);
    this.countdown = 0;
    if (this.overlay) { this.overlay.remove(); this.overlay = null; }
    document.removeEventListener('keydown', this.onKey, true);
    this.keyHandler = null;
    this.renderHomeStats();
  }
  // đóng khung đang mở (vd bấm nút quay lại của trình duyệt): lời nhắc chưa trả lời thì tính là "Từ chối"
  dismiss() {
    const k = this.clock.pending;
    if (k === 'eye' || k === 'move') { this.clock.decline(k); this.bump('declined'); } else if (k === 'limit') this.clock.dismissLimit();
    this.close();
  }
  card(el) { return el.querySelector('.hl-card'); }

  // đếm ngược sec giây, cập nhật vòng tròn; xong thì gọi done()
  runCountdown(el, sec, done, onSecond) {
    clearInterval(this.countdown);
    const arc = el.querySelector('.hl-ring-arc');
    const txt = el.querySelector('.hl-ring-text');
    let left = sec;
    const paint = () => {
      if (arc) arc.setAttribute('stroke-dashoffset', (RING_LEN * (1 - left / sec)).toFixed(1));
      if (txt) txt.textContent = String(left);
    };
    paint();
    this.countdown = setInterval(() => {
      left--;
      if (onSecond) onSecond(sec - left);
      paint();
      if (left <= 0) { clearInterval(this.countdown); this.countdown = 0; done(); }
    }, 1000);
  }

  askButtons(kind, auto) {
    if (!auto) return '';
    const can = this.clock.canSnooze(kind);
    const left = Math.max(0, 2 - this.clock.snoozes[kind]);
    return `${can ? `<button class="btn" data-hl="snooze">${icon('clock', 18)}<span>${escapeHtml(t('hl.snooze', { n: left }))}</span></button>` : ''}
      <button class="btn btn-ghost" data-hl="decline">${escapeHtml(t('hl.decline'))}</button>`;
  }
  wireAsk(el, kind, auto, start) {
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-hl]');
      if (!b) return;
      const a = b.dataset.hl;
      if (a === 'start') start();
      else if (a === 'snooze') { this.clock.snooze(kind); this.bump('snoozed'); this.close(); }
      else if (a === 'decline') { if (auto) { this.clock.decline(kind); this.bump('declined'); } this.close(); }
    });
  }

  // ------------------------------------------------------------ nghỉ mắt 20 giây
  eyeBreak({ auto = false } = {}) {
    const m = minutes(this.clock.sinceEye);
    const el = this.open('hl-eye', `
      <h2 id="hlTitle">${icon('eye', 22)}<span>${escapeHtml(t('hl.eyeTitle'))}</span></h2>
      <p class="hl-lead">${escapeHtml(auto ? t('hl.eyeLead', { m: Math.max(1, m) }) : t('hl.eyeLeadManual'))}</p>
      <div class="hl-stage">${mascotFigure('eyes', { size: 120 })}${farViewSvg()}</div>
      <p class="hl-do">${escapeHtml(t('hl.eyeDo'))}</p>
      <div class="hl-actions"><button class="btn btn-primary btn-lg" data-hl="start" data-focus>${icon('play', 18)}<span>${escapeHtml(t('hl.start'))}</span></button>${this.askButtons('eye', auto)}</div>`);
    this.wireAsk(el, 'eye', auto, () => {
      const acts = el.querySelector('.hl-actions');
      acts.innerHTML = `<div class="hl-timer">${ringSvg(96)}<b class="hl-ring-text"></b></div>`;
      this.runCountdown(el, this.durations.eye, () => {
        if (auto) { this.clock.complete('eye'); this.bump('eyeDone'); } else { this.clock.complete('eye'); this.bump('manualDone'); }
        this.finish(el, t('hl.doneEye'));
      });
    });
  }

  finish(el, msg) {
    const c = this.card(el);
    c.classList.add('hl-done');
    c.innerHTML = `<h2 id="hlTitle">${icon('sparkle', 24)}<span>${escapeHtml(msg)}</span></h2>${mascotFigure('cheer', { size: 120 })}
      <div class="hl-actions"><button class="btn btn-primary" data-hl="close" data-focus>${escapeHtml(t('hl.close'))}</button></div>`;
    c.querySelector('[data-hl="close"]').addEventListener('click', () => this.close());
    setTimeout(() => { const b = c.querySelector('[data-hl="close"]'); if (b) b.focus(); }, 30);
  }

  // ------------------------------------------------------------ nghỉ vận động (3–4 động tác ngẫu nhiên)
  moveBreak({ auto = false } = {}) {
    const list = pickExercises();
    const mins = Math.max(2, Math.round((list.length * this.durations.ex) / 60));
    const chips = list.map((id) => `<li>${escapeHtml(t('hl.ex.' + id))}</li>`).join('');
    const el = this.open('hl-move', `
      <h2 id="hlTitle">${icon('heart', 22)}<span>${escapeHtml(t('hl.moveTitle'))}</span></h2>
      <p class="hl-lead">${escapeHtml(auto ? t('hl.moveLead', { m: Math.max(1, minutes(this.clock.sinceMove)), n: mins }) : t('hl.moveLeadManual', { n: mins }))}</p>
      <div class="hl-stage">${mascotFigure('stretch', { size: 130 })}</div>
      <ol class="hl-ex-list">${chips}</ol>
      <div class="hl-actions"><button class="btn btn-primary btn-lg" data-hl="start" data-focus>${icon('play', 18)}<span>${escapeHtml(t('hl.startMove'))}</span></button>${this.askButtons('move', auto)}</div>`);
    this.wireAsk(el, 'move', auto, () => this.runExercises(el, list, auto));
  }

  runExercises(el, list, auto) {
    let i = 0, completed = 0;
    const end = () => {
      if (completed > 0) {
        this.clock.complete('move');
        this.bump(auto ? 'moveDone' : 'manualDone');
        this.bump('exercisesDone', completed);
        this.finish(el, t('hl.doneMove'));
        toast(t('hl.water'), 'info');
      } else {
        if (auto) { this.clock.decline('move'); this.bump('declined'); }
        this.close();
      }
    };
    const show = () => {
      if (i >= list.length) { end(); return; }
      const id = list[i];
      const c = this.card(el);
      const breathe = id === 'breathe';
      c.innerHTML = `
        <p class="hl-step">${escapeHtml(t('hl.stepOf', { i: i + 1, n: list.length }))}</p>
        <h2 id="hlTitle">${escapeHtml(t('hl.ex.' + id))}</h2>
        <div class="hl-stage">${mascotFigure(id, { size: 150, label: t('hl.ex.' + id) })}
          ${breathe ? `<div class="hl-breath"><span class="hl-breath-ball"></span><b class="hl-breath-text">${escapeHtml(t('hl.breatheIn'))}</b></div>` : ''}</div>
        <p class="hl-do">${escapeHtml(t('hl.ex.' + id + '.do'))}</p>
        <div class="hl-actions"><div class="hl-timer">${ringSvg(80)}<b class="hl-ring-text"></b></div>
          <button class="btn" data-hl="skip">${escapeHtml(t('hl.skip'))}</button>
          <button class="btn btn-ghost" data-hl="stop">${escapeHtml(t('hl.stop'))}</button></div>`;
      c.querySelector('[data-hl="skip"]').addEventListener('click', () => { clearInterval(this.countdown); i++; show(); });
      c.querySelector('[data-hl="stop"]').addEventListener('click', () => { clearInterval(this.countdown); end(); });
      const ball = c.querySelector('.hl-breath');
      const onSecond = breathe ? (s) => {
        const inhale = Math.floor(s / this.durations.breath) % 2 === 0;
        ball.classList.toggle('out', !inhale);
        ball.querySelector('.hl-breath-text').textContent = t(inhale ? 'hl.breatheIn' : 'hl.breatheOut');
      } : null;
      this.runCountdown(el, this.durations.ex, () => { completed++; i++; show(); }, onSecond);
    };
    show();
  }

  // ------------------------------------------------------------ đủ giờ học mỗi ngày
  limitNotice() {
    const el = this.open('hl-limit', `
      <h2 id="hlTitle">${icon('clock', 22)}<span>${escapeHtml(t('hl.limitTitle'))}</span></h2>
      <div class="hl-stage">${mascotFigure('cheer', { size: 120 })}</div>
      <p class="hl-lead">${escapeHtml(t('hl.limitLead', { m: minutes(this.clock.today) }))}</p>
      <div class="hl-actions"><button class="btn btn-primary btn-lg" data-hl="rest" data-focus>${icon('heart', 18)}<span>${escapeHtml(t('hl.limitRest'))}</span></button>
        <button class="btn btn-ghost" data-hl="more">${escapeHtml(t('hl.limitMore'))}</button></div>`);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-hl]');
      if (!b) return;
      this.clock.dismissLimit();
      if (b.dataset.hl === 'rest') this.moveBreak({ auto: false }); else this.close();
    });
  }

  // ------------------------------------------------------------ câu hỏi đầu buổi (một lần mỗi ngày, không bắt buộc)
  maybeCheckin() {
    if (!this.auto() || !this.settings.checkinOn || this.day.checkin) return;
    const tryShow = (n) => {
      if (!this.user || this.day.checkin) return;
      if (this.overlay || document.querySelector('.modal-backdrop:not(.closing), .auth-screen')) { if (n < 20) setTimeout(() => tryShow(n + 1), 1500); return; }
      this.checkin();
    };
    setTimeout(() => tryShow(0), 800);
  }

  checkin() {
    const q = (name, opts) => `<fieldset class="hl-q"><legend>${escapeHtml(t('hl.ci.' + name))}</legend><div class="hl-q-opts">${opts.map(([v, art]) => `
      <button type="button" class="hl-opt" data-q="${name}" data-v="${v}" aria-pressed="false">${art}<span>${escapeHtml(t(`hl.ci.${name}.${v}`))}</span></button>`).join('')}</div></fieldset>`;
    const el = this.open('hl-checkin', `
      <h2 id="hlTitle">${icon('heart', 22)}<span>${escapeHtml(t('hl.ciTitle'))}</span></h2>
      <p class="hl-lead">${escapeHtml(t('hl.ciLead'))}</p>
      ${q('feel', [['good', faceSvg('good')], ['ok', faceSvg('ok')], ['tired', faceSvg('tired')]])}
      ${q('eyes', [['no', eyeSvg('no')], ['bit', eyeSvg('bit')], ['yes', eyeSvg('yes')]])}
      ${q('water', [['yes', glassSvg(true)], ['no', glassSvg(false)]])}
      <div class="hl-actions"><button class="btn btn-primary btn-lg" data-hl="go" data-focus>${icon('play', 18)}<span>${escapeHtml(t('hl.ci.go'))}</span></button>
        <button class="btn btn-ghost" data-hl="skip">${escapeHtml(t('hl.ci.skip'))}</button></div>`);
    const answers = {};
    el.addEventListener('click', (e) => {
      const o = e.target.closest('.hl-opt');
      if (o) {
        answers[o.dataset.q] = o.dataset.v;
        el.querySelectorAll(`.hl-opt[data-q="${o.dataset.q}"]`).forEach((x) => x.setAttribute('aria-pressed', String(x === o)));
        return;
      }
      const b = e.target.closest('[data-hl]');
      if (!b) return;
      this.day.checkin = b.dataset.hl === 'go' ? { ...answers, at: Date.now() } : { skipped: true, at: Date.now() };
      this.save();
      this.applyCheckin();
      this.close();
      if (b.dataset.hl === 'go') {
        if (this.clock.tired) toast(t('hl.ci.tiredNote'), 'info');
        if (answers.water === 'no') toast(t('hl.water'), 'info');
      }
    });
  }

  // ------------------------------------------------------------ menu "Rèn luyện sức khỏe"
  openMenu() {
    const item = (act, ic, key) => `<button class="hl-menu-item" data-hl="${act}">${icon(ic, 26)}<span><b>${escapeHtml(t('hl.menu.' + key))}</b><small>${escapeHtml(t('hl.menu.' + key + 'Sub'))}</small></span></button>`;
    const el = this.open('hl-menu', `
      <h2 id="hlTitle">${icon('heart', 22)}<span>${escapeHtml(t('hl.train'))}</span></h2>
      <div class="hl-menu-grid">${item('eye', 'eye', 'eye')}${item('move', 'heart', 'move')}${item('eyeTest', 'search', 'eyeTest')}${item('posture', 'user', 'posture')}</div>
      <div class="hl-actions"><button class="btn btn-ghost" data-hl="close">${escapeHtml(t('hl.close'))}</button></div>`);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-hl]');
      if (!b) return;
      const a = b.dataset.hl;
      if (a === 'eye') this.eyeBreak();
      else if (a === 'move') this.moveBreak();
      else if (a === 'eyeTest') this.eyeCheck();
      else if (a === 'posture') this.posture();
      else this.close();
    });
  }

  // ------------------------------------------------------------ tư thế ngồi đúng
  posture() {
    const items = [1, 2, 3, 4, 5, 6].map((n) => `<li><label><input type="checkbox" data-p="${n}"><span>${escapeHtml(t('hl.p.' + n))}</span></label></li>`).join('');
    const el = this.open('hl-posture', `
      <h2 id="hlTitle">${icon('user', 22)}<span>${escapeHtml(t('hl.pTitle'))}</span></h2>
      ${postureSvg()}
      <p class="hl-lead">${escapeHtml(t('hl.pLead'))}</p>
      <ul class="hl-checklist">${items}</ul>
      <p class="hl-msg" role="status"></p>
      <div class="hl-actions"><button class="btn btn-primary" data-hl="done" data-focus>${icon('check', 18)}<span>${escapeHtml(t('hl.pDone'))}</span></button>
        <button class="btn btn-ghost" data-hl="close">${escapeHtml(t('hl.close'))}</button></div>`);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-hl]');
      if (!b) return;
      if (b.dataset.hl === 'close') { this.close(); return; }
      const left = [...el.querySelectorAll('input[data-p]')].filter((x) => !x.checked).length;
      if (!left) { toast(t('hl.pGood'), 'success'); this.close(); return; }
      el.querySelector('.hl-msg').textContent = t('hl.pLeft', { n: left });
    });
  }

  // ------------------------------------------------------------ kiểm tra thị lực sơ bộ
  eyeCheck() {
    const uid = this.user ? this.user.id : 0;
    const st = { step: 'intro', pxPerMm: Number(readJson(CAL_KEY)) || 96 / 25.4, dist: 3, eye: 'right', results: {}, test: null };
    const el = this.open('hl-eyetest', '');
    const c = this.card(el);
    const note = `<p class="hl-note">${icon('info', 16)}<span>${escapeHtml(t('hl.etNote'))}</span></p>`;
    const render = () => {
      if (st.step === 'intro') {
        const last = (readJson(eyesKey(uid), []) || [])[0];
        c.innerHTML = `<h2 id="hlTitle">${icon('eye', 22)}<span>${escapeHtml(t('hl.etTitle'))}</span></h2>${note}
          <p class="hl-lead">${escapeHtml(t('hl.etIntro'))}</p><p class="hl-do">${escapeHtml(t('hl.etNeed'))}</p>
          ${last ? `<p class="hl-last">${escapeHtml(t('hl.etLast', { date: new Date(last.at).toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'vi-VN'), r: acuityLabel(last.r), l: acuityLabel(last.l) }))}</p>` : ''}
          <div class="hl-actions"><button class="btn btn-primary btn-lg" data-hl="toCal" data-focus>${escapeHtml(t('hl.etStart'))}</button><button class="btn btn-ghost" data-hl="close">${escapeHtml(t('hl.close'))}</button></div>`;
      } else if (st.step === 'cal') {
        c.innerHTML = `<h2 id="hlTitle">${escapeHtml(t('hl.etTitle'))}</h2><p class="hl-lead">${escapeHtml(t('hl.etCal'))}</p>
          <div class="hl-cal-wrap"><div class="hl-cal-card"><span>${escapeHtml(t('hl.etCalCard'))}</span></div></div>
          <input class="hl-cal-range" type="range" min="2" max="9" step="0.01" value="${st.pxPerMm.toFixed(2)}" aria-label="${escapeHtml(t('hl.etCalCard'))}">
          <div class="hl-actions"><button class="btn btn-primary" data-hl="toDist" data-focus>${escapeHtml(t('hl.etNext'))}</button><button class="btn btn-ghost" data-hl="close">${escapeHtml(t('hl.close'))}</button></div>`;
        const card = c.querySelector('.hl-cal-card');
        const range = c.querySelector('.hl-cal-range');
        const paint = () => { card.style.width = `${CARD_MM * st.pxPerMm}px`; card.style.height = `${53.98 * st.pxPerMm}px`; };
        range.addEventListener('input', () => { st.pxPerMm = Number(range.value); paint(); });
        paint();
      } else if (st.step === 'dist') {
        const small = letterMm(1.0, st.dist) * st.pxPerMm < 5;
        c.innerHTML = `<h2 id="hlTitle">${escapeHtml(t('hl.etDistTitle'))}</h2>
          <div class="hl-seg" role="radiogroup">${[3, 2].map((d) => `<button class="btn btn-toggle" data-dist="${d}" role="radio" aria-checked="${st.dist === d}" aria-pressed="${st.dist === d}">${escapeHtml(t(d === 3 ? 'hl.etDist3' : 'hl.etDist2'))}</button>`).join('')}</div>
          <p class="hl-lead">${escapeHtml(t('hl.etDist', { d: st.dist }))}</p>
          ${small ? `<p class="hl-warn">${icon('alert', 16)}<span>${escapeHtml(t('hl.etTooSmall'))}</span></p>` : ''}
          <div class="hl-actions"><button class="btn btn-primary" data-hl="toCover" data-focus>${escapeHtml(t('hl.etNext'))}</button><button class="btn btn-ghost" data-hl="close">${escapeHtml(t('hl.close'))}</button></div>`;
      } else if (st.step === 'cover') {
        const other = st.eye === 'right' ? 'left' : 'right';
        c.innerHTML = `<h2 id="hlTitle">${escapeHtml(t(st.eye === 'right' ? 'hl.etRight' : 'hl.etLeft'))}</h2>
          <p class="hl-lead hl-big">${escapeHtml(t('hl.etCover', { eye: t('hl.eye.' + other), other: t('hl.eye.' + st.eye) }))}</p>
          <div class="hl-actions"><button class="btn btn-primary btn-lg" data-hl="toTest" data-focus>${escapeHtml(t('hl.etStart'))}</button><button class="btn btn-ghost" data-hl="close">${escapeHtml(t('hl.close'))}</button></div>`;
      } else if (st.step === 'test') {
        const tst = st.test;
        c.innerHTML = `<p class="hl-step">${escapeHtml(t(st.eye === 'right' ? 'hl.etRight' : 'hl.etLeft'))} · ${escapeHtml(t('hl.etRow', { row: acuityLabel(tst.acuity) }))}</p>
          <p class="hl-keys">${escapeHtml(t('hl.etHelper'))}</p>
          ${chartHtml(st.rows, tst, st.dist, st.pxPerMm)}
          <div class="hl-actions"><button class="btn btn-primary btn-lg" data-read="1" data-focus>${icon('check', 18)}<span>${escapeHtml(t('hl.etRead'))}</span></button>
            <button class="btn btn-lg" data-read="0">${escapeHtml(t('hl.etCantRead'))}</button><button class="btn btn-ghost" data-hl="close">${escapeHtml(t('hl.close'))}</button></div>`;
        const curRow = c.querySelector('.hl-chart-row.current');
        if (curRow && curRow.scrollIntoView) setTimeout(() => curRow.scrollIntoView({ block: 'nearest' }), 0);
      } else if (st.step === 'result') {
        const r = st.results.right, l = st.results.left;
        const adv = eyeAdvice(r, l);
        c.innerHTML = `<h2 id="hlTitle">${icon('eye', 22)}<span>${escapeHtml(t('hl.etResult'))}</span></h2>
          <div class="hl-results"><div><small>${escapeHtml(t('hl.etRight'))}</small><b>${escapeHtml(acuityLabel(r))}</b></div><div><small>${escapeHtml(t('hl.etLeft'))}</small><b>${escapeHtml(acuityLabel(l))}</b></div></div>
          <p class="hl-advice ${adv}">${icon(adv === 'good' ? 'check' : 'alert', 18)}<span>${escapeHtml(t(adv === 'good' ? 'hl.etGood' : 'hl.etRefer'))}</span></p>${note}
          <div class="hl-actions"><button class="btn btn-primary" data-hl="again" data-focus>${escapeHtml(t('hl.etAgain'))}</button><button class="btn btn-ghost" data-hl="close">${escapeHtml(t('hl.close'))}</button></div>`;
      }
      setTimeout(() => { const f = c.querySelector('[data-focus]'); if (f) f.focus({ preventScroll: true }); }, 20);
    };
    const answer = (ok) => {
      st.test.read(ok);
      if (!st.test.done) { render(); return; }
      st.results[st.eye] = st.test.result();
      if (st.eye === 'right') { st.eye = 'left'; st.step = 'cover'; render(); return; }
      const list = readJson(eyesKey(uid), []) || [];
      list.unshift({ at: Date.now(), r: st.results.right, l: st.results.left, dist: st.dist });
      writeJson(eyesKey(uid), list.slice(0, 5));
      st.step = 'result';
      render();
    };
    el.addEventListener('click', (e) => {
      const d = e.target.closest('[data-read]');
      if (d && st.step === 'test') { answer(d.dataset.read === '1'); return; }
      // bấm vào một hàng của bảng chữ: kiểm tra hàng đó
      const row = e.target.closest('.hl-chart-row[data-row]');
      if (row && st.step === 'test') { st.test.select(Number(row.dataset.row)); render(); return; }
      const ds = e.target.closest('[data-dist]');
      if (ds) { st.dist = Number(ds.dataset.dist); render(); return; }
      const b = e.target.closest('[data-hl]');
      if (!b) return;
      const a = b.dataset.hl;
      if (a === 'close') { this.close(); return; }
      if (a === 'toCal') st.step = 'cal';
      else if (a === 'toDist') { writeJson(CAL_KEY, st.pxPerMm); st.step = 'dist'; }
      else if (a === 'toCover') { st.eye = 'right'; st.results = {}; st.step = 'cover'; }
      else if (a === 'toTest') { st.test = new ChartTest(); st.rows = chartRows(); st.step = 'test'; } // mỗi mắt một bảng chữ khác
      else if (a === 'again') { st.step = 'dist'; }
      render();
    });
    this.keyHandler = (e) => {
      if (st.step !== 'test') return;
      if (e.key === 'Escape') this.close();
    };
    render();
  }

  // ------------------------------------------------------------ thẻ "Góc sức khỏe" ở trang chủ
  renderHomeCard(el) {
    this.homeEl = el || null;
    if (!el) return;
    el.hidden = false;
    el.innerHTML = `<div class="hl-home-head"><span class="hl-home-icon">${icon('heart', 24)}</span>
        <div><h2>${escapeHtml(t('hl.title'))}</h2><p>${escapeHtml(t('hl.lead'))}</p></div></div>
      <p class="hl-home-stats" data-slot="hlStats"></p>
      <div class="hl-home-actions">
        <button class="btn btn-primary" data-hl="menu">${icon('heart', 18)}<span>${escapeHtml(t('hl.train'))}</span></button>
        <button class="btn" data-hl="posture">${icon('user', 18)}<span>${escapeHtml(t('hl.posture'))}</span></button>
        <button class="btn" data-hl="eyeTest">${icon('eye', 18)}<span>${escapeHtml(t('hl.eyeTest'))}</span></button>
      </div>`;
    el.onclick = (e) => {
      const b = e.target.closest('[data-hl]');
      if (!b) return;
      if (b.dataset.hl === 'menu') this.openMenu();
      else if (b.dataset.hl === 'posture') this.posture();
      else if (b.dataset.hl === 'eyeTest') this.eyeCheck();
    };
    this.renderHomeStats();
  }
  renderHomeStats() {
    const s = this.homeEl && this.homeEl.isConnected ? this.homeEl.querySelector('[data-slot="hlStats"]') : null;
    if (s) s.textContent = t('hl.today', { m: minutes(this.day.learnedSec), n: breaksTaken(this.day) });
  }

  // cho kiểm thử tự động
  debug() {
    return {
      day: { ...this.day }, settings: { ...this.settings }, tired: this.clock.tired,
      sinceEye: this.clock.sinceEye, sinceMove: this.clock.sinceMove, today: this.clock.today,
      snoozes: { ...this.clock.snoozes }, pending: this.clock.pending, open: this.overlay ? this.overlay.querySelector('.hl-card').className : null,
    };
  }
}

export { DEFAULT_SETTINGS, ACUITY_ROWS };
