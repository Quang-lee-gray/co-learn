// Trình soạn bài học (giáo viên): thông tin song ngữ, cấp, sân, chế độ, khối được phép,
// code khởi đầu + lời giải mẫu (soạn trong khu lập trình), điều kiện chấm theo mức sao, kiểm tra lời giải.
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, toast } from '../dialogs.js';
import { TOOLBOX_CATEGORIES } from '../blocks/definitions.js';
import { blockLabel } from '../help/help.js';
import { CATEGORY_COLORS } from '../blocks/theme.js';
import { BLOCK_MSGS } from '../blocks/messages.js';
import { getChapters, trackOfChapter, levelOfTrack, TRACK_MODES } from '../../data/lessonRegistry.js';
import { levelLabel } from '../../accounts/rules.js';

// bài robot giáo viên soạn: Level 1 – Robotics (từ bản 2.5, Level 3 là Python thuần — không còn bài robot)
const EDIT_TRACKS = ['robotics'];
import { listFields, getField } from '../../data/registry.js';
import { CHECK_TYPES, FEATURES, expandAllowed } from '../../lessons/lessonModel.js';
import { checkLabel } from '../../lessons/messages.js';
import { COLOR_NAMES, COLORS } from '../../engine/colors.js';
import { countLines } from '../../lessons/metrics.js';
import { env } from '../../lessons/runLesson.js';
import { expandBlocks } from '../../lessons/compactBlocks.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';
const clone = (o) => JSON.parse(JSON.stringify(o));

// Tham số của từng loại điều kiện (để dựng ô nhập)
const PARAMS = {
  reachZone: ['zone', 'sensor'], visitZones: ['zones'], stayInZone: ['zone'], drawShape: ['tolerance'],
  objectsInZone: ['zone', 'kind', 'objColor', 'count'], objectsOutOfZone: ['zone', 'kind', 'objColor', 'count'],
  noCollision: [], touch: [], beep: [], maxTime: ['seconds'], maxBlocks: ['count'], maxLines: ['count'],
  mustUse: ['feature'], requireMode: ['mode'], output: ['matchSolution', 'equals'], sensorRange: ['min', 'max'],
  floorColor: ['color'], pose: ['x', 'y', 'tolerance'], say: ['text'], led: ['color'],
};

export function blankLessonDef(id, level) {
  return {
    id, level: level || 1, order: 100,
    title: { vi: '', en: '' }, goal: { vi: '', en: '' }, intro: { vi: '', en: '' },
    hints: [{ vi: '', en: '' }, { vi: '', en: '' }, { vi: '', en: '' }],
    modes: ['blocks'], defaultMode: 'blocks',
    blocks: ['go_drive_for', 'go_turn_for'],
    starter: { blocks: null, python: '' }, solution: { blocks: null, python: '' },
    field: 'grid', variants: [], end: 'program', timeLimit: 60,
    pass: [{ type: 'reachZone', zone: '' }], stars2: [{ type: 'noCollision' }], stars3: [{ type: 'maxBlocks', count: 10 }],
  };
}

function defaultCheck(type, zones) {
  const z = zones[0] || '';
  switch (type) {
    case 'reachZone': case 'stayInZone': return { type, zone: z };
    case 'visitZones': return { type, zones: zones.slice(0, 2) };
    case 'drawShape': return { type, tolerance: 4 };
    case 'objectsInZone': case 'objectsOutOfZone': return { type, zone: z, filter: {} };
    case 'maxTime': return { type, seconds: 60 };
    case 'maxBlocks': return { type, count: 10 };
    case 'maxLines': return { type, count: 10 };
    case 'mustUse': return { type, feature: 'loop' };
    case 'requireMode': return { type, mode: 'python' };
    case 'output': return { type, matchSolution: true };
    case 'sensorRange': return { type, sensor: 'distance', min: 5, max: 15 };
    case 'floorColor': return { type, color: 'red' };
    case 'led': return { type, color: 'red' };
    case 'pose': return { type, x: 100, y: 100, tolerance: 5 };
    case 'say': return { type, text: '' };
    default: return { type };
  }
}

