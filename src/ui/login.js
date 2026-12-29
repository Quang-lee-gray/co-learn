// Màn đăng nhập (không có tự đăng ký — tài khoản do giáo viên / admin cấp), thiết lập lần đầu (tạo admin),
// và màn bắt buộc đổi mật khẩu (giáo viên đăng nhập lần đầu / sau khi được đặt lại mật khẩu).
import { t, getLang } from './i18n.js';
import { icon } from './icons.js';
import { mocEmblem } from './emblem.js';
import { escapeHtml, richText } from './dialogs.js';
import { CONFIG } from '../config.js';
import { fetchStatus, login, setupAdmin, changePassword } from './session.js';
import { apiErrorText, serverReachable } from './api.js';
import { PASSWORD_MIN, USERNAME_MAX, NAME_MAX } from '../accounts/rules.js';
import { refreshLogoDeco } from './fx/fxController.js';
import { mascotFigure } from './health/lua.js';
import { applyGfx, gfxTier } from './perf.js';
import { load3D, webglSupported } from './view3d/loader.js';
import { GUIDE } from '../robot/build.js';
import { placedItems, deviceItem, portPos } from '../robot/build.js';
import { WIRE_COLORS } from './buildView.js';

// Màn đăng nhập chia đôi (bản 2.21.0-beta.21): bên trái giới thiệu app trên nền xanh đậm kẻ ô như bản vẽ kỹ thuật, có thẻ
// robot 3D tự xoay (lắp đủ từ Xưởng lắp ráp — mô hình tự vẽ) và thẻ nhân vật Qung; bên phải là ô đăng nhập.
// Máy ở mức đồ hoạ Thấp / không có WebGL: thẻ robot dùng hình vẽ 2D thay cho 3D. Màn hẹp (≤ 900 px): ẩn phần bên trái.
function showcaseCopy() {
  const pts = ['auth.show.p1', 'auth.show.p2', 'auth.show.p3'].map((k) => `<li><span class="as-tick" aria-hidden="true">${icon('check', 13)}</span><span>${escapeHtml(t(k))}</span></li>`).join('');
  return `<p class="as-brand"><span class="as-brand-name">${escapeHtml(CONFIG.appName)}</span><span class="as-brand-tag">${escapeHtml(t('auth.show.tag'))}</span></p>
    <p class="as-eyebrow">${escapeHtml(t('auth.show.eyebrow'))}</p>
    <h2 class="as-title">${escapeHtml(t('auth.show.title1'))}<br>${escapeHtml(t('auth.show.title2'))}</h2>
    <p class="as-sub">${escapeHtml(t('auth.show.sub'))}</p>
    <ul class="as-points">${pts}</ul>`;
}
// robot lắp đủ (bánh lớn, dây cắm đúng cổng theo hướng dẫn) để trưng ở thẻ 3D
function showcaseScene() {
  const build = { step: GUIDE.length, wheel: 'wheelL', wires: {} };
  const wires = GUIDE.filter((s) => s.kind === 'wire').map((s) => ({ dev: s.device, port: s.port, from: deviceItem(s.device).box, to: portPos(s.port), color: WIRE_COLORS[s.device] }));
  return { placed: placedItems(build), ghosts: [], wires, wheel: 'wheelL' };
}

function pwField(name, label, autocomplete, extra = '') {
  return `<label class="auth-label" for="auth-${name}">${escapeHtml(label)}</label>
    <div class="pw-wrap"><input id="auth-${name}" class="modal-input" name="${name}" type="password" autocomplete="${autocomplete}" maxlength="128" ${extra}>
    <button type="button" class="pw-eye btn btn-icon btn-ghost" data-act="eye" aria-label="${escapeHtml(t('auth.showPw'))}" title="${escapeHtml(t('auth.showPw'))}">${icon('eye', 18)}</button></div>`;
}

function textField(name, label, attrs = '') {
  return `<label class="auth-label" for="auth-${name}">${escapeHtml(label)}</label>
    <input id="auth-${name}" class="modal-input" name="${name}" type="text" spellcheck="false" autocapitalize="none" ${attrs}>`;
}

function setBusy(form, on) {
  form.querySelectorAll('input, button').forEach((x) => { x.disabled = on; });
  form.classList.toggle('busy', on);
}

