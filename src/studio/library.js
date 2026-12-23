// Thư viện nhân vật và phông nền của sân khấu (Level 2). Hình vẽ SVG tự thiết kế, màu phẳng, phong cách vẽ theo lối Scratch
// (src/studio/scratchStyle.js — áp cho mọi trang phục ở costume()).
// Mỗi trang phục vẽ theo hướng "nhìn sang phải" (hướng 90°); điểm xoay là tâm hình.
import * as C from './cuteArt.js';
import { restyle } from './scratchStyle.js';
import { KENNEY_SPRITES } from './kenneyLibrary.js';
import { NOTO_SPRITES } from './notoLibrary.js';
import { PEOPLE_SPRITES, LETTER_CHAR_SPRITES } from './peopleArt.js';
import { KENNEY_BACKDROPS, KENNEY_REDRAWN } from './kenneyBackdrops.js';
import { SCENE_BACKDROPS, REDRAWN_SVG } from './sceneBackdrops.js';

const O = '#26324A';
const wrap = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g stroke="${O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;

function robo(color, pose) {
  const arms = pose ? '<path d="M18 56 L6 44" fill="none"/><path d="M54 56 L66 68" fill="none"/>' : '<path d="M18 56 L7 68" fill="none"/><path d="M54 56 L65 44" fill="none"/>';
  const legs = pose ? '<rect x="19" y="78" width="9" height="15" rx="3" fill="#7A8AA8"/><rect x="44" y="76" width="9" height="15" rx="3" fill="#7A8AA8"/>'
    : '<rect x="23" y="76" width="9" height="15" rx="3" fill="#7A8AA8"/><rect x="40" y="78" width="9" height="15" rx="3" fill="#7A8AA8"/>';
  return wrap(72, 96, `<line x1="36" y1="6" x2="36" y2="15"/><circle cx="36" cy="6" r="4" fill="#FFC53D"/>${arms}${legs}
    <rect x="12" y="14" width="48" height="34" rx="12" fill="${color}"/><rect x="19" y="21" width="34" height="19" rx="8" fill="#EAF2FF"/>
    <circle cx="29" cy="30" r="4" fill="${O}" stroke="none"/><circle cx="44" cy="30" r="4" fill="${O}" stroke="none"/>
    <path d="M30 36 Q36.5 40 43 36" fill="none" stroke-width="2.5"/>
    <rect x="18" y="49" width="36" height="28" rx="9" fill="${color}"/><circle cx="36" cy="62" r="5" fill="#FFC53D"/>`);
}

function dog(tailUp) {
  const tail = tailUp ? '<path d="M14 40 Q4 26 10 18" fill="none" stroke-width="5"/>' : '<path d="M14 42 Q2 46 4 56" fill="none" stroke-width="5"/>';
  return wrap(92, 70, `${tail}<rect x="12" y="30" width="54" height="26" rx="12" fill="#F59F00"/>
    <rect x="18" y="54" width="9" height="13" rx="3" fill="#C77700"/><rect x="50" y="54" width="9" height="13" rx="3" fill="#C77700"/>
    <rect x="52" y="10" width="34" height="30" rx="11" fill="#F59F00"/><path d="M56 12 L52 2 L62 8 Z" fill="#C77700"/>
    <circle cx="74" cy="22" r="3.5" fill="${O}" stroke="none"/><rect x="80" y="26" width="9" height="7" rx="3" fill="${O}" stroke="none"/>
    <rect x="30" y="36" width="20" height="10" rx="4" fill="#FFE8CC"/>`);
}

function bird(up) {
  const wing = up ? '<path d="M26 30 Q22 6 42 10 Q40 24 36 32 Z" fill="#74C0FC"/>' : '<path d="M26 32 Q24 54 44 50 Q40 38 36 32 Z" fill="#74C0FC"/>';
  return wrap(76, 60, `<path d="M8 30 L-2 22 L2 36 Z" fill="#228BE6" transform="translate(6 0)"/>
    <ellipse cx="36" cy="32" rx="24" ry="17" fill="#339AF0"/>${wing}
    <circle cx="54" cy="24" r="10" fill="#339AF0"/><circle cx="57" cy="22" r="3" fill="${O}" stroke="none"/>
    <path d="M63 25 L74 28 L63 31 Z" fill="#FFA94D"/>`);
}

function fish(flip) {
  const tail = flip ? '<path d="M18 34 L2 20 L6 34 L2 48 Z" fill="#FF8787"/>' : '<path d="M18 34 L4 24 L2 34 L4 44 Z" fill="#FF8787"/>';
  return wrap(84, 64, `${tail}<ellipse cx="44" cy="34" rx="28" ry="20" fill="#FF6B6B"/>
    <path d="M40 15 Q50 4 58 16" fill="#FFA8A8"/><path d="M38 38 Q46 46 54 38" fill="#FFA8A8"/>
    <circle cx="60" cy="28" r="4.5" fill="#fff"/><circle cx="61" cy="28" r="2.2" fill="${O}" stroke="none"/>
    <path d="M66 38 Q70 40 72 38" fill="none" stroke-width="2.5"/>`);
}

