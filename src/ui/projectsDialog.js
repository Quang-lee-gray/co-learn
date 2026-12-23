// Hộp thoại "Dự án của em": danh sách dự án (hình thu nhỏ sân, chế độ, lần sửa cuối) với
// Mở, Đổi tên, Nhân bản, Xóa, Lưu ra file; nút Dự án mới và Mở file (.json).
import { t, getLang } from './i18n.js';
import { icon } from './icons.js';
import { escapeHtml, openModal, promptDialog, confirmDialog, toast } from './dialogs.js';
import { fieldThumb } from './fieldThumb.js';
import { getField } from '../data/registry.js';
import { listProjects, loadProject, renameProject, duplicateProject, deleteProject } from './projectStore.js';
import { downloadJson, safeFileName } from './project.js';

export function relativeTime(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return t('time.justNow');
  if (s < 3600) return t('time.minutes', { n: Math.floor(s / 60) });
  if (s < 86400) return t('time.hours', { n: Math.floor(s / 3600) });
  if (s < 86400 * 30) return t('time.days', { n: Math.floor(s / 86400) });
  try { return new Date(ts).toLocaleDateString(getLang() === 'vi' ? 'vi-VN' : 'en-US'); } catch (_) { return ''; }
}

// Kho dự án robot (mặc định). Studio sân khấu truyền kho riêng có cùng các hàm.
const ROBOT_STORE = {
  list: listProjects, load: loadProject, rename: renameProject, duplicate: duplicateProject, remove: deleteProject,
  card(m, lang) {
    let thumb = '', fname = '';
    try { const f = getField(m.fieldId); thumb = fieldThumb(f); fname = (f.name && (f.name[lang] || f.name.vi)) || ''; } catch (_) { thumb = ''; }
    return { thumb, info: `${icon(m.mode === 'python' ? 'python' : 'puzzle', 14)}${escapeHtml(fname)}` };
  },
};

// Level 3 (Python thuần): cùng kho dự án, thẻ hiện biểu tượng Python thay cho hình sân robot
export const PY_STORE = {
  ...ROBOT_STORE,
  card() { return { thumb: `<div class="pl-proj-thumb">${icon('python', 44)}</div>`, info: `${icon('python', 14)}Python` }; },
};

// on: { open(id), create(), importFile(), changed() }; store: kho dự án (mặc định: dự án robot); title: tiêu đề hộp thoại
export function openProjectsDialog({ pid, currentId, store = ROBOT_STORE, title }, on) {
  let root = null;
  let closeFn = null;
  const lang = getLang();
  const render = async () => {
    const list = await store.list(pid);
    const body = root.querySelector('.proj-list');
    if (!list.length) {
      body.innerHTML = `<p class="proj-empty">${icon('folder', 28)}<span>${escapeHtml(t('proj.empty'))}</span></p>`;
      return;
    }
    body.innerHTML = list.map((m) => {
      const { thumb, info } = store.card(m, lang);
      return `<div class="proj-card ${m.id === currentId ? 'current' : ''}" data-id="${escapeHtml(m.id)}">
        <button class="proj-open" data-act="open" title="${escapeHtml(t('proj.open'))}">
          <span class="proj-thumb">${thumb}</span>
          <span class="proj-info"><b>${escapeHtml(m.name)}</b>
            <small>${info}</small>
            <small>${escapeHtml(m.id === currentId ? t('proj.current') : t('proj.updated', { when: relativeTime(m.updatedAt || Date.now()) }))}</small></span>
        </button>
        <div class="proj-tools">
          <button class="btn btn-icon btn-ghost btn-sm" data-act="rename" title="${escapeHtml(t('proj.rename'))}" aria-label="${escapeHtml(t('proj.rename'))}">${icon('edit', 17)}</button>
          <button class="btn btn-icon btn-ghost btn-sm" data-act="duplicate" title="${escapeHtml(t('proj.duplicate'))}" aria-label="${escapeHtml(t('proj.duplicate'))}">${icon('copy', 17)}</button>
          <button class="btn btn-icon btn-ghost btn-sm" data-act="export" title="${escapeHtml(t('proj.export'))}" aria-label="${escapeHtml(t('proj.export'))}">${icon('download', 17)}</button>
          <button class="btn btn-icon btn-ghost btn-sm proj-del" data-act="delete" title="${escapeHtml(t('proj.delete'))}" aria-label="${escapeHtml(t('proj.delete'))}">${icon('trash', 17)}</button>
        </div>
      </div>`;
    }).join('');
  };

  const html = `<div class="proj-head">
      <button class="btn btn-primary" data-act="new">${icon('plus', 18)}<span>${escapeHtml(t('proj.new'))}</span></button>
      <button class="btn btn-toggle" data-act="import">${icon('upload', 18)}<span>${escapeHtml(t('proj.import'))}</span></button>
    </div>
    <div class="proj-list"></div>`;

  const promise = openModal({
    title: title || t('proj.title'), cls: 'modal-wide proj-modal', html, buttons: [],
    onOpen: (back, close) => {
      root = back;
      closeFn = close;
      render();
      back.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-act]');
        if (!b || !back.contains(b)) return;
        const act = b.dataset.act;
        const card = b.closest('.proj-card');
        const id = card && card.dataset.id;
        if (act === 'new') { close(false); on.create(); return; }
        if (act === 'import') { close(false); on.importFile(); return; }
        if (!id) return;
        if (act === 'open') { close(false); on.open(id); return; }
        const p = await store.load(pid, id);
        if (!p) return;
        if (act === 'rename') {
          const name = await promptDialog(t('proj.renameTitle'), p.name);
          if (name && name.trim()) { await store.rename(pid, id, name.trim().slice(0, 80)); toast(t('toast.renamed'), 'success'); on.changed(id); }
        } else if (act === 'duplicate') {
          await store.duplicate(pid, id, t('proj.copyName', { name: p.name }).slice(0, 80));
          toast(t('toast.duplicated'), 'success');
          on.changed();
        } else if (act === 'export') {
          const file = safeFileName(p.name);
          downloadJson(p, file);
          toast(t('toast.exported', { file }), 'success');
        } else if (act === 'delete') {
          const ok = await confirmDialog(t('proj.deleteTitle'), t('proj.deleteBody', { name: p.name }));
          if (ok) { await store.remove(pid, id); toast(t('toast.deleted'), 'success'); on.changed(id, true); }
        }
        if (root && document.body.contains(root)) render();
      });
    },
  });
  return { promise, close: () => closeFn && closeFn(false) };
}
