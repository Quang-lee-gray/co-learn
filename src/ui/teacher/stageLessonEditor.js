// Trình soạn bài sân khấu (Level 2) cho giáo viên: thông tin song ngữ, chương, khối được phép, dự án khởi đầu + lời giải mẫu
// (soạn ngay trên sân khấu), cách máy chấm chạy thử (thời gian, bấm phím / bấm vào nhân vật giả lập), điều kiện chấm theo mức sao.
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, toast } from '../dialogs.js';
import { getChapters } from '../../data/lessonRegistry.js';
import { CATEGORIES, typesOfCategory, KEYS, T_EDGE, T_MOUSE } from '../../studio/spec.js';
import { STAGE_CHECKS } from '../../studio/grader.js';
import { expandStageAllowed } from '../../studio/lessonModel.js';
import { stageCheckLabel } from '../../studio/messages.js';
import { expandProject, countBlocks } from '../../studio/compact.js';
import { customSounds } from '../../studio/assets.js';
import { SOUND_IDS, SOUNDS } from '../../studio/library.js';
import { studioBlockLabel, STUDIO_MSGS } from '../studio/blocks.js';
import { CATEGORY_COLORS } from '../blocks/theme.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';
const clone = (o) => JSON.parse(JSON.stringify(o));
const CAT_COLOR = { sensing: 'sensors' };
const catColor = (cat) => CATEGORY_COLORS[CAT_COLOR[cat] || cat] || '#888';

// tham số của từng loại điều kiện chấm
const PARAMS = {
  said: ['sprite', 'text', 'from', 'to'],
  costumeChanges: ['sprite', 'min'],
  moved: ['sprite', 'min'],
  reached: ['sprite', 'x1', 'x2', 'y1', 'y2'],
  endIn: ['sprite', 'x1', 'x2', 'y1', 'y2'],
  axisMoved: ['sprite', 'axis', 'min', 'from', 'to'],
  soundPlayed: ['sound', 'min'],
  broadcast: ['msg'],
  received: ['sprite', 'min'],
  touched: ['sprite', 'target'],
  varEquals: ['name', 'value'],
  varAtLeast: ['name', 'min'],
  clones: ['min'],
  penLength: ['min'],
  backdropChanged: ['min'],
  sizeChanged: ['sprite'],
  uses: ['blocks'],
  usesAny: ['blocks'],
  maxBlocks: ['count'],
  noErrors: [],
};
const TEXT_PARAMS = new Set(['sprite', 'text', 'msg', 'name', 'target', 'axis', 'sound']);

export function blankStageLessonDef(id) {
  return {
    kind: 'stage', id, level: 21, order: 100,
    title: { vi: '', en: '' }, goal: { vi: '', en: '' }, intro: { vi: '', en: '' },
    hints: [{ vi: '', en: '' }, { vi: '', en: '' }, { vi: '', en: '' }],
    blocks: ['@motion', '@looks', '@events', '@control'],
    starter: null, solution: null,
    run: { time: 5, inputs: [] },
    pass: [{ type: 'said', sprite: '', text: '' }], stars2: [], stars3: [{ type: 'maxBlocks', count: 10 }],
  };
}

function defaultCheck(type, names) {
  const sprite = names[0] || '';
  switch (type) {
    case 'said': return { type, sprite, text: '' };
    case 'costumeChanges': return { type, sprite, min: 2 };
    case 'moved': return { type, sprite, min: 50 };
    case 'reached': case 'endIn': return { type, sprite, x1: 100 };
    case 'axisMoved': return { type, sprite, axis: 'x', min: 10 };
    case 'soundPlayed': return { type, min: 1 };
    case 'broadcast': return { type, msg: '' };
    case 'received': return { type, sprite, min: 1 };
    case 'touched': return { type, sprite, target: T_EDGE };
    case 'varEquals': return { type, name: '', value: 0 };
    case 'varAtLeast': return { type, name: '', min: 1 };
    case 'clones': return { type, min: 3 };
    case 'penLength': return { type, min: 100 };
    case 'backdropChanged': return { type, min: 1 };
    case 'sizeChanged': return { type, sprite };
    case 'uses': case 'usesAny': return { type, blocks: ['st_repeat'] };
    case 'maxBlocks': return { type, count: 10 };
    default: return { type };
  }
}