function butterfly(open) {
  const wings = open
    ? '<ellipse cx="22" cy="24" rx="18" ry="16" fill="#DA77F2"/><ellipse cx="54" cy="24" rx="18" ry="16" fill="#DA77F2"/><ellipse cx="25" cy="46" rx="12" ry="10" fill="#F783AC"/><ellipse cx="51" cy="46" rx="12" ry="10" fill="#F783AC"/>'
    : '<ellipse cx="30" cy="26" rx="9" ry="17" fill="#DA77F2"/><ellipse cx="46" cy="26" rx="9" ry="17" fill="#DA77F2"/><ellipse cx="31" cy="46" rx="7" ry="9" fill="#F783AC"/><ellipse cx="45" cy="46" rx="7" ry="9" fill="#F783AC"/>';
  return wrap(76, 64, `${wings}<rect x="34" y="14" width="8" height="40" rx="4" fill="${O}"/>
    <path d="M36 14 Q30 4 26 4" fill="none" stroke-width="2"/><path d="M40 14 Q46 4 50 4" fill="none" stroke-width="2"/>`);
}

function rocket(big) {
  const flame = big ? '<path d="M14 26 L-2 18 L4 30 L-2 42 L14 34 Z" fill="#FF922B" transform="translate(4 0)"/>' : '<path d="M14 26 L6 22 L9 30 L6 38 L14 34 Z" fill="#FFD43B"/>';
  return wrap(100, 60, `${flame}<path d="M18 20 L66 20 Q90 20 96 30 Q90 40 66 40 L18 40 Z" fill="#E9ECEF"/>
    <path d="M24 20 L14 6 L38 20 Z" fill="#FA5252"/><path d="M24 40 L14 54 L38 40 Z" fill="#FA5252"/>
    <circle cx="62" cy="30" r="7" fill="#74C0FC"/><path d="M82 22 Q92 26 96 30 Q92 34 82 38 Z" fill="#FA5252"/>`);
}

function car(phase) {
  const spoke = phase ? 'M-6 0 L6 0 M0 -6 L0 6' : 'M-4 -4 L4 4 M-4 4 L4 -4';
  const wheel = (x) => `<g transform="translate(${x} 46)"><circle r="9" fill="#495057"/><path d="${spoke}" stroke="#ADB5BD" stroke-width="2.5"/></g>`;
  return wrap(96, 60, `<path d="M6 44 L6 32 Q8 24 20 24 L32 24 L42 10 L66 10 L78 24 L88 26 Q92 28 92 34 L92 44 Z" fill="#F03E3E"/>
    <path d="M46 14 L62 14 L70 24 L40 24 Z" fill="#D0EBFF"/><rect x="84" y="30" width="7" height="5" rx="2" fill="#FFE066"/>
    ${wheel(24)}${wheel(72)}`);
}

// ---------------------------------------------------------------- nhân vật bổ sung (bản 2.5)
function cat(step) {
  const legs = step
    ? '<rect x="24" y="50" width="8" height="18" rx="4" fill="#3B4252"/><rect x="50" y="50" width="8" height="18" rx="4" fill="#3B4252"/>'
    : '<rect x="30" y="50" width="8" height="18" rx="4" fill="#3B4252"/><rect x="44" y="50" width="8" height="16" rx="4" fill="#3B4252"/>';
  const tail = step ? '<path d="M18 44 Q4 40 6 22 Q8 12 14 14" fill="none" stroke-width="6"/>' : '<path d="M18 44 Q2 46 4 30 Q6 20 12 24" fill="none" stroke-width="6"/>';
  return wrap(88, 70, `${tail}${legs}<ellipse cx="40" cy="44" rx="23" ry="13" fill="#4C566A"/>
    <path d="M56 16 L56 2 L66 12 Z" fill="#4C566A"/><path d="M70 13 L78 1 L80 16 Z" fill="#4C566A"/>
    <circle cx="67" cy="27" r="15" fill="#4C566A"/><ellipse cx="74" cy="33" rx="8" ry="6" fill="#F8F9FA"/>
    <ellipse cx="66" cy="24" rx="3.2" ry="4" fill="#C0EB75"/><ellipse cx="76" cy="24" rx="3.2" ry="4" fill="#C0EB75"/>
    <circle cx="66.5" cy="24.5" r="1.6" fill="${O}" stroke="none"/><circle cx="76.5" cy="24.5" r="1.6" fill="${O}" stroke="none"/>
    <circle cx="80" cy="31" r="2" fill="#F783AC" stroke="none"/><path d="M80 34 L88 32 M80 36 L88 38" fill="none" stroke-width="1.6"/>`);
}

