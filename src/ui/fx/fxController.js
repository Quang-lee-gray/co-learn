// Giao diện theo trời & theo ngày (bản 2.21.0-beta.19): mỗi máy lấy thời tiết thật nơi mình đang ở (trình duyệt hỏi quyền vị trí;
// không cho thì dùng thành phố mặc định của trung tâm), ghép với dịp lễ / mùa trong năm để chọn hiệu ứng hạt bay, phụ kiện logo,
// lời chúc. Hết dịp / trời đổi thì tự đổi lại. Hạt rơi liên tục ở mọi màn; trong khu lập trình thưa hơn (60%) và hơi mờ hơn cho đỡ
// rối mắt. Em tắt được trong ô thời tiết.
import { apiGet } from '../api.js';
import { getLang, onLangChange } from '../i18n.js';
import { occasionOn, occasionById, seasonOf, SEASON_NAME } from '../../fx/occasions.js';
import { weatherKind, tempFeel, KIND_NAME, FEEL_NAME, roundCoord } from '../../fx/weatherCore.js';
import { Ambient } from './ambient.js';
import { CssFx } from './cssFx.js';
import { applyLogoDeco, decoSvg } from './logoDeco.js';
import { applyWordmark } from './wordmark.js';
import { mocEmblem } from '../emblem.js';
import { gfxTier, gfxOpts, gfxSetting, setGfxSetting, gfxReason, deviceProfile, onGfxChange } from '../perf.js';

const LS_ON = 'rn.fxOn';
const LS_GEO = 'rn.fxGeo';        // { lat, lon, at } toạ độ đã làm tròn 0,1° | { denied: true, at }
const LS_WX = 'rn.fxWeather';     // { place, weather, at } lần đo gần nhất (để màn đăng nhập cũng có)
const LS_GREET = 'rn.fxGreetHidden'; // "<id>:<yyyy-mm-dd>" lời chúc đã đóng hôm nay
const POLL = 15 * 60_000;
const GEO_TTL = 6 * 3600_000;
const FX_VIEWS = new Set(['home', 'teacher', 'english']);

const TXT = {
  vi: { weather: 'Thời tiết', here: 'Vị trí máy này', useHere: 'Dùng vị trí máy này', fx: 'Hiệu ứng trang trí', on: 'Bật', off: 'Tắt',
    wind: 'Gió', updated: 'Cập nhật lúc', noWx: 'Chưa lấy được thời tiết (máy chủ không ra được Internet).', geoDenied: 'Máy này chưa cho lấy vị trí — đang dùng thành phố mặc định của trung tâm.',
    geoInsecure: 'Trình duyệt chỉ cho lấy vị trí khi vào bằng https — đang dùng thành phố mặc định.', close: 'Đóng', today: 'Hôm nay', season: 'Mùa',
    gfx: 'Đồ hoạ', gAuto: 'Tự động', gHigh: 'Cao', gMedium: 'Vừa', gLow: 'Thấp (máy yếu)', gNow: 'đang dùng',
    gNote: 'Tự động: app tự nhận biết máy rồi chọn mức đồ hoạ cho mượt.', gSlow: 'Máy bị giật nên đã tự hạ xuống mức này.',
    dDesktop: 'Máy tính', dTablet: 'Máy tính bảng', dPhone: 'Điện thoại', dCores: 'nhân', dGpuSoft: 'không có card đồ hoạ', dGpuWeak: 'card đồ hoạ yếu', dGpuStrong: 'card đồ hoạ mạnh' },
  en: { weather: 'Weather', here: 'This device', useHere: 'Use this device’s location', fx: 'Decorations', on: 'On', off: 'Off',
    gfx: 'Graphics', gAuto: 'Auto', gHigh: 'High', gMedium: 'Medium', gLow: 'Low (slow device)', gNow: 'in use',
    gNote: 'Auto: the app detects this device and picks a smooth graphics level.', gSlow: 'The device was lagging, so it stepped down to this level.',
    dDesktop: 'Computer', dTablet: 'Tablet', dPhone: 'Phone', dCores: 'cores', dGpuSoft: 'no graphics card', dGpuWeak: 'weak graphics', dGpuStrong: 'strong graphics',
    wind: 'Wind', updated: 'Updated', noWx: 'Weather unavailable (server is offline).', geoDenied: 'Location not allowed on this device — using the centre’s default city.',
    geoInsecure: 'Browsers only share location over https — using the default city.', close: 'Close', today: 'Today', season: 'Season' },
};
const tx = (k) => (TXT[getLang()] || TXT.vi)[k];
const nm = (o) => (o ? o[getLang()] || o.vi : '');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const readLS = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
const writeLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* hết chỗ / chế độ riêng tư */ } };
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// chọn hiệu ứng: dịp lễ trước, rồi thời tiết, rồi mùa
export function pickLook({ occasion, wx, season, isDay = true }) {
  const kind = wx ? weatherKind(wx.code) : null;
  const feel = wx ? tempFeel(wx.temp) : null;
  let fx = [], deco = null;
  if (occasion) { fx = [].concat(occasion.fx); deco = occasion.deco; }
  else if (kind === 'storm') fx = ['rain', 'storm'];
  else if (kind === 'rain') fx = ['rain'];
  else if (kind === 'drizzle') fx = ['drizzle'];
  else if (kind === 'snow' || feel === 'cold') fx = ['snow'];
  else if (kind === 'fog') fx = ['fog'];
  else if (feel === 'hot' && isDay && (kind === 'clear' || kind === 'partly')) fx = ['heat'];
  else if (season === 'autumn') fx = ['leaves'];
  else if (season === 'spring') fx = ['blossom'];
  if (!deco) {
    if (feel === 'cold') deco = 'scarf';
    else if (kind === 'storm') deco = 'storm';
    else if (kind === 'rain' || kind === 'drizzle') deco = 'rain';
    else if (kind === 'snow') deco = 'snow';
    else if (kind === 'fog') deco = 'fog';
    else if (kind === 'cloudy') deco = 'cloud';
    else if (kind === 'partly') deco = isDay ? 'partly' : 'cloud';
    else if (kind === 'clear') deco = isDay ? 'sun' : 'moon';
  }
  return { fx, deco, kind, feel };
}

