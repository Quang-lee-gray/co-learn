// Ghi âm bằng micro cho sân khấu Level 2: tối đa 10 giây, nghe lại, đặt tên rồi lưu vào dự án.
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { escapeHtml, openModal } from '../dialogs.js';
import { soundDuration } from '../audio.js';
import { ASSET_LIMITS } from '../../studio/assets.js';
import { fileToDataUrl } from './imageTools.js';

const pickMime = () => {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
};
const secs = (v) => (Math.round(v * 10) / 10).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// -> Promise<{ name, src, dur } | null>
export function openRecorder({ defaultName }) {
  let rec = null, stream = null, chunks = [], timer = 0, started = 0, result = null, audio = null, nameInput = null;
  const max = ASSET_LIMITS.soundSecs;
  const cleanup = () => {
    clearInterval(timer);
    if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (_) { /* bỏ qua */ } }
    if (stream) stream.getTracks().forEach((tr) => tr.stop());
    stream = null;
    if (audio) { audio.pause(); audio = null; }
  };
  return openModal({
    title: t('rec.title'), cls: 'rec-modal',
    html: `<div class="rec">
      <button class="rec-btn" data-rec="toggle" aria-label="${escapeHtml(t('rec.start'))}">${icon('mic', 34)}</button>
      <div class="rec-time"><b class="rec-sec">0,0</b> / ${max} ${escapeHtml(t('rec.seconds'))}</div>
      <div class="rec-bar"><i></i></div>
      <p class="rec-msg">${escapeHtml(t('rec.hint'))}</p>
      <div class="rec-done" hidden>
        <button class="btn btn-toggle btn-sm" data-rec="play">${icon('play', 16)}<span>${escapeHtml(t('rec.play'))}</span></button>
        <label class="le-row"><span>${escapeHtml(t('rec.name'))}</span><input type="text" class="rec-name" maxlength="30" value="${escapeHtml(defaultName || '')}" spellcheck="false" autocomplete="off"></label>
      </div>
    </div>`,
    buttons: [{ text: t('dialog.cancel'), value: null }, { text: t('rec.save'), value: 'save', primary: true }],
    onOpen: (back, close) => {
      const $ = (s) => back.querySelector(s);
      const saveBtn = [...back.querySelectorAll('.modal-foot button')].pop();
      nameInput = $('.rec-name');
      saveBtn.disabled = true;
      const msg = (key, err) => { const m = $('.rec-msg'); m.textContent = t(key); m.classList.toggle('err', !!err); };
      const setTime = (v) => { $('.rec-sec').textContent = secs(v); $('.rec-bar i').style.width = `${Math.min(100, (v / max) * 100)}%`; };
      const stop = () => { if (rec && rec.state === 'recording') rec.stop(); };
      const start = async () => {
        // trình duyệt chỉ cho dùng micro trên https:// hoặc localhost (mạng nội bộ http:// thì không)
        if (window.isSecureContext === false) {
          msg('rec.insecure', true);
          // máy chủ ở trung tâm có địa chỉ https: đưa link để chuyển sang
          fetch('api/status').then((r) => r.json()).then((st) => {
            if (!st || !st.httpsPort) return;
            const url = `https://${location.hostname}:${st.httpsPort}${location.pathname}`;
            const m = $('.rec-msg');
            m.insertAdjacentHTML('beforeend', ` <a class="rec-https" href="${escapeHtml(url)}">${escapeHtml(t('rec.openHttps'))}</a>`);
          }).catch(() => {});
          return;
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') { msg('rec.noMic', true); return; }
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (e) {
          msg(e && e.name === 'NotAllowedError' ? 'rec.denied' : 'rec.noMic', true);
          return;
        }
        chunks = [];
        const mime = pickMime();
        rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = async () => {
          clearInterval(timer);
          const elapsed = (performance.now() - started) / 1000;
          if (stream) stream.getTracks().forEach((tr) => tr.stop());
          stream = null;
          back.querySelector('.rec').classList.remove('recording');
          const blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' });
          const src = await fileToDataUrl(blob);
          if (src.length > ASSET_LIMITS.soundBytes) { msg('rec.tooBig', true); return; }
          const dur = (await soundDuration(src)) || elapsed;
          result = { src, dur: Math.max(0.1, Math.min(max, Math.round(dur * 100) / 100)) };
          setTime(result.dur);
          $('.rec-done').hidden = false;
          saveBtn.disabled = false;
          msg('rec.doneHint');
          $('.rec-name').focus();
          $('.rec-name').select();
        };
        rec.start(250);
        started = performance.now();
        back.querySelector('.rec').classList.add('recording');
        $('[data-rec="toggle"]').setAttribute('aria-label', t('rec.stop'));
        $('.rec-done').hidden = true;
        saveBtn.disabled = true;
        result = null;
        msg('rec.recording');
        timer = setInterval(() => {
          const v = (performance.now() - started) / 1000;
          setTime(v);
          if (v >= max) stop();
        }, 100);
      };
      back.addEventListener('click', (e) => {
        const b = e.target.closest('[data-rec]');
        if (!b) return;
        if (b.dataset.rec === 'toggle') { if (rec && rec.state === 'recording') stop(); else start(); }
        if (b.dataset.rec === 'play' && result) { if (audio) audio.pause(); audio = new Audio(result.src); audio.play().catch(() => {}); }
      });
      nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && result) close('save'); });
    },
  }).then((v) => {
    cleanup();
    if (v !== 'save' || !result) return null;
    const name = nameInput ? nameInput.value : '';
    return { name: String(name || defaultName || '').trim().slice(0, 30) || defaultName, ...result };
  });
}