function dino(step) {
  const legs = step
    ? '<rect x="34" y="56" width="11" height="22" rx="5" fill="#2B8A3E"/><rect x="56" y="56" width="11" height="22" rx="5" fill="#2B8A3E"/>'
    : '<rect x="40" y="56" width="11" height="22" rx="5" fill="#2B8A3E"/><rect x="52" y="56" width="11" height="19" rx="5" fill="#2B8A3E"/>';
  return wrap(104, 82, `${legs}<path d="M30 30 L36 18 L42 30 L48 16 L54 30 L60 18 L64 30 Z" fill="#FFD43B"/>
    <path d="M4 52 Q24 44 34 32 Q50 24 66 32 Q74 38 74 52 Q70 64 52 64 Q30 64 4 52 Z" fill="#51CF66"/>
    <path d="M40 54 Q52 60 64 54" fill="none" stroke-width="2.5"/>
    <path d="M66 36 Q66 14 84 12 Q100 12 100 26 Q100 38 86 40 L74 42 Z" fill="#51CF66"/>
    <circle cx="86" cy="22" r="3.4" fill="${O}" stroke="none"/><path d="M88 32 Q94 33 98 30" fill="none" stroke-width="2.5"/>
    <path d="M74 44 L82 50" fill="none" stroke-width="4"/>`);
}

function dragon(up) {
  const wing = up
    ? '<path d="M40 34 Q30 4 58 6 Q54 18 60 22 Q50 26 50 36 Z" fill="#B197FC"/>'
    : '<path d="M40 38 Q22 58 50 62 Q50 52 58 48 Q50 44 50 36 Z" fill="#B197FC"/>';
  return wrap(98, 80, `<path d="M26 50 Q8 54 4 40 Q12 46 22 42" fill="none" stroke-width="5"/><path d="M2 38 L8 34 L8 42 Z" fill="#7048E8"/>
    <rect x="34" y="54" width="9" height="18" rx="4" fill="#5F3DC4"/><rect x="54" y="54" width="9" height="18" rx="4" fill="#5F3DC4"/>
    <ellipse cx="46" cy="46" rx="22" ry="15" fill="#845EF7"/><ellipse cx="50" cy="52" rx="13" ry="7" fill="#FFE066" stroke="none"/>${wing}
    <path d="M66 18 L64 6 L72 14 Z" fill="#FFE066"/><path d="M76 16 L80 4 L83 17 Z" fill="#FFE066"/>
    <path d="M60 36 Q60 16 78 16 Q96 18 96 32 Q94 42 80 42 Q68 44 60 36 Z" fill="#845EF7"/>
    <circle cx="80" cy="26" r="3.4" fill="${O}" stroke="none"/><circle cx="81" cy="25" r="1" fill="#fff" stroke="none"/>
    <circle cx="92" cy="32" r="1.6" fill="${O}" stroke="none"/><path d="M80 37 Q88 39 94 36" fill="none" stroke-width="2.2"/>`);
}

function penguin(flap) {
  const fl = flap ? '<path d="M18 40 Q4 30 6 20 Q16 30 22 34 Z" fill="#212529"/>' : '<path d="M18 40 Q6 52 10 62 Q18 52 22 46 Z" fill="#212529"/>';
  return wrap(64, 84, `<ellipse cx="22" cy="78" rx="8" ry="4" fill="#FF922B"/><ellipse cx="40" cy="78" rx="8" ry="4" fill="#FF922B"/>
    ${fl}<ellipse cx="32" cy="46" rx="22" ry="32" fill="#343A40"/><ellipse cx="36" cy="52" rx="14" ry="23" fill="#FFFFFF"/>
    <circle cx="40" cy="24" r="4" fill="#fff"/><circle cx="41" cy="24" r="2" fill="${O}" stroke="none"/>
    <path d="M48 28 L62 31 L48 35 Z" fill="#FF922B"/>`);
}

function frog(jump) {
  return jump
    ? wrap(96, 60, `<path d="M8 40 L26 34 L22 44 Z" fill="#2F9E44"/><path d="M10 50 L28 44 L24 54 Z" fill="#2F9E44"/>
      <ellipse cx="50" cy="34" rx="30" ry="15" fill="#69DB7C"/><ellipse cx="56" cy="40" rx="16" ry="6" fill="#D3F9D8" stroke="none"/>
      <circle cx="66" cy="18" r="8" fill="#69DB7C"/><circle cx="67" cy="18" r="4" fill="#fff"/><circle cx="68" cy="18" r="2" fill="${O}" stroke="none"/>
      <path d="M70 34 Q78 36 82 32" fill="none" stroke-width="2.5"/><path d="M74 44 L92 52 L88 42 Z" fill="#2F9E44"/>`)
    : wrap(72, 60, `<ellipse cx="20" cy="50" rx="13" ry="8" fill="#2F9E44"/><ellipse cx="50" cy="52" rx="10" ry="6" fill="#2F9E44"/>
      <ellipse cx="36" cy="38" rx="26" ry="18" fill="#69DB7C"/><ellipse cx="40" cy="44" rx="14" ry="8" fill="#D3F9D8" stroke="none"/>
      <circle cx="40" cy="16" r="9" fill="#69DB7C"/><circle cx="58" cy="18" r="9" fill="#69DB7C"/>
      <circle cx="41" cy="16" r="4.5" fill="#fff"/><circle cx="59" cy="18" r="4.5" fill="#fff"/><circle cx="42" cy="16" r="2.2" fill="${O}" stroke="none"/><circle cx="60" cy="18" r="2.2" fill="${O}" stroke="none"/>
      <path d="M50 34 Q58 38 66 32" fill="none" stroke-width="2.5"/>`);
}

