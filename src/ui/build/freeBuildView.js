// Xưởng VEX IQ tự do (bản 2.21.0-beta.27): lắp robot theo ý mình trong 3D.
// Trái: thư viện linh kiện (tìm kiếm + lọc theo nhóm). Giữa: bàn lắp 3D — chọn linh kiện, rê chuột tới một lỗ của chi tiết
// đã có (hình mờ xanh = gắn được, đỏ = không), bấm để gắn; chi tiết đầu tiên đặt lên bàn. R xoay · F lật · H đổi lỗ bám ·
// Delete xoá · Ctrl+Z / Ctrl+Y hoàn tác / làm lại. Chi tiết chưa có chốt / trục xuyên qua thì có viền cam.
// Mỗi bạn lưu tối đa 5 robot (src/robot/garage.js), mỗi robot tối đa 400 chi tiết.
// Bản 2.21.0-beta.28: cột phải "Kiểm tra robot" (src/robot/analysis.js) — động cơ / cảm biến, chọn cổng 1–12 trên bộ não,
// khối VEXcode GO dùng được, cảnh báo; dây hiện thành ống cong trong 3D; hoàn tác / làm lại gồm cả dây.
import { t, getLang } from '../i18n.js';
import { escapeHtml, confirmDialog } from '../dialogs.js';
import { icon } from '../icons.js';
import { CATALOG, GROUPS, PART_TYPES, PALETTE, MAX_PARTS } from '../../robot/parts.js';
import { planAttach, planFloor, worldHoles, canChain } from '../../robot/assembly.js';
import { normalizeGarage, activeRobot, newRobot, deleteRobot, setParts, setWires, setWire, setChains, selectRobot, createHistory, robotFromTemplate, MAX_ROBOTS } from '../../robot/garage.js';
import { TEMPLATE_IDS, templateName } from '../../robot/templates.js';
import { analyzeRobot, brainPortPos, deviceWirePos } from '../../robot/analysis.js';

// màu dây theo cổng (để nhìn dây trong 3D biết cổng nào)
const PORT_COLORS = ['#EF4444', '#F97316', '#EAB308', '#22C55E', '#06B6D4', '#3B82F6', '#8B5CF6', '#EC4899', '#78716C', '#0EA5E9', '#84CC16', '#F43F5E'];

export const partName = (type) => { const c = CATALOG[type]; return c ? (c.name[getLang()] || c.name.vi) : type; };