// danh sách khối được phép -> dạng gọn: cả nhóm thì ghi "@nhóm"
function compressAllowed(set) {
  const s = new Set(set);
  const out = [];
  for (const cat of CATEGORIES) {
    const types = typesOfCategory(cat);
    if (types.length && types.every((ty) => s.has(ty))) { out.push('@' + cat); types.forEach((ty) => s.delete(ty)); }
  }
  s.delete('math_number');
  s.delete('text');
  return [...out, ...s];
}

const keyLabel = (k, lang) => (k.length === 1 ? k.toUpperCase() : ((STUDIO_MSGS[lang] || STUDIO_MSGS.vi)[`ST_KEY_${k.toUpperCase()}`] || k));

export class StageLessonEditor {
  // on: { save(def), cancel(), remove(id), editCode(def, slot), test(def) -> Promise<report> }
  constructor(root, { draft, isNew }, on) {
    this.root = root;
    this.d = clone(draft);
    this.d.kind = 'stage';
    if (!this.d.run) this.d.run = { time: 5, inputs: [] };
    if (!Array.isArray(this.d.run.inputs)) this.d.run.inputs = [];
    while (!Array.isArray(this.d.hints) || this.d.hints.length < 3) (this.d.hints = this.d.hints || []).push({ vi: '', en: '' });
    this.isNew = isNew;
    this.on = on;
    this.checks = [
      ...(this.d.pass || []).map((c) => ({ stars: 1, c })),
      ...(this.d.stars2 || []).map((c) => ({ stars: 2, c })),
      ...(this.d.stars3 || []).map((c) => ({ stars: 3, c })),
    ];
    this.report = null;
    root.addEventListener('input', (e) => this.onInput(e));
    root.addEventListener('change', (e) => this.onInput(e, true));
    root.addEventListener('click', (e) => this.onClick(e));
    this.render();
  }

  // dự án đầy đủ của một ô (khởi đầu / lời giải); null nếu chưa soạn
  project(slot) {
    const p = this.d[slot];
    if (!p) return null;
    try { return expandProject(p); } catch (_) { return null; }
  }

  spriteNames() {
    const p = this.project('solution') || this.project('starter');
    return p ? p.sprites.map((s) => s.name) : [];
  }

  result() {
    const d = clone(this.d);
    d.pass = this.checks.filter((x) => x.stars === 1).map((x) => x.c);
    d.stars2 = this.checks.filter((x) => x.stars === 2).map((x) => x.c);
    d.stars3 = this.checks.filter((x) => x.stars === 3).map((x) => x.c);
    for (const k of ['title', 'goal', 'intro']) d[k] = { vi: (d[k].vi || '').trim(), en: (d[k].en || '').trim() };
    d.hints = d.hints.map((h) => ({ vi: (h.vi || '').trim(), en: (h.en || '').trim() }));
    d.run.inputs = d.run.inputs.filter((x) => x && (x.key || x.click)).sort((a, b) => a.t - b.t);
    return d;
  }

