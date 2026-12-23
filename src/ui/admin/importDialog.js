// Tạo nhiều tài khoản học sinh từ file Excel (.xlsx) hoặc CSV: chọn lớp + level, tải file mẫu, chọn file,
// xem trước và kiểm tra từng dòng, rồi tạo tất cả trong một lần (có dòng lỗi thì máy chủ không tạo dòng nào).
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, openModal, toast } from '../dialogs.js';
import { apiPost, apiErrorText } from '../api.js';
import { levelLabel, BULK_MAX, LEVELS } from '../../accounts/rules.js';
import { readXlsx, parseCsv, decodeText, writeXlsx, toCsv } from '../../accounts/sheet.js';
import { rowsToAccounts, checkAccounts, TEMPLATE_HEADER } from '../../accounts/importRows.js';
import { downloadBytes, XLSX_TYPE, classOptions } from './common.js';

const FIELD_LABEL = { displayName: 'adm.col.name', username: 'adm.col.username', password: 'adm.col.password', className: 'adm.col.class', classId: 'adm.col.class', level: 'adm.col.level' };

function errText(e) {
  const k = 'api.err.' + e.code;
  const msg = t(k) === k ? e.code : t(k);
  return `${t(FIELD_LABEL[e.field] || 'adm.col.name')}: ${msg}`;
}

export async function readSheetFile(file) {
  const name = file.name.toLowerCase();
  const buf = new Uint8Array(await file.arrayBuffer());
  if (name.endsWith('.xls') && !(buf[0] === 0x50 && buf[1] === 0x4b)) throw new Error('xls');
  if (buf[0] === 0x50 && buf[1] === 0x4b) return readXlsx(buf); // file nén ZIP = .xlsx
  return parseCsv(decodeText(buf));
}

export function downloadTemplate(kind) {
  const rows = [TEMPLATE_HEADER];
  if (kind === 'csv') downloadBytes(new TextEncoder().encode(toCsv(rows)), `${t('adm.templateFile')}.csv`, 'text/csv;charset=utf-8');
  else downloadBytes(writeXlsx(rows, { sheetName: t('adm.sheetStudents'), widths: [28, 18, 14, 18, 14, 24] }), `${t('adm.templateFile')}.xlsx`, XLSX_TYPE);
}

