// Khung "Màn hình robot" ở góc dưới bên trái khung sân (bản 2.21.0-beta.21): phóng to màn hình trên bộ não để đọc rõ
// chữ của lệnh in và hình của lệnh hiện hình. Tự mở khi chương trình dùng màn hình; nút trên cột công cụ để mở / ẩn.
import { drawRobotScreen } from '../engine/robotScreen.js';
import { t } from './i18n.js';

const LS = 'rn.rscreen';   // 'auto' (mở khi chương trình dùng màn hình) | 'on' (luôn mở) | 'off' (không tự mở)

export class RobotScreenView {
  constructor(root, btn) {
    this.root = root;
    this.btn = btn;
    this.canvas = root.querySelector('canvas');
    this.live = root.querySelector('[aria-live]');
    let m = 'auto';
    try { m = localStorage.getItem(LS) || 'auto'; } catch (_) { /* bỏ qua */ }
    this.mode = ['auto', 'on', 'off'].includes(m) ? m : 'auto';
    this.open = false;
    this.ver = -1;
    this.screen = null;
    root.querySelector('.rscreen-x').addEventListener('click', () => this.setMode('off'));
    if (btn) btn.addEventListener('click', () => this.setMode(this.open ? 'off' : 'on'));
  }

  setMode(m) {
    this.mode = m;
    try { localStorage.setItem(LS, m); } catch (_) { /* bỏ qua */ }
    this.ver = -1;
    this.sync(this.world);
  }

  // gọi mỗi khung hình: chỉ vẽ lại khi nội dung màn hình đổi
  sync(world) {
    this.world = world;
    const sc = world && world.screen;
    if (!sc) return;
    const want = this.mode === 'on' || (this.mode === 'auto' && sc.used);
    if (want !== this.open) {
      this.open = want;
      this.root.hidden = !want;
      if (this.btn) this.btn.setAttribute('aria-pressed', String(want));
      this.ver = -1;
    }
    if (!want || (sc === this.screen && sc.version === this.ver)) return;
    this.screen = sc;
    this.ver = sc.version;
    drawRobotScreen(this.canvas.getContext('2d'), sc, this.canvas.width, this.canvas.height);
    const txt = sc.text().trim();
    this.live.textContent = (txt || (sc.image ? '' : t('rscreen.empty')));
  }
}
