// Lắp theo hướng dẫn (bản 2.21.0-beta.30): chọn mẫu sẵn (Robot chuẩn, Khung xe, Xe có tay nâng) rồi lắp từng bước trên
// bàn lắp 3D — mỗi bước hiện hình mờ xanh của chi tiết + chốt / trục cần gắn, đúng lỗ. Tiến độ lưu trong garage.guide2.
// Xong thì lưu thành một robot trong kho và đem ra sân Chạy thử.
import { t, getLang } from '../i18n.js';
import { escapeHtml } from '../dialogs.js';
import { icon } from '../icons.js';
import { CATALOG } from '../../robot/parts.js';
import { TEMPLATE_IDS, buildTemplate, templateName } from '../../robot/templates.js';
import { normalizeGarage, setGuide2, robotFromTemplate, MAX_ROBOTS } from '../../robot/garage.js';
import { partName } from './freeBuildView.js';

export class GuideView {
  // opts: { getGarage(), saveGarage(g), load3D(), webgl, onTry(robotId), onEdit(robotId) }
  constructor(opts) {
    this.opts = opts;
    this.el = document.createElement('div');
    this.el.className = 'fb gv';
    this.host3d = document.createElement('div');
    this.host3d.className = 'fb-3d';
    this.view3d = null;
    this.saved = null;   // id robot vừa lưu
    this.msg = null;
    this.bind();
  }

  get g2() { return normalizeGarage(this.opts.getGarage()).guide2; }
  get tpl() { return buildTemplate(this.g2.template); }

  setStep(template, step) {
    this.opts.saveGarage(setGuide2(this.opts.getGarage(), template, step, Date.now()));
  }

  stepLabel(ids, tpl) {
    const parts = ids.map((id) => tpl.parts.find((p) => p.id === id));
    const main = parts.find((p) => !CATALOG[p.type].fastener);
    const extra = parts.filter((p) => p !== main);
    const name = partName(main.type);
    return extra.length ? t('gv.stepWith', { part: name, extra: extra.map((p) => partName(p.type)).join(', ') }) : name;
  }

  open() { this.saved = null; this.msg = null; this.render(); }

  render() {
    const g2 = this.g2, tpl = this.tpl, total = tpl.steps.length, done = g2.step >= total;
    const lang = getLang();
    const opts = TEMPLATE_IDS.map((id) => `<option value="${id}"${id === g2.template ? ' selected' : ''}>${escapeHtml(templateName(id, lang))}</option>`).join('');
    const steps = tpl.steps.map((ids, i) => `<li class="${i < g2.step ? 'done' : i === g2.step ? 'cur' : ''}"${i === g2.step ? ' aria-current="step"' : ''}>${escapeHtml(this.stepLabel(ids, tpl))}</li>`).join('');
    const full = normalizeGarage(this.opts.getGarage()).robots.length >= MAX_ROBOTS;
    this.el.innerHTML = `
      <aside class="fb-lib gv-side" aria-label="${escapeHtml(t('gv.steps'))}">
        <label class="gv-pick"><span>${escapeHtml(t('gv.template'))}</span><select class="gv-template">${opts}</select></label>
        <ol class="gv-steps">${steps}</ol>
      </aside>
      <section class="fb-bench">
        <div class="fb-bar">
          <span class="gv-progress">${escapeHtml(t('gv.progress', { n: Math.min(g2.step + 1, total), total }))}</span>
          <button class="btn btn-ghost fb-btn" data-gv="back" ${g2.step > 0 ? '' : 'disabled'}>${icon('undo', 16)}<span>${escapeHtml(t('gv.back'))}</span></button>
          <button class="btn btn-primary fb-btn" data-gv="place" ${done ? 'disabled' : ''}>${icon('check', 16)}<span>${escapeHtml(t('gv.place'))}</span></button>
          <button class="btn btn-ghost fb-btn" data-gv="restart" ${g2.step > 0 ? '' : 'disabled'}>${icon('reset', 16)}<span>${escapeHtml(t('gv.restart'))}</span></button>
        </div>
        <div class="fb-view" data-slot="gv3d">${this.opts.webgl === false ? `<p class="fb-nogl">${escapeHtml(t('fb.noWebgl'))}</p>` : ''}</div>
        <div class="fb-status"><p class="fb-msg gv-msg" role="status" aria-live="polite">${escapeHtml(this.msg || (done ? t('gv.doneMsg') : t('gv.next', { step: this.stepLabel(tpl.steps[g2.step], tpl) })))}</p></div>
        ${done ? `<div class="gv-done">
          <b>${icon('check', 18)}${escapeHtml(t('gv.doneTitle', { name: templateName(g2.template, lang) }))}</b>
          ${this.saved
            ? `<button class="btn btn-primary" data-gv="try">${icon('play', 16)}<span>${escapeHtml(t('fb.try'))}</span></button><button class="btn btn-ghost" data-gv="edit">${icon('gear', 16)}<span>${escapeHtml(t('gv.edit'))}</span></button>`
            : `<button class="btn btn-primary" data-gv="save" ${full ? 'disabled' : ''} title="${escapeHtml(full ? t('fb.maxRobots', { n: MAX_ROBOTS }) : '')}">${icon('download', 16)}<span>${escapeHtml(t('gv.save'))}</span></button>${full ? `<small>${escapeHtml(t('fb.maxRobots', { n: MAX_ROBOTS }))}</small>` : ''}`}
        </div>` : ''}
      </section>`;
    this.mount3d();
  }