let active = null;
// màn đăng nhập vẽ lại logo: gắn lại phụ kiện đang dùng
export function refreshLogoDeco() { if (active) active.applyLogos(); }
export function previewFx(p) { return active ? active.preview(p) : null; }
export function refreshWeather() { if (active) active.refresh(); }

export function startFx({ chip } = {}) {
  const amb = new Ambient();
  const light = new CssFx();
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const st = {
    on: localStorage.getItem(LS_ON) !== '0',
    data: readLS(LS_WX),      // { place, weather, at }
    preview: null,            // { occasion: id | 'none', weather: kind, temp } — chỉ để xem thử / kiểm thử
    geoNote: null,
    timer: 0,
    look: null,
  };
  let pop = null, greet = null;

  const now = () => new Date();
  function current() {
    const d = now();
    let occasion = occasionOn(d);
    let wx = st.data && st.data.weather ? st.data.weather : null;
    const lat = st.data && st.data.place ? st.data.place.lat : 21;
    if (st.preview) {
      if (st.preview.occasion) occasion = st.preview.occasion === 'none' ? null : occasionById(st.preview.occasion);
      if (st.preview.weather) {
        const code = { clear: 0, partly: 2, cloudy: 3, fog: 45, drizzle: 53, rain: 63, storm: 95, snow: 73 }[st.preview.weather] ?? 3;
        wx = { temp: st.preview.temp ?? 25, code, isDay: st.preview.isDay ?? true, wind: 8 };
      }
    }
    const season = seasonOf(d, lat);
    const look = pickLook({ occasion, wx, season, isDay: wx ? wx.isDay !== false : true });
    return { d, occasion, wx, season, ...look };
  }

  function viewOk() {
    const v = document.body.dataset.view;
    return !!document.querySelector('.auth-screen:not([hidden])') || !v || FX_VIEWS.has(v);
  }
  // hạt rơi liên tục ở mọi màn (cả khu lập trình, nhưng thưa và mờ hơn cho đỡ rối mắt)
  function fxAllowed() { return st.on && !reduce.matches && !document.hidden; }
  function syncView() {
    const full = viewOk();
    if (greet) greet.classList.toggle('show', full);
    // trang chủ / đăng nhập / quản trị: canvas đầy đủ; khu lập trình: hạt CSS nhẹ (robot vẫn chạy mượt)
    if (!fxAllowed()) { amb.stop(); light.stop(); return; }
    // mức đồ hoạ (src/ui/perf.js): Vừa / Thấp -> canvas thưa hơn, nhịp chậm hơn; khu lập trình ở mức Thấp không có hạt rơi
    const g = gfxOpts();
    amb.setDensity(g.density); amb.frameMs = g.frameMs;
    if (full) { light.stop(); amb.start(); } else if (!g.codingFx) { amb.stop(); light.stop(); } else { amb.stop(); light.start(st.look ? st.look.fx : [], g.codingFx); }
  }

  // logo chữ dịp lễ (src/ui/fx/wordmark.js) trên thanh trên cùng; tắt hiệu ứng trang trí thì chữ trở lại như thường
  function paintWordmark() {
    const occ = st.on && st.look && st.look.occasion ? st.look.occasion.id : null;
    document.querySelectorAll('.brand-name').forEach((el) => applyWordmark(el, occ));
  }

  function paint() {
    const c = current();
    st.look = c;
    const b = document.body.dataset;
    if (c.occasion) b.occasion = c.occasion.id; else delete b.occasion;
    if (c.kind) b.weather = c.kind; else delete b.weather;
    if (c.feel) b.feel = c.feel; else delete b.feel;
    b.season = c.season;
    document.documentElement.style.setProperty('--fx-hue', c.occasion ? c.occasion.hue : 'transparent');
    const deco = st.on ? c.deco : null;
    document.querySelectorAll('.brand-logo, .auth-emblem').forEach((el) => applyLogoDeco(el, deco));
    paintWordmark();
    renderChip(c);
    renderGreet(c);
    amb.set(c.fx);
    syncView();
    if (pop) renderPop();
  }

  // ô thời tiết trên thanh trên cùng: biểu tượng + nhiệt độ
  function renderChip(c) {
    if (!chip) return;
    const icon = c.kind ? ({ clear: c.wx && c.wx.isDay === false ? 'moon' : 'sun', partly: 'partly', cloudy: 'cloud', fog: 'fog', drizzle: 'rain', rain: 'rain', storm: 'storm', snow: 'snow' }[c.kind]) : null;
    const temp = c.wx ? `${Math.round(c.wx.temp)}°` : '–°';
    const label = c.wx ? `${tx('weather')}: ${nm(KIND_NAME[c.kind])}, ${Math.round(c.wx.temp)}°C` : tx('weather');
    chip.innerHTML = `<span class="wx-ico">${icon ? decoSvg(icon).replace('viewBox="0 0 120 120"', 'viewBox="82 -2 42 48"').replace('class="logo-deco-svg"', 'class="wx-svg"') : ''}</span><b class="wx-t">${temp}</b>`;
    chip.title = label + (c.occasion ? ' · ' + nm(c.occasion.name) : '');
    chip.setAttribute('aria-label', chip.title);
    chip.dataset.kind = c.kind || '';
    chip.hidden = false;
  }

  function renderGreet(c) {
    const key = c.occasion ? `${c.occasion.id}:${ymd(c.d)}` : '';
    const hide = !c.occasion || !st.on || localStorage.getItem(LS_GREET) === key;
    if (hide) { if (greet) { greet.remove(); greet = null; } return; }
    if (!greet) {
      greet = document.createElement('div');
      greet.className = 'fx-greet'; greet.setAttribute('role', 'status');
      document.body.appendChild(greet);
      greet.addEventListener('click', (e) => {
        if (!e.target.closest('.fx-greet-x')) return;
        localStorage.setItem(LS_GREET, greet.dataset.key); greet.remove(); greet = null;
      });
    }
    if (greet.dataset.key === key && greet.dataset.lang === getLang()) return;
    greet.dataset.key = key; greet.dataset.lang = getLang();
    greet.style.setProperty('--g', c.occasion.hue);
    greet.innerHTML = `<span class="fx-greet-ico">${mocEmblem(30, 'fg')}<span class="logo-deco">${decoSvg(c.occasion.deco)}</span></span>
      <span class="fx-greet-txt"><b>${esc(nm(c.occasion.greet))}</b><small>${esc(nm(c.occasion.name))}</small></span>
      <button type="button" class="fx-greet-x" aria-label="${esc(tx('close'))}" title="${esc(tx('close'))}">×</button>`;
  }

  // dòng "Đồ hoạ": chọn Tự động / Cao / Vừa / Thấp + máy này là máy gì
  function gfxRow() {
    const mode = gfxSetting(), tier = gfxTier(), pf = deviceProfile();
    const lbl = { high: tx('gHigh'), medium: tx('gMedium'), low: tx('gLow') };
    const dev = [tx({ desktop: 'dDesktop', tablet: 'dTablet', phone: 'dPhone' }[pf.device])];
    if (pf.cores) dev.push(pf.cores + ' ' + tx('dCores'));
    if (pf.mem) dev.push(pf.mem + ' GB RAM');
    if (pf.gpu === 'software') dev.push(tx('dGpuSoft')); else if (pf.gpu === 'weak') dev.push(tx('dGpuWeak')); else if (pf.gpu === 'strong') dev.push(tx('dGpuStrong'));
    const opt = (v, t) => `<option value="${v}"${mode === v ? ' selected' : ''}>${esc(t)}</option>`;
    return `<div class="wx-pop-row wx-gfx-row" title="${esc(tx('gNote'))}"><label for="wxGfx">${esc(tx('gfx'))}</label>
        <select id="wxGfx" class="wx-gfx" data-tier="${tier}">${opt('auto', tx('gAuto') + (mode === 'auto' ? ' · ' + lbl[tier] : ''))}${opt('high', lbl.high)}${opt('medium', lbl.medium)}${opt('low', lbl.low)}</select></div>
      <p class="wx-gfx-dev">${esc(dev.join(' · '))}${gfxReason() === 'slow' ? '<br>' + esc(tx('gSlow')) : ''}</p>`;
  }

  function renderPop() {
    const c = st.look || current();
    const p = st.data && st.data.place;
    const placeName = p ? (p.source === 'device' ? tx('here') : p.name || '') : '';
    const wx = c.wx;
    const at = st.data && st.data.at ? new Date(st.data.at) : null;
    const canGeo = window.isSecureContext && 'geolocation' in navigator && !(p && p.source === 'device');
    pop.innerHTML = `<div class="wx-pop-head">
        <span class="wx-pop-ico">${c.kind ? decoSvg({ clear: wx && wx.isDay === false ? 'moon' : 'sun', partly: 'partly', cloudy: 'cloud', fog: 'fog', drizzle: 'rain', rain: 'rain', storm: 'storm', snow: 'snow' }[c.kind]).replace('viewBox="0 0 120 120"', 'viewBox="82 -2 42 48"') : ''}</span>
        <div><b class="wx-pop-temp">${wx ? Math.round(wx.temp) + '°C' : '–'}</b>
        <span class="wx-pop-kind">${wx ? esc(nm(KIND_NAME[c.kind])) + ' · ' + esc(nm(FEEL_NAME[c.feel])) : esc(tx('noWx'))}</span></div></div>
      <dl class="wx-pop-dl">
        ${placeName ? `<dt>${esc(tx('weather'))}</dt><dd>${esc(placeName)}</dd>` : ''}
        ${wx && wx.wind !== null && wx.wind !== undefined ? `<dt>${esc(tx('wind'))}</dt><dd>${wx.wind} km/h</dd>` : ''}
        <dt>${esc(tx('season'))}</dt><dd>${esc(nm(SEASON_NAME[c.season]))}</dd>
        ${c.occasion ? `<dt>${esc(tx('today'))}</dt><dd class="wx-pop-occ" style="--g:${c.occasion.hue}">${esc(nm(c.occasion.name))}</dd>` : ''}
      </dl>
      ${st.geoNote ? `<p class="wx-pop-note">${esc(tx(st.geoNote))}</p>` : ''}
      <div class="wx-pop-row"><span>${esc(tx('fx'))}</span>
        <button type="button" class="wx-toggle" role="switch" aria-checked="${st.on}" data-act="fx">${esc(tx(st.on ? 'on' : 'off'))}</button></div>
      ${gfxRow()}
      ${canGeo ? `<button type="button" class="btn btn-ghost wx-geo" data-act="geo">${esc(tx('useHere'))}</button>` : ''}
      ${at ? `<p class="wx-pop-at" title="Weather data by Open-Meteo.com (CC BY 4.0)">${esc(tx('updated'))} ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}</p>` : ''}`;
  }

  function openPop() {
    if (pop) { closePop(); return; }
    pop = document.createElement('div');
    pop.className = 'wx-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', tx('weather'));
    document.body.appendChild(pop);
    const r = chip.getBoundingClientRect();
    pop.style.top = Math.round(r.bottom + 8) + 'px';
    pop.style.right = Math.max(8, Math.round(window.innerWidth - r.right - 40)) + 'px';
    renderPop();
    chip.setAttribute('aria-expanded', 'true');
    pop.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'fx') { st.on = !st.on; localStorage.setItem(LS_ON, st.on ? '1' : '0'); paint(); }
      if (b.dataset.act === 'geo') { writeLS(LS_GEO, null); await locate(true); refresh(); }
    });
    pop.addEventListener('change', (e) => { if (e.target.matches('.wx-gfx')) { setGfxSetting(e.target.value); renderPop(); } });
    setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
  }
  function outside(e) { if (pop && !pop.contains(e.target) && !chip.contains(e.target)) closePop(); }
  function closePop() {
    if (!pop) return;
    pop.remove(); pop = null;
    chip.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
  }

  // vị trí của máy: hỏi trình duyệt (chỉ chạy được trên https / localhost), làm tròn 0,1° rồi nhớ 6 giờ
  function locate(force = false) {
    return new Promise((resolve) => {
      const saved = readLS(LS_GEO);
      if (!force && saved && Date.now() - saved.at < GEO_TTL) { st.geoNote = saved.denied ? 'geoDenied' : null; return resolve(saved.denied ? null : saved); }
      if (!window.isSecureContext || !('geolocation' in navigator)) { st.geoNote = 'geoInsecure'; return resolve(null); }
      navigator.geolocation.getCurrentPosition(
        (pos) => { const g = { lat: roundCoord(pos.coords.latitude), lon: roundCoord(pos.coords.longitude), at: Date.now() }; writeLS(LS_GEO, g); st.geoNote = null; resolve(g); },
        (err) => { if (err && err.code === 1) writeLS(LS_GEO, { denied: true, at: Date.now() }); st.geoNote = 'geoDenied'; resolve(null); },
        { maximumAge: GEO_TTL, timeout: 10000, enableHighAccuracy: false },
      );
    });
  }

  async function refresh() {
    clearTimeout(st.timer);
    st.timer = setTimeout(refresh, POLL);
    if (!document.body.dataset.role || document.hidden) return; // chưa đăng nhập / tab ẩn: để lần sau
    const g = await locate();
    try {
      const q = g ? `?lat=${g.lat}&lon=${g.lon}` : '';
      const res = await apiGet('weather' + q, { timeout: 12000 });
      if (res && res.weather) { st.data = { place: res.place, weather: res.weather, at: Date.now() }; writeLS(LS_WX, st.data); }
      else if (res) st.data = { place: res.place, weather: st.data && st.data.weather, at: st.data && st.data.at };
    } catch (_) { /* mất mạng: giữ số cũ */ }
    paint();
  }

  if (chip) {
    chip.addEventListener('click', openPop);
    chip.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
  // đổi màn (trang chủ ↔ khu lập trình) / đăng nhập: bật – tắt lớp hạt
  let wasRole = !!document.body.dataset.role;
  new MutationObserver(() => {
    const role = !!document.body.dataset.role;
    if (role && !wasRole) refresh();
    wasRole = role;
    syncView();
    closePop();
  }).observe(document.body, { attributes: true, attributeFilter: ['data-view', 'data-role'] });
  document.addEventListener('visibilitychange', () => { if (document.hidden) amb.stop(); else { paint(); if (st.data && Date.now() - (st.data.at || 0) > POLL) refresh(); } });
  if (reduce.addEventListener) reduce.addEventListener('change', paint);
  onLangChange(paint);
  onGfxChange(() => { syncView(); if (pop) renderPop(); });
  // logo chữ đang ẩn (màn hẹp) thì chưa đo được -> đo lại khi màn rộng ra
  window.addEventListener('resize', () => { if (document.querySelector('.brand-wm[data-ok="0"]')) { document.querySelectorAll('.brand-wm').forEach((w) => { w.dataset.ok = ''; }); paintWordmark(); } });
  // qua nửa đêm: dịp lễ đổi — kiểm tra lại mỗi phút (rẻ)
  let day = ymd(now());
  setInterval(() => { const d = ymd(now()); if (d !== day) { day = d; paint(); } }, 60_000);

  const api = {
    paint,
    refresh,
    // xem thử (Cài đặt của thầy cô / kiểm thử): { occasion: id | 'none' | null, weather: kind | null, temp, isDay }
    preview(p) { st.preview = p && (p.occasion || p.weather) ? p : null; paint(); return st.look; },
    state: () => ({ on: st.on, light: light.running, look: st.look && { occasion: st.look.occasion && st.look.occasion.id, kind: st.look.kind, feel: st.look.feel, fx: st.look.fx, deco: st.look.deco, season: st.look.season }, running: amb.running || light.running, canvas: amb.running, place: st.data && st.data.place }),
    applyLogos() { const deco = st.on && st.look ? st.look.deco : null; document.querySelectorAll('.brand-logo, .auth-emblem').forEach((el) => applyLogoDeco(el, deco)); paintWordmark(); },
  };
  active = api;
  paint();
  refresh();
  return api;
}