  problems() {
    const d = this.result();
    const out = [];
    if (!d.title.vi) out.push(t('le.err.title'));
    if (!d.goal.vi) out.push(t('le.err.goal'));
    if (!d.pass.length) out.push(t('le.err.pass'));
    if (!this.project('solution')) out.push(t('le.err.solution'));
    const names = new Set(this.spriteNames());
    if (names.size) {
      const used = [...d.pass, ...d.stars2, ...d.stars3].flatMap((c) => [c.sprite, c.type === 'touched' && c.target !== T_EDGE && c.target !== T_MOUSE ? c.target : null]).filter(Boolean);
      const missing = [...new Set(used.filter((n) => !names.has(n)))];
      if (missing.length) out.push(t('sle.err.sprite', { names: missing.join(', ') }));
      for (const x of d.run.inputs) if (x.click && !names.has(x.click)) { out.push(t('sle.err.click', { name: x.click })); break; }
    }
    if (Array.isArray(d.blocks) && !(expandStageAllowed(d.blocks) || []).includes('st_when_flag')) out.push(t('sle.warn.flag'));
    if (d.hints.filter((h) => h.vi).length < 3) out.push(t('le.warn.hints'));
    return out;
  }

  // ------------------------------------------------------------ dựng giao diện
  render() {
    const d = this.d;
    const lang = getLang();
    const tx = (path, label, rows, ph) => {
      const [k, i] = path.split('.');
      const val = i !== undefined ? d[k][Number(i)] : d[k];
      const ctl = (l) => rows
        ? `<textarea data-path="${path}.${l}" rows="${rows}" placeholder="${escapeHtml(ph || '')}">${escapeHtml(val[l] || '')}</textarea>`
        : `<input type="text" data-path="${path}.${l}" value="${escapeHtml(val[l] || '')}" placeholder="${escapeHtml(ph || '')}">`;
      return `<label class="le-row"><span>${escapeHtml(label)}</span>${ctl('vi')}</label>
        <details class="le-en"><summary>${escapeHtml(t('le.english'))}</summary>${ctl('en')}</details>`;
    };
    const chapterOpts = getChapters('scratch').map((lv, ci) => `<option value="${lv.level}" ${lv.level === d.level ? 'selected' : ''}>${escapeHtml(t('home.level', { n: ci + 1 }))} · ${escapeHtml(pick(lv.title, lang))}</option>`).join('');
    const problems = this.problems();
    const names = this.spriteNames();
    this.root.innerHTML = `<div class="le sle">
      <datalist id="sle-sprites">${names.map((n) => `<option value="${escapeHtml(n)}"></option>`).join('')}</datalist>
      <div class="le-head">
        <button class="btn btn-ghost btn-sm" data-act="cancel">${icon('chevronLeft', 18)}<span>${escapeHtml(t('le.back'))}</span></button>
        <h2>${escapeHtml(this.isNew ? t('sle.titleNew') : t('sle.titleEdit'))}</h2>
        <div class="le-head-actions">
          ${this.isNew ? '' : `<button class="btn btn-ghost btn-sm le-del" data-act="remove">${icon('trash', 16)}<span>${escapeHtml(t('le.delete'))}</span></button>`}
          <button class="btn btn-primary" data-act="save">${icon('save', 18)}<span>${escapeHtml(t('le.save'))}</span></button>
        </div>
      </div>
      <div class="le-grid">
        <section class="le-card"><h3>${icon('info', 18)}${escapeHtml(t('le.info'))}</h3>
          ${tx('title', t('le.f.title'), 0, t('sle.ph.title'))}
          <div class="le-two"><label class="le-row"><span>${escapeHtml(t('le.f.level'))}</span><select data-path="level">${chapterOpts}</select></label>
            <label class="le-row"><span>${escapeHtml(t('le.f.order'))}</span><input type="number" data-path="order" value="${d.order}" min="1" max="999"></label></div>
          ${tx('goal', t('le.f.goal'), 2, t('sle.ph.goal'))}
          ${tx('intro', t('le.f.intro'), 4, t('le.ph.intro'))}
          ${[0, 1, 2].map((i) => tx('hints.' + i, t('lesson.hint', { n: i + 1 }), 2, t('le.ph.hint'))).join('')}
        </section>
        <section class="le-card"><h3>${icon('sparkle', 18)}${escapeHtml(t('sle.projects'))}</h3>
          <p class="le-tip">${escapeHtml(t('sle.projectsTip'))}</p>
          <div class="le-code"><div><b>${escapeHtml(t('sle.starter'))}</b><small>${escapeHtml(this.slotStatus('starter'))}</small></div>
            <button class="btn btn-toggle btn-sm" data-act="code" data-slot="starter">${icon('edit', 16)}<span>${escapeHtml(t('sle.editProject'))}</span></button></div>
          <div class="le-code"><div><b>${escapeHtml(t('le.solution'))}</b><small>${escapeHtml(this.slotStatus('solution'))}</small></div>
            <button class="btn btn-toggle btn-sm" data-act="code" data-slot="solution">${icon('edit', 16)}<span>${escapeHtml(t('sle.editProject'))}</span></button></div>
          <h3 class="le-sub">${icon('play', 18)}${escapeHtml(t('sle.run'))}</h3>
          <p class="le-tip">${escapeHtml(t('sle.runTip'))}</p>
          <label class="le-row"><span>${escapeHtml(t('sle.runTime'))}</span><input type="number" data-path="runTime" value="${d.run.time}" min="1" max="60" step="0.5"></label>
          <div class="sle-inputs">${d.run.inputs.map((x, i) => this.inputRow(x, i, lang)).join('') || `<p class="le-tip">${escapeHtml(t('sle.noInputs'))}</p>`}</div>
          <div class="sle-input-actions">
            <button class="btn btn-toggle btn-sm" data-act="addKey">${icon('plus', 16)}<span>${escapeHtml(t('sle.addKey'))}</span></button>
            <button class="btn btn-toggle btn-sm" data-act="addClick">${icon('plus', 16)}<span>${escapeHtml(t('sle.addClick'))}</span></button>
          </div>
        </section>
        ${this.blocksSection(lang)}
        <section class="le-card le-wide"><h3>${icon('starFill', 18)}${escapeHtml(t('le.checks'))}</h3>
          <p class="le-tip">${escapeHtml(t('sle.checksTip'))}</p>
          <div class="le-checks">${this.checks.map((x, i) => this.checkRow(x, i, lang)).join('')}</div>
          <button class="btn btn-toggle btn-sm" data-act="addCheck">${icon('plus', 16)}<span>${escapeHtml(t('le.addCheck'))}</span></button>
        </section>
        <section class="le-card le-wide sle-verify"><h3>${icon('check', 18)}${escapeHtml(t('le.verify'))}</h3>
          ${problems.length ? `<ul class="le-problems">${problems.map((p) => `<li>${icon('alert', 15)}${escapeHtml(p)}</li>`).join('')}</ul>` : `<p class="le-ok">${icon('check', 16)}${escapeHtml(t('le.noProblems'))}</p>`}
          <button class="btn btn-primary btn-sm" data-act="test">${icon('play', 16)}<span>${escapeHtml(t('le.runTest'))}</span></button>
          <div class="le-report">${this.reportHtml()}</div>
        </section>
      </div>
    </div>`;
  }

