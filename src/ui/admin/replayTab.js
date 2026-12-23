// Thẻ "Quá trình giải" (bản 2.21.0-beta.17): thầy cô xem học sinh giải một bài Level 1 thế nào.
//  - Tổng quan theo lớp: em nào đã thử, chạy bao nhiêu lần, đạt ở lần thứ mấy, sao tốt nhất.
//  - Lỗi thường gặp: gom các lần chạy chưa đạt theo các yêu cầu chưa đạt (và có đâm tường không) — nhóm đông nhất trước.
//  - Xem lại từng em: dòng thời gian các lần chạy; mỗi lần: robot chạy lại đúng đường đi trên sân của bài, số liệu hộp đen,
//    code của lần đó (tô màu chỗ khác so với lần trước).
// Dữ liệu: các lần chạy bài được chấm mà máy em gửi lên (bảng lesson_runs); quyền kiểm tra ở máy chủ.
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, openModal, toast, richText } from '../dialogs.js';
import { apiGet, apiErrorText } from '../api.js';
import { getTrackLessons, getLesson, fieldDefs, lessonNumber, chapterNumber } from '../../data/lessonRegistry.js';
import { lessonField } from '../../lessons/lessonModel.js';
import { checkLabel } from '../../lessons/messages.js';
import { fieldThumb } from '../fieldThumb.js';
import { avatarSvg } from '../avatars.js';
import { classOptions, fmtAgo, fmtDateTime } from './common.js';

const pick = (o, lang) => (o && (o[lang] || o.vi)) || '';
const fmtSec = (ds) => (Number(ds || 0) / 10).toLocaleString(getLang() === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: 1 });

// dấu hiệu lỗi -> danh sách yêu cầu chưa đạt (chữ dễ hiểu)
export function signatureLabels(signature, lesson, lang) {
  const field = lesson ? lessonField(lesson, 0, fieldDefs()) : null;
  return String(signature || '').split(',').filter(Boolean).map((part) => {
    if (part === 'noError') return t('rp.sig.noError');
    if (part === 'finished') return t('rp.sig.timeout');
    const check = lesson && lesson.pass.find((c) => (c.id || c.type) === part);
    try { return check ? checkLabel(check, lang, field) : t('rp.sig.unknown'); } catch (_) { return t('rp.sig.unknown'); }
  }).filter((x, i, a) => a.indexOf(x) === i);
}

// so sánh hai đoạn code theo dòng (dãy con chung dài nhất): [{ kind: 'same' | 'add' | 'del', text }]
export function lineDiff(a, b) {
  const A = String(a || '').replace(/\n$/, '').split('\n'), B = String(b || '').replace(/\n$/, '').split('\n');
  const n = A.length, m = B.length;
  const L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { out.push({ kind: 'same', text: B[j] }); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) out.push({ kind: 'del', text: A[i++] });
    else out.push({ kind: 'add', text: B[j++] });
  }
  while (i < n) out.push({ kind: 'del', text: A[i++] });
  while (j < m) out.push({ kind: 'add', text: B[j++] });
  return out;
}

export class ReplayTab {
  constructor(view) {
    this.view = view;
    this.classes = [];
    this.f = { lesson: '', classId: '' };
    this.ov = null;
    this.ovError = null;
  }

  lessons() { return getTrackLessons('robotics'); }

  async load() {
    const c = await apiGet('classes');
    this.classes = c.classes;
    if (!this.f.lesson) this.f.lesson = (this.lessons()[0] || {}).id || '';
    await this.loadOverview();
  }

  async loadOverview() {
    this.ov = null;
    this.ovError = null;
    if (!this.f.lesson) return;
    try {
      this.ov = await apiGet(`runs/overview?lesson=${encodeURIComponent(this.f.lesson)}${this.f.classId ? `&classId=${this.f.classId}` : ''}`);
    } catch (e) { this.ovError = e; }
  }