// hình nhỏ trong thư viện (SVG đơn giản theo nhóm)
function libIcon(type) {
  const c = CATALOG[type], col = PALETTE[c.color], ink = '#2A2F36';
  let body = '';
  if (c.group === 'beam' || c.group === 'plate') {
    const [w, l] = c.size, k = 20 / Math.max(w, l, 4), W = l * k, H = w * k;
    let dots = '';
    const nx = Math.min(l, 10), ny = Math.min(w, 6);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) dots += `<circle cx="${12 - W / 2 + (i + 0.5) * (W / nx)}" cy="${12 - H / 2 + (j + 0.5) * (H / ny)}" r="${Math.min(1.1, (W / nx) * 0.28)}" fill="${ink}"/>`;
    body = `<rect x="${12 - W / 2}" y="${12 - H / 2}" width="${W}" height="${H}" rx="1.6" fill="${col}" stroke="${ink}" stroke-width=".6"/>${dots}`;
  } else if (c.group === 'angle') body = `<path d="M5 6h4v9h10v4H5z" fill="${col}" stroke="${ink}" stroke-width=".7"/><circle cx="7" cy="9" r="1" fill="${ink}"/><circle cx="12" cy="17" r="1" fill="${ink}"/><circle cx="16" cy="17" r="1" fill="${ink}"/>`;
  else if (c.fastener && c.fastener.kind === 'pin') body = `<rect x="10" y="${12 - c.fastener.len * 3.5}" width="4" height="${c.fastener.len * 7}" rx="2" fill="${col}" stroke="${ink}" stroke-width=".6"/><rect x="8.6" y="11.2" width="6.8" height="1.6" rx=".8" fill="#F5F5F4" stroke="${ink}" stroke-width=".4"/>`;
  else if (type.startsWith('standoff')) body = `<rect x="9.5" y="${12 - c.size[2] * 2.2}" width="5" height="${c.size[2] * 4.4}" rx="1" fill="${col}" stroke="${ink}" stroke-width=".6"/>`;
  else if (c.fastener) body = `<rect x="11" y="${12 - c.fastener.len * 1.6}" width="2" height="${c.fastener.len * 3.2}" fill="${col}" stroke="${ink}" stroke-width=".5"/>`;
  else if (type === 'collar' || type === 'washer' || type === 'rubberCollar') body = `<circle cx="12" cy="12" r="6" fill="${col}" stroke="${ink}" stroke-width=".7"/><circle cx="12" cy="12" r="1.8" fill="#E5E7EB"/>`;
  else if (type === 'coupler') body = `<rect x="9.5" y="5" width="5" height="14" rx="2" fill="${col}" stroke="${ink}" stroke-width=".6"/><rect x="11" y="7" width="2" height="10" fill="#E5E7EB"/>`;
  else if (type === 'turntable') body = `<circle cx="12" cy="12" r="8" fill="${col}" stroke="${ink}" stroke-width=".7"/><circle cx="12" cy="12" r="6.4" fill="#64748B"/><rect x="10.6" y="10.6" width="2.8" height="2.8" fill="#E5E7EB"/>`;
  else if (type === 'caster') body = `<rect x="7" y="5" width="10" height="7" rx="1.5" fill="${col}" stroke="${ink}" stroke-width=".6"/><circle cx="12" cy="15" r="4" fill="#AEB6C0" stroke="${ink}" stroke-width=".6"/>`;
  else if (c.group === 'connector') body = `<rect x="7" y="${type === 'tee' ? 3 : 7}" width="10" height="${type === 'tee' ? 18 : 10}" rx="1.5" fill="${col}" stroke="${ink}" stroke-width=".6"/><circle cx="12" cy="12" r="1.4" fill="${ink}"/>`;
  else if (c.group === 'sprocket') {
    const n = Math.min(c.func.sprocket.teeth, 20), R = 4 + c.size[0] * 1.2, r = R - 1.2;
    const pts = Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r : R; return `${(12 + rr * Math.cos(a)).toFixed(2)},${(12 + rr * Math.sin(a)).toFixed(2)}`; }).join(' ');
    body = `<polygon points="${pts}" fill="${col}" stroke="${ink}" stroke-width=".5"/><circle cx="12" cy="12" r="2" fill="#94A3B8"/>`;
  }
  else if (type === 'collar') body = `<circle cx="12" cy="12" r="6" fill="${col}" stroke="${ink}" stroke-width=".7"/><rect x="10.5" y="10.5" width="3" height="3" fill="#E5E7EB"/>`;
  else if (c.group === 'gear') {
    const n = Math.min(c.func.gear.teeth, 24), R = 4 + c.size[0] * 1.4, r = R - 1.6;
    const pts = Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r : R; return `${(12 + rr * Math.cos(a)).toFixed(2)},${(12 + rr * Math.sin(a)).toFixed(2)}`; }).join(' ');
    body = `<polygon points="${pts}" fill="${col}" stroke="${ink}" stroke-width=".6"/><rect x="10.6" y="10.6" width="2.8" height="2.8" fill="${ink}"/>`;
  } else if (c.group === 'wheel') { const R = Math.min(10, 4 + c.size[0] * 0.75), omni = c.func.wheel.omni; body = `<circle cx="12" cy="12" r="${R}" fill="#22262C"${omni ? ' stroke="#E5E7EB" stroke-dasharray="2 1.4" stroke-width="1.4"' : ''}/><circle cx="12" cy="12" r="${R * 0.6}" fill="#E5E7EB"/><circle cx="12" cy="12" r="${R * 0.25}" fill="#16A34A"/>`; }
  else {
    const mark = { motor: '<circle cx="12" cy="12" r="3" fill="#16A34A"/>', brain: '<rect x="7" y="7" width="10" height="5" rx="1" fill="#111827"/>', battery: '<rect x="10" y="5" width="4" height="2" fill="#22262C"/>', optical: '<circle cx="12" cy="12" r="2.5" fill="#E5E7EB"/>', distance: '<circle cx="9.5" cy="12" r="2" fill="#E5E7EB"/><circle cx="14.5" cy="12" r="2" fill="#E5E7EB"/>', bumper: '<rect x="6" y="6" width="12" height="3" rx="1" fill="#DC2626"/>', touchled: '<circle cx="12" cy="12" r="4" fill="#FDE68A" stroke="#F59E0B"/>', gyro: '<circle cx="12" cy="12" r="4" fill="none" stroke="#E5E7EB" stroke-width="1.4"/><path d="M12 8v8M8 12h8" stroke="#E5E7EB"/>' }[type] || '';
    body = `<rect x="5" y="5" width="14" height="14" rx="2.5" fill="${type === 'bumper' ? '#3E4652' : col}" stroke="${ink}" stroke-width=".7"/>${mark}`;
  }
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}

