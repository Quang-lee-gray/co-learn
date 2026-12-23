// Hộp thoại "Mở / khóa bài học" của một lớp: admin / giáo viên phụ trách chọn từng bài (hoặc cả chương) học sinh lớp đó
// được làm, hoặc bật "Mở hết bài". Máy chủ kiểm tra quyền và chỉ ghi sao cho bài đã mở.
// Mặc định hiện lộ trình của level lớp; thẻ level khác dành cho học sinh trong lớp được đổi level riêng.
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, openModal } from '../dialogs.js';
import { apiPatch, apiErrorText } from '../api.js';
import { getTrackLessons, getChapters, trackOfUserLevel, lessonNumber } from '../../data/lessonRegistry.js';
import { levelLabel, LEVEL_INFO } from '../../accounts/rules.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';
const LEVELS = [1, 2, 3];

// số bài đang mở của lớp (chỉ tính bài có trong lộ trình level của lớp)
export function unlockCount(cls) {
  const lessons = getTrackLessons(trackOfUserLevel(cls.level));
  const open = new Set(Array.isArray(cls.unlocked) ? cls.unlocked : []);
  return { n: lessons.filter((l) => open.has(l.id)).length, total: lessons.length };
}

// -> Promise<lớp sau khi lưu | null>
export function openUnlockDialog(cls) {
  const lang = getLang();
  // lộ trình của từng level: bài + chương
  const paths = {};
  for (const n of LEVELS) {
    const track = trackOfUserLevel(n);
    const lessons = getTrackLessons(track);
    paths[n] = { lessons, chapters: getChapters(track).map((ch, ci) => ({ ch, ci, ls: lessons.filter((l) => l.level === ch.level) })).filter((x) => x.ls.length) };
  }
  const known = new Set(LEVELS.flatMap((n) => paths[n].lessons.map((l) => l.id)));
  const saved = Array.isArray(cls.unlocked) ? cls.unlocked : [];
  const open = new Set(saved.filter((id) => known.has(id)));
  // mã bài không còn trong lộ trình nào (bài đã xóa): giữ nguyên, không hiện
  const other = saved.filter((id) => !known.has(id));
  let all = !!cls.unlockAll;
  let lv = paths[cls.level] ? cls.level : 1;
  const countOf = (n) => paths[n].lessons.filter((l) => open.has(l.id)).length;

  const listHtml = (n) => {
    const { lessons, chapters } = paths[n];
    if (!lessons.length) return `<p class="tv-empty">${escapeHtml(t('adm.unlockNoLessons'))}</p>`;
    return chapters.map(({ ch, ci, ls }) => `<section class="ul-ch" style="--lv:${escapeHtml(ch.color)}" data-ch="${ch.level}">
      <label class="ul-ch-head"><input type="checkbox" data-chapter="${ch.level}"><span class="ul-ch-title">${icon(ch.icon, 18)}<b>${escapeHtml(t('home.level', { n: ci + 1 }))} · ${escapeHtml(pick(ch.title, lang))}</b></span><small class="ul-ch-count"></small><span class="ul-ch-all">${escapeHtml(t('adm.chapterAll'))}</span></label>
      <div class="ul-lessons">${ls.map((l) => `<label class="ul-item"><input type="checkbox" data-lesson="${escapeHtml(l.id)}">
        <span class="ul-num">${ci + 1}.${lessonNumber(l)}</span><span class="ul-title">${escapeHtml(pick(l.title, lang))}</span>${l.custom ? `<span class="tv-tag custom">${escapeHtml(t('tv.custom'))}</span>` : ''}</label>`).join('')}</div>
    </section>`).join('');
  };

  return openModal({
    title: t('adm.unlockTitle', { name: cls.name }),
    cls: 'modal-form ul-modal',
    html: `<div class="ul">
        <p class="ul-intro">${escapeHtml(t('adm.unlockIntro'))}</p>
        <label class="fe-check ul-all"><input type="checkbox" data-all ${all ? 'checked' : ''}> ${escapeHtml(t('adm.f.unlockAll'))}</label>
        <p class="ul-allnote" ${all ? '' : 'hidden'}>${icon('check', 16)}${escapeHtml(t('adm.unlockAllNote'))}</p>
        <div class="ul-levels" role="tablist" aria-label="${escapeHtml(t('lb.pickLevel'))}">${LEVELS.map((n) => `<button type="button" role="tab" class="ul-lv" data-lv="${n}" style="--lv:${LEVEL_INFO[n].color}">${icon(LEVEL_INFO[n].icon, 16)}<span>${escapeHtml(levelLabel(n))}</span><small class="ul-lv-count"></small></button>`).join('')}</div>
        <p class="ul-lvhint" hidden>${icon('help', 16)}<span></span></p>
        <div class="ul-tools">
          <b class="ul-count"></b>
          <button type="button" class="btn btn-sm btn-toggle" data-ul="openAll">${icon('check', 16)}<span>${escapeHtml(t('adm.openAll'))}</span></button>
          <button type="button" class="btn btn-sm btn-toggle" data-ul="closeAll">${icon('lock', 16)}<span>${escapeHtml(t('adm.closeAll'))}</span></button>
        </div>
        <div class="ul-list"></div>
        <p class="f-err ul-error" role="alert" hidden></p>
        <div class="f-actions"><button type="button" class="btn btn-ghost" data-act="cancel">${escapeHtml(t('dialog.cancel'))}</button>
          <button type="button" class="btn btn-primary" data-act="save">${escapeHtml(t('adm.save'))}</button></div>
      </div>`,
    buttons: [],
    onOpen: (back, close) => {
      const root = back.querySelector('.ul');
      const sync = () => {
        const { lessons, chapters } = paths[lv];
        root.classList.toggle('all-on', all);
        root.querySelector('.ul-allnote').hidden = !all;
        for (const b of root.querySelectorAll('[data-lv]')) {
          const n = Number(b.dataset.lv);
          b.setAttribute('aria-selected', String(n === lv));
          b.querySelector('.ul-lv-count').textContent = `${all ? paths[n].lessons.length : countOf(n)}/${paths[n].lessons.length}`;
        }
        const hint = root.querySelector('.ul-lvhint');
        hint.hidden = lv === cls.level;
        hint.querySelector('span').textContent = t('adm.unlockOtherLevel', { level: levelLabel(lv), classLevel: levelLabel(cls.level) });
        for (const cb of root.querySelectorAll('[data-lesson]')) { cb.checked = all || open.has(cb.dataset.lesson); cb.disabled = all; }
        for (const { ch, ls } of chapters) {
          const n = ls.filter((l) => open.has(l.id)).length;
          const cb = root.querySelector(`[data-chapter="${ch.level}"]`);
          cb.checked = all || n === ls.length;
          cb.indeterminate = !all && n > 0 && n < ls.length;
          cb.disabled = all;
          root.querySelector(`[data-ch="${ch.level}"] .ul-ch-count`).textContent = `${all ? ls.length : n}/${ls.length}`;
        }
        root.querySelector('.ul-count').textContent = all ? t('adm.unlockCountAll') : t('adm.unlockCount', { n: countOf(lv), total: lessons.length });
        for (const b of root.querySelectorAll('[data-ul]')) b.disabled = all || !lessons.length;
      };
      const showLevel = (n) => {
        lv = n;
        root.querySelector('.ul-list').innerHTML = listHtml(n);
        root.querySelector('.ul-list').scrollTop = 0;
        sync();
      };
      root.addEventListener('change', (e) => {
        const el = e.target;
        if (el.hasAttribute('data-all')) all = el.checked;
        else if (el.dataset.lesson) { if (el.checked) open.add(el.dataset.lesson); else open.delete(el.dataset.lesson); }
        else if (el.dataset.chapter) {
          const c = paths[lv].chapters.find((x) => String(x.ch.level) === el.dataset.chapter);
          for (const l of c.ls) { if (el.checked) open.add(l.id); else open.delete(l.id); }
        }
        sync();
      });
      root.addEventListener('click', async (e) => {
        const tab = e.target.closest('[data-lv]');
        if (tab) { if (Number(tab.dataset.lv) !== lv) showLevel(Number(tab.dataset.lv)); return; }
        const b = e.target.closest('[data-ul], [data-act]');
        if (!b) return;
        // "Mở tất cả" / "Khóa tất cả": chỉ trong level đang xem
        if (b.dataset.ul === 'openAll') { for (const l of paths[lv].lessons) open.add(l.id); sync(); return; }
        if (b.dataset.ul === 'closeAll') { for (const l of paths[lv].lessons) open.delete(l.id); sync(); return; }
        if (b.dataset.act === 'cancel') { close(null); return; }
        if (b.dataset.act !== 'save') return;
        const err = root.querySelector('.ul-error');
        err.hidden = true;
        b.disabled = true;
        try {
          // level của lớp trước, theo thứ tự lộ trình (dễ đọc trong nhật ký)
          const order = [cls.level, ...LEVELS.filter((n) => n !== cls.level)].filter((n) => paths[n]);
          const list = [...order.flatMap((n) => paths[n].lessons.filter((l) => open.has(l.id)).map((l) => l.id)), ...other];
          const r = await apiPatch(`classes/${cls.id}`, { unlocked: list, unlockAll: all });
          close(r.class);
        } catch (ex) {
          err.textContent = ex.code === 'offline' ? t('acct.needOnline') : apiErrorText(ex);
          err.hidden = false;
        } finally { b.disabled = false; }
      });
      showLevel(lv);
      setTimeout(() => { const f = root.querySelector('[data-all]'); if (f) f.focus(); }, 40);
    },
  });
}
