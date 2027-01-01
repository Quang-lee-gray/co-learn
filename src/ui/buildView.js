// Xưởng lắp ráp robot ảo — hai thẻ: "Lắp tự do" (FreeBuildView, bàn lắp 3D bấm vào lỗ để gắn) và
// "Lắp theo hướng dẫn" (GuideView, lắp từng bước theo mẫu robot VEX IQ dựng sẵn).
// Bản 2.21.0-beta.31: bỏ hẳn phần hướng dẫn 21 bước cũ (khay linh kiện + bản vẽ 2D) — không còn hiện từ beta.30.
import { t } from './i18n.js';
import { escapeHtml } from './dialogs.js';
import { icon } from './icons.js';
import { FreeBuildView } from './build/freeBuildView.js';
import { GuideView } from './build/guideView.js';
import { selectRobot } from '../robot/garage.js';

export class BuildView {
  // opts: { onHome(), load3D() -> Promise<{FreeBuild3D}>, webgl: bool,
  //         getGarage(), saveGarage(g), getMode(), setMode(m), onTryFree(robotId) }  — bản 2.21.0-beta.27: thẻ Lắp tự do / Lắp theo hướng dẫn
  constructor(el, opts) {
    this.el = el;
    this.opts = opts;
    this.free = new FreeBuildView({ getGarage: opts.getGarage, saveGarage: opts.saveGarage, load3D: () => opts.load3D(), webgl: opts.webgl, onTry: (id) => opts.onTryFree && opts.onTryFree(id) });
    // bản 2.21.0-beta.30: thẻ "Lắp theo hướng dẫn" = hướng dẫn mới theo mẫu sẵn trên bàn lắp 3D
    this.guide = new GuideView({
      getGarage: opts.getGarage, saveGarage: opts.saveGarage, load3D: () => opts.load3D(), webgl: opts.webgl,
      onTry: (id) => opts.onTryFree && opts.onTryFree(id),
      onEdit: (id) => { opts.saveGarage(selectRobot(opts.getGarage(), id)); this.bmode = 'free'; if (opts.setMode) opts.setMode('free'); this.freeFresh = true; this.render(); },
    });
    this.bmode = opts.getMode && opts.getMode() === 'guide' ? 'guide' : opts.webgl === false ? 'guide' : 'free';
    if (opts.getMode && opts.getMode() === 'free') this.bmode = 'free';
    this.bound = false;
  }

  open() { this.freeFresh = true; this.render(); }

  modesHtml() {
    const tab = (m, ic) => `<button role="tab" data-bmode="${m}" aria-selected="${this.bmode === m}">${icon(ic, 16)}<span>${escapeHtml(t('fb.mode.' + m))}</span></button>`;
    return `<div class="bd-modes" role="tablist" aria-label="${escapeHtml(t('build.title'))}">${tab('free', 'gear')}${tab('guide', 'list')}</div>`;
  }

  renderFree() {
    this.el.innerHTML = `
      <header class="bd-head">
        <button class="btn btn-ghost" data-act="home">${icon('chevronLeft', 18)}<span>${escapeHtml(t('build.back'))}</span></button>
        <h1>${icon('gear', 22)}<span>${escapeHtml(t('build.title'))}</span></h1>
        ${this.modesHtml()}
      </header>
      <div class="bd-free-slot"></div>`;
    this.el.querySelector('.bd-free-slot').appendChild(this.free.el);
    if (this.freeFresh) { this.freeFresh = false; this.free.open(); } else this.free.render();
    if (!this.bound) this.bind();
  }

  renderGuide() {
    this.free.leave();
    this.el.innerHTML = `
      <header class="bd-head">
        <button class="btn btn-ghost" data-act="home">${icon('chevronLeft', 18)}<span>${escapeHtml(t('build.back'))}</span></button>
        <h1>${icon('gear', 22)}<span>${escapeHtml(t('build.title'))}</span></h1>
        ${this.modesHtml()}
      </header>
      <div class="bd-free-slot"></div>`;
    this.el.querySelector('.bd-free-slot').appendChild(this.guide.el);
    this.guide.open();
    if (!this.bound) this.bind();
  }

  render() {
    if (this.bmode === 'free') { this.guide.leave(); return this.renderFree(); }
    return this.renderGuide();
  }

  bind() {
    this.bound = true;
    this.el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]');
      if (a && a.dataset.act === 'home') { this.opts.onHome(); return; }
      const bm = e.target.closest('.bd-modes [data-bmode]');
      if (bm && bm.dataset.bmode !== this.bmode) { this.bmode = bm.dataset.bmode; if (this.opts.setMode) this.opts.setMode(this.bmode); this.render(); }
    });
  }

  leave() { this.free.leave(); this.guide.leave(); }
  enter() { if (this.bmode === 'free') this.free.enter(); else this.guide.enter(); }
}