const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/x/g, '×').replace(/\s+/g, ' ').trim();

export class FreeBuildView {
  // opts: { getGarage(), saveGarage(g), load3D() -> Promise<{FreeBuild3D}>, webgl: bool }
  constructor(opts) {
    this.opts = opts;
    this.el = document.createElement('div');
    this.el.className = 'fb';
    this.host3d = document.createElement('div');
    this.host3d.className = 'fb-3d';
    this.armed = null;
    this.att = { anchor: 0, spin: 0, flip: false };
    this.target = null;
    this.ghost = null;
    this.selected = null;
    this.msg = null;
    this.group = 'all';
    this.query = '';
    this.loose = [];
    this.hist = createHistory();
    this.histRobot = null;
    this.view3d = null;
    this.bind();
  }

  get garage() { return normalizeGarage(this.opts.getGarage()); }
  get robot() { return activeRobot(this.garage); }
  get parts() { return this.robot ? this.robot.parts : []; }
  get wires() { return this.robot ? this.robot.wires : {}; }
  get chains() { return this.robot ? this.robot.chains || [] : []; }

  save(g) { this.opts.saveGarage(g); }

  open() {
    let g = this.garage;
    if (!g.robots.length) { g = newRobot(g, '', Date.now()); this.save(g); }
    this.syncHistory(true);
    this.armed = null; this.ghost = null; this.target = null; this.msg = null; this.selected = null;
    this.render();
  }

  syncHistory(force) {
    const r = this.robot;
    if (!r) return;
    if (force || this.histRobot !== r.id) { this.hist.reset({ parts: r.parts, wires: r.wires, chains: r.chains || [] }); this.histRobot = r.id; }
  }

  render() {
    const g = this.garage, r = this.robot;
    const lib = PART_TYPES.map((tp) => `<button class="fb-lib-item ${this.armed === tp ? 'on' : ''}" data-part="${tp}" data-group="${CATALOG[tp].group}" aria-pressed="${this.armed === tp}" title="${escapeHtml(partName(tp))}">${libIcon(tp)}<span>${escapeHtml(partName(tp))}</span></button>`).join('');
    const groups = ['all', ...GROUPS].map((gr) => `<button class="fb-group ${this.group === gr ? 'on' : ''}" data-group="${gr}" aria-pressed="${this.group === gr}">${escapeHtml(t('fb.group.' + gr))}</button>`).join('');
    const robots = g.robots.map((x) => `<option value="${x.id}"${x.id === g.active ? ' selected' : ''}>${escapeHtml(x.name)}</option>`).join('');
    const tool = (act, ic, key) => `<button class="fb-tool" data-fb="${act}" title="${escapeHtml(t('fb.' + key))}" aria-label="${escapeHtml(t('fb.' + key))}">${icon(ic, 17)}</button>`;
    this.el.innerHTML = `
      <aside class="fb-lib" aria-label="${escapeHtml(t('fb.lib'))}">
        <label class="fb-search-wrap">${icon('search', 16)}<input class="fb-search" type="search" placeholder="${escapeHtml(t('fb.search'))}" value="${escapeHtml(this.query)}" aria-label="${escapeHtml(t('fb.search'))}"></label>
        <div class="fb-groups">${groups}</div>
        <div class="fb-lib-grid">${lib}</div>
      </aside>
      <section class="fb-bench">
        <div class="fb-bar">
          <select class="fb-robot" aria-label="${escapeHtml(t('fb.robot'))}">${robots}</select>
          <button class="btn btn-ghost fb-btn" data-fb="newRobot" ${g.robots.length >= MAX_ROBOTS ? 'disabled' : ''} title="${escapeHtml(g.robots.length >= MAX_ROBOTS ? t('fb.maxRobots', { n: MAX_ROBOTS }) : t('fb.newRobot'))}">${icon('plus', 16)}<span>${escapeHtml(t('fb.newRobot'))}</span></button>
          <select class="fb-template" aria-label="${escapeHtml(t('fb.template'))}" ${g.robots.length >= MAX_ROBOTS ? 'disabled' : ''} title="${escapeHtml(g.robots.length >= MAX_ROBOTS ? t('fb.maxRobots', { n: MAX_ROBOTS }) : t('fb.templateHint'))}"><option value="">${escapeHtml(t('fb.template'))}</option>${TEMPLATE_IDS.map((id) => `<option value="${id}">${escapeHtml(templateName(id, getLang()))}</option>`).join('')}</select>
          <button class="btn btn-ghost fb-btn" data-fb="delRobot" ${r ? '' : 'disabled'}>${icon('trash', 16)}<span>${escapeHtml(t('fb.delRobot'))}</span></button>
          <button class="btn btn-primary fb-btn fb-try" data-fb="try" ${this.parts.length ? '' : 'disabled'} title="${escapeHtml(t('fb.tryHint'))}">${icon('play', 16)}<span>${escapeHtml(t('fb.try'))}</span></button>
          <span class="fb-tools">${tool('rotate', 'rotateCw', 'rotate')}${tool('flip', 'flipV', 'flip')}${tool('anchor', 'target', 'anchor')}${tool('delete', 'trash', 'delete')}${tool('undo', 'undo', 'undo')}${tool('redo', 'redo', 'redo')}</span>
          <span class="fb-count">${escapeHtml(t('fb.count', { n: this.parts.length, max: MAX_PARTS }))}</span>
        </div>
        <div class="fb-view" data-slot="fb3d">${this.opts.webgl === false ? `<p class="fb-nogl">${escapeHtml(t('fb.noWebgl'))}</p>` : ''}</div>
        <div class="fb-status"><p class="fb-msg" role="status" aria-live="polite"></p><p class="fb-warn"></p></div>
      </section>
      <aside class="fb-side" aria-label="${escapeHtml(t('fb.check.title'))}"></aside>`;
    this.filter();
    this.updateTools();
    this.mount3d();
    this.updateStatus();
    this.renderSide();
  }