// Mở màn đăng nhập. Trả về { user, password } khi đăng nhập (hoặc thiết lập) xong.
// opts.notice: lời nhắn ở đầu (vd "phiên đã hết hạn"); opts.onLang / onTheme: đổi ngôn ngữ / giao diện
export function openAuth({ notice = '', onLang, onTheme } = {}) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'auth-screen auth-split';
    el.innerHTML = `<aside class="auth-show" aria-hidden="true"><div class="as-copy"></div>
        <div class="as-cards"><div class="as-card as-card-3d"><div class="as-3d"></div></div>
        <div class="as-card as-card-qung">${mascotFigure('cheer', { size: 118 })}</div></div></aside>
      <div class="auth-side"></div>`;
    const side = el.querySelector('.auth-side');
    let view3d = null;
    const close3d = () => { if (view3d) { try { view3d.destroy(); } catch (_) { /* bỏ qua */ } view3d = null; } };
    // thẻ robot: 3D tự xoay (máy đủ mạnh) hoặc hình vẽ 2D
    const mount3d = () => {
      applyGfx();
      const host = el.querySelector('.as-3d');
      if (!host || view3d || window.matchMedia('(max-width: 900px)').matches) return;
      if (gfxTier() === 'low' || !webglSupported()) { host.classList.add('as-3d-flat'); return; }
      load3D().then((lib) => {
        if (!el.isConnected || view3d || !lib.BuildView3D) return;
        view3d = new lib.BuildView3D(host, { showcase: true });
        view3d.update(showcaseScene());
        host.classList.add('ready');
      }).catch(() => host.classList.add('as-3d-flat'));
    };
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'authTitle');
    let mode = 'loading';
    let lastUser = '';

    const tools = () => `<div class="auth-tools">
        <button type="button" class="btn btn-icon btn-ghost" data-act="lang" title="${escapeHtml(t('lang.toggle'))}" aria-label="${escapeHtml(t('lang.toggle'))}"><span class="lang-code">${getLang().toUpperCase()}</span></button>
        <button type="button" class="btn btn-icon btn-ghost" data-act="theme" title="${escapeHtml(t('theme.toggle'))}" aria-label="${escapeHtml(t('theme.toggle'))}">${icon('moon', 18)}</button>
      </div>`;

    const render = () => {
      let body = '';
      if (mode === 'loading') {
        body = `<h1 id="authTitle">${escapeHtml(CONFIG.appName)}</h1><p class="auth-lead">${escapeHtml(t('auth.connecting'))}</p><div class="auth-spinner" aria-hidden="true"></div>`;
      } else if (mode === 'nofile' || mode === 'offline') {
        body = `<h1 id="authTitle">${escapeHtml(t(mode === 'nofile' ? 'auth.noServerTitle' : 'auth.offlineTitle'))}</h1>
          <p class="auth-lead">${richText(t(mode === 'nofile' ? 'auth.noServerBody' : 'auth.offlineBody'))}</p>
          ${mode === 'offline' ? `<button type="button" class="btn btn-primary btn-lg auth-submit" data-act="retry">${icon('reset', 18)}<span>${escapeHtml(t('auth.retry'))}</span></button>` : ''}`;
      } else if (mode === 'setup') {
        body = `<h1 id="authTitle">${escapeHtml(t('auth.setupTitle'))}</h1>
          <p class="auth-lead">${richText(t('auth.setupBody'))}</p>
          <form class="auth-form" data-form="setup" novalidate>
            ${textField('code', t('auth.setupCode'), 'inputmode="numeric" autocomplete="one-time-code" maxlength="12" required')}
            ${textField('displayName', t('auth.fullName'), `autocomplete="name" maxlength="${NAME_MAX}" required`)}
            ${textField('username', t('auth.username'), `autocomplete="username" maxlength="${USERNAME_MAX}" required`)}
            ${pwField('password', t('auth.newPassword', { n: PASSWORD_MIN.admin }), 'new-password')}
            ${pwField('again', t('auth.passwordAgain'), 'new-password')}
            <p class="auth-err" role="alert" hidden></p>
            <button type="submit" class="btn btn-primary btn-lg auth-submit">${icon('check', 18)}<span>${escapeHtml(t('auth.setupGo'))}</span></button>
          </form>`;
      } else {
        body = `<h1 id="authTitle">${escapeHtml(t('auth.title'))}</h1>
          <p class="auth-lead">${escapeHtml(t('auth.lead', { app: CONFIG.appName }))}</p>
          ${notice ? `<p class="auth-notice">${icon('info', 16)}<span>${escapeHtml(notice)}</span></p>` : ''}
          <form class="auth-form" data-form="login" novalidate>
            ${textField('username', t('auth.username'), `autocomplete="username" maxlength="${USERNAME_MAX}" value="${escapeHtml(lastUser)}" required`)}
            ${pwField('password', t('auth.password'), 'current-password', 'required')}
            <label class="auth-check"><input type="checkbox" name="remember"> <span>${escapeHtml(t('auth.remember'))}</span></label>
            <p class="auth-err" role="alert" hidden></p>
            <button type="submit" class="btn btn-run btn-lg auth-submit">${icon('play', 18)}<span>${escapeHtml(t('auth.go'))}</span></button>
          </form>
          <p class="auth-foot">${icon('info', 15)}<span>${escapeHtml(t('auth.noAccount'))}</span></p>`;
      }
      el.querySelector('.as-copy').innerHTML = showcaseCopy();
      side.innerHTML = `<div class="auth-card">${tools()}<div class="auth-logo auth-emblem">${mocEmblem(100)}</div>${body}</div>`;
      refreshLogoDeco();
      const first = el.querySelector(mode === 'login' && lastUser ? '[name="password"]' : 'input');
      // đặt con trỏ vào ô đầu — trừ khi em đã bấm / gõ vào một ô (máy chậm: không "giật" con trỏ khỏi ô đang gõ)
      if (first) setTimeout(() => { if (el.isConnected && !el.contains(document.activeElement)) first.focus(); }, 30);
    };

    const showErr = (form, msg) => {
      const p = form.querySelector('.auth-err');
      p.textContent = msg;
      p.hidden = !msg;
    };

    async function check() {
      mode = 'loading';
      render();
      if (!serverReachable()) { mode = 'nofile'; render(); return; }
      try {
        const st = await fetchStatus();
        mode = st.setupNeeded ? 'setup' : 'login';
      } catch (_) { mode = 'offline'; }
      render();
    }

    el.addEventListener('submit', async (e) => {
      const form = e.target.closest('form');
      if (!form) return;
      e.preventDefault();
      const f = new FormData(form);
      const get = (k) => String(f.get(k) || '');
      showErr(form, '');
      if (form.dataset.form === 'login') {
        const username = get('username').trim(), password = get('password');
        lastUser = username;
        if (!username || !password) { showErr(form, t('auth.needBoth')); return; }
        setBusy(form, true);
        try {
          const user = await login(username, password, f.get('remember') === 'on');
          close3d(); el.remove();
          resolve({ user, password });
        } catch (err) {
          setBusy(form, false);
          showErr(form, err.code === 'offline' ? t('auth.offlineShort') : apiErrorText(err));
          const pw = form.querySelector('[name="password"]');
          pw.value = '';
          pw.focus();
        }
      } else if (form.dataset.form === 'setup') {
        const data = { code: get('code').trim(), displayName: get('displayName').trim(), username: get('username').trim(), password: get('password') };
        if (!data.code || !data.displayName || !data.username || !data.password) { showErr(form, t('auth.needAll')); return; }
        if (data.password !== get('again')) { showErr(form, t('auth.mismatch')); return; }
        setBusy(form, true);
        try {
          const user = await setupAdmin(data);
          close3d(); el.remove();
          resolve({ user, password: data.password, setup: true });
        } catch (err) {
          setBusy(form, false);
          showErr(form, err.code === 'offline' ? t('auth.offlineShort') : apiErrorText(err));
        }
      }
    });

    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'eye') {
        const input = b.parentElement.querySelector('input');
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        b.innerHTML = icon(show ? 'eyeOff' : 'eye', 18);
        b.setAttribute('aria-label', t(show ? 'auth.hidePw' : 'auth.showPw'));
      } else if (act === 'retry') check();
      else if (act === 'lang') { if (onLang) onLang(); render(); }
      else if (act === 'theme') { if (onTheme) onTheme(); }
    });

    document.body.appendChild(el);
    check();
    mount3d();
  });
}

