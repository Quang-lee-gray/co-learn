// Trang Trợ giúp: tra cứu lệnh robot, khối lệnh, Python cơ bản, lỗi thường gặp, phím tắt — có tìm kiếm.
// Theo level: Level 1 (khối lệnh) không có phần Python; Level 2 (sân khấu) có trang hướng dẫn riêng.
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, toast } from '../dialogs.js';
import { highlightPython } from '../codeview.js';
import { ROBOT_DOCS, ROBOT_GROUPS } from '../../runtime/robotDocs.js';
import { BLOCK_DEFS, TOOLBOX_CATEGORIES } from '../blocks/definitions.js';
import { BLOCK_MSGS } from '../blocks/messages.js';
import { CATEGORY_COLORS } from '../blocks/theme.js';
import { BLOCK_PY, DYNAMIC_BLOCKS, START, PYTHON_BASICS, COMMON_ERRORS, SHORTCUTS } from './content.js';
import { STUDIO_HELP, STUDIO_SHORTCUTS } from './studioContent.js';
import { PYLAB_START, PYLAB_BASICS, PYLAB_ERRORS, PYLAB_SHORTCUTS } from './pylabContent.js';
import { TURTLE_API } from '../../pylab/turtle.js';

const pick = (v, lang) => (v && typeof v === 'object' ? (v[lang] || v.vi) : v);