export function codeStatus(slot) {
  if (!slot) return null;
  if (slot.python && slot.python.trim()) return t('le.codePython', { n: countLines(slot.python) });
  if (slot.blocks) {
    let n = 0;
    try { n = env.blockCount ? env.blockCount(expandBlocks(slot.blocks)) : 0; } catch (_) { n = 0; }
    if (n > 0) return t('le.codeBlocks', { n });
  }
  return null;
}

export class LessonEditor {
  // on: { save(def), cancel(), remove(id), editCode(def, slot), test(def) -> Promise<report> }
  constructor(root, { draft, isNew }, on) {
    this.root = root;
    this.d = clone(draft);
    this.isNew = isNew;
    this.on = on;
    this.checks = [
      ...(this.d.pass || []).map((c) => ({ stars: 1, c })),
      ...(this.d.stars2 || []).map((c) => ({ stars: 2, c })),
      ...(this.d.stars3 || []).map((c) => ({ stars: 3, c })),
    ];
    while (this.d.hints.length < 3) this.d.hints.push({ vi: '', en: '' });
    this.report = null;
    root.addEventListener('input', (e) => this.onInput(e));
    root.addEventListener('change', (e) => this.onInput(e, true));
    root.addEventListener('click', (e) => this.onClick(e));
    this.render();
  }

  fieldZones() {
    try {
      const f = getField(typeof this.d.field === 'string' ? this.d.field : (this.d.field.base || 'grid'));
      return f.zones.filter((z) => z.id).map((z) => ({ id: z.id, label: (typeof z.label === 'object' ? pick(z.label, getLang()) : z.label) || z.id }));
    } catch (_) { return []; }
  }

  fieldIsMaze() {
    try { const f = getField(typeof this.d.field === 'string' ? this.d.field : this.d.field.base); return !!(f && f.generator); } catch (_) { return false; }
  }

  // tách các điều kiện về lại pass / stars2 / stars3
  result() {
    const d = clone(this.d);
    d.pass = this.checks.filter((x) => x.stars === 1).map((x) => x.c);
    d.stars2 = this.checks.filter((x) => x.stars === 2).map((x) => x.c);
    d.stars3 = this.checks.filter((x) => x.stars === 3).map((x) => x.c);
    for (const k of ['title', 'goal', 'intro']) d[k] = { vi: (d[k].vi || '').trim(), en: (d[k].en || '').trim() };
    d.hints = d.hints.map((h) => ({ vi: (h.vi || '').trim(), en: (h.en || '').trim() }));
    if (!d.modes.includes(d.defaultMode)) d.defaultMode = d.modes[0];
    return d;
  }

  problems() {
    const d = this.result();
    const out = [];
    if (!d.title.vi) out.push(t('le.err.title'));
    if (!d.goal.vi) out.push(t('le.err.goal'));
    if (!d.pass.length) out.push(t('le.err.pass'));
    if (!codeStatus(d.solution)) out.push(t('le.err.solution'));
    const ids = new Set(this.fieldZones().map((z) => z.id));
    for (const c of [...d.pass, ...d.stars2, ...d.stars3]) {
      const zs = c.zones || (c.zone !== undefined ? [c.zone] : []);
      if (zs.some((z) => !ids.has(z))) { out.push(t('le.err.zone')); break; }
    }
    if (d.hints.filter((h) => h.vi).length < 3) out.push(t('le.warn.hints'));
    return out;
  }

