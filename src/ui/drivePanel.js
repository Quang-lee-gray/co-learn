// Bảng "Lái robot" của Level 1 (bản 2.21.0-beta.8) — như thẻ Drive của VEXcode GO:
// hàng trên là bảng số đo trực tiếp (Bộ não, Truyền động, LED Bumper, Mắt cảm biến); hàng dưới chọn chế độ lái
// (Tank / Arcade trái / Arcade phải / Arcade tách), hai cần điều khiển, nút mũi tên cho Cổng 2 và Cổng 3
// (LED Bumper, Nam châm điện hoặc Động cơ) và đồng hồ bấm giờ. Robot trên sân chạy theo cần điều khiển (không cần chương trình).
import { t } from './i18n.js';
import { icon } from './icons.js';
import { escapeHtml } from './dialogs.js';
import { TICK_HZ } from '../engine/world.js';

const MODES = ['tank', 'leftArcade', 'rightArcade', 'splitArcade'];
const LED_GREEN = '#2F9E44', LED_RED = '#E03131';
const fmt = (n, d = 0) => (Math.round(n * 10 ** d) / 10 ** d).toFixed(d);

export class DrivePanel {
  // getWorld(): thế giới mô phỏng hiện tại; onChange(): sân cần vẽ lại
  constructor(el, { getWorld, onChange }) {
    this.el = el;
    this.getWorld = getWorld;
    this.onChange = onChange || (() => {});
    this.mode = 'tank';
    this.port2 = 'led';      // led | motor
    this.port3 = 'magnet';   // magnet | motor
    this.sticks = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } };
    this.acc = 0;
    this.active = false;
    this.timer = { running: false, base: 0, start: 0 };
    this.lastRead = 0;
    this.keys = new Set();
  }

  render() {
    const L = (k) => escapeHtml(t(k));
    const row = (key, id) => `<tr><th scope="row">${L(key)}</th><td data-r="${id}">—</td></tr>`;
    const table = (title, rows) => `<section class="dv-card"><h3>${L(title)}</h3><table class="dv-table">${rows}</table></section>`;
    const stick = (side) => `<div class="dv-stick" data-stick="${side}" tabindex="0" role="slider" aria-label="${L('drive.stick.' + side)}" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0">
      <span class="dv-stick-arrow up" aria-hidden="true">${icon('chevronDown', 26)}</span><span class="dv-knob"></span><span class="dv-stick-arrow down" aria-hidden="true">${icon('chevronDown', 26)}</span></div>`;
    const port = (n) => `<div class="dv-port"><button type="button" class="dv-arrow up" data-port="${n}" data-dir="1" aria-label="${L('drive.port')} ${n} ${L('drive.up')}">${icon('arrowUp', 34)}</button>
      <b>${L('drive.port')} ${n}</b><button type="button" class="dv-arrow down" data-port="${n}" data-dir="-1" aria-label="${L('drive.port')} ${n} ${L('drive.down')}">${icon('arrowDown', 34)}</button></div>`;
    this.el.innerHTML = `<div class="dv">
      <div class="dv-sensors">
        ${table('drive.brain', row('drive.battery', 'battery') + row('drive.accX', 'ax') + row('drive.accY', 'ay') + row('drive.accZ', 'az'))}
        ${table('drive.drivetrain', row('drive.velocity', 'vel') + row('drive.heading', 'heading') + row('drive.rotation', 'rotation'))}
        ${table('drive.bumper', row('drive.pressed', 'pressed'))}
        ${table('drive.eye', row('drive.found', 'found') + row('drive.red', 'red') + row('drive.blue', 'blue') + row('drive.green', 'green') + row('drive.brightness', 'bright') + row('drive.hue', 'hue'))}
      </div>
      <div class="dv-controls">
        <h3>${L('drive.mode')}</h3>
        <div class="dv-modes" role="radiogroup" aria-label="${L('drive.mode')}">${MODES.map((m) => `<button type="button" role="radio" class="dv-mode ${m === this.mode ? 'on' : ''}" aria-checked="${m === this.mode}" data-mode="${m}">${L('drive.mode.' + m)}</button>`).join('')}</div>
        <div class="dv-pad">
          ${stick('left')}${port(2)}
          <div class="dv-mid">
            <div class="dv-col"><b>${L('drive.port')} 2</b>
              <button type="button" class="dv-dev" data-p2="led">${L('drive.dev.led')}</button><button type="button" class="dv-dev" data-p2="motor">${L('drive.dev.motor')}</button></div>
            <div class="dv-col"><b>${L('drive.timer')}</b>
              <button type="button" class="dv-dev on" data-timer="reset">${L('drive.timerReset')}</button><output class="dv-clock">00:00.0</output>
              <button type="button" class="dv-dev on" data-timer="toggle">${L('drive.timerStart')}</button></div>
            <div class="dv-col"><b>${L('drive.port')} 3</b>
              <button type="button" class="dv-dev" data-p3="magnet">${L('drive.dev.magnet')}</button><button type="button" class="dv-dev" data-p3="motor">${L('drive.dev.motor')}</button></div>
          </div>
          ${port(3)}${stick('right')}
        </div>
        <p class="dv-tip">${icon('info', 15)}<span>${L('drive.tip')}</span></p>
      </div>
    </div>`;
    this.refreshButtons();
    this.bind();
    this.read(true);
  }

  refreshButtons() {
    this.el.querySelectorAll('[data-mode]').forEach((b) => { const on = b.dataset.mode === this.mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    this.el.querySelectorAll('[data-p2]').forEach((b) => b.classList.toggle('on', b.dataset.p2 === this.port2));
    this.el.querySelectorAll('[data-p3]').forEach((b) => b.classList.toggle('on', b.dataset.p3 === this.port3));
    // cần nào dùng trục nào (như VEXcode GO): Tank: hai cần dọc; Arcade trái / phải: một cần hai trục; Arcade tách: trái dọc, phải ngang
    const axes = { tank: { left: 'y', right: 'y' }, leftArcade: { left: 'xy', right: '' }, rightArcade: { left: '', right: 'xy' }, splitArcade: { left: 'y', right: 'x' } }[this.mode];
    for (const side of ['left', 'right']) { const s = this.el.querySelector(`[data-stick="${side}"]`); if (s) { s.dataset.axes = axes[side]; s.setAttribute('aria-disabled', String(!axes[side])); } }
    const tb = this.el.querySelector('[data-timer="toggle"]');
    if (tb) tb.textContent = t(this.timer.running ? 'drive.timerStop' : 'drive.timerStart');
  }

  bind() {
    this.el.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.mode) { this.mode = b.dataset.mode; this.sticks = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } }; this.drawKnobs(); this.apply(); this.refreshButtons(); }
      else if (b.dataset.p2) { this.port2 = b.dataset.p2; this.refreshButtons(); }
      else if (b.dataset.p3) { this.port3 = b.dataset.p3; this.refreshButtons(); }
      else if (b.dataset.timer === 'reset') { const w = this.getWorld(); if (w) w.resetTimer(); this.timer = { running: this.timer.running, base: 0, start: performance.now() }; this.drawClock(); }
      else if (b.dataset.timer === 'toggle') {
        if (this.timer.running) { this.timer.base += performance.now() - this.timer.start; this.timer.running = false; } else { this.timer.start = performance.now(); this.timer.running = true; }
        this.refreshButtons();
      }
    };
    // nút mũi tên Cổng 2 / Cổng 3: giữ để dùng
    const down = (e) => {
      const b = e.target.closest('.dv-arrow');
      if (!b) return;
      e.preventDefault();
      this.usePort(Number(b.dataset.port), Number(b.dataset.dir), true);
      b.classList.add('on');
      const up = () => { b.classList.remove('on'); this.usePort(Number(b.dataset.port), Number(b.dataset.dir), false); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointerup', up);
    };
    this.el.onpointerdown = (e) => {
      if (e.target.closest('.dv-arrow')) { down(e); return; }
      const st = e.target.closest('.dv-stick');
      if (!st || !st.dataset.axes) return;
      e.preventDefault();
      st.setPointerCapture(e.pointerId);
      st.classList.add('on');
      const side = st.dataset.stick;
      const move = (ev) => {
        const r = st.getBoundingClientRect();
        const R = r.width / 2;
        let x = (ev.clientX - (r.left + R)) / (R * 0.62), y = -(ev.clientY - (r.top + R)) / (R * 0.62);
        if (!st.dataset.axes.includes('x')) x = 0;
        if (!st.dataset.axes.includes('y')) y = 0;
        const m = Math.hypot(x, y);
        if (m > 1) { x /= m; y /= m; }
        this.sticks[side] = { x: Math.round(x * 100), y: Math.round(y * 100) };
        this.drawKnobs();
        this.apply();
      };
      move(e);
      st.onpointermove = move;
      const end = () => { st.onpointermove = null; st.classList.remove('on'); this.sticks[side] = { x: 0, y: 0 }; this.drawKnobs(); this.apply(); };
      st.onpointerup = end;
      st.onpointercancel = end;
    };
    // bàn phím: mũi tên điều khiển cần đang chọn (giữ phím)
    this.el.onkeydown = (e) => {
      const st = e.target.closest && e.target.closest('.dv-stick');
      if (!st || !st.dataset.axes) return;
      const map = { ArrowUp: ['y', 100], ArrowDown: ['y', -100], ArrowLeft: ['x', -100], ArrowRight: ['x', 100] };
      const k = map[e.key];
      if (!k || !st.dataset.axes.includes(k[0])) return;
      e.preventDefault();
      this.sticks[st.dataset.stick][k[0]] = k[1];
      this.drawKnobs();
      this.apply();
    };
    this.el.onkeyup = (e) => {
      const st = e.target.closest && e.target.closest('.dv-stick');
      if (!st) return;
      if (['ArrowUp', 'ArrowDown'].includes(e.key)) this.sticks[st.dataset.stick].y = 0;
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) this.sticks[st.dataset.stick].x = 0;
      this.drawKnobs();
      this.apply();
    };
  }

  drawKnobs() {
    for (const side of ['left', 'right']) {
      const st = this.el.querySelector(`[data-stick="${side}"]`);
      if (!st) continue;
      const { x, y } = this.sticks[side];
      st.querySelector('.dv-knob').style.transform = `translate(${x * 0.32}%, ${-y * 0.32}%)`;
      st.setAttribute('aria-valuenow', String(y || x));
    }
  }

  // cần điều khiển -> tốc độ hai bánh
  wheels() {
    const { left: a, right: b } = this.sticks;
    const mix = (fwd, turn) => [fwd + turn, fwd - turn];
    if (this.mode === 'tank') return [a.y, b.y];
    if (this.mode === 'leftArcade') return mix(a.y, a.x);
    if (this.mode === 'rightArcade') return mix(b.y, b.x);
    return mix(a.y, b.x);
  }

  apply() {
    const w = this.getWorld();
    if (!w) return;
    const [l, r] = this.wheels();
    w.driveTank(l, r);
    this.onChange();
  }

  // Cổng 2: LED Bumper (lên = xanh lá, xuống = đỏ) hoặc Động cơ; Cổng 3: Nam châm điện (lên = hút, xuống = thả) hoặc Động cơ
  usePort(n, dir, pressed) {
    const w = this.getWorld();
    if (!w) return;
    const dev = n === 2 ? this.port2 : this.port3;
    if (dev === 'led') { if (pressed) w.setLed(dir > 0 ? LED_GREEN : LED_RED); }
    else if (dev === 'magnet') { if (pressed) w.energize(dir > 0 ? 'boost' : 'drop'); }
    else if (dev === 'motor' && pressed) w.cmdArm(dir < 0);   // động cơ: nâng / hạ tay gắp
    this.onChange();
  }

  setActive(on) {
    this.active = on;
    if (!on) { this.sticks = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } }; const w = this.getWorld(); if (w && w.robot && w.robot.motion && w.robot.motion.type === 'tank') w.driveTank(0, 0); }
    else this.read(true);
  }

  // mỗi khung hình (khi đang lái và chương trình không chạy): chạy mô phỏng theo thời gian thực
  advance(dtMs) {
    const w = this.getWorld();
    if (!this.active || !w) return 0;
    this.acc += Math.min(dtMs, 100) / 1000 * TICK_HZ;
    let n = 0;
    while (this.acc >= 1 && n < 6) { w.step(); this.acc -= 1; n++; }
    if (this.acc >= 1) this.acc = 0;
    this.drawClock();
    const now = performance.now();
    if (now - this.lastRead > 120) { this.read(); this.lastRead = now; }
    return n;
  }

  drawClock() {
    const c = this.el.querySelector('.dv-clock');
    if (!c) return;
    const ms = this.timer.base + (this.timer.running ? performance.now() - this.timer.start : 0);
    const s = ms / 1000, m = Math.floor(s / 60);
    c.textContent = `${String(m).padStart(2, '0')}:${fmt(s - m * 60, 1).padStart(4, '0')}`;
  }

  read(force) {
    const w = this.getWorld();
    if (!w || (!this.active && !force)) return;
    const yes = (v) => (v ? t('drive.true') : t('drive.false'));
    const set = (id, v) => { const el = this.el.querySelector(`[data-r="${id}"]`); if (el && el.textContent !== v) el.textContent = v; };
    const safe = (f, d) => { try { return f(); } catch (_) { return d; } };
    set('battery', `${safe(() => w.batteryPct(), 100)}%`);
    set('ax', `${fmt(safe(() => w.go.accel, 0), 2)} G`);
    set('ay', '0.00 G');
    set('az', '0.00 G');
    set('vel', `${safe(() => w.robot.velPct, 0) || 0} %`);
    set('heading', `${safe(() => w.inertialHeading(), 0)} ${t('drive.deg')}`);
    set('rotation', `${safe(() => w.inertialRotation(), 0)} ${t('drive.deg')}`);
    set('pressed', yes(safe(() => w.bumperPressed(), false)));
    set('found', yes(safe(() => w.eyeFoundObject(), false)));
    set('red', yes(safe(() => w.eyeDetects('red'), false)));
    set('blue', yes(safe(() => w.eyeDetects('blue'), false)));
    set('green', yes(safe(() => w.eyeDetects('green'), false)));
    set('bright', `${Math.round(safe(() => w.eyeBrightness(), 0))} %`);
    set('hue', `${Math.round(safe(() => w.eyeHue(), 0))} ${t('drive.deg')}`);
  }
}
