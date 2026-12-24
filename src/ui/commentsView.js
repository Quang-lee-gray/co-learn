// Bình luận trong bài tập (bản 2.21.0-beta.16) — hiện NGAY BÊN DƯỚI đề bài (như Facebook / YouTube), cả 3 level.
// Ô viết bình luận luôn hiện sẵn ở trên; bên dưới là bình luận mới nhất trước (5 bình luận, nút "Xem thêm"). Mỗi bình luận:
// hình đại diện, tên, vai trò (thầy cô), danh hiệu đang đeo + đầy đủ huy hiệu của người viết ở level của bài, thời gian,
// nội dung (chữ thuần). Xoá bình luận của mình; thầy cô xoá được mọi bình luận. Xoá là xoá hẳn, và bình luận mới / bị xoá
// hiện ngay trên màn hình mọi người đang mở bài (luồng sự kiện GET /api/comments/live, tự nối lại khi mất mạng).
// Thẻ bài vẽ lại thường xuyên (sau mỗi lần chạy / chấm): dữ liệu + chữ đang gõ dở được nhớ theo từng bài nên không mất.
import { t, getLang } from './i18n.js';
import { escapeHtml, toast, confirmDialog } from './dialogs.js';
import { icon } from './icons.js';
import { apiGet, apiPost, apiDelete, api, apiErrorText } from './api.js';
import { avatarSvg } from './avatars.js';

const MAX = 500;
const SHOW = 5;
const REFRESH_MS = 20000;
const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';
const cache = new Map();   // mã bài -> { data, at, draft, showAll, loading, error }

// luồng sự kiện trực tiếp: một kết nối cho bài đang mở
let live = null;           // { lesson, es }
export function closeLive() { if (live) { live.es.close(); live = null; } }
function openLive(lesson, onMsg, onReconnect) {
  if (live && live.lesson === lesson) { live.onMsg = onMsg; live.onReconnect = onReconnect; return; }
  closeLive();
  if (typeof EventSource !== 'function') return;
  const es = new EventSource('api/comments/live?lesson=' + encodeURIComponent(lesson));
  const me = live = { lesson, es, onMsg, onReconnect, opened: false };
  es.addEventListener('comments', (e) => { let m = null; try { m = JSON.parse(e.data); } catch (_) { return; } me.onMsg(m); });
  // nối lại sau khi rớt mạng: tải lại để không sót bình luận trong lúc mất kết nối
  es.addEventListener('open', () => { if (me.opened) me.onReconnect(); me.opened = true; });
}

function ago(ms) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return t('cm.justNow');
  if (s < 3600) return t('cm.minutes', { n: Math.floor(s / 60) });
  if (s < 86400) return t('cm.hours', { n: Math.floor(s / 3600) });
  if (s < 86400 * 30) return t('cm.days', { n: Math.floor(s / 86400) });
  return new Date(ms).toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'vi-VN');
}

// danh hiệu + huy hiệu của người viết ở level của bài
function badgesHtml(author, defs, track, lang) {
  const have = defs.filter((b) => (author.badges || []).includes(b.id));
  if (!have.length) return '';
  const order = new Map((author.badges || []).map((id, i) => [id, i]));   // mới đạt trước
  have.sort((a, b) => order.get(a.id) - order.get(b.id));
  const wornId = (author.titles && author.titles[track]) || author.title;
  const worn = have.find((b) => b.id === wornId) || have[0];
  const medals = have.map((b) => `<span class="title-medal cm-medal ${b.id === worn.id ? 'on' : ''}" style="--bc:${escapeHtml(b.color || '#868E96')}" title="${escapeHtml(pick(b.name, lang))}">${icon(b.icon, 12)}</span>`).join('');
  return `<div class="cm-badges"><span class="title-ribbon cm-ribbon" style="--bc:${escapeHtml(worn.color || '#868E96')}"><span class="title-ribbon-medal">${icon(worn.icon, 12)}</span><span class="title-ribbon-text">${escapeHtml(pick(worn.name, lang))}</span></span><span class="cm-medals">${medals}</span></div>`;
}