  slotStatus(slot) {
    const p = this.project(slot);
    if (!p) return t('le.codeEmpty');
    return t('sle.slotStatus', { sprites: p.sprites.length, blocks: countBlocks(p) });
  }

  inputRow(x, i, lang) {
    const time = `<label class="le-p"><span>${escapeHtml(t('sle.p.at'))}</span><input type="number" data-ii="${i}" data-ip="t" value="${x.t}" min="0" max="60" step="0.1"></label>`;
    const body = x.key !== undefined
      ? `<label class="le-p"><span>${escapeHtml(t('sle.p.key'))}</span><select data-ii="${i}" data-ip="key">${KEYS.map((k) => `<option value="${k}" ${k === x.key ? 'selected' : ''}>${escapeHtml(keyLabel(k, lang))}</option>`).join('')}</select></label>
        <label class="le-p"><span>${escapeHtml(t('sle.p.hold'))}</span><input type="number" data-ii="${i}" data-ip="dur" value="${x.dur || 0.1}" min="0.1" max="30" step="0.1"></label>`
      : `<label class="le-p"><span>${escapeHtml(t('sle.p.clickSprite'))}</span><input type="text" list="sle-sprites" data-ii="${i}" data-ip="click" value="${escapeHtml(x.click || '')}"></label>`;
    return `<div class="sle-input-row">${icon(x.key !== undefined ? 'cursor' : 'hand', 16)}${time}${body}
      <button class="btn btn-icon btn-ghost btn-sm" data-act="delInput" data-ii="${i}" title="${escapeHtml(t('fe.delete'))}" aria-label="${escapeHtml(t('fe.delete'))}">${icon('trash', 16)}</button></div>`;
  }