function stripAccents(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

// **đậm**, `code`, xuống dòng
function rich(s) {
  return escapeHtml(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
}

function codeBlock(code, opts) {
  const lines = code.split('\n').map((l) => highlightPython(l) || ' ').join('\n');
  return `<div class="help-code"><pre>${lines}</pre><div class="help-code-actions">
    <button class="btn btn-ghost btn-xs-text" data-copy>${icon('copy', 15)}<span>${escapeHtml(t('code.copy'))}</span></button>
    ${opts.canInsert ? `<button class="btn btn-ghost btn-xs-text" data-insert>${icon('code', 15)}<span>${escapeHtml(t('help.insert'))}</span></button>` : ''}
  </div></div>`;
}

// Nhãn khối: thay %1, %2… bằng giá trị mặc định trong hộp công cụ
export function blockLabel(type, lang, toolboxEntry) {
  const def = BLOCK_DEFS.find((d) => d.type === type);
  const msgs = BLOCK_MSGS[lang] || BLOCK_MSGS.vi;
  if (!def) return escapeHtml(type);
  const resolve = (s) => String(s).replace(/%\{BKY_(\w+)\}/g, (m, k) => msgs[k] || '');
  const render = (msg, args = []) => resolve(msg || '').split(/(%\d+)/).map((part) => {
    const m = /^%(\d+)$/.exec(part);
    if (!m) return escapeHtml(part);
    const a = args[parseInt(m[1], 10) - 1];
    if (!a || a.type === 'field_image' || a.type === 'input_statement') return '';
    if (a.type === 'field_dropdown') {
      const want = toolboxEntry && toolboxEntry.fields && toolboxEntry.fields[a.name];
      const opt = a.options.find((o) => o[1] === want) || a.options[0];
      return `<span class="hb-in hb-dd">${escapeHtml(resolve(opt[0]))} ▾</span>`;
    }
    if (a.type === 'field_variable') return `<span class="hb-in hb-dd">${escapeHtml(resolve(a.variable))} ▾</span>`;
    const inp = toolboxEntry && toolboxEntry.inputs && toolboxEntry.inputs[a.name];
    const sh = inp && inp.shadow && inp.shadow.fields;
    const v = sh ? (sh.NUM !== undefined ? sh.NUM : sh.TEXT) : '';
    return `<span class="hb-in">${escapeHtml(String(v).replace('%{BKY_RB_SAY_DEFAULT}', lang === 'vi' ? 'Xin chào!' : 'Hello!').replace('%{BKY_RB_JOIN_A}', lang === 'vi' ? 'Điểm: ' : 'Score: ')) || '&nbsp;'}</span>`;
  }).join('').replace(/\s+/g, ' ').trim();
  let html = render(def.message0, def.args0);
  if (def.message2) html += ` <span class="hb-sub">… ${render(def.message2, def.args2)} …</span>`;
  return html;
}

const keysTable = (rows, lang) => `<table class="help-keys">${rows.map(([k, v]) => `<tr><td><kbd>${escapeHtml(pick(k, lang))}</kbd></td><td>${escapeHtml(pick(v, lang))}</td></tr>`).join('')}</table>`;

// Level 2 – Scratch: hướng dẫn sân khấu + phím tắt
function studioSections(lang) {
  return [
    { id: 'start', title: t('help.tabStart'), icon: 'flag', items: STUDIO_HELP.map((e) => ({ id: e.id, title: pick(e.title, lang), html: `<p>${rich(pick(e.desc, lang))}</p>` })) },
    { id: 'keys', title: t('help.tabKeys'), icon: 'cursor', items: [{ id: 'keys-all', title: t('help.tabKeys'), html: keysTable(STUDIO_SHORTCUTS, lang) }] },
  ];
}

// Level 3 – Python thuần: cách làm bài, Python cơ bản, rùa vẽ, lỗi thường gặp, phím tắt (không có robot / khối lệnh)
function pylabSections(lang) {
  const codeItem = (e) => ({ id: e.id, title: pick(e.title, lang), html: `<p>${rich(pick(e.desc, lang))}</p>`, code: e.code ? pick(e.code, lang) : null });
  const compare = (e) => `<div class="help-compare"><div class="help-wrong"><span>${escapeHtml(t('help.wrong'))}</span><pre>${e.wrong.split('\n').map((l) => highlightPython(l) || ' ').join('\n')}</pre></div>`
    + `<div class="help-right"><span>${escapeHtml(t('help.right'))}</span><pre>${e.right.split('\n').map((l) => highlightPython(l) || ' ').join('\n')}</pre></div></div>`;
  return [
    { id: 'start', title: t('help.tabStart'), icon: 'flag', items: PYLAB_START.map(codeItem) },
    { id: 'python', title: t('help.tabPython'), icon: 'python', items: PYLAB_BASICS.map(codeItem) },
    { id: 'turtle', title: t('help.tabTurtle'), icon: 'pen', items: TURTLE_API.map((d) => ({ id: 'turtle-' + d.name, title: 'turtle.' + d.sig, mono: true, html: `<p>${rich(d[lang] || d.vi)}</p>`, code: d.example })) },
    { id: 'errors', title: t('help.tabErrors'), icon: 'alert', items: PYLAB_ERRORS.map((e) => ({ id: e.id, title: pick(e.title, lang), html: `<p>${rich(pick(e.desc, lang))}</p>${compare(e)}` })) },
    { id: 'keys', title: t('help.tabKeys'), icon: 'cursor', items: [{ id: 'keys-all', title: t('help.tabKeys'), html: keysTable(PYLAB_SHORTCUTS, lang) }] },
  ];
}

function buildSections(lang, opts) {
  if (opts.track === 'scratch') return studioSections(lang);
  if (opts.track === 'python') return pylabSections(lang);
  const blocksOnly = opts.track === 'robotics';
  const S = [];
  // nội dung "Bắt đầu" theo level: Level 1 chỉ nói về khối lệnh, Level 3 nói về Python
  const startDesc = (e) => (opts.track === 'python' && e.descPy) || (blocksOnly && e.descBlocks) || e.desc;
  S.push({ id: 'start', title: t('help.tabStart'), icon: 'flag', items: START.filter((e) => !blocksOnly || e.id !== 'start-python').map((e) => ({ id: e.id, title: pick(e.title, lang), html: `<p>${rich(pick(startDesc(e), lang))}</p>`, code: pick(e.code, lang) })) });
  // Level 1 (chỉ khối lệnh): không có mục "Lệnh robot" (tên lệnh Python), khối không kèm code Python
  if (!blocksOnly) S.push({
    id: 'robot', title: t('help.tabRobot'), icon: 'robot',
    items: ROBOT_GROUPS.flatMap((g) => ROBOT_DOCS.filter((d) => d.group === g.id).map((d) => {
      const blockMsg = BLOCK_DEFS.find((b) => b.type === d.block);
      const cat = TOOLBOX_CATEGORIES.find((c) => (c.blocks || []).some((b) => b.type === d.block));
      return {
        id: 'robot-' + d.name, group: g[lang], title: d.sig, mono: true,
        html: `<p>${rich(d[lang])}</p>${blockMsg ? `<p class="help-block-ref">${escapeHtml(t('help.blockRef'))} <span class="hb" style="--hb:${CATEGORY_COLORS[cat ? cat.id : 'motion']}">${blockLabel(d.block, lang, cat && cat.blocks.find((b) => b.type === d.block))}</span></p>` : ''}`,
        code: d.example,
      };
    })),
  });
  const blockItems = [];
  for (const cat of TOOLBOX_CATEGORIES) {
    const STYLE_KEY = { motion_category: 'motion', gripper_category: 'gripper', looks_category: 'looks', sensors_category: 'sensors', pen_category: 'pen', events_category: 'events', control_category: 'control', operator_category: 'operators', variable_category: 'variables', procedure_category: 'functions', comment_category: 'comments' };
    const color = CATEGORY_COLORS[cat.id] || CATEGORY_COLORS[STYLE_KEY[cat.style]] || '#888';
    const catName = (BLOCK_MSGS[lang] || BLOCK_MSGS.vi)[cat.name.replace(/%\{BKY_(\w+)\}/, '$1')] || cat.id;
    if (cat.custom) {
      for (const [i, b] of (DYNAMIC_BLOCKS[cat.id] || []).entries()) {
        blockItems.push({ id: `block-${cat.id}-${i}`, group: catName, title: pick(b.label, lang), blockHtml: `<span class="hb" style="--hb:${color}">${escapeHtml(pick(b.label, lang))}</span>`, html: `<p>${rich(pick(b.desc, lang))}</p>`, code: blocksOnly ? null : pick(b.code, lang) });
      }
      continue;
    }
    for (const b of cat.blocks) {
      const msgs = BLOCK_MSGS[lang] || BLOCK_MSGS.vi;
      const def = BLOCK_DEFS.find((d) => d.type === b.type);
      const tipKey = def && String(def.tooltip || '').replace(/%\{BKY_(\w+)\}/, '$1');
      const tip = (tipKey && msgs[tipKey]) || '';
      const label = def ? blockLabel(b.type, lang, b) : escapeHtml(b.type === 'math_number' ? '0' : '" "');
      blockItems.push({
        id: 'block-' + b.type, group: catName, title: label.replace(/<[^>]+>/g, ''),
        blockHtml: `<span class="hb" style="--hb:${color}">${label}</span>`,
        html: tip ? `<p>${rich(tip)}</p>` : '', code: blocksOnly ? null : pick(BLOCK_PY[b.type], lang), codeLabel: blocksOnly ? null : t('help.pythonEq'),
      });
    }
  }
  S.push({ id: 'blocks', title: t('help.tabBlocks'), icon: 'puzzle', items: blockItems });
  if (!blocksOnly) S.push({ id: 'python', title: t('help.tabPython'), icon: 'python', items: PYTHON_BASICS.map((e) => ({ id: e.id, title: pick(e.title, lang), html: `<p>${rich(pick(e.desc, lang))}</p>`, code: pick(e.code, lang) })) });
  if (!blocksOnly) S.push({
    id: 'errors', title: t('help.tabErrors'), icon: 'alert',
    items: COMMON_ERRORS.map((e) => ({
      id: e.id, title: pick(e.title, lang),
      html: `<p>${rich(pick(e.desc, lang))}</p><div class="help-compare"><div class="help-wrong"><span>${escapeHtml(t('help.wrong'))}</span><pre>${e.wrong.split('\n').map((l) => highlightPython(l) || ' ').join('\n')}</pre></div><div class="help-right"><span>${escapeHtml(t('help.right'))}</span><pre>${e.right.split('\n').map((l) => highlightPython(l) || ' ').join('\n')}</pre></div></div>`,
    })),
  });
  S.push({
    id: 'keys', title: t('help.tabKeys'), icon: 'cursor',
    items: [{ id: 'keys-all', title: t('help.tabKeys'), html: `<table class="help-keys">${SHORTCUTS.filter(([, v]) => !blocksOnly || !/Python/.test(pick(v, 'vi'))).map(([k, v]) => `<tr><td><kbd>${escapeHtml(pick(k, lang))}</kbd></td><td>${escapeHtml(pick(v, lang))}</td></tr>`).join('')}</table>` }],
  });
  void opts;
  return S;
}

export function openHelp({ lang, canInsert, onInsert, tab, onTour, track }) {
  const sections = buildSections(lang, { track });
  const back = document.createElement('div');
  back.className = 'help-backdrop';
  back.innerHTML = `
    <div class="help" role="dialog" aria-modal="true" aria-labelledby="help-title">
      <div class="help-head">
        <h2 id="help-title">${icon('help', 22)}<span>${escapeHtml(t('help.title'))}</span></h2>
        <label class="help-search">${icon('zoomIn', 17)}<input type="search" placeholder="${escapeHtml(t('help.search'))}" aria-label="${escapeHtml(t('help.search'))}" spellcheck="false"></label>
        <button class="btn btn-icon btn-ghost help-x" aria-label="${escapeHtml(t('help.close'))}">${icon('close')}</button>
      </div>
      <nav class="help-nav" role="tablist">${sections.map((s) => `<button role="tab" data-tab="${s.id}">${icon(s.icon, 17)}<span>${escapeHtml(s.title)}</span></button>`).join('')}</nav>
      <div class="help-body" tabindex="0"></div>
    </div>`;
  const body = back.querySelector('.help-body');
  const search = back.querySelector('input');
  let current = tab && sections.some((s) => s.id === tab) ? tab : 'start';

  const renderItems = (items, showGroups) => {
    let html = '';
    let lastGroup = null;
    for (const it of items) {
      if (showGroups && it.group && it.group !== lastGroup) { html += `<h3 class="help-group">${escapeHtml(it.group)}</h3>`; lastGroup = it.group; }
      html += `<article class="help-item" data-id="${escapeHtml(it.id)}">
        ${it.blockHtml ? `<div class="help-item-block">${it.blockHtml}</div>` : `<h4 class="${it.mono ? 'mono' : ''}">${escapeHtml(it.title)}</h4>`}
        ${it.html || ''}
        ${it.code ? `${it.codeLabel ? `<div class="help-code-label">${escapeHtml(it.codeLabel)}</div>` : ''}${codeBlock(it.code, { canInsert })}` : ''}
      </article>`;
    }
    return html || `<p class="help-empty">${escapeHtml(t('help.noResult'))}</p>`;
  };

  const render = () => {
    const q = stripAccents(search.value.trim());
    back.querySelectorAll('.help-nav button').forEach((b) => b.setAttribute('aria-selected', String(!q && b.dataset.tab === current)));
    if (q) {
      const words = q.split(/\s+/);
      const hits = [];
      for (const s of sections) {
        const items = s.items.filter((it) => {
          const hay = stripAccents([it.title, it.group, (it.html || '').replace(/<[^>]+>/g, ' '), it.code].join(' '));
          return words.every((w) => hay.includes(w));
        });
        if (items.length) hits.push(`<h3 class="help-section-hit">${escapeHtml(s.title)}</h3>` + renderItems(items, false));
      }
      body.innerHTML = hits.join('') || `<p class="help-empty">${escapeHtml(t('help.noResult'))}</p>`;
    } else {
      const s = sections.find((x) => x.id === current);
      const tourBtn = s.id === 'start' && onTour ? `<button class="btn btn-toggle btn-sm help-tour" data-tour>${icon('play', 16)}<span>${escapeHtml(t('tour.again'))}</span></button>` : '';
      body.innerHTML = `<h3 class="help-section-title">${escapeHtml(s.title)}</h3>${tourBtn}` + renderItems(s.items, true);
    }
    body.scrollTop = 0;
  };

  const close = () => {
    document.removeEventListener('keydown', onKey, true);
    back.remove();
    if (prevFocus && prevFocus.focus) prevFocus.focus();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (search.value) { search.value = ''; render(); } else close(); }
  };
  const prevFocus = document.activeElement;

  back.addEventListener('mousedown', (e) => { if (e.target === back) close(); });
  back.querySelector('.help-x').addEventListener('click', close);
  back.querySelector('.help-nav').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-tab]');
    if (!b) return;
    current = b.dataset.tab;
    search.value = '';
    render();
  });
  search.addEventListener('input', render);
  body.addEventListener('click', async (e) => {
    if (e.target.closest('[data-tour]') && onTour) { close(); onTour(); return; }
    const copyBtn = e.target.closest('[data-copy]');
    const insBtn = e.target.closest('[data-insert]');
    if (!copyBtn && !insBtn) return;
    const pre = (copyBtn || insBtn).closest('.help-code').querySelector('pre');
    const code = pre.textContent;
    if (copyBtn) {
      try { await navigator.clipboard.writeText(code); } catch (_) { /* trình duyệt không cho phép */ }
      toast(t('code.copied'), 'success');
    } else if (onInsert) {
      onInsert(code);
      close();
    }
  });
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(back);
  render();
  setTimeout(() => search.focus(), 30);
  return { close };
}