function itemHtml(c, data, opts, lang, st = {}) {
  const me = typeof opts.me === 'function' ? opts.me() : opts.me;
  const a = c.mine && me ? { ...c.author, ...me } : c.author;
  const role = a.role !== 'student' ? `<span class="cm-role">${escapeHtml(t(a.role === 'admin' ? 'role.admin' : 'role.teacher'))}</span>` : '';
  const canDel = (c.mine || data.canModerate) && !c.hidden;
  const editing = c.mine && st.editing === c.id;
  return `<article class="cm-item ${c.mine ? 'mine' : ''} ${c.hidden ? 'is-hidden' : ''}" data-id="${c.id}">
    <span class="cm-avatar">${avatarSvg(a.avatar, 36)}</span>
    <div class="cm-main">
      <div class="cm-head"><b class="cm-name">${escapeHtml(a.name)}</b>${role}<span class="cm-time" title="${escapeHtml(new Date(c.at).toLocaleString())}">${escapeHtml(ago(c.at))}</span>${c.editedAt ? `<span class="cm-edited" title="${escapeHtml(new Date(c.editedAt).toLocaleString())}">· ${escapeHtml(t('cm.edited'))}</span>` : ''}
        ${c.hidden ? `<span class="cm-hidden-tag">${escapeHtml(t('cm.hidden'))}</span>` : ''}
        ${c.mine && !c.hidden && !editing ? `<button type="button" class="btn btn-icon btn-ghost btn-sm cm-edit" data-edit="${c.id}" title="${escapeHtml(t('cm.edit'))}" aria-label="${escapeHtml(t('cm.edit'))}">${icon('edit', 14)}</button>` : ''}
        ${canDel ? `<button type="button" class="btn btn-icon btn-ghost btn-sm cm-del" data-del="${c.id}" title="${escapeHtml(t('cm.delete'))}" aria-label="${escapeHtml(t('cm.delete'))}">${icon('trash', 14)}</button>` : ''}</div>
      ${badgesHtml(a, opts.badgeDefs || [], opts.track, lang)}
      ${editing ? `<form class="cm-editform" data-edit-form="${c.id}">
        <textarea data-ta="edit" maxlength="${MAX}" rows="2" aria-label="${escapeHtml(t('cm.edit'))}">${escapeHtml(st.editDraft)}</textarea>
        <div class="cmx-row"><span class="cm-count">${[...st.editDraft].length}/${MAX}</span><small>${escapeHtml(t('cm.editHint'))}</small>
          <button type="button" class="btn btn-ghost btn-sm" data-edit-cancel>${escapeHtml(t('cm.cancel'))}</button>
          <button type="submit" class="btn btn-primary btn-sm" ${st.editDraft.trim() ? '' : 'disabled'}>${escapeHtml(t('cm.save'))}</button></div>
      </form>` : `<p class="cm-body">${escapeHtml(c.body)}</p>`}
      ${!editing && c.masked ? `<p class="cm-masked">${icon('shield', 13)}<span>${escapeHtml(t('cm.masked'))}</span></p>` : ''}
    </div>
  </article>`;
}