function owl(blink) {
  const eyes = blink
    ? '<path d="M18 30 Q24 34 30 30 M38 30 Q44 34 50 30" fill="none" stroke-width="3"/>'
    : '<circle cx="24" cy="30" r="8" fill="#fff"/><circle cx="44" cy="30" r="8" fill="#fff"/><circle cx="26" cy="30" r="3.6" fill="' + O + '" stroke="none"/><circle cx="46" cy="30" r="3.6" fill="' + O + '" stroke="none"/>';
  return wrap(68, 78, `<path d="M10 14 L16 2 L24 12 Z" fill="#8D5524"/><path d="M44 12 L52 2 L58 14 Z" fill="#8D5524"/>
    <ellipse cx="34" cy="42" rx="26" ry="32" fill="#A0673A"/><ellipse cx="34" cy="52" rx="16" ry="19" fill="#F1D3B3"/>
    <path d="M24 50 Q28 54 32 50 M36 58 Q40 62 44 58 M26 62 Q30 66 34 62" fill="none" stroke-width="2"/>
    ${eyes}<path d="M30 36 L38 36 L34 44 Z" fill="#FAB005"/>
    <ellipse cx="26" cy="74" rx="6" ry="3" fill="#FAB005"/><ellipse cx="42" cy="74" rx="6" ry="3" fill="#FAB005"/>`);
}

function bee(up) {
  const wings = up
    ? '<ellipse cx="30" cy="12" rx="10" ry="12" fill="#E7F5FF" opacity=".95"/><ellipse cx="44" cy="12" rx="9" ry="11" fill="#E7F5FF" opacity=".95"/>'
    : '<ellipse cx="28" cy="20" rx="13" ry="8" fill="#E7F5FF" opacity=".95"/><ellipse cx="44" cy="20" rx="12" ry="7" fill="#E7F5FF" opacity=".95"/>';
  return wrap(76, 58, `<path d="M6 36 L14 32 L14 40 Z" fill="${O}"/>${wings}
    <ellipse cx="36" cy="36" rx="24" ry="16" fill="#FFD43B"/><path d="M26 22 Q22 36 26 50 M38 20 Q34 36 38 52" fill="none" stroke-width="6"/>
    <circle cx="60" cy="32" r="11" fill="#FFD43B"/><circle cx="64" cy="29" r="3" fill="${O}" stroke="none"/><path d="M62 37 Q66 39 70 36" fill="none" stroke-width="2"/>
    <path d="M60 22 Q60 12 66 10 M66 23 Q70 14 74 14" fill="none" stroke-width="2"/>`);
}

function octopus(wave) {
  const t = wave
    ? ['M14 50 Q4 62 12 74', 'M28 54 Q24 68 32 78', 'M44 54 Q50 68 42 78', 'M58 50 Q70 60 62 74']
    : ['M14 50 Q2 58 8 72', 'M28 54 Q20 66 26 78', 'M44 54 Q52 66 48 78', 'M58 50 Q72 58 66 72'];
  return wrap(76, 82, `${t.map((d) => `<path d="${d}" fill="none" stroke="#E64980" stroke-width="9"/>`).join('')}
    <path d="M8 44 Q6 6 38 6 Q70 6 68 44 Q66 58 38 58 Q10 58 8 44 Z" fill="#F06595"/>
    <circle cx="28" cy="30" r="6" fill="#fff"/><circle cx="48" cy="30" r="6" fill="#fff"/><circle cx="29" cy="31" r="3" fill="${O}" stroke="none"/><circle cx="49" cy="31" r="3" fill="${O}" stroke="none"/>
    <path d="M32 42 Q38 46 44 42" fill="none" stroke-width="2.5"/><circle cx="20" cy="16" r="3" fill="#FCC2D7" stroke="none"/><circle cx="56" cy="14" r="2" fill="#FCC2D7" stroke="none"/>`);
}

