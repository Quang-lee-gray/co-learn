// Xưởng lắp ráp robot ảo (bản 2.21.0-beta.15) — lắp bằng linh kiện cơ khí kiểu VEX IQ theo hướng dẫn từng bước.
// Trái: khay linh kiện. Giữa: bàn lắp, hai góc nhìn — 3D (xoay được) và bản vẽ 2D nhìn từ trên xuống; bước hiện tại hiện
// hình mờ màu cam ở đúng chỗ cần lắp. Chọn linh kiện rồi bấm vào hình mờ (hoặc kéo linh kiện thả vào hình mờ).
// Phải: thẻ hướng dẫn, thông báo đúng / sai, bảng nối dây (chọn thiết bị rồi chọn cổng 1–12 trên bộ não).
import { t } from './i18n.js';
import { escapeHtml, confirmDialog } from './dialogs.js';
import { icon } from './icons.js';
import {
  PARTS, PART_ORDER, GUIDE, DEVICES, PORTS, isWheel, emptyBuild, normalizeBuild, tryStep, placedItems, ghostItems, deviceItem, portPos,
} from '../robot/build.js';
import { FreeBuildView } from './build/freeBuildView.js';
import { GuideView } from './build/guideView.js';
import { selectRobot } from '../robot/garage.js';

export const WIRE_COLORS = { motorL: '#2F9E44', motorR: '#1971C2', optical: '#7048E8', touchled: '#F08C00', bumper: '#E03131', claw: '#495057' };
const HOLE_PARTS = new Set(['beam15', 'beam11', 'plate11x15', 'plate6x8']);

// ---------------------------------------------------------------- hình vẽ 2D (nhìn từ trên xuống, đơn vị = bước lỗ)
function itemSvg(it, cls = '') {
  const p = PARTS[it.part];
  const b = it.box;
  const x0 = b.x - b.w / 2, y0 = b.y - b.l / 2;
  const attrs = `class="bd-item ${cls}" data-step="${it.step}" data-index="${it.index}"${it.id ? ` data-device="${it.id}"` : ''}`;
  const rect = (fill, rx = 0.15, extra = '') => `<rect x="${x0}" y="${y0}" width="${b.w}" height="${b.l}" rx="${rx}" fill="${fill}" ${extra}/>`;
  let inner = '';
  if (HOLE_PARTS.has(it.part)) {
    let holes = '';
    for (let i = 0; i < b.w; i++) for (let j = 0; j < b.l; j++) holes += `<circle cx="${x0 + i + 0.5}" cy="${y0 + j + 0.5}" r=".2"/>`;
    inner = rect(p.color, 0.3) + `<g class="bd-holes">${holes}</g>`;
  } else if (it.part === 'pin') inner = `<circle cx="${b.x}" cy="${b.y}" r=".3" fill="${p.color}" stroke="#B08900" stroke-width=".06"/>`;
  else if (it.part === 'standoff' || it.part === 'caster') inner = `<circle cx="${b.x}" cy="${b.y}" r="${b.w / 2}" fill="${p.color}" stroke="#495057" stroke-width=".06"/>`;
  else if (it.part === 'axle') inner = rect(p.color, 0.05);
  else if (isWheel(it.part)) {
    let tread = '';
    for (let y = y0 + 0.4; y < y0 + b.l - 0.2; y += 0.55) tread += `<line x1="${x0 + 0.1}" x2="${x0 + b.w - 0.1}" y1="${y}" y2="${y}"/>`;
    inner = rect('#212529', 0.4) + `<g stroke="#495057" stroke-width=".1">${tread}</g><rect x="${x0 + 0.25}" y="${b.y - 0.6}" width="${b.w - 0.5}" height="1.2" rx=".2" fill="#ADB5BD"/>`;
  } else if (it.part === 'motor') inner = rect(p.color, 0.2) + `<rect x="${x0 + 0.2}" y="${y0 + 0.2}" width="${b.w - 0.4}" height=".5" rx=".15" fill="#2F9E44"/>`;
  else if (it.part === 'brain') inner = rect(p.color, 0.35, 'stroke="#495057" stroke-width=".1"') + `<rect x="${x0 + 0.5}" y="${y0 + 0.5}" width="${b.w - 1}" height="${b.l * 0.4}" rx=".15" fill="#1B2733"/><circle cx="${b.x}" cy="${y0 + b.l - 1}" r=".45" fill="#2F9E44"/>`;
  else if (it.part === 'optical') inner = rect(p.color, 0.2) + `<circle cx="${b.x}" cy="${b.y}" r=".3" fill="#F8F9FA"/>`;
  else if (it.part === 'bumper') inner = rect('#343A40', 0.2) + `<rect x="${x0 + 0.15}" y="${y0 - 0.15}" width="${b.w - 0.3}" height=".45" rx=".15" fill="#E03131"/>`;
  else if (it.part === 'touchled') inner = rect('#495057', 0.4) + `<circle cx="${b.x}" cy="${b.y}" r=".75" fill="#FFD43B" stroke="#F08C00" stroke-width=".1"/>`;
  else if (it.part === 'claw') inner = `<rect x="${x0 + 0.5}" y="${b.y}" width="${b.w - 1}" height="${b.l / 2}" rx=".2" fill="#343A40"/><path d="M${x0 + 0.3} ${b.y + 0.2} V${y0} l.5 -.4 M${x0 + b.w - 0.3} ${b.y + 0.2} V${y0} l-.5 -.4" stroke="#868E96" stroke-width=".35" fill="none" stroke-linecap="round"/>`;
  // vùng bấm phủ cả chi tiết
  return `<g ${attrs}>${inner}<rect class="bd-hit" x="${x0 - 0.2}" y="${y0 - 0.2}" width="${b.w + 0.4}" height="${b.l + 0.4}" fill="transparent" pointer-events="all"/></g>`;
}