// Gắn khung bình luận vào host (một phần tử [data-comments-host="<mã bài>"] trong thẻ bài).
// opts: { lesson, track, badgeDefs, me: { avatar, badges, titles, title } }
export function mountComments(host, opts) {
  const lang = getLang();
  const id = opts.lesson.id;
  const st = cache.get(id) || { data: null, at: 0, draft: '', showAll: false };
  cache.set(id, st);
  host.dataset.mounted = '1';
  host.classList.add('cmx');

  // vẽ lại khung đang hiện của bài này (thẻ bài có thể đã được vẽ lại), giữ con trỏ trong ô đang gõ
  const repaint = () => {
    const v = st.view;
    if (!v || !v.host.isConnected) return;
    const a = document.activeElement;
    const focused = v.host.contains(a) && a.tagName === 'TEXTAREA';
    const which = focused ? a.dataset.ta : null;
    const sel = focused ? [a.selectionStart, a.selectionEnd] : null;
    v.render();
    if (focused) { const ta = v.host.querySelector(`textarea[data-ta="${which}"]`); if (ta) { ta.focus(); ta.setSelectionRange(sel[0], sel[1]); } }
  };

  const render = () => {
    const d = st.data;
    const all = d ? d.comments.slice().reverse() : [];      // mới nhất trước
    const shown = st.showAll ? all : all.slice(0, SHOW);
    const count = d ? d.comments.filter((c) => !c.hidden).length : 0;
    host.innerHTML = `
      <h4 class="cmx-h">${icon('bubble', 17)}<span>${escapeHtml(t('cm.button'))}</span>${d ? `<span class="cmx-n">${count}</span>` : ''}</h4>
      <form class="cmx-compose">
        <span class="cm-avatar">${avatarSvg(((typeof opts.me === 'function' ? opts.me() : opts.me) || {}).avatar || 0, 36)}</span>
        <div class="cmx-field">
          <textarea data-ta="compose" maxlength="${MAX}" rows="1" placeholder="${escapeHtml(t('cm.placeholder'))}" aria-label="${escapeHtml(t('cm.placeholder'))}">${escapeHtml(st.draft)}</textarea>
          <div class="cmx-row"><span class="cm-count">${[...st.draft].length}/${MAX}</span><small>${escapeHtml(t('cm.rules'))}</small>
            <button class="btn btn-primary btn-sm" type="submit" ${st.draft.trim() ? '' : 'disabled'}>${icon('bubble', 15)}<span>${escapeHtml(t('cm.send'))}</span></button></div>
        </div>
      </form>
      <div class="cmx-list" aria-live="polite">
        ${st.error ? `<p class="cm-empty">${icon('cloudOff', 22)}<span>${escapeHtml(st.error)}</span></p>`
          : !d ? `<p class="cm-empty">${escapeHtml(t('cm.loading'))}</p>`
          : !all.length ? `<p class="cm-empty">${escapeHtml(t('cm.empty'))}</p>`
          : shown.map((c) => itemHtml(c, d, opts, lang, st)).join('')}
        ${all.length > SHOW ? `<button type="button" class="cmx-more" data-more>${escapeHtml(st.showAll ? t('cm.less') : t('cm.more', { n: all.length - SHOW }))}</button>` : ''}
      </div>`;
    const ta = host.querySelector('textarea[data-ta="compose"]');
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; };
    grow();
    ta.addEventListener('input', () => {
      st.draft = ta.value;
      host.querySelector('.cm-count').textContent = `${[...ta.value].length}/${MAX}`;
      host.querySelector('.cmx-compose button[type="submit"]').disabled = !ta.value.trim();
      grow();
    });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); host.querySelector('.cmx-compose').requestSubmit(); } });
    // ô sửa bình luận
    const et = host.querySelector('textarea[data-ta="edit"]');
    if (et) {
      const eg = () => { et.style.height = 'auto'; et.style.height = Math.min(200, et.scrollHeight) + 'px'; };
      eg();
      et.addEventListener('input', () => {
        st.editDraft = et.value;
        const f = et.closest('form');
        f.querySelector('.cm-count').textContent = `${[...et.value].length}/${MAX}`;
        f.querySelector('button[type="submit"]').disabled = !et.value.trim();
        eg();
      });
      et.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); et.closest('form').requestSubmit(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); st.editing = null; render(); }
      });
    }
  };

  const load = async () => {
    if (st.loading) { st.again = true; return; }
    st.loading = true;
    st.again = false;
    try {
      st.data = await apiGet(`comments?lesson=${encodeURIComponent(id)}`);
      st.at = Date.now();
      st.error = null;
    } catch (e) {
      st.error = e && e.offline ? t('cm.offline') : apiErrorText(e);
    } finally {
      st.loading = false;
    }
    repaint();
    if (st.again) load();
  };

  host.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ef = e.target.closest('[data-edit-form]');
    if (ef) {
      const cid = Number(ef.dataset.editForm);
      const body = st.editDraft.trim();
      if (!body || st.sending) return;
      st.sending = true;
      ef.querySelector('button[type="submit"]').disabled = true;
      try {
        const res = await api('PATCH', `comments/${cid}`, { body });
        if (res && res.masked) toast(t('cm.maskedToast'), 'info');
        st.editing = null;
        await load();
      } catch (err) {
        toast(err && err.code === 'commentTooFast' ? t('cm.tooFast') : apiErrorText(err), 'error');
        const b = ef.querySelector('button[type="submit"]'); if (b) b.disabled = false;
      } finally { st.sending = false; }
      return;
    }
    const btn = host.querySelector('.cmx-compose button[type="submit"]');
    const body = st.draft.trim();
    if (!body || st.sending) return;
    st.sending = true;
    btn.disabled = true;
    try {
      const res = await apiPost('comments', { lesson: id, body });
      if (res && res.masked) toast(t('cm.maskedToast'), 'info');
      st.draft = '';
      st.showAll = false;
      await load();
    } catch (err) {
      toast(err && err.code === 'commentTooFast' ? t('cm.tooFast') : apiErrorText(err), 'error');
      btn.disabled = false;
    } finally { st.sending = false; }
  });
  host.addEventListener('click', async (e) => {
    if (e.target.closest('[data-more]')) { st.showAll = !st.showAll; render(); return; }
    if (e.target.closest('[data-edit-cancel]')) { st.editing = null; render(); return; }
    const eb = e.target.closest('[data-edit]');
    if (eb && st.data) {
      const c = st.data.comments.find((x) => x.id === Number(eb.dataset.edit));
      if (!c) return;
      st.editing = c.id;
      st.editDraft = c.mineBody || c.body;
      render();
      const et = host.querySelector('textarea[data-ta="edit"]');
      if (et) { et.focus(); et.setSelectionRange(et.value.length, et.value.length); }
      return;
    }
    const b = e.target.closest('[data-del]');
    if (!b || !st.data) return;
    const c = st.data.comments.find((x) => x.id === Number(b.dataset.del));
    if (!c) return;
    if (!(await confirmDialog(t('cm.delete'), t(c.mine ? 'cm.deleteBody' : 'cm.deleteOtherBody')))) return;
    try {
      await apiDelete(`comments/${c.id}`);
      if (st.data) st.data.comments = st.data.comments.filter((x) => x.id !== c.id);
      repaint();
    } catch (err) { toast(apiErrorText(err), 'error'); }
  });

  st.view = { host, render };
  render();
  if (!st.data || Date.now() - st.at > REFRESH_MS) load();
  // trực tiếp: bình luận bị xoá biến mất ngay, bình luận mới hiện ngay
  openLive(id, (m) => {
    if (m.type === 'del') {
      if (st.data) st.data.comments = st.data.comments.filter((x) => x.id !== m.id);
      repaint();
    } else if (m.type === 'add' && !(st.data && st.data.comments.some((x) => x.id === m.id))) load();
    else if (m.type === 'edit') load();
  }, load);
}