const SIMPLE = {
  ball: () => wrap(48, 48, '<circle cx="24" cy="24" r="20" fill="#FFD43B"/><path d="M6 20 Q24 30 42 20" fill="none" stroke-width="2.5"/><path d="M8 32 Q24 40 40 32" fill="none" stroke-width="2.5"/>'),
  star: () => wrap(56, 54, '<path d="M28 4 L35 20 L52 21 L39 32 L43 49 L28 40 L13 49 L17 32 L4 21 L21 20 Z" fill="#FCC419"/>'),
  apple: () => wrap(50, 54, '<path d="M25 16 Q8 8 6 28 Q6 48 20 50 Q25 48 30 50 Q44 48 44 28 Q42 8 25 16 Z" fill="#FA5252"/><path d="M25 16 Q24 8 28 4" fill="none" stroke-width="3"/><path d="M28 10 Q38 2 42 10 Q34 14 28 10 Z" fill="#51CF66"/>'),
  heart: () => wrap(52, 48, '<path d="M26 44 Q4 30 4 16 Q4 4 15 4 Q22 4 26 12 Q30 4 37 4 Q48 4 48 16 Q48 30 26 44 Z" fill="#F06595"/>'),
  meteor: () => wrap(60, 52, '<path d="M8 28 Q6 10 26 6 Q46 4 52 20 Q58 38 40 46 Q18 52 8 28 Z" fill="#868E96"/><circle cx="24" cy="22" r="5" fill="#ADB5BD"/><circle cx="38" cy="34" r="6" fill="#ADB5BD"/><circle cx="40" cy="16" r="3" fill="#ADB5BD"/>'),
  cloud: () => wrap(90, 54, '<path d="M18 46 Q4 46 6 34 Q8 24 20 26 Q22 8 40 10 Q52 2 62 14 Q78 10 80 26 Q90 30 86 40 Q84 46 74 46 Z" fill="#F8F9FA"/>'),
};

function coin(edge) {
  return edge
    ? wrap(48, 48, '<ellipse cx="24" cy="24" rx="7" ry="20" fill="#F59F00"/><line x1="24" y1="8" x2="24" y2="40" stroke="#FFE066" stroke-width="2"/>')
    : wrap(48, 48, '<circle cx="24" cy="24" r="20" fill="#FAB005"/><circle cx="24" cy="24" r="13" fill="#FFD43B"/><path d="M24 15 L24 33 M19 20 Q24 16 29 20 Q24 24 29 28 Q24 32 19 28" fill="none" stroke-width="2.5"/>');
}

const dims = (svg) => { const m = svg.match(/width="(\d+)" height="(\d+)"/); return { w: Number(m[1]), h: Number(m[2]) }; };
const costume = (svg) => ({ svg: restyle(svg), ...dims(svg) });

// Thứ tự hiển thị trong thư viện (theo nhóm): nhân vật chính Qung → động vật → xe cộ → đồ vật → vũ khí đồ chơi → Cún máy.
// Mã (khóa) của nhân vật đã phát hành giữ nguyên — dự án đã lưu vẫn mở được. hidden: không hiện trong thư viện (chỉ để mở dự án cũ).
const two = (f) => [costume(f(0)), costume(f(1))];
// bản 2.21: nhân vật mặc định là nhân vật do hoạ sĩ vẽ (Kenney, CC0) — Qung và hình tự vẽ ẩn khỏi thư viện (phụ huynh phản ánh trông "giống AI")
// nhóm của nhân vật Kenney; bộ con vật chỉ có phần đầu (Animal Pack) ẩn khỏi thư viện (phụ huynh: "sao có mỗi cái đầu")
const KENNEY_CAT = { kPersonM: 'people', kPersonF: 'people', kAdventurerM: 'people', kAdventurerF: 'people', kRobot: 'fantasy', kZombie: 'fantasy',
  kAlienGreen: 'fantasy', kAlienBlue: 'fantasy', kAlienPink: 'fantasy', kAlienYellow: 'fantasy', kAlienBeige: 'fantasy', kSlime: 'fantasy',
  kBee: 'animals', kLadybug: 'animals', kFrog: 'animals', kMouse: 'animals', kSnail: 'animals', kFish: 'animals', kWorm: 'animals' };
const HEAD_ONLY = new Set(['kDog', 'kRabbit', 'kPig', 'kPanda', 'kBear', 'kMonkey', 'kElephant', 'kGiraffe', 'kZebra', 'kHorse', 'kCow', 'kBuffalo', 'kGoat', 'kChicken', 'kChick', 'kDuck', 'kOwl', 'kParrot', 'kPenguin', 'kWhale', 'kNarwhal', 'kWalrus', 'kCrocodile', 'kHippo', 'kRhino', 'kGorilla', 'kSloth', 'kSnake', 'kMoose', 'kLadybug',
  // bản 2.21.0-beta.4: nhân vật người Kenney đầu to – thân lùn (gần như không thấy tay chân) → ẩn, thay bằng 12 bạn nhỏ có tay chân
  'kPersonM', 'kPersonF', 'kAdventurerM', 'kAdventurerF', 'kRobot', 'kZombie']);