  blocksSection(lang) {
    const all = !Array.isArray(this.d.blocks);
    const allowed = new Set(all ? [] : (expandStageAllowed(this.d.blocks) || []));
    const M = STUDIO_MSGS[lang] || STUDIO_MSGS.vi;
    const cats = CATEGORIES.map((cat) => {
      const types = typesOfCategory(cat);
      const on = types.every((ty) => allowed.has(ty));
      return `<div class="le-cat"><label class="le-cat-head" style="--hb:${catColor(cat)}"><input type="checkbox" data-allowcat="${cat}" ${on ? 'checked' : ''}> ${escapeHtml(M[`ST_CAT_${cat.toUpperCase()}`] || cat)}</label>
        <div class="le-blocks">${types.map((ty) => `<label class="le-block" style="--hb:${catColor(cat)}"><input type="checkbox" data-allow="${ty}" ${allowed.has(ty) ? 'checked' : ''}><span>${escapeHtml(studioBlockLabel(ty, lang))}</span></label>`).join('')}</div></div>`;
    }).join('');
    return `<section class="le-card le-wide"><h3>${icon('puzzle', 18)}${escapeHtml(t('le.blocks'))}</h3>
      <label class="fe-check"><input type="checkbox" data-allowall ${all ? 'checked' : ''}> ${escapeHtml(t('le.allBlocks'))}</label>
      ${all ? '' : `<div class="le-cats">${cats}</div>`}
    </section>`;
  }