function trayIcon(part) {
  const p = PARTS[part];
  const it = { part, step: -1, index: 0, box: { x: 0, y: 0, z: 0, w: p.w, l: p.l, h: p.h } };
  if (isWheel(part)) it.box = { x: 0, y: 0, z: 0, w: 1, l: p.l, h: p.h };
  const span = Math.max(it.box.w, it.box.l) + 0.8;
  return `<svg viewBox="${-span / 2} ${-span / 2} ${span} ${span}" aria-hidden="true">${itemSvg(it).replace(/ data-step="[^"]*" data-index="[^"]*"/, '').replace('class="bd-item ', 'class="bd-icon ').replace(/<rect class="bd-hit"[^>]*\/>/, '')}</svg>`;
}

export class BuildView {
  // opts: { getBuild(), onSave(build), onHome(), onTry(), load3D() -> Promise<{BuildView3D, FreeBuild3D}>, webgl: bool,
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
    this.armed = null;          // linh kiện đang chọn (bước gắn)
    this.device = null;         // thiết bị đang chọn (bước nối dây)
    this.msg = null;
    this.mode = opts.webgl === false ? '2d' : '3d';
    this.view3d = null;
    this.bound = false;
  }

  get build() { return normalizeBuild(this.opts.getBuild()); }

  open() { this.armed = null; this.device = null; this.msg = null; this.freeFresh = true; this.render(); }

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

  partName(part) { return part === 'wheel' ? t('build.part.wheel') : t('build.part.' + part); }

  stepText(step) {
    if (!step) return t('build.doneTitle');
    if (step.kind === 'place') return t(step.items.length > 1 ? 'build.step.placeN' : 'build.step.place', { part: this.partName(step.part), n: step.items.length });
    return t('build.step.wire', { device: t('build.dev.' + step.device), port: step.port });
  }

  scene() {
    const b = this.build;
    const wires = Object.entries(b.wires).map(([dev, port]) => ({ dev, port, from: deviceItem(dev).box, to: portPos(port), color: WIRE_COLORS[dev] }));
    return { placed: placedItems(b), ghosts: ghostItems(b, this.armed), wires, wheel: b.wheel };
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
    if (this.bmode === 'free') { if (this.view3d) this.view3d.setActive(false); this.guide.leave(); return this.renderFree(); }
    if (this.view3d) this.view3d.setActive(false);
    return this.renderGuide();
  }

  // hướng dẫn 21 bước cũ (bản 2.21.0-beta.15) — không còn hiện từ bản 2.21.0-beta.30
  renderOldGuide() {
    this.free.leave();
    const b = this.build;
    const step = GUIDE[b.step];
    const pct = Math.round((b.step / GUIDE.length) * 100);
    const need = step && step.kind === 'place' ? step.part : null;
    const tray = PART_ORDER.map((p) => {
      const want = need && (need === 'wheel' ? isWheel(p) : need === p);
      const on = this.armed === p;
      return `<button class="bd-tray-item ${want ? 'want' : ''} ${on ? 'on' : ''}" data-part="${p}" aria-pressed="${on}" ${b.done || (step && step.kind === 'wire') ? 'disabled' : ''}>${trayIcon(p)}<span>${escapeHtml(t('build.part.' + p))}</span></button>`;
    }).join('');
    const wirePanel = step && step.kind === 'wire' ? `
      <div class="bd-wiring">
        <h3>${escapeHtml(t('build.devices'))}</h3>
        <div class="bd-devices">${DEVICES.map((d) => `<button class="bd-dev ${this.device === d ? 'on' : ''} ${b.wires[d] ? 'wired' : ''} ${d === step.device ? 'want' : ''}" data-device="${d}" style="--wc:${WIRE_COLORS[d]}" aria-pressed="${this.device === d}"><i></i>${escapeHtml(t('build.dev.' + d))}${b.wires[d] ? ` · ${escapeHtml(t('build.portShort', { n: b.wires[d] }))}` : ''}</button>`).join('')}</div>
        <h3>${escapeHtml(t('build.brainPorts'))}</h3>
        <div class="bd-ports">${Array.from({ length: PORTS }, (_, i) => i + 1).map((n) => { const used = Object.entries(b.wires).find(([, p]) => p === n); return `<button class="bd-pbtn ${used ? 'used' : ''}" data-port="${n}" ${used ? `style="--wc:${WIRE_COLORS[used[0]]}"` : ''} aria-label="${escapeHtml(t('build.portShort', { n }))}">${n}</button>`; }).join('')}</div>
      </div>` : '';
    this.el.innerHTML = `
      <header class="bd-head">
        <button class="btn btn-ghost" data-act="home">${icon('chevronLeft', 18)}<span>${escapeHtml(t('build.back'))}</span></button>
        <h1>${icon('gear', 22)}<span>${escapeHtml(t('build.title'))}</span></h1>
        ${this.modesHtml()}
        <div class="bd-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${GUIDE.length}" aria-valuenow="${b.step}" aria-label="${escapeHtml(t('build.progress', { n: b.step, total: GUIDE.length }))}">
          <span>${escapeHtml(t('build.progress', { n: Math.min(b.step + (b.done ? 0 : 1), GUIDE.length), total: GUIDE.length }))}</span><i style="width:${pct}%"></i>
        </div>
        <button class="btn btn-ghost" data-act="restart">${icon('reset', 18)}<span>${escapeHtml(t('build.restart'))}</span></button>
      </header>
      <div class="bd-body">
        <aside class="bd-tray" aria-label="${escapeHtml(t('build.tray'))}"><h2>${escapeHtml(t('build.tray'))}</h2>${tray}</aside>
        <section class="bd-bench" aria-label="${escapeHtml(t('build.bench'))}">
          <div class="bd-tabs" role="tablist">
            <button role="tab" data-mode="3d" aria-selected="${this.mode === '3d'}" ${this.opts.webgl === false ? 'disabled' : ''}>${icon('rotateCw', 15)}<span>3D</span></button>
            <button role="tab" data-mode="2d" aria-selected="${this.mode === '2d'}">${icon('viewTop', 15)}<span>${escapeHtml(t('build.view2d'))}</span></button>
          </div>
          <div class="bd-view bd-view-3d" data-slot="3d" ${this.mode === '3d' ? '' : 'hidden'}><p class="bd-3d-hint">${escapeHtml(t('build.drag3d'))}</p></div>
          <div class="bd-view bd-view-2d" ${this.mode === '2d' ? '' : 'hidden'}>${this.svg2d()}</div>
        </section>
        <aside class="bd-side">
          <div class="bd-step ${b.done ? 'done' : ''}">
            <div class="bd-step-n">${b.done ? icon('check', 22) : b.step + 1}</div>
            <p>${escapeHtml(this.stepText(step))}</p>
            <small>${escapeHtml(b.done ? t('build.doneBody') : t(step.kind === 'place' ? 'build.howPlace' : 'build.howWire'))}</small>
          </div>
          <div class="bd-msg ${this.msg ? (this.msg.ok ? 'ok' : 'bad') : ''}" role="status" aria-live="polite">${this.msg ? `${icon(this.msg.ok ? 'check' : 'alert', 16)}<span>${escapeHtml(this.msg.text)}</span>` : ''}</div>
          ${wirePanel}
          ${b.done ? `<div class="bd-done-actions"><button class="btn btn-primary btn-lg" data-act="try">${icon('play', 18)}<span>${escapeHtml(t('build.try'))}</span></button></div>` : ''}
        </aside>
      </div>`;
    if (!this.bound) this.bind();
    if (this.mode === '3d') this.mount3d();
  }

  svg2d() {
    const sc = this.scene();
    const items = [...sc.placed].sort((a, b) => a.box.z - b.box.z);
    const wires = sc.wires.map((w) => `<path class="bd-wire" d="M${w.from.x} ${w.from.y} Q${(w.from.x + w.to.x) / 2 + (w.to.x < 0 ? -2 : 2)} ${(w.from.y + w.to.y) / 2} ${w.to.x} ${w.to.y}" stroke="${w.color}"/>`).join('');
    const ghosts = sc.ghosts.map((g) => itemSvg(g, 'ghost')).join('');
    return `<svg class="bd-svg" viewBox="-11 -13 22 23" role="img" aria-label="${escapeHtml(t('build.view2d'))}">
      <path d="M0 -11.4 l.8 1 h-1.6 z" fill="#868E96"/><text x="0" y="-11.6" text-anchor="middle" class="bd-front">${escapeHtml(t('build.front'))}</text>
      ${items.map((it) => itemSvg(it)).join('')}<g class="bd-wires">${wires}</g>${ghosts}</svg>`;
  }

  feedback(reason, extra = {}) {
    const step = GUIDE[this.build.step];
    this.msg = { ok: false, text: t('build.why.' + reason, { part: step && step.kind === 'place' ? this.partName(step.part) : '', device: step && step.device ? t('build.dev.' + step.device) : '', port: step && step.port, ...extra }) };
  }

  act(action) {
    const r = tryStep(this.opts.getBuild(), action);
    if (!r.ok) {
      this.feedback(r.reason, action.kind === 'wire' ? { n: action.port } : {});
      this.render();
      this.shake();
      return false;
    }
    this.armed = null;
    this.device = null;
    this.msg = { ok: true, text: r.reason === 'done' ? t('build.doneTitle') : t('build.good') };
    this.opts.onSave(r.build);
    this.render();
    return true;
  }

  // bấm / thả vào hình mờ
  placeOnGhost() {
    if (!this.armed) { this.msg = { ok: false, text: t('build.why.pickPart') }; this.render(); return; }
    this.act({ kind: 'place', part: this.armed });
  }

  shake() {
    const el = this.el.querySelector('.bd-bench');
    if (!el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  }

  bind() {
    this.bound = true;
    const el = this.el;
    el.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-act]');
      if (a) {
        if (a.dataset.act === 'home') this.opts.onHome();
        else if (a.dataset.act === 'try') this.opts.onTry();
        else if (a.dataset.act === 'restart' && await confirmDialog(t('build.restart'), t('build.restartBody'))) {
          this.opts.onSave({ ...emptyBuild(), updatedAt: Date.now() });
          this.armed = null; this.device = null; this.msg = null; this.render();
        }
        return;
      }
      const bm = e.target.closest('.bd-modes [data-bmode]');
      if (bm) { if (bm.dataset.bmode !== this.bmode) { this.bmode = bm.dataset.bmode; if (this.opts.setMode) this.opts.setMode(this.bmode); this.render(); } return; }
      const tab = e.target.closest('.bd-tabs [data-mode]');
      if (tab && !tab.disabled) { this.mode = tab.dataset.mode; this.render(); return; }
      const tp = e.target.closest('.bd-tray-item');
      if (tp && !tp.disabled) {
        if (this.dragMoved) { this.dragMoved = false; return; }
        const p = tp.dataset.part;
        this.armed = this.armed === p ? null : p;
        this.msg = this.armed ? { ok: true, text: t('build.armedPart', { part: t('build.part.' + p) }) } : null;
        this.render();
        return;
      }
      if (e.target.closest('.bd-item.ghost')) { this.placeOnGhost(); return; }
      const dev = e.target.closest('.bd-dev');
      if (dev) {
        const d = dev.dataset.device;
        this.device = this.device === d ? null : d;
        this.msg = this.device ? { ok: true, text: t('build.armedDevice', { device: t('build.dev.' + d) }) } : null;
        this.render();
        return;
      }
      const port = e.target.closest('.bd-pbtn');
      if (port) {
        if (!this.device) { this.msg = { ok: false, text: t('build.why.pickDevice') }; this.render(); return; }
        this.act({ kind: 'wire', device: this.device, port: Number(port.dataset.port) });
        return;
      }
      if (e.target.closest('.bd-view-2d') && this.armed) { this.feedback('wrongSpot'); this.render(); this.shake(); }
    });
    // kéo linh kiện từ khay thả vào hình mờ (2D hoặc 3D)
    el.addEventListener('pointerdown', (e) => {
      const tp = e.target.closest('.bd-tray-item');
      if (!tp || tp.disabled || e.button !== 0) return;
      const part = tp.dataset.part;
      const start = { x: e.clientX, y: e.clientY };
      let ghost = null;
      this.dragMoved = false;
      const move = (ev) => {
        if (!ghost && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return;
        if (!ghost) {
          ghost = document.createElement('div');
          ghost.className = 'bd-drag';
          ghost.innerHTML = trayIcon(part);
          document.body.appendChild(ghost);
          this.dragMoved = true;
          if (this.armed !== part) { this.armed = part; this.render(); }
        }
        ghost.style.transform = `translate(${ev.clientX - 28}px, ${ev.clientY - 28}px)`;
      };
      const up = (ev) => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        if (!ghost) return;
        ghost.remove();
        const under = document.elementFromPoint(ev.clientX, ev.clientY);
        const on3d = under && under.closest('.bd-view-3d');
        const hit = (under && under.closest('.bd-item.ghost')) || (on3d && this.view3d && this.view3d.pickGhost(ev.clientX, ev.clientY) >= 0);
        if (hit) this.placeOnGhost();
        else if (under && under.closest('.bd-bench')) { this.feedback('wrongSpot'); this.render(); this.shake(); }
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (this.armed || this.device)) { this.armed = null; this.device = null; this.msg = null; this.render(); } });
  }

  // góc nhìn 3D: tải gói 3D lần đầu; không có WebGL thì chuyển sang bản vẽ 2D
  mount3d() {
    const host = this.el.querySelector('[data-slot="3d"]');
    if (!host) return;
    if (this.view3d) { host.appendChild(this.view3d.canvas); this.view3d.setActive(true); this.view3d.update(this.scene()); this.view3d.resize(); return; }
    if (this.loading3d) return;
    this.loading3d = true;
    this.opts.load3D().then((m) => {
      this.loading3d = false;
      const h = this.el.querySelector('[data-slot="3d"]');
      if (!m || !m.BuildView3D || !h) return;
      this.view3d = new m.BuildView3D(h, { onPickGhost: () => this.placeOnGhost() });
      this.view3d.update(this.scene());
    }).catch(() => { this.loading3d = false; this.mode = '2d'; this.opts.webgl = false; this.render(); });
  }

  leave() { if (this.view3d) this.view3d.setActive(false); this.free.leave(); this.guide.leave(); }
  enter() { if (this.bmode === 'free') this.free.enter(); else this.guide.enter(); }
}