export function openImportDialog({ classes, actor, defaultClassId = null }) {
  const isAdmin = actor.role === 'admin';
  let items = [];
  let checked = [];
  let fileName = '';
  let root, closeFn;
  const firstClass = defaultClassId || (classes.length ? classes[0].id : null);

  const opts = () => {
    const c = root.querySelector('[name="classId"]').value;
    const l = root.querySelector('[name="level"]').value;
    return { classes, defaultClassId: c ? Number(c) : null, defaultLevel: l ? Number(l) : null, requireClass: !isAdmin };
  };

  const recheck = (serverErrors = null) => {
    checked = checkAccounts(items, opts());
    if (serverErrors) for (const e of serverErrors) if (checked[e.index]) checked[e.index].errors.push({ field: e.field, code: e.code });
    renderPreview();
  };

  const renderPreview = () => {
    const host = root.querySelector('.imp-preview');
    const go = root.querySelector('[data-act="create"]');
    if (!items.length) {
      host.innerHTML = fileName ? `<p class="fe-warn">${icon('alert', 15)}${escapeHtml(t('adm.imp.empty'))}</p>` : '';
      go.disabled = true;
      go.querySelector('span').textContent = t('adm.imp.create', { n: 0 });
      return;
    }
    const bad = checked.filter((x) => x.errors.length).length;
    const tooMany = items.length > BULK_MAX;
    host.innerHTML = `<p class="imp-summary ${bad || tooMany ? 'bad' : 'good'}">${icon(bad || tooMany ? 'alert' : 'check', 16)}<span>${escapeHtml(tooMany ? t('api.err.bulkTooMany', { n: BULK_MAX }) : bad ? t('adm.imp.someBad', { n: items.length, bad }) : t('adm.imp.allGood', { n: items.length, file: fileName }))}</span></p>
      <div class="adm-table-wrap small"><table class="adm-table imp-table"><thead><tr><th>#</th><th>${escapeHtml(t('adm.col.name'))}</th><th>${escapeHtml(t('adm.col.username'))}</th><th>${escapeHtml(t('adm.col.password'))}</th><th>${escapeHtml(t('adm.col.class'))}</th><th>${escapeHtml(t('adm.col.level'))}</th><th>${escapeHtml(t('adm.imp.check'))}</th></tr></thead>
      <tbody>${checked.map((r) => `<tr class="${r.errors.length ? 'bad' : ''}"><td class="c-muted">${r.line}</td><td>${escapeHtml(r.displayName || '—')}</td>
        <td>${r.username ? `<code>${escapeHtml(r.username)}</code>` : `<span class="c-muted">${escapeHtml(t('adm.imp.auto'))}</span>`}</td>
        <td>${r.password ? '••••••' : `<span class="c-muted">${escapeHtml(t('adm.imp.auto'))}</span>`}</td>
        <td>${escapeHtml(r.resolvedClass || r.className || '—')}</td>
        <td>${r.resolvedLevel ? escapeHtml(`L${r.resolvedLevel}`) : '—'}</td>
        <td>${r.errors.length ? `<span class="imp-err">${r.errors.map((e) => escapeHtml(errText(e))).join('<br>')}</span>` : `<span class="imp-ok">${icon('check', 14)}</span>`}</td></tr>`).join('')}</tbody></table></div>`;
    go.disabled = !!bad || tooMany;
    go.querySelector('span').textContent = t('adm.imp.create', { n: items.length });
  };

  const loadFile = async (file) => {
    fileName = file.name;
    root.querySelector('.imp-file-name').textContent = file.name;
    try {
      const rows = await readSheetFile(file);
      items = rowsToAccounts(rows).items;
    } catch (e) {
      items = [];
      toast(e && e.message === 'xls' ? t('adm.imp.xls') : t('adm.imp.badFile'), 'error');
    }
    recheck();
  };

  const html = `<div class="imp">
    <div class="f-2">
      <label class="f-row"><span class="f-label">${escapeHtml(t('adm.imp.class'))}</span><select name="classId">${isAdmin ? `<option value="">${escapeHtml(t('adm.imp.classFromFile'))}</option>` : ''}${classOptions(classes, firstClass)}</select></label>
      <label class="f-row"><span class="f-label">${escapeHtml(t('adm.imp.level'))}</span><select name="level"><option value="">${escapeHtml(t('adm.imp.levelFromClass'))}</option>${LEVELS.map((n) => `<option value="${n}">${escapeHtml(levelLabel(n))}</option>`).join('')}</select></label>
    </div>
    <ol class="imp-steps">
      <li>${escapeHtml(t('adm.imp.step1'))} <button type="button" class="link-btn" data-act="tplXlsx">${icon('sheet', 15)}${escapeHtml(t('adm.imp.tplXlsx'))}</button> · <button type="button" class="link-btn" data-act="tplCsv">${escapeHtml(t('adm.imp.tplCsv'))}</button></li>
      <li>${escapeHtml(t('adm.imp.step2'))}</li>
      <li>${escapeHtml(t('adm.imp.step3'))}</li>
    </ol>
    <label class="imp-drop" tabindex="0">${icon('upload', 26)}<span><b>${escapeHtml(t('adm.imp.choose'))}</b><small class="imp-file-name">${escapeHtml(t('adm.imp.dropHint'))}</small></span>
      <input type="file" class="imp-file" accept=".xlsx,.csv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" hidden></label>
    <div class="imp-preview"></div>
    <div class="f-actions"><button type="button" class="btn btn-ghost" data-act="cancel">${escapeHtml(t('dialog.cancel'))}</button>
      <button type="button" class="btn btn-primary" data-act="create" disabled>${icon('userPlus', 18)}<span>${escapeHtml(t('adm.imp.create', { n: 0 }))}</span></button></div>
  </div>`;

  return openModal({
    title: t('adm.imp.title'),
    cls: 'modal-wide modal-form',
    html,
    buttons: [],
    onOpen: (back, close) => {
      root = back;
      closeFn = close;
      const input = back.querySelector('.imp-file');
      input.addEventListener('change', () => { if (input.files[0]) loadFile(input.files[0]); });
      const drop = back.querySelector('.imp-drop');
      drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
      drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
      drop.addEventListener('dragleave', () => drop.classList.remove('over'));
      drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) loadFile(f); });
      back.querySelectorAll('select').forEach((s) => s.addEventListener('change', () => { if (items.length) recheck(); }));
      back.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        if (b.dataset.act === 'cancel') closeFn(null);
        else if (b.dataset.act === 'tplXlsx') downloadTemplate('xlsx');
        else if (b.dataset.act === 'tplCsv') downloadTemplate('csv');
        else if (b.dataset.act === 'create') {
          b.disabled = true;
          try {
            const rows = checked.map((r) => ({ displayName: r.displayName, username: r.username, password: r.password, classId: r.classId, level: r.resolvedLevel, note: r.note }));
            const res = await apiPost('users/bulk', { rows });
            closeFn(res.created.map((c) => ({ user: c.user, password: c.password })));
          } catch (err) {
            if (err.code === 'bulkInvalid' && err.data && Array.isArray(err.data.rows)) {
              recheck(err.data.rows);
              toast(t('adm.imp.serverBad'), 'error');
            } else {
              toast(err.code === 'offline' ? t('acct.needOnline') : apiErrorText(err), 'error');
              b.disabled = false;
            }
          }
        }
      });
      renderPreview();
    },
  });
}