  filter() {
    const q = fold(this.query);
    for (const b of this.el.querySelectorAll('.fb-lib-item')) {
      const tp = b.dataset.part, c = CATALOG[tp];
      const okG = this.group === 'all' || c.group === this.group;
      const okQ = !q || fold(c.name.vi).includes(q) || fold(c.name.en).includes(q) || fold(tp).includes(q);
      b.hidden = !(okG && okQ);
    }
  }

  updateTools() {
    const set = (act, on) => { const b = this.el.querySelector(`[data-fb="${act}"]`); if (b) b.disabled = !on; };
    set('rotate', !!this.armed); set('flip', !!this.armed); set('anchor', !!this.armed && CATALOG[this.armed].holes.length > 1);
    set('delete', !!this.selected); set('undo', this.hist.canUndo); set('redo', this.hist.canRedo); set('try', this.parts.length > 0);
    const cnt = this.el.querySelector('.fb-count');
    if (cnt) cnt.textContent = t('fb.count', { n: this.parts.length, max: MAX_PARTS });
  }

  updateStatus() {
    const m = this.el.querySelector('.fb-msg'), w = this.el.querySelector('.fb-warn');
    if (!m) return;
    let text = this.msg;
    if (!text) {
      if (this.armed) text = this.ghost && !this.ghost.ok && this.ghost.reason ? this.why(this.ghost.reason) : this.parts.length ? t('fb.hint.armed') : t('fb.hint.floor', { part: partName(this.armed) });
      else if (this.selected) { const p = this.parts.find((x) => x.id === this.selected); text = p ? t('fb.selected', { part: partName(p.type) }) : ''; }
      else text = this.parts.length ? t('fb.hint.idle') : t('fb.hint.empty');
    }
    m.textContent = text;
    m.classList.toggle('bad', !!(this.armed && this.ghost && !this.ghost.ok));
    w.textContent = this.loose.length ? t('fb.loose', { n: this.loose.length }) : '';
  }

  why(reason) { return t('fb.why.' + reason, { max: MAX_PARTS }); }