  checkRow(x, i, lang) {
    const c = x.c;
    const M = STUDIO_MSGS[lang] || STUDIO_MSGS.vi;
    const names = this.spriteNames();
    const num = (name, step = 1) => `<label class="le-p"><span>${escapeHtml(t('sle.p.' + name))}</span><input type="number" data-ci="${i}" data-cp="${name}" value="${c[name] === undefined ? '' : c[name]}" step="${step}"></label>`;
    const txt = (name, list) => `<label class="le-p ${name === 'text' ? 'le-p-wide' : ''}"><span>${escapeHtml(t('sle.p.' + name))}</span><input type="text" data-ci="${i}" data-cp="${name}" value="${escapeHtml(c[name] === undefined ? '' : String(c[name]))}" ${list ? `list="${list}"` : ''}></label>`;
    const sounds = [...SOUND_IDS.map((id) => [id, pick(SOUNDS[id].name, lang)]), ...customSounds((this.project('solution') || {}).assets).map((s) => [s.id, s.name])];
    const allTypes = CATEGORIES.map((cat) => `<optgroup label="${escapeHtml(M[`ST_CAT_${cat.toUpperCase()}`] || cat)}">${typesOfCategory(cat).map((ty) => `<option value="${ty}">${escapeHtml(studioBlockLabel(ty, lang))}</option>`).join('')}</optgroup>`).join('');
    const params = (PARAMS[c.type] || []).map((p) => {
      switch (p) {
        case 'sprite': return txt('sprite', 'sle-sprites');
        case 'target': return `<label class="le-p"><span>${escapeHtml(t('sle.p.target'))}</span><select data-ci="${i}" data-cp="target">
            <option value="${T_EDGE}" ${c.target === T_EDGE ? 'selected' : ''}>${escapeHtml(M.ST_T_EDGE || 'edge')}</option>
            ${[...new Set([...names, ...(c.target && c.target !== T_EDGE ? [c.target] : [])])].filter((n) => n !== c.sprite).map((n) => `<option value="${escapeHtml(n)}" ${n === c.target ? 'selected' : ''}>${escapeHtml(n)}</option>`).join('')}</select></label>`;
        case 'axis': return `<label class="le-p"><span>${escapeHtml(t('sle.p.axis'))}</span><select data-ci="${i}" data-cp="axis">${['x', 'y'].map((a) => `<option value="${a}" ${c.axis === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label>`;
        case 'sound': return `<label class="le-p"><span>${escapeHtml(t('sle.p.sound'))}</span><select data-ci="${i}" data-cp="sound"><option value="">${escapeHtml(t('le.any'))}</option>${sounds.map(([id, n]) => `<option value="${escapeHtml(id)}" ${c.sound === id ? 'selected' : ''}>${escapeHtml(n)}</option>`).join('')}</select></label>`;
        case 'text': case 'msg': case 'name': return txt(p);
        case 'value': return txt('value');
        case 'blocks': return `<div class="le-p le-p-wide"><span>${escapeHtml(t('sle.p.blocks'))}</span><div class="sle-chips">${(c.blocks || []).map((b, bi) => `<span class="sle-chip">${escapeHtml(studioBlockLabel(b, lang))}<button type="button" data-act="delBlock" data-ci="${i}" data-bi="${bi}" aria-label="${escapeHtml(t('fe.delete'))}">×</button></span>`).join('')}
            <select data-ci="${i}" data-cp="addBlock"><option value="">${escapeHtml(t('sle.addBlock'))}</option>${allTypes}</select></div></div>`;
        case 'from': case 'to': return num(p, 0.1);
        default: return num(p);
      }
    }).join('');
    const typeOpts = STAGE_CHECKS.map((ty) => `<option value="${ty}" ${ty === c.type ? 'selected' : ''}>${escapeHtml(t('sle.check.' + ty))}</option>`).join('');
    return `<div class="le-check-row">
      <select class="le-stars" data-ci="${i}" data-cp="__stars" title="${escapeHtml(t('le.starsLevel'))}">${[1, 2, 3].map((n) => `<option value="${n}" ${n === x.stars ? 'selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select>
      <select class="le-type" data-ci="${i}" data-cp="__type">${typeOpts}</select>
      <div class="le-params">${params}</div>
      <button class="btn btn-icon btn-ghost btn-sm" data-act="delCheck" data-ci="${i}" title="${escapeHtml(t('fe.delete'))}" aria-label="${escapeHtml(t('fe.delete'))}">${icon('trash', 16)}</button>
      <div class="le-preview">${escapeHtml(stageCheckLabel(c, lang).replace(/\*\*/g, ''))}</div>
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
      <li class="${stOk ? 'ok' : 'bad'}">${icon(stOk ? 'check' : 'alert', 16)}<span>${escapeHtml(t('sle.r.starter', { stars: stars(r.starterStars) }))}${stOk ? '' : `<small>${escapeHtml(t('le.r.starterWarn'))}</small>`}</span></li>
    </ul>`;
  }

  // ------------------------------------------------------------ sự kiện
  onInput(e, isChange) {
    const el = e.target;
    const d = this.d;
    if (el.dataset.path) {
      const path = el.dataset.path;
      const v = el.value;
      if (path === 'level') d.level = Number(v) || 21;
      else if (path === 'order') d.order = Math.max(1, Number(v) || 1);
      else if (path === 'runTime') d.run.time = Math.max(1, Math.min(60, Number(v) || 5));
      else {
        const parts = path.split('.');
        if (parts[0] === 'hints') d.hints[Number(parts[1])][parts[2]] = v;
        else d[parts[0]][parts[1]] = v;
      }
      if (isChange) this.refreshProblems();
      return;
    }
    if (el.dataset.allowall !== undefined) {
      d.blocks = el.checked ? 'all' : ['@motion', '@looks', '@events', '@control'];
      this.render();
      return;
    }
    if (el.dataset.allowcat) {
      const set = new Set(Array.isArray(d.blocks) ? expandStageAllowed(d.blocks) : []);
      for (const ty of typesOfCategory(el.dataset.allowcat)) { if (el.checked) set.add(ty); else set.delete(ty); }
      d.blocks = compressAllowed(set);
      this.render();
      return;
    }
    if (el.dataset.allow) {
      const set = new Set(Array.isArray(d.blocks) ? expandStageAllowed(d.blocks) : []);
      if (el.checked) set.add(el.dataset.allow); else set.delete(el.dataset.allow);
      d.blocks = compressAllowed(set);
      if (isChange) this.render();
      return;
    }
    if (el.dataset.ii !== undefined && el.dataset.ip) {
      const x = d.run.inputs[Number(el.dataset.ii)];
      if (!x) return;
      const p = el.dataset.ip;
      if (p === 't' || p === 'dur') x[p] = Math.max(p === 'dur' ? 0.1 : 0, Number(el.value) || 0);
      else x[p] = el.value;
      if (isChange) this.refreshProblems();
      return;
    }
    if (el.dataset.ci !== undefined && el.dataset.cp) {
      const x = this.checks[Number(el.dataset.ci)];
      if (!x) return;
      const p = el.dataset.cp;
      const v = el.value;
      if (p === '__stars') x.stars = Number(v) || 1;
      else if (p === '__type') x.c = defaultCheck(v, this.spriteNames());
      else if (p === 'addBlock') {
        if (!v) return;
        x.c.blocks = [...new Set([...(x.c.blocks || []), v])];
      } else if (p === 'value') x.c.value = v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : v;
      else if (TEXT_PARAMS.has(p)) {
        if (v === '' && (p === 'sound' || p === 'text')) delete x.c[p]; else x.c[p] = v;
      } else if (v === '') delete x.c[p];
      else x.c[p] = Number(v);
      if (isChange) this.render();
    }
  }

  refreshProblems() {
    const box = this.root.querySelector('.sle-verify');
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
    const d = this.d;
    if (act === 'cancel') this.on.cancel();
    else if (act === 'save') {
      const r = this.result();
      if (!r.title.vi) { toast(t('le.err.title'), 'error'); return; }
      this.on.save(r);
    } else if (act === 'remove') this.on.remove(d.id);
    else if (act === 'code') this.on.editCode(this.result(), b.dataset.slot);
    else if (act === 'addKey') {
      const last = d.run.inputs.length ? d.run.inputs[d.run.inputs.length - 1].t : 0;
      d.run.inputs.push({ t: Math.round((last + 0.5) * 10) / 10, key: 'right', dur: 0.1 });
      this.render();
    } else if (act === 'addClick') {
      const last = d.run.inputs.length ? d.run.inputs[d.run.inputs.length - 1].t : 0;
      d.run.inputs.push({ t: Math.round((last + 0.5) * 10) / 10, click: this.spriteNames()[0] || '' });
      this.render();
    } else if (act === 'delInput') { d.run.inputs.splice(Number(b.dataset.ii), 1); this.render(); }
    else if (act === 'addCheck') { this.checks.push({ stars: 1, c: defaultCheck('said', this.spriteNames()) }); this.render(); }
    else if (act === 'delCheck') { this.checks.splice(Number(b.dataset.ci), 1); this.render(); }
    else if (act === 'delBlock') {
      const x = this.checks[Number(b.dataset.ci)];
      if (x && Array.isArray(x.c.blocks)) { x.c.blocks.splice(Number(b.dataset.bi), 1); this.render(); }
    } else if (act === 'test') {
      this.report = { running: true };
      this.render();
      try { this.report = await this.on.test(this.result()); } catch (err) { this.report = null; toast(String((err && err.message) || err), 'error'); }
      if (document.body.contains(this.root)) this.render();
    }
  }
}