  mount3d() {
    const slot = this.el.querySelector('[data-slot="gv3d"]');
    if (!slot || this.opts.webgl === false) return;
    slot.appendChild(this.host3d);
    if (this.view3d) { this.view3d.setActive(true); this.view3d.resize(); this.refresh3d(); return; }
    if (this.loading) return;
    this.loading = true;
    this.opts.load3D().then((mod) => {
      this.loading = false;
      if (!mod || !mod.FreeBuild3D) return;
      this.view3d = new mod.FreeBuild3D(this.host3d, { onPointer: () => {} });
      this.refresh3d();
    }).catch(() => { this.loading = false; this.opts.webgl = false; this.render(); });
  }

  current() {
    const g2 = this.g2, tpl = this.tpl;
    const have = new Set(tpl.steps.slice(0, g2.step).flat());
    const next = new Set(tpl.steps[g2.step] || []);
    return { tpl, parts: tpl.parts.filter((p) => have.has(p.id)), ghost: tpl.parts.filter((p) => next.has(p.id)) };
  }

  refresh3d() {
    if (!this.view3d) return;
    const c = this.current();
    if (this.framedFor !== this.g2.template) { this.view3d.framed = false; this.framedFor = this.g2.template; }
    this.view3d.setParts(c.parts, { liftFrom: c.tpl.parts });
    this.view3d.setWires([]);
    // xích / bánh xích hiện khi cả hai nhông đã gắn
    const by = new Map(c.parts.map((q) => [q.id, q]));
    this.view3d.setChains((c.tpl.chains || []).map((ch) => ({ pa: by.get(ch.a), pb: by.get(ch.b), kind: ch.kind })).filter((ch) => ch.pa && ch.pb));
    this.view3d.setGhost(c.ghost.length ? c.ghost : null, true);
  }

  act(a) {
    const g2 = this.g2, total = this.tpl.steps.length;
    this.msg = null;
    if (a === 'place' && g2.step < total) this.setStep(g2.template, g2.step + 1);
    else if (a === 'back' && g2.step > 0) { this.saved = null; this.setStep(g2.template, g2.step - 1); }
    else if (a === 'restart') { this.saved = null; this.setStep(g2.template, 0); }
    else if (a === 'save') {
      const before = normalizeGarage(this.opts.getGarage());
      if (before.robots.length >= MAX_ROBOTS) { this.msg = t('fb.maxRobots', { n: MAX_ROBOTS }); }
      else {
        const g = robotFromTemplate(before, g2.template, templateName(g2.template, getLang()), Date.now());
        this.opts.saveGarage(g);
        this.saved = g.active;
        this.msg = t('gv.saved');
      }
    } else if (a === 'try' && this.saved) { this.opts.onTry(this.saved); return; }
    else if (a === 'edit' && this.saved) { this.opts.onEdit(this.saved); return; }
    this.render();
  }

  bind() {
    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-gv]');
      if (b && !b.disabled) this.act(b.dataset.gv);
    });
    this.el.addEventListener('change', (e) => {
      if (!e.target.classList.contains('gv-template')) return;
      this.saved = null; this.msg = null;
      this.setStep(e.target.value, 0);
      this.render();
    });
  }

  leave() { if (this.view3d) this.view3d.setActive(false); }
  enter() { if (this.view3d) this.view3d.setActive(true); }

  state() {
    const g2 = this.g2, c = this.current();
    return { ready: !!this.view3d || this.opts.webgl === false, template: g2.template, step: g2.step, total: c.tpl.steps.length, parts: c.parts.length, ghost: this.view3d && this.view3d.ghostState ? this.view3d.ghostState.n : 0, saved: this.saved };
  }
}