  // ------------------------------------------------------------ dựng giao diện
  render() {
    const d = this.d;
    const lang = getLang();
    const field = typeof d.field === 'string' ? d.field : (d.field.base || 'grid');
    const tx = (path, label, rows, ph) => {
      const [k, i] = path.split('.');
      const val = i !== undefined ? d[k][Number(i)] : d[k];
      const ctl = (l) => rows
        ? `<textarea data-path="${path}.${l}" rows="${rows}" placeholder="${escapeHtml(ph || '')}">${escapeHtml(val[l] || '')}</textarea>`
        : `<input type="text" data-path="${path}.${l}" value="${escapeHtml(val[l] || '')}" placeholder="${escapeHtml(ph || '')}">`;
      return `<label class="le-row"><span>${escapeHtml(label)}</span>${ctl('vi')}</label>
        <details class="le-en"><summary>${escapeHtml(t('le.english'))}</summary>${ctl('en')}</details>`;
    };
    const levelOpts = EDIT_TRACKS.map((tr) => `<optgroup label="${escapeHtml(levelLabel(levelOfTrack(tr)))}">${getChapters(tr).map((lv, ci) => `<option value="${lv.level}" ${lv.level === d.level ? 'selected' : ''}>${escapeHtml(t('home.level', { n: ci + 1 }))} · ${escapeHtml(pick(lv.title, lang))}</option>`).join('')}</optgroup>`).join('');
    const trackModes = TRACK_MODES[trackOfChapter(d.level)] || ['blocks'];
    const fieldOpts = listFields().map((f) => `<option value="${escapeHtml(f.id)}" ${f.id === field ? 'selected' : ''}>${escapeHtml(pick(f.name, lang) || f.id)}</option>`).join('');
    const modeVal = d.modes.length === 2 ? 'both' : d.modes[0];
    const mazeVariants = this.fieldIsMaze() ? `<label class="le-row"><span>${escapeHtml(t('le.mazes'))}</span><select data-path="mazes">${[1, 2, 3].map((n) => `<option value="${n}" ${(d.variants.length + 1) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : '';
    const starter = codeStatus(d.starter) || t('le.codeEmpty');
    const solution = codeStatus(d.solution) || t('le.codeEmpty');
    const problems = this.problems();
    this.root.innerHTML = `<div class="le">
      <div class="le-head">
        <button class="btn btn-ghost btn-sm" data-act="cancel">${icon('chevronLeft', 18)}<span>${escapeHtml(t('le.back'))}</span></button>
        <h2>${escapeHtml(this.isNew ? t('le.titleNew') : t('le.titleEdit'))}</h2>
        <div class="le-head-actions">
          ${this.isNew ? '' : `<button class="btn btn-ghost btn-sm le-del" data-act="remove">${icon('trash', 16)}<span>${escapeHtml(t('le.delete'))}</span></button>`}
          <button class="btn btn-primary" data-act="save">${icon('save', 18)}<span>${escapeHtml(t('le.save'))}</span></button>
        </div>
      </div>
      <div class="le-grid">
        <section class="le-card"><h3>${icon('info', 18)}${escapeHtml(t('le.info'))}</h3>
          ${tx('title', t('le.f.title'), 0, t('le.ph.title'))}
          <div class="le-two"><label class="le-row"><span>${escapeHtml(t('le.f.level'))}</span><select data-path="level">${levelOpts}</select></label>
            <label class="le-row"><span>${escapeHtml(t('le.f.order'))}</span><input type="number" data-path="order" value="${d.order}" min="1" max="999"></label></div>
          ${tx('goal', t('le.f.goal'), 2, t('le.ph.goal'))}
          ${tx('intro', t('le.f.intro'), 4, t('le.ph.intro'))}
          ${[0, 1, 2].map((i) => tx('hints.' + i, t('lesson.hint', { n: i + 1 }), 2, t('le.ph.hint'))).join('')}
        </section>
        <section class="le-card"><h3>${icon('grid', 18)}${escapeHtml(t('le.fieldMode'))}</h3>
          <label class="le-row"><span>${escapeHtml(t('le.f.field'))}</span><select data-path="field">${fieldOpts}</select></label>
          ${mazeVariants}
          <label class="le-row"><span>${escapeHtml(t('le.f.mode'))}</span><select data-path="mode">
            ${['blocks', 'python', 'both'].filter((m) => m === modeVal || trackModes.includes(m)).map((m) => `<option value="${m}" ${m === modeVal ? 'selected' : ''}>${escapeHtml(t('le.mode.' + m))}</option>`).join('')}</select></label>
          <label class="le-row"><span>${escapeHtml(t('le.f.end'))}</span><select data-path="end">
            ${['program', 'goal'].map((m) => `<option value="${m}" ${m === d.end ? 'selected' : ''}>${escapeHtml(t('le.end.' + m))}</option>`).join('')}</select></label>
          <label class="le-row"><span>${escapeHtml(t('le.f.time'))}</span><input type="number" data-path="timeLimit" value="${d.timeLimit}" min="5" max="600"></label>
          <h3 class="le-sub">${icon('code', 18)}${escapeHtml(t('le.code'))}</h3>
          <div class="le-code"><div><b>${escapeHtml(t('le.starter'))}</b><small>${escapeHtml(starter)}</small></div>
            <button class="btn btn-toggle btn-sm" data-act="code" data-slot="starter">${icon('edit', 16)}<span>${escapeHtml(t('le.editCode'))}</span></button></div>
          <div class="le-code"><div><b>${escapeHtml(t('le.solution'))}</b><small>${escapeHtml(solution)}</small></div>
            <button class="btn btn-toggle btn-sm" data-act="code" data-slot="solution">${icon('edit', 16)}<span>${escapeHtml(t('le.editCode'))}</span></button></div>
        </section>
        ${d.modes.includes('blocks') ? this.blocksSection() : ''}
        <section class="le-card le-wide"><h3>${icon('starFill', 18)}${escapeHtml(t('le.checks'))}</h3>
          <p class="le-tip">${escapeHtml(t('le.checksTip'))}</p>
          <div class="le-checks">${this.checks.map((x, i) => this.checkRow(x, i)).join('')}</div>
          <button class="btn btn-toggle btn-sm" data-act="addCheck">${icon('plus', 16)}<span>${escapeHtml(t('le.addCheck'))}</span></button>
        </section>
        <section class="le-card le-wide"><h3>${icon('check', 18)}${escapeHtml(t('le.verify'))}</h3>
          ${problems.length ? `<ul class="le-problems">${problems.map((p) => `<li>${icon('alert', 15)}${escapeHtml(p)}</li>`).join('')}</ul>` : `<p class="le-ok">${icon('check', 16)}${escapeHtml(t('le.noProblems'))}</p>`}
          <button class="btn btn-primary btn-sm" data-act="test">${icon('play', 16)}<span>${escapeHtml(t('le.runTest'))}</span></button>
          <div class="le-report">${this.reportHtml()}</div>
        </section>
      </div>
    </div>`;
  }

  blocksSection() {
    const all = !Array.isArray(this.d.blocks);
    const allowed = new Set(all ? [] : (expandAllowed(this.d.blocks) || []));
    const lang = getLang();
    const msgs = BLOCK_MSGS[lang] || BLOCK_MSGS.vi;
    const cats = TOOLBOX_CATEGORIES.filter((c) => c.id !== 'events').map((cat) => {
      const name = msgs[cat.name.replace(/%\{BKY_(\w+)\}/, '$1')] || cat.id;
      const color = CATEGORY_COLORS[cat.id] || '#888';
      if (cat.custom) {
        return `<div class="le-cat"><label class="le-cat-head" style="--hb:${color}"><input type="checkbox" data-allow="${cat.id}" ${allowed.has(cat.id) ? 'checked' : ''}> ${escapeHtml(name)}</label></div>`;
      }
      const items = cat.blocks.map((b) => {
        // khối có sẵn của Blockly (ô số, ô chữ, tạo danh sách) không có trong định nghĩa riêng -> nhãn riêng
        const builtin = { math_number: 'le.block.number', text: 'le.block.text', lists_create_with: 'le.block.listWith' }[b.type];
        const label = builtin ? t(builtin) : (blockLabel(b.type, lang, b).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || b.type);
        return `<label class="le-block" style="--hb:${color}"><input type="checkbox" data-allow="${b.type}" ${allowed.has(b.type) ? 'checked' : ''}><span>${escapeHtml(label)}</span></label>`;
      }).join('');
      const on = cat.blocks.every((b) => allowed.has(b.type));
      return `<div class="le-cat"><label class="le-cat-head" style="--hb:${color}"><input type="checkbox" data-allowcat="${cat.id}" ${on ? 'checked' : ''}> ${escapeHtml(name)}</label><div class="le-blocks">${items}</div></div>`;
    }).join('');
    return `<section class="le-card le-wide"><h3>${icon('puzzle', 18)}${escapeHtml(t('le.blocks'))}</h3>
      <label class="fe-check"><input type="checkbox" data-allowall ${all ? 'checked' : ''}> ${escapeHtml(t('le.allBlocks'))}</label>
      ${all ? '' : `<div class="le-cats">${cats}</div>`}
    </section>`;
  }

  checkRow(x, i) {
    const lang = getLang();
    const c = x.c;
    const zones = this.fieldZones();
    const zoneSelect = (val, name) => (zones.length
      ? `<select data-ci="${i}" data-cp="${name}">${zones.map((z) => `<option value="${escapeHtml(z.id)}" ${z.id === val ? 'selected' : ''}>${escapeHtml(z.label)} (${escapeHtml(z.id)})</option>`).join('')}</select>`
      : `<input type="text" data-ci="${i}" data-cp="${name}" value="${escapeHtml(val || '')}" placeholder="${escapeHtml(t('le.zoneId'))}">`);
    const num = (name, val, step = 1) => `<label class="le-p"><span>${escapeHtml(t('le.p.' + name))}</span><input type="number" data-ci="${i}" data-cp="${name}" value="${val === undefined ? '' : val}" step="${step}"></label>`;
    const params = (PARAMS[c.type] || []).map((p) => {
      switch (p) {
        case 'zone': return `<label class="le-p"><span>${escapeHtml(t('le.p.zone'))}</span>${zoneSelect(c.zone, 'zone')}</label>`;
        case 'zones': return `<label class="le-p le-p-wide"><span>${escapeHtml(t('le.p.zones'))}</span><input type="text" data-ci="${i}" data-cp="zones" value="${escapeHtml((c.zones || []).join(', '))}" placeholder="${escapeHtml(zones.map((z) => z.id).join(', '))}"></label>`;
        case 'sensor': return `<label class="le-p le-check"><input type="checkbox" data-ci="${i}" data-cp="sensor" ${c.sensor ? 'checked' : ''}><span>${escapeHtml(t('le.p.sensor'))}</span></label>`;
        case 'kind': return `<label class="le-p"><span>${escapeHtml(t('le.p.kind'))}</span><select data-ci="${i}" data-cp="kind"><option value="">${escapeHtml(t('le.any'))}</option>${['cube', 'ball', 'can', 'person'].map((k) => `<option value="${k}" ${c.filter && c.filter.kind === k ? 'selected' : ''}>${escapeHtml(t('fe.kind.' + k))}</option>`).join('')}</select></label>`;
        case 'objColor': return `<label class="le-p"><span>${escapeHtml(t('le.p.color'))}</span><select data-ci="${i}" data-cp="objColor"><option value="">${escapeHtml(t('le.any'))}</option>${COLOR_NAMES.map((n) => `<option value="${n}" ${c.filter && c.filter.color === n ? 'selected' : ''}>${escapeHtml(lang === 'vi' ? COLORS[n].vi : n)}</option>`).join('')}</select></label>`;
        case 'color': return `<label class="le-p"><span>${escapeHtml(t('le.p.color'))}</span><select data-ci="${i}" data-cp="color">${COLOR_NAMES.map((n) => `<option value="${n}" ${c.color === n ? 'selected' : ''}>${escapeHtml(lang === 'vi' ? COLORS[n].vi : n)}</option>`).join('')}</select></label>`;
        case 'count': return c.type.startsWith('objects')
          ? `<label class="le-p"><span>${escapeHtml(t('le.p.count'))}</span><input type="text" data-ci="${i}" data-cp="count" value="${c.count === undefined || c.count === 'all' ? '' : c.count}" placeholder="${escapeHtml(t('le.all'))}"></label>`
          : num('count', c.count);
        case 'feature': return `<label class="le-p"><span>${escapeHtml(t('le.p.feature'))}</span><select data-ci="${i}" data-cp="feature">${FEATURES.map((f) => `<option value="${f}" ${c.feature === f ? 'selected' : ''}>${escapeHtml(t('le.feature.' + f))}</option>`).join('')}</select></label>`;
        case 'mode': return `<label class="le-p"><span>${escapeHtml(t('le.p.mode'))}</span><select data-ci="${i}" data-cp="mode">${['python', 'blocks'].map((m) => `<option value="${m}" ${c.mode === m ? 'selected' : ''}>${escapeHtml(t('le.mode.' + m))}</option>`).join('')}</select></label>`;
        case 'matchSolution': return `<label class="le-p le-check"><input type="checkbox" data-ci="${i}" data-cp="matchSolution" ${c.matchSolution ? 'checked' : ''}><span>${escapeHtml(t('le.p.matchSolution'))}</span></label>`;
        case 'equals': return c.matchSolution ? '' : `<label class="le-p le-p-wide"><span>${escapeHtml(t('le.p.equals'))}</span><input type="text" data-ci="${i}" data-cp="equals" value="${escapeHtml(c.equals || '')}"></label>`;
        case 'text': return `<label class="le-p le-p-wide"><span>${escapeHtml(t('le.p.text'))}</span><input type="text" data-ci="${i}" data-cp="text" value="${escapeHtml(c.text || '')}"></label>`;
        case 'tolerance': return num('tolerance', c.tolerance, 0.5);
        default: return num(p, c[p]);
      }
    }).join('');
    const typeOpts = CHECK_TYPES.map((ty) => `<option value="${ty}" ${ty === c.type ? 'selected' : ''}>${escapeHtml(t('le.check.' + ty))}</option>`).join('');
    let preview = '';
    try { preview = checkLabel(c, lang, getField(typeof this.d.field === 'string' ? this.d.field : this.d.field.base)); } catch (_) { preview = ''; }
    return `<div class="le-check-row">
      <select class="le-stars" data-ci="${i}" data-cp="__stars" title="${escapeHtml(t('le.starsLevel'))}">${[1, 2, 3].map((n) => `<option value="${n}" ${n === x.stars ? 'selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select>
      <select class="le-type" data-ci="${i}" data-cp="__type">${typeOpts}</select>
      <div class="le-params">${params}</div>
      <button class="btn btn-icon btn-ghost btn-sm" data-act="delCheck" data-ci="${i}" title="${escapeHtml(t('fe.delete'))}" aria-label="${escapeHtml(t('fe.delete'))}">${icon('trash', 16)}</button>
      <div class="le-preview">${escapeHtml(preview.replace(/\*\*/g, ''))}</div>
    </div>`;
  }

  reportHtml() {
    const r = this.report;
    if (!r) return '';
    if (r.running) return `<p class="le-running">${escapeHtml(t('le.testing'))}</p>`;
    const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
    const solOk = r.solutionStars === 3;
    const stOk = r.starterStars === 0;
    return `<ul class="le-results">
      <li class="${solOk ? 'ok' : 'bad'}">${icon(solOk ? 'check' : 'close', 16)}<span>${escapeHtml(t('le.r.solution', { stars: stars(r.solutionStars) }))}${r.solutionDetail ? `<small>${escapeHtml(r.solutionDetail)}</small>` : ''}</span></li>
      <li class="${stOk ? 'ok' : 'bad'}">${icon(stOk ? 'check' : 'alert', 16)}<span>${escapeHtml(t('le.r.starter', { stars: stars(r.starterStars) }))}${stOk ? '' : `<small>${escapeHtml(t('le.r.starterWarn'))}</small>`}</span></li>
      ${r.time !== undefined ? `<li class="ok">${icon('clock', 16)}<span>${escapeHtml(t('le.r.time', { time: String(r.time).replace('.', ',') }))}</span></li>` : ''}
    </ul>`;
  }

  // ------------------------------------------------------------ sự kiện
  onInput(e, isChange) {
    const el = e.target;
    const d = this.d;
    if (el.dataset.path) {
      const path = el.dataset.path;
      const v = el.value;
      if (path === 'level') {
        d.level = Number(v) || 1;
        // chương thuộc level nào thì bài làm bằng chế độ của level đó (Robotics: khối lệnh, Python: Python)
        const modes = TRACK_MODES[trackOfChapter(d.level)] || ['blocks'];
        if (!d.modes.some((m) => modes.includes(m)) || d.modes.length > 1) { d.modes = modes.slice(); d.defaultMode = d.modes[0]; }
        if (isChange) { this.render(); return; }
      }
      else if (path === 'order') d.order = Math.max(1, Number(v) || 1);
      else if (path === 'timeLimit') d.timeLimit = Math.max(5, Math.min(600, Number(v) || 60));
      else if (path === 'field') { d.field = v; d.variants = []; if (isChange) this.render(); }
      else if (path === 'mazes') {
        const n = Number(v) || 1;
        d.variants = [];
        for (let k = 1; k < n; k++) d.variants.push({ generator: { seed: 100 + k * 37 } });
      } else if (path === 'mode') {
        d.modes = v === 'both' ? ['blocks', 'python'] : [v];
        d.defaultMode = d.modes[0];
        if (isChange) this.render();
      } else if (path === 'end') d.end = v === 'goal' ? 'goal' : 'program';
      else {
        const parts = path.split('.');
        if (parts[0] === 'hints') d.hints[Number(parts[1])][parts[2]] = v;
        else d[parts[0]][parts[1]] = v;
      }
      if (isChange && ['field', 'mode'].indexOf(path) < 0) this.refreshProblems();
      return;
    }
    if (el.dataset.allowall !== undefined) {
      d.blocks = el.checked ? 'all' : ['go_drive_for', 'go_turn_for'];
      this.render();
      return;
    }
    if (el.dataset.allowcat) {
      const cat = TOOLBOX_CATEGORIES.find((c) => c.id === el.dataset.allowcat);
      const set = new Set(Array.isArray(d.blocks) ? expandAllowed(d.blocks) : []);
      for (const b of cat.blocks) { if (el.checked) set.add(b.type); else set.delete(b.type); }
      set.delete('rb_start');
      d.blocks = [...set];
      this.render();
      return;
    }
    if (el.dataset.allow) {
      const set = new Set(Array.isArray(d.blocks) ? expandAllowed(d.blocks) : []);
      if (el.checked) set.add(el.dataset.allow); else set.delete(el.dataset.allow);
      set.delete('rb_start');
      d.blocks = [...set];
      if (isChange) this.render();
      return;
    }
    if (el.dataset.ci !== undefined && el.dataset.cp) {
      const i = Number(el.dataset.ci);
      const x = this.checks[i];
      if (!x) return;
      const p = el.dataset.cp;
      const v = el.type === 'checkbox' ? el.checked : el.value;
      if (p === '__stars') x.stars = Number(v) || 1;
      else if (p === '__type') x.c = defaultCheck(v, this.fieldZones().map((z) => z.id));
      else if (p === 'zones') x.c.zones = String(v).split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
      else if (p === 'kind' || p === 'objColor') {
        x.c.filter = x.c.filter || {};
        const key = p === 'kind' ? 'kind' : 'color';
        if (v) x.c.filter[key] = v; else delete x.c.filter[key];
      } else if (p === 'count' && x.c.type.startsWith('objects')) {
        if (String(v).trim() === '') delete x.c.count; else x.c.count = Math.max(1, Number(v) || 1);
      } else if (['sensor', 'matchSolution'].includes(p)) x.c[p] = !!v;
      else if (['zone', 'feature', 'mode', 'color', 'equals', 'text'].includes(p)) x.c[p] = v;
      else x.c[p] = v === '' ? undefined : Number(v);
      if (isChange) this.render();
    }
  }

  refreshProblems() {
    const box = this.root.querySelector('.le-card.le-wide:last-child');
    if (!box) return;
    const problems = this.problems();
    const list = box.querySelector('.le-problems, .le-ok');
    if (!list) return;
    list.outerHTML = problems.length
      ? `<ul class="le-problems">${problems.map((p) => `<li>${icon('alert', 15)}${escapeHtml(p)}</li>`).join('')}</ul>`
      : `<p class="le-ok">${icon('check', 16)}${escapeHtml(t('le.noProblems'))}</p>`;
  }

  async onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || !this.root.contains(b)) return;
    const act = b.dataset.act;
    if (act === 'cancel') this.on.cancel();
    else if (act === 'save') {
      const d = this.result();
      if (!d.title.vi) { toast(t('le.err.title'), 'error'); return; }
      this.on.save(d);
    } else if (act === 'remove') this.on.remove(this.d.id);
    else if (act === 'code') this.on.editCode(this.result(), b.dataset.slot);
    else if (act === 'addCheck') { this.checks.push({ stars: 1, c: defaultCheck('reachZone', this.fieldZones().map((z) => z.id)) }); this.render(); }
    else if (act === 'delCheck') { this.checks.splice(Number(b.dataset.ci), 1); this.render(); }
    else if (act === 'test') {
      this.report = { running: true };
      this.render();
      try { this.report = await this.on.test(this.result()); } catch (err) { this.report = null; toast(String(err && err.message || err), 'error'); }
      if (document.body.contains(this.root)) this.render();
    }
  }
}
