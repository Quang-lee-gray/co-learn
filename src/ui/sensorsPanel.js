// Bảng giá trị cảm biến theo thời gian thực (kèm tên lệnh Python tương ứng).
// DOM được dựng một lần; mỗi lần cập nhật chỉ đổi chữ/màu khi giá trị thay đổi (nhẹ cho máy yếu).
import { t, fmtNum } from './i18n.js';
import { icon } from './icons.js';
import { COLORS } from '../engine/colors.js';
import { escapeHtml } from './dialogs.js';

const ROWS = [
  { key: 'x', icon: 'cursor', py: 'robot.x()' },
  { key: 'y', icon: 'cursor', py: 'robot.y()' },
  { key: 'heading', icon: 'compass', py: 'robot.heading()', compass: true },
  { key: 'distance', icon: 'gauge', py: 'robot.distance()' },
  { key: 'color', icon: 'palette', py: 'robot.color()', swatch: true },
  { key: 'brightness', icon: 'sun', py: 'robot.brightness()' },
  { key: 'bumper', icon: 'alert', py: 'robot.is_bumped()', pill: true },
  { key: 'objColor', icon: 'eye', py: 'robot.object_color()', swatch: true },
  { key: 'gripper', icon: 'grip', py: 'robot.is_holding()' },
  { key: 'pen', icon: 'pen', py: '', swatch: true },
  { key: 'speed', icon: 'gauge', py: '' },
];

export class SensorsPanel {
  constructor(el) {
    this.el = el;
    this.refs = {};
    this.last = {};
    this.build();
  }

  build() {
    this.el.innerHTML = ROWS.map((r) => `
      <div class="sensor-row" data-key="${r.key}">
        <span class="sensor-icon">${icon(r.icon, 15)}</span>
        <span class="sensor-label">${escapeHtml(t('sensors.' + r.key))}${r.py ? `<code class="sensor-py">${r.py}</code>` : ''}</span>
        <span class="sensor-value">${r.compass ? `<span class="compass-mini" data-c>${icon('arrowUp', 13)}</span>` : ''}${r.swatch ? '<span class="swatch" data-s></span>' : ''}${r.pill ? '<span class="pill" data-p></span>' : '<span data-t></span>'}</span>
      </div>`).join('');
    this.refs = {};
    for (const r of ROWS) {
      const row = this.el.querySelector(`[data-key="${r.key}"]`);
      this.refs[r.key] = {
        text: row.querySelector('[data-t]') || row.querySelector('[data-p]'),
        swatch: row.querySelector('[data-s]'),
        compass: row.querySelector('[data-c]'),
        pill: row.querySelector('[data-p]'),
      };
    }
    this.last = {};
  }

  refreshLang() { this.build(); }

  setText(key, text) {
    if (this.last[key] === text) return;
    this.last[key] = text;
    this.refs[key].text.textContent = text;
  }

  setSwatch(key, color) {
    const k = key + ':sw';
    if (this.last[k] === color) return;
    this.last[k] = color;
    this.refs[key].swatch.style.background = color;
  }

  update(world) {
    const r = world.robot;
    this.setText('x', `${fmtNum(r.x, 1)} cm`);
    this.setText('y', `${fmtNum(r.y, 1)} cm`);
    const h = Math.round(r.heading) % 360;
    this.setText('heading', `${h}°`);
    if (this.last.compass !== h) {
      this.last.compass = h;
      this.refs.heading.compass.style.transform = `rotate(${h}deg)`;
    }
    this.setText('distance', `${fmtNum(world.distance(), 1)} cm`);
    const c = world.color();
    this.setSwatch('color', COLORS[c] ? COLORS[c].hex : '#888');
    this.setText('color', t('color.' + c));
    this.setText('brightness', String(world.brightness()));
    const b = world.isBumped();
    this.setText('bumper', t(b ? 'sensors.pressed' : 'sensors.released'));
    if (this.last.bumpOn !== b) {
      this.last.bumpOn = b;
      this.refs.bumper.pill.classList.toggle('pill-on', b);
    }
    const oc = world.objectColor();
    this.setSwatch('objColor', oc === 'none' ? 'transparent' : (COLORS[oc] ? COLORS[oc].hex : '#888'));
    this.setText('objColor', oc === 'none' ? t('sensors.noObject') : t('color.' + oc));
    this.setText('gripper', `${t(r.arm === 'down' ? 'sensors.armDown' : 'sensors.armUp')} · ${t(r.holding !== null ? 'sensors.holding' : 'sensors.empty')}`);
    this.setSwatch('pen', r.penColor);
    this.setText('pen', t(r.penDown ? 'sensors.penDown' : 'sensors.penUp'));
    const m = r.motion;
    const sp = m && m.type === 'drive' ? m.speedPct : r.speedPct;
    this.setText('speed', `${Math.round(sp)}%`);
  }
}