  // ---------- Kiểm tra robot ----------
  renderSide() {
    const side = this.el.querySelector('.fb-side');
    if (!side) return;
    const parts = this.parts, a = this.analysis || analyzeRobot({ parts, wires: this.wires, chains: this.chains });
    const h = (k, v) => escapeHtml(t(k, v));
    const portSelect = (id, port) => `<select class="fb-port" data-part="${id}" aria-label="${h('fb.port.label')}" ${a.brain ? '' : 'disabled'}>
      <option value="">${h('fb.port.none')}</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}"${port === i + 1 ? ' selected' : ''}>${h('fb.port.n', { n: i + 1 })}</option>`).join('')}</select>`;
    const motorInfo = (m) => (m.role === 'drive'
      ? h('fb.dev.drive', { side: t('fb.side.' + (m.side || 'mid')), travel: m.travel, num: m.ratio.num, den: m.ratio.den, speed: m.speed })
      : h('fb.dev.aux'));
    const devs = [
      ...a.motors.map((m) => ({ id: m.id, port: m.port, name: h('fb.dev.motor', { n: m.n }), info: motorInfo(m) })),
      ...a.sensors.map((x) => ({ id: x.id, port: x.port, name: escapeHtml(partName(parts.find((p) => p.id === x.id).type)), info: '' })),
    ];
    const rows = devs.map((d) => `<div class="fb-dev${d.id === this.selected ? ' on' : ''}" data-part="${d.id}">
        <button class="fb-dev-name" data-dev="${d.id}">${d.name}${d.info ? `<small>${d.info}</small>` : ''}</button>${portSelect(d.id, d.port)}</div>`).join('');
    // xích: mỗi nhông một dòng — nối tới nhông nào (chỉ nhông cùng mặt phẳng) + Xích / Bánh xích
    const sprs = parts.filter((p) => CATALOG[p.type].func?.sprocket);
    const sprName = (p) => h('fb.chain.n', { part: partName(p.type), n: sprs.indexOf(p) + 1 });
    const chainRows = sprs.length >= 2 ? sprs.map((sp) => {
      const cur = this.chains.find((c) => c.a === sp.id || c.b === sp.id);
      const to = cur ? (cur.a === sp.id ? cur.b : cur.a) : '';
      const opts = sprs.filter((q) => q !== sp && canChain(sp, q)).map((q) => `<option value="${q.id}"${q.id === to ? ' selected' : ''}>${sprName(q)}</option>`).join('');
      return `<div class="fb-chain-row${sp.id === this.selected ? ' on' : ''}" data-part="${sp.id}"><button class="fb-dev-name" data-dev="${sp.id}">${sprName(sp)}</button>
        <select class="fb-chain" data-part="${sp.id}" aria-label="${h('fb.chain.label')}"><option value="">${h('fb.chain.none')}</option>${opts}</select>
        ${cur ? `<select class="fb-chain-kind" data-part="${sp.id}" aria-label="${h('fb.chain.kindLabel')}"><option value="chain"${cur.kind === 'chain' ? ' selected' : ''}>${h('fb.chain.kind.chain')}</option><option value="tread"${cur.kind === 'tread' ? ' selected' : ''}>${h('fb.chain.kind.tread')}</option></select>` : ''}</div>`;
    }).join('') : '';
    const go = ['drive', 'eye', 'bumper', 'ledBumper', 'claw'].map((k) => {
      const on = k === 'drive' ? a.go.drive : !!a.go[k];
      return `<li class="${on ? 'yes' : 'no'}">${icon(on ? 'check' : 'close', 14)}<span>${h('fb.go.' + k)}</span><em>${h(on ? 'fb.go.yes' : 'fb.go.no')}</em></li>`;
    }).join('');
    const warns = parts.length ? (a.warnings.length ? a.warnings.map((w) => `<li>${h('fb.w.' + w.code, { n: w.n || 0 })}</li>`).join('') : `<li class="ok">${h('fb.w.ok')}</li>`) : '';
    side.innerHTML = `
      <h3 class="fb-side-title">${h('fb.check.title')}</h3>
      <div class="fb-check-sum"><p>${h('fb.check.body', { n: a.body.length })}</p>${a.drive.left.length || a.drive.right.length ? `<p>${h('fb.check.speed', { l: a.drive.speedL, r: a.drive.speedR })}</p>` : ''}</div>
      ${a.brain ? '' : `<p class="fb-nobrain">${h('fb.noBrain')}</p>`}
      <div class="fb-devs">${rows || `<p class="fb-empty">${h('fb.nodev')}</p>`}</div>
      ${chainRows ? `<h4>${h('fb.chain.title')}</h4><div class="fb-chains">${chainRows}</div>` : ''}
      <h4>${h('fb.go.title')}</h4><ul class="fb-go">${go}</ul>
      ${warns ? `<h4>${h('fb.w.title')}</h4><ul class="fb-warns">${warns}</ul>` : '<ul class="fb-warns"></ul>'}`;
  }

  wireList() {
    const a = this.analysis, parts = this.parts;
    if (!a || !a.brain) return [];
    const brain = parts.find((p) => p.id === a.brain);
    return Object.entries(this.wires).map(([id, port]) => {
      const dev = parts.find((p) => p.id === id);
      return dev ? { from: deviceWirePos(dev), to: brainPortPos(brain, port), color: PORT_COLORS[port - 1] } : null;
    }).filter(Boolean);
  }

  setPort(id, port) {
    const r = this.robot;
    if (!r) return;
    const g = setWire(this.garage, r.id, id, port, Date.now());
    this.pushHist(g);
    this.save(g);
    this.refresh3d();
    this.updateTools();
  }

  pushHist(g) { const r = activeRobot(g); this.hist.push({ parts: r.parts, wires: r.wires, chains: r.chains || [] }); }

  chainList() {
    const by = new Map(this.parts.map((p) => [p.id, p]));
    return this.chains.map((c) => ({ pa: by.get(c.a), pb: by.get(c.b), kind: c.kind })).filter((c) => c.pa && c.pb && canChain(c.pa, c.pb));
  }

  // nối xích nhông `id` với `to` (null = bỏ xích); mỗi nhông một vòng xích
  setChain(id, to, kind) {
    const r = this.robot;
    if (!r) return;
    const old = this.chains.find((c) => c.a === id || c.b === id);
    const k = kind || (old ? old.kind : 'chain');
    let list = this.chains.filter((c) => c.a !== id && c.b !== id && (!to || (c.a !== to && c.b !== to)));
    if (to) list = [...list, { a: id, b: to, kind: k }];
    const g = setChains(this.garage, r.id, list, Date.now());
    this.pushHist(g);
    this.save(g);
    this.refresh3d();
    this.updateTools();
  }

  // ---------- 3D ----------
  mount3d() {
    const slot = this.el.querySelector('[data-slot="fb3d"]');
    if (!slot || this.opts.webgl === false) return;
    slot.appendChild(this.host3d);
    if (this.view3d) { this.view3d.setActive(true); this.view3d.resize(); this.refresh3d(); return; }
    if (this.loading) return;
    this.loading = true;
    this.opts.load3D().then((mod) => {
      this.loading = false;
      if (!mod || !mod.FreeBuild3D) return;
      this.view3d = new mod.FreeBuild3D(this.host3d, { onPointer: (kind, info) => this.pointer(kind, info) });
      this.refresh3d();
    }).catch(() => { this.loading = false; this.opts.webgl = false; this.render(); });
  }

  refresh3d() {
    const parts = this.parts;
    this.analysis = analyzeRobot({ parts, wires: this.wires, chains: this.chains });
    this.loose = this.analysis.loose;
    if (this.selected && !parts.some((p) => p.id === this.selected)) this.selected = null;
    if (this.view3d) {
      this.view3d.setParts(parts, { loose: this.loose, selected: this.selected });
      this.view3d.setWires(this.wireList());
      this.view3d.setChains(this.chainList());
      this.view3d.setGhost(this.ghost ? this.ghost.part : null, this.ghost ? this.ghost.ok : true);
    }
    this.renderSide();
  }

  plan(info) {
    if (!this.armed || !info) return null;
    const parts = this.parts;
    if (!parts.length) return info.floor ? planFloor(parts, this.armed, info.floor.x, info.floor.y, { spin: this.att.spin }) : null;
    if (info.hole === undefined) return null;
    return planAttach(parts, this.armed, { partId: info.partId, hole: info.hole }, { ...this.att, side: info.side });
  }

  showGhost() {
    const r = this.plan(this.target);
    this.ghost = r && r.part ? { part: r.part, ok: r.ok, reason: r.reason } : null;
    if (this.view3d) this.view3d.setGhost(this.ghost ? this.ghost.part : null, this.ghost ? this.ghost.ok : true);
    this.msg = null;
    this.updateStatus();
  }

  pointer(kind, info) {
    if (kind === 'move') {
      if (!this.armed) return;
      this.target = info;
      this.showGhost();
      return;
    }
    if (this.armed) {
      this.target = info;
      const r = this.plan(info);
      if (!r) return;
      if (!r.ok) { this.showGhost(); this.msg = this.why(r.reason); this.updateStatus(); this.shake(); return; }
      this.addPart(r.part);
      return;
    }
    this.selected = info && info.partId ? info.partId : null;
    this.msg = null;
    this.refresh3d();
    this.updateTools();
    this.updateStatus();
  }

  nextId() {
    let n = 0;
    for (const p of this.parts) { const m = /^p([0-9a-z]+)$/.exec(p.id); if (m) n = Math.max(n, parseInt(m[1], 36)); }
    return 'p' + (n + 1).toString(36);
  }

  addPart(part) {
    const p = { id: this.nextId(), type: part.type, pos: part.pos, rot: part.rot, color: CATALOG[part.type].color };
    this.commit([...this.parts, p]);
    this.ghost = null;
    if (this.view3d) this.view3d.setGhost(null);
    this.msg = t('fb.added', { part: partName(p.type) });
    this.updateStatus();
    return p.id;
  }

  // wires: bỏ trống = giữ dây hiện tại (dây của chi tiết đã xoá tự mất khi chuẩn hoá)
  commit(parts, { push = true, wires, chains } = {}) {
    const r = this.robot;
    if (!r) return;
    const now = Date.now();
    let g = setParts(this.garage, r.id, parts, now);
    if (wires) g = setWires(g, r.id, wires, now);
    if (chains) g = setChains(g, r.id, chains, now);
    if (push) this.pushHist(g);
    this.save(g);
    this.refresh3d();
    this.updateTools();
    this.updateStatus();
  }

  undo() { const s = this.hist.undo(); if (s) { this.msg = null; this.commit(s.parts, { push: false, wires: s.wires, chains: s.chains || [] }); } }
  redo() { const s = this.hist.redo(); if (s) { this.msg = null; this.commit(s.parts, { push: false, wires: s.wires, chains: s.chains || [] }); } }

  removeSelected() {
    const p = this.parts.find((x) => x.id === this.selected);
    if (!p) return;
    this.selected = null;
    this.commit(this.parts.filter((x) => x.id !== p.id));
    this.msg = t('fb.deleted', { part: partName(p.type) });
    this.updateStatus();
  }

  arm(type) {
    this.armed = this.armed === type ? null : type;
    this.att = { anchor: 0, spin: 0, flip: false };
    this.ghost = null; this.target = null; this.msg = null; this.selected = null;
    for (const b of this.el.querySelectorAll('.fb-lib-item')) { const on = b.dataset.part === this.armed; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    this.refresh3d();
    this.updateTools();
    this.updateStatus();
  }

  tweak(kind) {
    if (!this.armed) return;
    if (kind === 'rotate') this.att.spin = (this.att.spin + 1) % 4;
    else if (kind === 'flip') this.att.flip = !this.att.flip;
    else if (kind === 'anchor') this.att.anchor = (this.att.anchor + 1) % Math.max(1, CATALOG[this.armed].holes.length);
    this.showGhost();
  }

  shake() {
    const b = this.el.querySelector('.fb-bench');
    if (!b) return;
    b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
  }

  async action(act) {
    const now = Date.now();
    if (act === 'newRobot') { this.save(newRobot(this.garage, '', now)); this.syncHistory(true); this.selected = null; this.render(); }
    else if (act === 'delRobot') {
      const r = this.robot;
      if (!r || !(await confirmDialog(t('fb.delRobot'), t('fb.delRobotBody', { name: r.name })))) return;
      let g = deleteRobot(this.garage, r.id, now);
      if (!g.robots.length) g = newRobot(g, '', now + 1);
      this.save(g); this.syncHistory(true); this.selected = null; this.render();
    } else if (act === 'rotate' || act === 'flip' || act === 'anchor') this.tweak(act);
    else if (act === 'delete') this.removeSelected();
    else if (act === 'try') { const r = activeRobot(this.garage); if (r && this.opts.onTry) this.opts.onTry(r.id); }
    else if (act === 'undo') this.undo();
    else if (act === 'redo') this.redo();
  }

  bind() {
    const el = this.el;
    el.addEventListener('click', (e) => {
      const item = e.target.closest('.fb-lib-item');
      if (item) { this.arm(item.dataset.part); return; }
      const gr = e.target.closest('.fb-group');
      if (gr) {
        this.group = gr.dataset.group;
        for (const b of el.querySelectorAll('.fb-group')) { const on = b.dataset.group === this.group; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
        this.filter();
        return;
      }
      const dv = e.target.closest('[data-dev]');
      if (dv) { this.selected = dv.dataset.dev; this.armed = null; this.msg = null; this.refresh3d(); this.updateTools(); this.updateStatus(); return; }
      const a = e.target.closest('[data-fb]');
      if (a && !a.disabled) this.action(a.dataset.fb);
    });
    el.addEventListener('input', (e) => { if (e.target.classList.contains('fb-search')) { this.query = e.target.value; this.filter(); } });
    el.addEventListener('change', (e) => {
      if (e.target.classList.contains('fb-port')) { this.setPort(e.target.dataset.part, e.target.value ? Number(e.target.value) : null); return; }
      if (e.target.classList.contains('fb-chain')) { this.setChain(e.target.dataset.part, e.target.value || null); return; }
      if (e.target.classList.contains('fb-chain-kind')) { const c = this.chains.find((x) => x.a === e.target.dataset.part || x.b === e.target.dataset.part); if (c) this.setChain(e.target.dataset.part, c.a === e.target.dataset.part ? c.b : c.a, e.target.value); return; }
      if (e.target.classList.contains('fb-template')) {
        const id = e.target.value;
        e.target.value = '';
        if (!id) return;
        if (this.garage.robots.length >= MAX_ROBOTS) { this.msg = t('fb.maxRobots', { n: MAX_ROBOTS }); this.updateStatus(); return; }
        this.save(robotFromTemplate(this.garage, id, templateName(id, getLang()), Date.now()));
        this.syncHistory(true); this.selected = null; this.armed = null; this.ghost = null;
        if (this.view3d) this.view3d.framed = false;
        this.msg = t('fb.fromTemplate', { name: templateName(id, getLang()) });
        this.render();
        return;
      }
      if (!e.target.classList.contains('fb-robot')) return;
      this.save(selectRobot(this.garage, e.target.value));
      this.syncHistory(true); this.selected = null; this.ghost = null; this.render();
    });
    window.addEventListener('keydown', (e) => {
      if (!el.isConnected || !el.offsetParent) return;
      const tag = (e.target && e.target.tagName) || '';
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag) || (e.target && e.target.isContentEditable)) return;
      if (document.querySelector('.modal-backdrop')) return;
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && k === 'z' && !e.shiftKey) { e.preventDefault(); this.undo(); }
      else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); this.redo(); }
      else if (mod || e.altKey) return;
      else if (k === 'r' || k === 'f' || k === 'h') { if (this.armed) { e.preventDefault(); this.tweak({ r: 'rotate', f: 'flip', h: 'anchor' }[k]); } }
      else if (k === 'delete' || k === 'backspace') { if (this.selected) { e.preventDefault(); this.removeSelected(); } }
      else if (k === 'escape') { if (this.armed) this.arm(this.armed); else if (this.selected) { this.selected = null; this.refresh3d(); this.updateTools(); this.updateStatus(); } }
    });
  }

  leave() { if (this.view3d) this.view3d.setActive(false); }
  enter() { if (this.view3d) this.view3d.setActive(true); }

  // ---------- hook kiểm thử ----------
  testHooks() {
    return {
      garage: () => JSON.parse(JSON.stringify(this.garage)),
      state: () => ({
        ready: !!this.view3d, armed: this.armed, parts: JSON.parse(JSON.stringify(this.parts)), loose: [...this.loose], selected: this.selected,
        robot: this.robot && this.robot.id, ghost: this.ghost ? { rot: this.ghost.part.rot, pos: this.ghost.part.pos, ok: this.ghost.ok, reason: this.ghost.reason || null } : null,
        ghostOk: this.ghost ? this.ghost.ok : null, stats: this.view3d ? this.view3d.stats() : null,
      }),
      add: (type, at, att = {}) => {
        const parts = this.parts;
        const r = at ? planAttach(parts, type, at, { side: at.side, ...att }) : planFloor(parts, type, 0, 0, att);
        return r.ok ? this.addPart(r.part) : null;
      },
      holePos: (id, hole, side = 1) => {
        const p = this.parts.find((x) => x.id === id);
        const h = p && worldHoles(p)[hole];
        if (!h || !this.view3d) return null;
        const s = side === 'top' ? (h.axis[2] < 0 ? -1 : 1) : side;
        return this.view3d.holeScreenPos(id, hole, s);
      },
      floorPos: (x = 0, y = 0) => (this.view3d ? this.view3d.floorScreenPos(x, y) : null),
      setParts: (parts) => { this.commit(parts); return this.parts.length; },
      analysis: () => JSON.parse(JSON.stringify(this.analysis || null)),
    };
  }
}