  html() {
    const lang = getLang();
    const opts = this.lessons().map((l) => `<option value="${escapeHtml(l.id)}" ${l.id === this.f.lesson ? 'selected' : ''}>${escapeHtml(t('lesson.badge', { level: chapterNumber(l.level), n: lessonNumber(l) }))} · ${escapeHtml(pick(l.title, lang))}</option>`).join('');
    return `<div class="adm-toolbar">
        <select data-filter="lesson" aria-label="${escapeHtml(t('rp.lesson'))}">${opts}</select>
        <select data-filter="classId" aria-label="${escapeHtml(t('adm.col.class'))}">${classOptions(this.classes, this.f.classId, { any: true })}</select>
        <span class="adm-spacer"></span>
        <button class="btn btn-icon btn-ghost" data-act="rpRefresh" title="${escapeHtml(t('adm.refresh'))}" aria-label="${escapeHtml(t('adm.refresh'))}">${icon('reset', 18)}</button>
      </div>
      <p class="rp-intro">${icon('info', 16)}<span>${escapeHtml(t('rp.intro'))}</span></p>
      <div class="rp-body">${this.bodyHtml(lang)}</div>`;
  }

  bodyHtml(lang) {
    if (this.ovError) return `<p class="tv-empty">${icon('cloudOff', 28)}<span>${escapeHtml(apiErrorText(this.ovError))}</span></p>`;
    const ov = this.ov;
    if (!ov) return `<p class="tv-loading">${icon('reset', 20)}${escapeHtml(t('adm.loading'))}</p>`;
    if (!ov.students.length) return `<p class="tv-empty">${icon('history', 28)}<span>${escapeHtml(t('rp.empty'))}</span></p>`;
    const lesson = getLesson(this.f.lesson);
    const passed = ov.students.filter((s) => s.passed).length;
    const avgRuns = Math.round((ov.runs / ov.students.length) * 10) / 10;
    const firsts = ov.students.filter((s) => s.firstPass).map((s) => s.firstPass);
    const avgFirst = firsts.length ? Math.round((firsts.reduce((a, b) => a + b, 0) / firsts.length) * 10) / 10 : '–';
    const stats = `<div class="adm-stats">
        <div class="stat">${icon('users', 22)}<b>${ov.students.length}</b><span>${escapeHtml(t('rp.st.tried'))}</span></div>
        <div class="stat">${icon('check', 22)}<b>${passed}</b><span>${escapeHtml(t('rp.st.passed'))}</span></div>
        <div class="stat">${icon('play', 22)}<b>${avgRuns}</b><span>${escapeHtml(t('rp.st.avgRuns'))}</span></div>
        <div class="stat">${icon('target', 22)}<b>${avgFirst}</b><span>${escapeHtml(t('rp.st.avgFirst'))}</span></div>
      </div>`;
    const clusters = ov.clusters.length ? ov.clusters.slice(0, 8).map((c) => {
      const labels = signatureLabels(c.signature, lesson, lang);
      return `<article class="rp-cluster">
        <div class="rp-cl-main">
          <ul class="rp-cl-why">${labels.map((x) => `<li>${icon('alert', 14)}<span>${richText(x)}</span></li>`).join('') || `<li>${icon('alert', 14)}<span>${escapeHtml(t('rp.sig.unknown'))}</span></li>`}${c.crash ? `<li class="rp-crash">${icon('alert', 14)}<span>${escapeHtml(t('rp.sig.crash'))}</span></li>` : ''}</ul>
          <div class="rp-cl-who">${c.students.slice(0, 12).map((s) => `<button class="rp-chip" data-act="rpStudent" data-uid="${s.userId}">${escapeHtml(s.name)}</button>`).join('')}${c.students.length > 12 ? `<span class="rp-more">+${c.students.length - 12}</span>` : ''}</div>
        </div>
        <div class="rp-cl-side"><b>${c.students.length}</b><span>${escapeHtml(t('rp.clStudents', { runs: c.runs }))}</span>
          <button class="btn btn-sm btn-toggle" data-act="rpExample" data-uid="${c.exampleUserId}" data-run="${c.exampleRunId}">${icon('play', 14)}<span>${escapeHtml(t('rp.example'))}</span></button></div>
      </article>`;
    }).join('') : `<p class="rp-none">${icon('check', 16)}<span>${escapeHtml(t('rp.noErrors'))}</span></p>`;
    const rows = ov.students.map((s) => `<tr data-id="${s.userId}" data-uid="${s.userId}">
        <td><span class="rp-person">${avatarSvg(s.avatar, 28)}<b>${escapeHtml(s.name)}</b></span></td>
        <td>${s.runs}</td>
        <td>${s.passed ? `<span class="rp-ok">${icon('check', 14)}${escapeHtml(t('rp.passedAt', { n: s.firstPass }))}</span>` : `<span class="rp-no">${escapeHtml(t('rp.notYet'))}</span>`}</td>
        <td>${s.bestStars ? '★'.repeat(s.bestStars) : '–'}</td>
        <td>${s.failed}</td>
        <td>${escapeHtml(fmtAgo(s.lastAt))}</td>
        <td><button class="btn btn-sm btn-toggle" data-act="rpStudent" data-uid="${s.userId}">${icon('history', 14)}<span>${escapeHtml(t('rp.watch'))}</span></button></td>
      </tr>`).join('');
    return `${stats}
      <h3 class="rp-h">${icon('alert', 18)}<span>${escapeHtml(t('rp.clusters'))}</span></h3>
      <div class="rp-clusters">${clusters}</div>
      <h3 class="rp-h">${icon('users', 18)}<span>${escapeHtml(t('rp.students'))}</span></h3>
      <div class="adm-table-wrap"><table class="adm-table rp-table"><thead><tr>
        <th>${escapeHtml(t('adm.col.name'))}</th><th>${escapeHtml(t('rp.col.runs'))}</th><th>${escapeHtml(t('rp.col.result'))}</th><th>${escapeHtml(t('rp.col.stars'))}</th><th>${escapeHtml(t('rp.col.failed'))}</th><th>${escapeHtml(t('rp.col.last'))}</th><th></th>
      </tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  onChange(e) {
    const k = e.target.dataset.filter;
    if (!k) return false;
    this.f[k] = e.target.value;
    this.ov = null;
    this.view.render();
    this.loadOverview().then(() => this.view.render());
    return true;
  }

  async onClick(act, el) {
    if (act === 'rpRefresh') { await this.loadOverview(); this.view.render(); return true; }
    if (act === 'rpStudent' || act === 'rpExample') { this.openReplay(Number(el.dataset.uid), el.dataset.run ? Number(el.dataset.run) : null); return true; }
    if (act === 'rowOpen') { const uid = Number(el.dataset.uid); if (uid) this.openReplay(uid, null); return true; }
    return false;
  }

  async openReplay(uid, runId) {
    const lang = getLang();
    const lesson = getLesson(this.f.lesson);
    let h;
    try { h = await apiGet(`runs/history?lesson=${encodeURIComponent(this.f.lesson)}&userId=${uid}`); } catch (e) { toast(apiErrorText(e), 'error'); return; }
    if (!h.runs.length) { toast(t('rp.empty'), 'info'); return; }
    let idx = runId ? Math.max(0, h.runs.findIndex((r) => r.id === runId)) : h.runs.length - 1;
    let anim = 0;
    const html = `<div class="rp-replay">
        <div class="rp-timeline" data-slot="timeline" role="tablist" aria-label="${escapeHtml(t('rp.timeline'))}"></div>
        <div class="rp-grid">
          <div class="rp-stage"><div class="rp-field" data-slot="field"></div>
            <div class="rp-controls"><button class="btn btn-sm btn-primary" data-rp="play">${icon('play', 15)}<span>${escapeHtml(t('rp.play'))}</span></button><input type="range" min="0" max="1000" value="1000" data-rp="seek" aria-label="${escapeHtml(t('rp.seek'))}"><span class="rp-clock" data-slot="clock"></span></div>
          </div>
          <div class="rp-info" data-slot="info"></div>
        </div>
      </div>`;
    openModal({
      title: t('rp.replayTitle', { name: h.student.name, lesson: pick(lesson && lesson.title, lang) }), html, cls: 'rp-modal', buttons: [],
      onOpen: (root) => {
        const $ = (s) => root.querySelector(`[data-slot="${s}"]`);
        const seek = root.querySelector('[data-rp="seek"]');
        let field = null;
        const robotAt = (run, frac) => {
          const p = run.path || [];
          if (!p.length) return null;
          const t0 = p[0][0], t1 = p[p.length - 1][0];
          const tt = t0 + (t1 - t0) * frac;
          let k = 0;
          while (k < p.length - 2 && p[k + 1][0] < tt) k++;
          const a = p[k], b = p[Math.min(k + 1, p.length - 1)];
          const u = b[0] > a[0] ? Math.min(1, Math.max(0, (tt - a[0]) / (b[0] - a[0]))) : 1;
          let dh = b[3] - a[3]; if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
          return { x: a[1] + (b[1] - a[1]) * u, y: a[2] + (b[2] - a[2]) * u, h: a[3] + dh * u, t: (tt - t0) / 60 };
        };
        const placeRobot = (frac) => {
          const run = h.runs[idx];
          const r = robotAt(run, frac);
          const g = root.querySelector('.rp-robot');
          if (!r || !g) return;
          g.setAttribute('transform', `translate(${r.x.toFixed(1)} ${r.y.toFixed(1)}) rotate(${(-r.h).toFixed(1)})`);
          // vệt đã đi tới thời điểm này
          const p = run.path || [];
          const t0 = p.length ? p[0][0] : 0;
          const tt = t0 + r.t * 60;
          const done = p.filter((q) => q[0] <= tt).map((q) => `${q[1]},${q[2]}`);
          done.push(`${r.x.toFixed(1)},${r.y.toFixed(1)}`);
          root.querySelector('.rp-done').setAttribute('points', done.join(' '));
          $('clock').textContent = t('rp.clock', { s: r.t.toFixed(1) });
        };
        const renderRun = () => {
          cancelAnimationFrame(anim);
          const run = h.runs[idx];
          const prev = h.runs[idx - 1];
          $('timeline').innerHTML = h.runs.map((r, i) => `<button role="tab" class="rp-dot ${r.passed ? 'pass' : 'fail'} ${i === idx ? 'on' : ''}" data-i="${i}" aria-selected="${i === idx}" title="${escapeHtml(fmtDateTime(r.at))}"><b>${i + 1}</b><small>${r.passed ? '★'.repeat(r.stars || 1) : '✕'}</small></button>`).join('');
          field = lesson ? lessonField(lesson, run.variant || 0, fieldDefs()) : null;
          const pts = (run.path || []).map((q) => `${q[1]},${q[2]}`).join(' ');
          const extra = `<polyline points="${pts}" fill="none" stroke="#868E96" stroke-opacity=".45" stroke-width="3" stroke-dasharray="4 4" stroke-linecap="round" stroke-linejoin="round"/>
            <polyline class="rp-done" points="" fill="none" stroke="${run.passed ? '#2F9E44' : '#E03131'}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
            <g class="rp-robot"><circle r="11" fill="#1971C2" stroke="#fff" stroke-width="2.5"/><path d="M0 13 L6 3 L-6 3 Z" fill="#fff"/></g>`;
          $('field').innerHTML = field ? fieldThumb(field, { extra }) : '';
          const end = run.summary && run.summary.end ? run.summary.end.reason : '';
          const why = run.passed ? [] : signatureLabels(run.signature, lesson, lang);
          if (run.collisions > 0) why.push(t('rp.sig.crash'));
          const vars = ((run.summary && run.summary.vars) || []).map((v) => `<li><code>${escapeHtml(v.name)}</code>: ${v.values.map((x) => escapeHtml(x)).join(' → ')}</li>`).join('');
          const diff = prev ? lineDiff(prev.code, run.code) : String(run.code || '').replace(/\n$/, '').split('\n').map((x) => ({ kind: 'same', text: x }));
          const changed = prev ? diff.filter((d) => d.kind !== 'same').length : 0;
          $('info').innerHTML = `
            <div class="rp-res ${run.passed ? 'pass' : 'fail'}">${icon(run.passed ? 'starFill' : 'alert', 18)}<b>${escapeHtml(run.passed ? t('rp.resPass', { n: run.stars }) : t('rp.resFail'))}</b><span>${escapeHtml(t('rp.runOf', { i: idx + 1, n: h.runs.length }))} · ${escapeHtml(fmtDateTime(run.at))}</span></div>
            ${why.length ? `<ul class="rp-cl-why">${why.map((x) => `<li>${icon('alert', 14)}<span>${richText(x)}</span></li>`).join('')}</ul>` : ''}
            <dl class="rp-facts">
              <dt>${escapeHtml(t('rp.f.time'))}</dt><dd>${escapeHtml(fmtSec(run.durationDs))} s</dd>
              <dt>${escapeHtml(t('rp.f.cmds'))}</dt><dd>${run.commands}</dd>
              <dt>${escapeHtml(t('rp.f.crash'))}</dt><dd>${run.collisions}</dd>
              ${end ? `<dt>${escapeHtml(t('rp.f.end'))}</dt><dd>${escapeHtml(t('bbox.end.' + end, { sec: lesson ? lesson.timeLimit : '' }))}</dd>` : ''}
              ${run.summary && run.summary.traps && run.summary.traps.length ? `<dt>${escapeHtml(t('trap.menu'))}</dt><dd>${escapeHtml(run.summary.traps.map((k) => t('trap.' + k)).join(' · '))}</dd>` : ''}
            </dl>
            ${vars ? `<h4>${escapeHtml(t('bbox.vars'))}</h4><ul class="rp-vars">${vars}</ul>` : ''}
            <h4>${escapeHtml(t('rp.code'))} ${prev ? `<small>${escapeHtml(changed ? t('rp.changed', { n: changed }) : t('rp.unchanged'))}</small>` : ''}</h4>
            <pre class="rp-code">${diff.map((d) => `<span class="ln ${d.kind}">${d.kind === 'add' ? '+' : d.kind === 'del' ? '−' : ' '} ${escapeHtml(d.text)}</span>`).join('\n')}</pre>`;
          seek.value = '1000';
          placeRobot(1);
        };
        const play = () => {
          cancelAnimationFrame(anim);
          const run = h.runs[idx];
          const p = run.path || [];
          if (p.length < 2) return;
          const dur = Math.max(800, ((p[p.length - 1][0] - p[0][0]) / 60) * 1000 / 2);   // gấp đôi tốc độ thật
          const start = performance.now();
          const step = (now) => {
            const f = Math.min(1, (now - start) / dur);
            seek.value = String(Math.round(f * 1000));
            placeRobot(f);
            if (f < 1 && root.isConnected) anim = requestAnimationFrame(step);
          };
          anim = requestAnimationFrame(step);
        };
        root.addEventListener('click', (e) => {
          const d = e.target.closest('.rp-dot');
          if (d) { idx = Number(d.dataset.i); renderRun(); play(); return; }
          if (e.target.closest('[data-rp="play"]')) play();
        });
        seek.addEventListener('input', () => { cancelAnimationFrame(anim); placeRobot(Number(seek.value) / 1000); });
        root.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowLeft' && idx > 0) { idx--; renderRun(); }
          else if (e.key === 'ArrowRight' && idx < h.runs.length - 1) { idx++; renderRun(); }
        });
        renderRun();
        play();
      },
    });
  }
}