const KENNEY_LIB = Object.fromEntries(Object.entries(KENNEY_SPRITES).map(([k, v]) => [k, { ...v, ...(KENNEY_CAT[k] ? { cat: KENNEY_CAT[k] } : {}), ...(HEAD_ONLY.has(k) ? { hidden: true } : {}) }]));
export const MAIN_SPRITE = 'kidNam';
export const SPRITES = {
  // bản 2.21.0-beta.4: 12 bạn nhỏ có tay chân có khớp (đứng, 4 nhịp đi, vẫy tay, nhảy, reo hò, suy nghĩ) — src/studio/peopleArt.js
  ...PEOPLE_SPRITES,
  quang: { name: { vi: 'Qung', en: 'Qung' }, costumes: two(C.quang), hidden: true },
  // nhân vật do hoạ sĩ vẽ (Kenney — CC0, bản 2.19): người, rô-bốt, người hành tinh, con vật, đồ vật; nhiều trang phục
  // (đứng, 8 bước đi, nhảy, cổ vũ…). Trang phục là ảnh PNG (src) thay vì SVG.
  ...KENNEY_LIB,
  // bản 2.21: con vật toàn thân, người, nhân vật tưởng tượng, khiêu vũ, nhạc cụ, thể thao, đồ ăn, thời trang, đồ vật (Noto Emoji
  // của Google, Apache 2.0) và chữ cái / chữ số — chia nhóm như thư viện của Scratch
  ...NOTO_SPRITES,
  ...LETTER_CHAR_SPRITES, // chữ cái / chữ số có mắt, miệng, tay chân
  // nhân vật chính cũ (đến bản 2.14) — ẩn khỏi thư viện, chỉ để mở dự án đã lưu
  fox: { name: { vi: 'Cáo Lua', en: 'Lua the Fox' }, costumes: two(C.fox), hidden: true },
  // động vật
  cat: { name: { vi: 'Mèo Mun', en: 'Mun the Cat' }, costumes: [costume(cat(0)), costume(cat(1))], hidden: true },
  puppy: { name: { vi: 'Cún con', en: 'Puppy' }, costumes: two(C.puppy), hidden: true },
  rabbit: { name: { vi: 'Thỏ trắng', en: 'Bunny' }, costumes: two(C.rabbit), hidden: true },
  bear: { name: { vi: 'Gấu nâu', en: 'Teddy bear' }, costumes: two(C.bear), hidden: true },
  panda: { name: { vi: 'Gấu trúc', en: 'Panda' }, costumes: two(C.panda), hidden: true },
  pig: { name: { vi: 'Heo hồng', en: 'Piggy' }, costumes: two(C.pig), hidden: true },
  chick: { name: { vi: 'Gà con', en: 'Chick' }, costumes: two(C.chick), hidden: true },
  elephant: { name: { vi: 'Voi con', en: 'Baby elephant' }, costumes: two(C.elephant), hidden: true },
  turtle: { name: { vi: 'Rùa con', en: 'Turtle' }, costumes: two(C.turtle), hidden: true },
  penguin: { name: { vi: 'Cánh cụt', en: 'Penguin' }, costumes: [costume(penguin(false)), costume(penguin(true))], hidden: true },
  frog: { name: { vi: 'Ếch xanh', en: 'Frog' }, costumes: [costume(frog(false)), costume(frog(true))], hidden: true },   // thay bằng kFrog
  owl: { name: { vi: 'Cú mèo', en: 'Owl' }, costumes: [costume(owl(false)), costume(owl(true))], hidden: true },
  bee: { name: { vi: 'Ong vàng', en: 'Bee' }, costumes: [costume(bee(true)), costume(bee(false))], hidden: true },   // thay bằng kBee
  octopus: { name: { vi: 'Bạch tuộc', en: 'Octopus' }, costumes: [costume(octopus(false)), costume(octopus(true))], hidden: true },
  dino: { name: { vi: 'Khủng long', en: 'Dino' }, costumes: [costume(dino(0)), costume(dino(1))], hidden: true },
  dragon: { name: { vi: 'Rồng con', en: 'Little dragon' }, costumes: [costume(dragon(true)), costume(dragon(false))], hidden: true },
  bird: { name: { vi: 'Chim', en: 'Bird' }, costumes: [costume(bird(true)), costume(bird(false))], hidden: true },
  fish: { name: { vi: 'Cá', en: 'Fish' }, costumes: [costume(fish(false)), costume(fish(true))], hidden: true },   // thay bằng kFish
  butterfly: { name: { vi: 'Bướm', en: 'Butterfly' }, costumes: [costume(butterfly(true)), costume(butterfly(false))], hidden: true },
  // xe cộ
  car: { name: { vi: 'Xe', en: 'Car' }, costumes: [costume(car(0)), costume(car(1))], hidden: true },
  bus: { name: { vi: 'Xe buýt', en: 'Bus' }, costumes: two(C.bus), hidden: true },
  plane: { name: { vi: 'Máy bay', en: 'Plane' }, costumes: two(C.plane), hidden: true },
  heli: { name: { vi: 'Trực thăng', en: 'Helicopter' }, costumes: two(C.heli), hidden: true },
  train: { name: { vi: 'Tàu hỏa', en: 'Train' }, costumes: two(C.train), hidden: true },
  boat: { name: { vi: 'Thuyền buồm', en: 'Sailboat' }, costumes: two(C.boat), hidden: true },
  bike: { name: { vi: 'Xe đạp', en: 'Bicycle' }, costumes: two(C.bike), hidden: true },
  rocket: { name: { vi: 'Tên lửa', en: 'Rocket' }, costumes: [costume(rocket(true)), costume(rocket(false))], hidden: true },
  // đồ vật quen thuộc
  bag: { name: { vi: 'Cặp sách', en: 'School bag' }, costumes: two(C.bag), hidden: true },
  pencil: { name: { vi: 'Bút chì', en: 'Pencil' }, costumes: two(C.pencil), hidden: true },
  clock: { name: { vi: 'Đồng hồ báo thức', en: 'Alarm clock' }, costumes: two(C.clock), hidden: true },
  umbrella: { name: { vi: 'Cái ô', en: 'Umbrella' }, costumes: two(C.umbrella), hidden: true },
  bulb: { name: { vi: 'Bóng đèn', en: 'Light bulb' }, costumes: two(C.bulb), hidden: true },
  cake: { name: { vi: 'Bánh kem', en: 'Cake' }, costumes: two(C.cake), hidden: true },
  milk: { name: { vi: 'Hộp sữa', en: 'Milk carton' }, costumes: two(C.milk), hidden: true },
  gift: { name: { vi: 'Hộp quà', en: 'Gift box' }, costumes: two(C.gift), hidden: true },
  apple: { name: { vi: 'Quả táo', en: 'Apple' }, costumes: [costume(SIMPLE.apple())], hidden: true },
  ball: { name: { vi: 'Bóng', en: 'Ball' }, costumes: [costume(SIMPLE.ball())], hidden: true },
  coin: { name: { vi: 'Đồng xu', en: 'Coin' }, costumes: [costume(coin(false)), costume(coin(true))], hidden: true },   // thay bằng kCoin
  star: { name: { vi: 'Ngôi sao', en: 'Star' }, costumes: [costume(SIMPLE.star())], hidden: true },   // thay bằng kStar
  heart: { name: { vi: 'Trái tim', en: 'Heart' }, costumes: [costume(SIMPLE.heart())], hidden: true },
  cloud: { name: { vi: 'Đám mây', en: 'Cloud' }, costumes: [costume(SIMPLE.cloud())], hidden: true },
  meteor: { name: { vi: 'Thiên thạch', en: 'Meteor' }, costumes: [costume(SIMPLE.meteor())], hidden: true },
  // vũ khí đồ chơi
  sword: { name: { vi: 'Kiếm đồ chơi', en: 'Toy sword' }, costumes: two(C.sword), hidden: true },
  shield: { name: { vi: 'Khiên', en: 'Shield' }, costumes: two(C.shield), hidden: true },
  bow: { name: { vi: 'Cung', en: 'Bow' }, costumes: two(C.bow), hidden: true },
  arrow: { name: { vi: 'Mũi tên', en: 'Arrow' }, costumes: two(C.arrow), hidden: true },
  wand: { name: { vi: 'Đũa phép', en: 'Magic wand' }, costumes: two(C.wand), hidden: true },
  hammer: { name: { vi: 'Búa đồ chơi', en: 'Toy hammer' }, costumes: two(C.hammer), hidden: true },
  boomerang: { name: { vi: 'Boomerang', en: 'Boomerang' }, costumes: two(C.boomerang), hidden: true },
  dog: { name: { vi: 'Cún máy', en: 'Robo-dog' }, costumes: [costume(dog(true)), costume(dog(false))], hidden: true },
  // chỉ để mở dự án cũ — không hiện trong thư viện. robo còn là hình dự phòng (nhân vật tự vẽ / mã nhân vật không còn)
  robo: { name: { vi: 'Rô-bô', en: 'Robo' }, costumes: [costume(robo('#4C7CF0', 0)), costume(robo('#4C7CF0', 1))], hidden: true },
  robo2: { name: { vi: 'Rô-bô Xanh lá', en: 'Green Robo' }, costumes: [costume(robo('#37B24D', 0)), costume(robo('#37B24D', 1))], hidden: true },
  boy: { name: { vi: 'Bé Tí', en: 'Ti' }, costumes: [costume(C.kid(false, 0)), costume(C.kid(false, 1))], hidden: true },
  girl: { name: { vi: 'Bé Na', en: 'Na' }, costumes: [costume(C.kid(true, 0)), costume(C.kid(true, 1))], hidden: true },
};
// mã hiện trong thư viện "Thêm nhân vật" (bỏ các mục hidden)
export const SPRITE_IDS = Object.keys(SPRITES).filter((k) => !SPRITES[k].hidden);

