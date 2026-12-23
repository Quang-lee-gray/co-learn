// Đồng hồ thời gian thực trên thanh trên cùng (bản 2.21.0-beta.18).
// - Mặt đồng hồ kim nhỏ: kim giây nhảy từng giây có độ nảy, kim phút / kim giờ trôi đều.
// - Giờ:phút số lớn: chữ số đổi thì lăn lên (số cũ trượt lên mờ dần, số mới trồi từ dưới), dấu hai chấm nhấp nháy theo giây.
// - Dòng nhỏ: thứ, ngày/tháng. Rê chuột xem đủ ngày tháng năm + giây; bấm vào để bật / tắt hiện giây (nhớ trên máy).
// - Mở trang: đồng hồ bật vào; tròn giờ: phát sáng một nhịp.
// Tự theo ngôn ngữ đang chọn, cập nhật đúng đầu mỗi giây. Máy bật "giảm chuyển động" thì không chạy hiệu ứng.
import { getLang, onLangChange } from './i18n.js';

const pad = (n) => String(n).padStart(2, '0');
const VI_DAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SECS_KEY = 'rn.clockSeconds';

export function clockParts(d, lang) {
  const en = lang === 'en';
  const day = (en ? EN_DAYS : VI_DAYS)[d.getDay()];
  return {
    hh: pad(d.getHours()), mm: pad(d.getMinutes()), ss: pad(d.getSeconds()),
    date: `${en ? day.slice(0, 3) : day}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`,
    full: `${day}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} · ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
  };
}

// mặt số vẽ tĩnh bằng SVG; kim là phần tử HTML xoay bằng transform -> card đồ hoạ tự chạy chuyển động, luồng chính không phải vẽ lại
const FACE = `<span class="clk-face" aria-hidden="true"><svg class="clk-dialsvg" viewBox="0 0 32 32">
  <circle class="clk-rim" cx="16" cy="16" r="14.5"/>
  <circle class="clk-dial" cx="16" cy="16" r="12.4"/>
  ${Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180, big = i % 3 === 0;
    const r1 = big ? 9.2 : 10.3, r2 = 11.4;
    return `<line class="clk-tick${big ? ' big' : ''}" x1="${(16 + r1 * Math.sin(a)).toFixed(2)}" y1="${(16 - r1 * Math.cos(a)).toFixed(2)}" x2="${(16 + r2 * Math.sin(a)).toFixed(2)}" y2="${(16 - r2 * Math.cos(a)).toFixed(2)}"/>`;
  }).join('')}
</svg><i class="clk-hand clk-hh"></i><i class="clk-hand clk-mh"></i><i class="clk-hand clk-sh"></i><i class="clk-pin"></i></span>`;

export function startClock(el) {
  if (!el) return;
  let showSecs = false;
  try { showSecs = localStorage.getItem(SECS_KEY) === '1'; } catch (_) { /* bỏ qua */ }
  el.innerHTML = `${FACE}<span class="clk-txt"><span class="clk-time"><span class="clk-d"></span><span class="clk-d"></span><span class="clk-colon" aria-hidden="true"><i></i><i></i></span><span class="clk-d"></span><span class="clk-d"></span><span class="clk-secs"><span class="clk-colon2" aria-hidden="true"><i></i><i></i></span><span class="clk-d"></span><span class="clk-d"></span></span></span><span class="clk-date"></span></span>`;
  el.tabIndex = 0;
  el.classList.toggle('with-secs', showSecs);
  const digits = [...el.querySelectorAll('.clk-d')];
  const colon = el.querySelector('.clk-colon'), date = el.querySelector('.clk-date');
  const hh = el.querySelector('.clk-hh'), mh = el.querySelector('.clk-mh'), sh = el.querySelector('.clk-sh');
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // chữ số: đổi thì lăn (số cũ trượt lên, số mới trồi lên)
  const setDigit = (box, ch, animate) => {
    const cur = box.dataset.v;
    if (cur === ch) return;
    box.dataset.v = ch;
    if (!animate || cur === undefined || reduce()) { box.innerHTML = `<span class="clk-dv">${ch}</span>`; return; }
    for (const old of box.querySelectorAll('.clk-dv.out')) old.remove();
    const old = box.querySelector('.clk-dv');
    if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 420); }
    const nu = document.createElement('span');
    nu.className = 'clk-dv in';
    nu.textContent = ch;
    box.appendChild(nu);
  };

  // kim: góc cộng dồn từ lúc mở trang để kim giây không quay ngược khi qua số 12
  let start = null;
  const hands = (now) => {
    const sec = Math.floor(now.getTime() / 1000);
    if (!start) start = { sec, s: now.getSeconds() * 6 };
    const s = start.s + (sec - start.sec) * 6;
    const m = (now.getMinutes() + now.getSeconds() / 60) * 6;
    const h = ((now.getHours() % 12) + now.getMinutes() / 60) * 30;
    sh.style.transform = `rotate(${s}deg)`;
    mh.style.transform = `rotate(${m}deg)`;
    hh.style.transform = `rotate(${h}deg)`;
  };

  let timer = 0, first = true;
  const tick = () => {
    const now = new Date();
    const p = clockParts(now, getLang());
    const ch = (p.hh + p.mm + p.ss).split('');
    digits.forEach((d, i) => setDigit(d, ch[i], !first));
    if (date.textContent !== p.date) date.textContent = p.date;
    colon.classList.toggle('dim', now.getSeconds() % 2 === 1);
    hands(now);
    el.title = p.full;
    el.setAttribute('aria-label', p.full);
    // tròn giờ: phát sáng một nhịp
    if (!first && now.getMinutes() === 0 && now.getSeconds() === 0 && !reduce()) {
      el.classList.remove('chime'); void el.offsetWidth; el.classList.add('chime');
    }
    first = false;
    clearTimeout(timer);
    timer = setTimeout(tick, 1000 - now.getMilliseconds() + 5);   // đúng đầu giây sau
  };
  tick();
  el.addEventListener('animationend', (e) => { if (e.animationName === 'clk-chime') el.classList.remove('chime'); });
  // bấm: bật / tắt hiện giây
  const toggle = () => {
    showSecs = !showSecs;
    el.classList.toggle('with-secs', showSecs);
    try { localStorage.setItem(SECS_KEY, showSecs ? '1' : '0'); } catch (_) { /* bỏ qua */ }
    if (!reduce()) { el.classList.remove('boing'); void el.offsetWidth; el.classList.add('boing'); }
  };
  el.addEventListener('click', toggle);
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  onLangChange(tick);
  // máy ngủ dậy / quay lại tab: cập nhật ngay
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });
  // bật vào lúc mở trang
  if (!reduce()) el.classList.add('pop');
}