// Bắt buộc đặt mật khẩu mới (không đóng được). current: mật khẩu vừa đăng nhập (đã biết thì không hỏi lại)
export function openForcedPasswordChange({ user, current }) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'auth-screen';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    const min = PASSWORD_MIN[user.role] || 8;
    el.innerHTML = `<div class="auth-card"><div class="auth-logo">${icon('lock', 34)}</div>
      <h1>${escapeHtml(t('auth.forceTitle'))}</h1>
      <p class="auth-lead">${escapeHtml(t('auth.forceBody', { name: user.displayName }))}</p>
      <form class="auth-form" data-form="force" novalidate>
        ${current ? '' : pwField('current', t('acct.currentPw'), 'current-password')}
        ${pwField('next', t('auth.newPassword', { n: min }), 'new-password')}
        ${pwField('again', t('auth.passwordAgain'), 'new-password')}
        <p class="auth-err" role="alert" hidden></p>
        <button type="submit" class="btn btn-primary btn-lg auth-submit">${icon('check', 18)}<span>${escapeHtml(t('auth.forceGo'))}</span></button>
      </form></div>`;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act="eye"]');
      if (!b) return;
      const input = b.parentElement.querySelector('input');
      input.type = input.type === 'password' ? 'text' : 'password';
      b.innerHTML = icon(input.type === 'text' ? 'eyeOff' : 'eye', 18);
    });
    el.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target.closest('form');
      const f = new FormData(form);
      const err = form.querySelector('.auth-err');
      const cur = current || String(f.get('current') || '');
      const next = String(f.get('next') || ''), again = String(f.get('again') || '');
      const show = (m) => { err.textContent = m; err.hidden = !m; };
      if (next.length < min) { show(t('api.err.passwordShort')); return; }
      if (next !== again) { show(t('auth.mismatch')); return; }
      setBusy(form, true);
      try {
        const u = await changePassword(cur, next);
        el.remove();
        resolve(u);
      } catch (ex) {
        setBusy(form, false);
        show(ex.code === 'offline' ? t('auth.offlineShort') : apiErrorText(ex));
      }
    });
    document.body.appendChild(el);
    setTimeout(() => { const i = el.querySelector('input'); if (i && !el.contains(document.activeElement)) i.focus(); }, 30);
  });
}