// ---------------------------------------------------------------- phông nền 480 × 360
const bg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">${body}</svg>`;
function gridBody() {
  let s = '<rect width="480" height="360" fill="#FFFFFF"/>';
  for (let x = 0; x <= 480; x += 20) s += `<line x1="${x}" y1="0" x2="${x}" y2="360" stroke="${x % 100 === 40 ? '#C9D3E3' : '#EDF1F7'}" stroke-width="1"/>`;
  for (let y = 0; y <= 360; y += 20) s += `<line x1="0" y1="${y}" x2="480" y2="${y}" stroke="${y % 100 === 80 ? '#C9D3E3' : '#EDF1F7'}" stroke-width="1"/>`;
  s += '<line x1="240" y1="0" x2="240" y2="360" stroke="#8C9BB5" stroke-width="1.5"/><line x1="0" y1="180" x2="480" y2="180" stroke="#8C9BB5" stroke-width="1.5"/>';
  const lab = (x, y, t) => `<text x="${x}" y="${y}" font-family="Nunito, sans-serif" font-size="11" fill="#667085">${t}</text>`;
  s += lab(244, 176, '0') + lab(436, 176, 'x 200') + lab(4, 176, '-200') + lab(244, 16, 'y 160') + lab(244, 354, '-160');
  return s;
}
// bản 2.21.0-beta.7: phông cũ vẽ lại cùng phong cách với thư viện mới (giữ nguyên mã phông — bài học, dự án cũ không đổi)
export const BACKDROPS = {
  blank: { name: { vi: 'Trắng', en: 'Blank' }, svg: bg('<rect width="480" height="360" fill="#FFFFFF"/>') },
  grid: { name: { vi: 'Lưới tọa độ', en: 'Coordinate grid' }, svg: bg(gridBody()) },
  sky: { name: { vi: 'Bầu trời', en: 'Sky' }, src: KENNEY_REDRAWN.sky },
  park: { name: { vi: 'Công viên', en: 'Park' }, src: KENNEY_REDRAWN.park },
  sea: { name: { vi: 'Đáy biển', en: 'Under the sea' }, svg: REDRAWN_SVG.sea },
  space: { name: { vi: 'Vũ trụ', en: 'Space' }, svg: REDRAWN_SVG.space },
  city: { name: { vi: 'Thành phố', en: 'City' }, svg: REDRAWN_SVG.city },
  forest: { name: { vi: 'Rừng cây', en: 'Forest' }, src: KENNEY_REDRAWN.forest },
  beach: { name: { vi: 'Bãi biển', en: 'Beach' }, src: KENNEY_REDRAWN.beach },
  desert: { name: { vi: 'Sa mạc', en: 'Desert' }, src: KENNEY_REDRAWN.desert },
  snow: { name: { vi: 'Xứ tuyết', en: 'Snowland' }, src: KENNEY_REDRAWN.snow },
  castle: { name: { vi: 'Lâu đài', en: 'Castle' }, src: KENNEY_REDRAWN.castle },
  classroom: { name: { vi: 'Lớp học', en: 'Classroom' }, svg: REDRAWN_SVG.classroom },
  night: { name: { vi: 'Đêm trăng', en: 'Moonlit night' }, src: KENNEY_REDRAWN.night },
  stadium: { name: { vi: 'Sân bóng', en: 'Football field' }, svg: REDRAWN_SVG.stadium },
  // bản 2.21.0-beta.6: thư viện phông nền kiểu Scratch — 16 cảnh ghép từ bộ Kenney (CC0, ảnh WebP) + 25 cảnh tự vẽ
  // (Âm nhạc, Trong nhà, Thể thao, Vũ trụ, Dưới nước, Mẫu); mỗi phông có nhóm (cat) để lọc như Scratch
  ...KENNEY_BACKDROPS,
  ...SCENE_BACKDROPS,
};
export const BACKDROP_IDS = Object.keys(BACKDROPS);

export const SOUNDS = {
  pop: { name: { vi: 'Bụp', en: 'Pop' }, dur: 0.15 },
  ding: { name: { vi: 'Đinh', en: 'Ding' }, dur: 0.5 },
  boing: { name: { vi: 'Boong', en: 'Boing' }, dur: 0.4 },
  drum: { name: { vi: 'Trống', en: 'Drum' }, dur: 0.25 },
  laser: { name: { vi: 'Tia la-de', en: 'Laser' }, dur: 0.35 },
  win: { name: { vi: 'Chiến thắng', en: 'Victory' }, dur: 0.9 },
};
export const SOUND_IDS = Object.keys(SOUNDS);

export function costumeOf(lib, idx) {
  const s = SPRITES[lib] || SPRITES[MAIN_SPRITE];
  return s.costumes[((idx % s.costumes.length) + s.costumes.length) % s.costumes.length];
}
