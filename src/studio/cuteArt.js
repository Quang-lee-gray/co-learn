// Hình nhân vật cho sân khấu Level 2 (bản 2.6, đổi phong cách ở bản 2.19): động vật, xe cộ, đồ vật quen thuộc, vũ khí đồ chơi.
// Tự thiết kế, vẽ theo lối vector phẳng của Scratch (src/studio/scratchStyle.js): viền mỗi mảng màu là chính màu đó đậm
// hơn, nét mảnh, mắt lòng trắng + con ngươi, đồ vật không có mặt, không má hồng / lấp lánh trang trí.
// Mỗi hình 2 trang phục (đổi trang phục là thành hoạt hình: chớp mắt, vẫy đuôi, bánh xe quay, cánh quạt quay…).
// Vẽ theo hướng "nhìn sang phải" (hướng 90°) khi hình có hướng; điểm xoay là tâm hình.

import { strokeFor } from './scratchStyle.js';

const O = '#26324A';
const wrap = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g stroke="${O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
const N = 'stroke="none"';

// ---- mặt cute dùng chung
const eye = (x, y, r = 4.2) => `<ellipse cx="${x}" cy="${y}" rx="${(r * 1.05).toFixed(2)}" ry="${(r * 1.3).toFixed(2)}" fill="#FFFFFF" stroke="#8A93A6" stroke-width="1.4"/><ellipse cx="${(x + r * 0.3).toFixed(2)}" cy="${(y + r * 0.15).toFixed(2)}" rx="${(r * 0.55).toFixed(2)}" ry="${(r * 0.7).toFixed(2)}" fill="${O}" ${N}/><circle cx="${(x + r * 0.45).toFixed(2)}" cy="${(y - r * 0.15).toFixed(2)}" r="${(r * 0.18).toFixed(2)}" fill="#fff" ${N}/>`;
const happy = (x, y, r = 4.2) => `<path d="M${x - r} ${y + 1} Q${x} ${y - r * 1.2} ${x + r} ${y + 1}" fill="none" stroke-width="2.6"/>`;
const eyes = (x1, x2, y, r, closed) => (closed ? happy(x1, y, r) + happy(x2, y, r) : eye(x1, y, r) + eye(x2, y, r));
const blush = (x, y, rx = 4) => `<ellipse data-fx="blush" cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.6}" fill="#FF8FAB" opacity=".75" ${N}/>`;   // bỏ khi đổi phong cách
const smile = (x, y, w = 3.5) => `<path d="M${x - w} ${y} Q${x} ${y + w * 1.1} ${x + w} ${y}" fill="none" stroke-width="2.4"/>`;
const none = () => '';   // đồ vật / xe cộ: không vẽ mặt (phong cách Scratch)
const catMouth = (x, y, w = 2.2) => `<path d="M${x - w * 2} ${y} Q${x - w} ${y + w * 1.3} ${x} ${y} Q${x + w} ${y + w * 1.3} ${x + w * 2} ${y}" fill="none" stroke-width="2.2"/>`;
const shine = () => '';   // phong cách Scratch: màu phẳng, không vệt bóng
const sparkle = (x, y, s = 1, c = '#FFD43B') => `<path data-fx="sparkle" d="M${x} ${y - 6 * s} Q${x + 1.2 * s} ${y - 1.2 * s} ${x + 6 * s} ${y} Q${x + 1.2 * s} ${y + 1.2 * s} ${x} ${y + 6 * s} Q${x - 1.2 * s} ${y + 1.2 * s} ${x - 6 * s} ${y} Q${x - 1.2 * s} ${y - 1.2 * s} ${x} ${y - 6 * s} Z" fill="${c}" stroke-width="1.6"/>`;
const magic = (x, y, s = 1, c = '#FFD43B') => `<path d="M${x} ${y - 6 * s} Q${x + 1.2 * s} ${y - 1.2 * s} ${x + 6 * s} ${y} Q${x + 1.2 * s} ${y + 1.2 * s} ${x} ${y + 6 * s} Q${x - 1.2 * s} ${y + 1.2 * s} ${x - 6 * s} ${y} Q${x - 1.2 * s} ${y - 1.2 * s} ${x} ${y - 6 * s} Z" fill="${c}" stroke-width="1.6"/>`;
// đường có viền: vẽ nét viền dày rồi nét màu mảnh hơn đè lên
const tube = (d, color, w = 5) => `<path d="${d}" fill="none" stroke="${strokeFor(color)}" stroke-width="${w + 2}"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
const starPath = (cx, cy, R, r = R * 0.48) => {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r : R;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * k).toFixed(1)} ${(cy + Math.sin(a) * k).toFixed(1)} `;
  }
  return d + 'Z';
};
// bánh xe: phase đổi góc nan hoa → quay
const wheel = (x, y, r, phase, tire = '#343A40', hub = '#CED4DA') => {
  const sp = phase ? `M${-r * 0.55} 0 L${r * 0.55} 0 M0 ${-r * 0.55} L0 ${r * 0.55}` : `M${-r * 0.4} ${-r * 0.4} L${r * 0.4} ${r * 0.4} M${-r * 0.4} ${r * 0.4} L${r * 0.4} ${-r * 0.4}`;
  return `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${tire}"/><circle r="${r * 0.58}" fill="${hub}" stroke-width="2"/><path d="${sp}" stroke-width="2"/><circle r="${r * 0.16}" fill="${O}" ${N}/></g>`;
};

// ================================================================ NHÂN VẬT ĐẠI DIỆN
// Qung — nhân vật chính (bản 2.14): cậu bé hoạt hình vẽ theo ảnh của tác giả phần mềm — tóc đen ngắn, mái lởm chởm rủ trán,
// áo thun tối màu có chấm xanh Cố Learn, quần jean, giày trắng. Trang phục 1: chân trái trước; trang phục 2: chân phải
// trước, vẫy tay, mắt cười (đổi qua lại là thành bước đi).
export function quang(p) {
  const SKIN = '#F6CFA8', HAIR = '#17181C', SHIRT = '#263244', JEANS = '#3B4A63';
  const legs = p
    ? `<rect x="44" y="76" width="9" height="13" rx="4" fill="${JEANS}"/><rect x="31" y="74" width="9" height="12" rx="4" fill="${JEANS}"/><ellipse cx="49" cy="90" rx="7" ry="3.6" fill="#F8FAFC"/><ellipse cx="34" cy="87" rx="7" ry="3.6" fill="#F8FAFC"/>`
    : `<rect x="31" y="76" width="9" height="13" rx="4" fill="${JEANS}"/><rect x="44" y="74" width="9" height="12" rx="4" fill="${JEANS}"/><ellipse cx="35" cy="90" rx="7" ry="3.6" fill="#F8FAFC"/><ellipse cx="50" cy="87" rx="7" ry="3.6" fill="#F8FAFC"/>`;
  const armL = tube('M30 60 Q24 67 23 74', SHIRT, 5.5) + `<circle cx="23" cy="76" r="4.2" fill="${SKIN}"/>`;
  const armR = p
    ? tube('M54 60 Q63 54 65 44', SHIRT, 5.5) + `<circle cx="65.5" cy="41.5" r="4.2" fill="${SKIN}"/>`
    : tube('M54 60 Q60 67 61 74', SHIRT, 5.5) + `<circle cx="61" cy="76" r="4.2" fill="${SKIN}"/>`;
  return wrap(84, 96, `${legs}
    <path d="M27 66 Q27 57 35 56 L49 56 Q57 57 57 66 L57 78 Q42 82 27 78 Z" fill="${SHIRT}"/>
    <path d="M37 56 Q42 60 47 56" fill="none" stroke="#475569" stroke-width="2"/><circle cx="50" cy="66" r="2.8" fill="#34D399" stroke-width="1.6"/>
    ${armL}${armR}
    <rect x="38" y="50" width="8" height="8" rx="2.5" fill="${SKIN}"/>
    <ellipse cx="21.5" cy="36" rx="4" ry="5.5" fill="${SKIN}"/><ellipse cx="62.5" cy="36" rx="4" ry="5.5" fill="${SKIN}"/>
    <ellipse cx="42" cy="34" rx="21" ry="20" fill="${SKIN}"/>
    <path d="M20 36 Q17 11 42 9 Q67 11 64 36 Q63 28 60 24 L56 26 L54 20 L48 24 L45 18 L40 23 L35 18 L31 23 L27 20 Q23 24 22 30 Z" fill="${HAIR}"/>
    <path d="M30 14 Q36 11 44 12" fill="none" stroke="#5B6474" stroke-width="2" opacity=".8"/>
    <path d="M29 29 Q33 27 37.5 28.5 M46.5 28.5 Q51 27 55 29" fill="none" stroke="${HAIR}" stroke-width="2.2"/>
    ${eyes(34, 50, 36, 4.2, p)}
    <path d="M37.5 44 Q42 48.5 46.5 44" fill="#FFFFFF" stroke-width="2"/>
    ${blush(27, 42, 3.6)}${blush(57, 42, 3.6)}${p ? sparkle(74, 30, 0.8) : ''}`);
}

// ================================================================ ĐỘNG VẬT
// Cáo Lua — nhân vật chính cũ (đến bản 2.14): cáo con khăn đỏ; vẫn giữ để dự án đã lưu mở được
export function fox(p) {
  const tail = p
    ? '<path d="M30 68 Q8 60 8 38 Q8 24 18 20 Q16 36 24 48 Q30 56 36 60 Z" fill="#FF8A3D"/><path d="M18 20 Q8 24 8 34 Q12 28 19 28 Z" fill="#FFF4E6"/>'
    : '<path d="M30 76 Q6 80 4 62 Q2 48 14 44 Q14 58 24 64 Q30 68 34 68 Z" fill="#FF8A3D"/><path d="M14 44 Q4 48 4 58 Q8 52 15 52 Z" fill="#FFF4E6"/>';
  const legs = p
    ? '<rect x="31" y="77" width="9" height="12" rx="4" fill="#7A3B12"/><rect x="53" y="77" width="9" height="12" rx="4" fill="#7A3B12"/>'
    : '<rect x="36" y="78" width="9" height="12" rx="4" fill="#7A3B12"/><rect x="48" y="78" width="9" height="12" rx="4" fill="#7A3B12"/>';
  const scarfEnd = p ? '<path d="M58 61 L76 64 L70 71 Z" fill="#E5383B"/>' : '<path d="M56 62 L66 76 L57 75 Z" fill="#E5383B"/>';
  return wrap(84, 92, `${tail}${legs}<ellipse cx="46" cy="68" rx="17" ry="14" fill="#FF8A3D"/><ellipse cx="46" cy="71" rx="10" ry="8" fill="#FFF4E6" ${N}/>
    ${scarfEnd}<path d="M29 56 Q46 64 63 56 L63 62 Q46 70 29 62 Z" fill="#E5383B"/>
    <path d="M26 26 L22 4 L40 16 Z" fill="#FF8A3D"/><path d="M66 26 L70 4 L52 16 Z" fill="#FF8A3D"/>
    <path d="M27.5 20 L25.5 10 L34 16.5 Z M64.5 20 L66.5 10 L58 16.5 Z" fill="#7A3B12" ${N}/>
    <path d="M20 38 Q20 14 46 14 Q72 14 72 38 Q72 50 62 54 L66 58 L56 56 Q46 60 36 56 L26 58 L30 54 Q20 50 20 38 Z" fill="#FF8A3D"/>
    <path d="M24 42 Q30 56 46 56 Q62 56 68 42 Q60 48 52 44 L46 48 L40 44 Q32 48 24 42 Z" fill="#FFF4E6" ${N}/>
    ${shine('M28 26 Q32 19 40 18')}${eyes(36, 56, 36, 4.6, p)}<ellipse cx="46" cy="46" rx="3" ry="2.2" fill="${O}" ${N}/>${catMouth(46, 48.5, 2)}
    ${blush(29, 44)}${blush(63, 44)}${p ? sparkle(76, 16, 0.9) : ''}`);
}

export function puppy(p) {
  const tail = p ? '<path d="M58 64 Q74 66 80 56 Q82 62 78 66 Q70 72 60 68 Z" fill="#F4C38B"/>' : '<path d="M58 64 Q72 60 74 46 Q78 50 76 56 Q72 66 60 68 Z" fill="#F4C38B"/>';
  const ears = p
    ? '<path d="M24 22 Q8 16 10 34 Q18 38 26 30 Z" fill="#A0612F"/><path d="M60 22 Q76 16 74 34 Q66 38 58 30 Z" fill="#A0612F"/>'
    : '<path d="M24 22 Q10 24 12 44 Q20 46 26 34 Z" fill="#A0612F"/><path d="M60 22 Q74 24 72 44 Q64 46 58 34 Z" fill="#A0612F"/>';
  return wrap(84, 84, `${tail}<rect x="30" y="68" width="9" height="13" rx="4" fill="#E0A96D"/><rect x="46" y="68" width="9" height="13" rx="4" fill="#E0A96D"/>
    <ellipse cx="42" cy="62" rx="18" ry="13" fill="#F4C38B"/><ellipse cx="42" cy="66" rx="9" ry="6" fill="#FFE8CC" ${N}/>
    <path d="M28 48 Q42 54 56 48 L56 52 Q42 58 28 52 Z" fill="#339AF0"/><circle cx="42" cy="56" r="3" fill="#FFD43B" stroke-width="2"/>
    <ellipse cx="42" cy="34" rx="21" ry="19" fill="#F4C38B"/>${ears}<ellipse cx="51" cy="30" rx="7" ry="6" fill="#E0A96D" ${N}/>
    ${shine('M27 24 Q31 18 38 17')}<ellipse cx="42" cy="42.5" rx="8" ry="5.6" fill="#FFE8CC" ${N}/>${p ? '<path d="M40 44.6 Q42 50 44 44.6 Z" fill="#FF6B81" stroke-width="1.6"/>' : ''}
    <ellipse cx="42" cy="39.6" rx="2.8" ry="2" fill="${O}" ${N}/>${catMouth(42, 42, 1.6)}${eyes(34, 50, 31, 4.2, false)}${blush(28, 40)}${blush(56, 40)}`);
}

export function rabbit(p) {
  const right = p
    ? '<path d="M40 38 Q46 18 62 16 Q66 24 48 40 Z" fill="#FFFFFF"/><path d="M44 34 Q50 22 59 20 Q60 25 47 35 Z" fill="#FFC9DE" ' + N + '/>'
    : '<path d="M40 38 Q40 6 50 6 Q58 10 48 40 Z" fill="#FFFFFF"/><path d="M43 34 Q44 12 49 12 Q53 15 46 34 Z" fill="#FFC9DE" ' + N + '/>';
  return wrap(72, 96, `<path d="M24 40 Q14 8 24 4 Q34 6 32 38 Z" fill="#FFFFFF"/><path d="M25 34 Q20 12 25 10 Q29 12 29 34 Z" fill="#FFC9DE" ${N}/>${right}
    <ellipse cx="26" cy="90" rx="8" ry="4.5" fill="#FFFFFF"/><ellipse cx="46" cy="90" rx="8" ry="4.5" fill="#FFFFFF"/>
    <circle cx="53" cy="80" r="5.5" fill="#FFFFFF"/><ellipse cx="36" cy="76" rx="16" ry="14" fill="#FFFFFF"/><ellipse cx="36" cy="79" rx="8" ry="7" fill="#FFF0F6" ${N}/>
    <ellipse cx="36" cy="50" rx="20" ry="17" fill="#FFFFFF"/>${eyes(29, 43, 49, 4, p)}
    <path d="M34 55.5 L38 55.5 L36 58 Z" fill="#FF8FAB" stroke-width="1.6"/>${catMouth(36, 58.4, 2)}<path d="M34.4 60 L34.4 62.6 L37.6 62.6 L37.6 60" fill="#FFFFFF" stroke-width="1.4"/>
    ${blush(24, 56)}${blush(48, 56)}${p ? '<path d="M50 70 L60 62 M58 58 L62 54 M56 60 L60 56" fill="none" stroke="#2F9E44" stroke-width="2.5"/><path d="M48 76 L58 64 L62 68 Z" fill="#FF922B" stroke-width="2"/>' : ''}`);
}

export function bear(p) {
  const arms = p
    ? '<ellipse cx="20" cy="64" rx="6" ry="9" fill="#B07A4F"/><ellipse cx="64" cy="50" rx="6" ry="10" fill="#B07A4F" transform="rotate(35 64 50)"/>'
    : '<ellipse cx="20" cy="64" rx="6" ry="9" fill="#B07A4F"/><ellipse cx="60" cy="64" rx="6" ry="9" fill="#B07A4F"/>';
  return wrap(80, 90, `<ellipse cx="29" cy="84" rx="8" ry="5" fill="#B07A4F"/><ellipse cx="51" cy="84" rx="8" ry="5" fill="#B07A4F"/>
    ${arms}<ellipse cx="40" cy="68" rx="19" ry="17" fill="#B07A4F"/><ellipse cx="40" cy="71" rx="12" ry="10" fill="#E7C4A0" ${N}/>
    <circle cx="20" cy="17" r="9" fill="#B07A4F"/><circle cx="60" cy="17" r="9" fill="#B07A4F"/><circle cx="20" cy="17" r="4.5" fill="#E7C4A0" ${N}/><circle cx="60" cy="17" r="4.5" fill="#E7C4A0" ${N}/>
    <ellipse cx="40" cy="34" rx="24" ry="21" fill="#B07A4F"/>${shine('M23 25 Q27 18 34 16')}
    <ellipse cx="40" cy="41" rx="10" ry="7.5" fill="#E7C4A0"/><ellipse cx="40" cy="38" rx="4" ry="3" fill="${O}" ${N}/>${catMouth(40, 41.5, 2.2)}
    ${eyes(30, 50, 30, 4, p)}${blush(23, 40)}${blush(57, 40)}<path d="M33 51 L40 54.5 L33 58 Z M47 51 L40 54.5 L47 58 Z" fill="#FA5252" stroke-width="2"/>`);
}

export function panda(p) {
  const K = '#2B2F38';
  const arms = p
    ? `<rect x="60" y="34" width="6" height="50" rx="3" fill="#51CF66"/><path d="M60 46 L66 46 M60 60 L66 60" stroke-width="2"/><path d="M66 40 Q76 34 78 26 Q70 30 66 36 Z" fill="#8CE99A" stroke-width="2"/>
       <ellipse cx="20" cy="64" rx="6" ry="9" fill="${K}"/><ellipse cx="60" cy="56" rx="6" ry="8" fill="${K}"/>`
    : `<ellipse cx="20" cy="64" rx="6" ry="9" fill="${K}"/><ellipse cx="60" cy="64" rx="6" ry="9" fill="${K}"/>`;
  const pe = (x) => (p ? happy(x, 33, 3.4) : `<circle cx="${x}" cy="33" r="3.6" fill="#fff" ${N}/><circle cx="${x + 0.6}" cy="33.4" r="2.1" fill="${O}" ${N}/><circle cx="${x + 1.3}" cy="32.4" r=".8" fill="#fff" ${N}/>`);
  return wrap(82, 90, `<ellipse cx="29" cy="84" rx="8" ry="5" fill="${K}"/><ellipse cx="51" cy="84" rx="8" ry="5" fill="${K}"/>
    <ellipse cx="40" cy="68" rx="19" ry="17" fill="#FFFFFF"/>${arms}
    <circle cx="20" cy="17" r="9" fill="${K}"/><circle cx="60" cy="17" r="9" fill="${K}"/>
    <ellipse cx="40" cy="34" rx="24" ry="21" fill="#FFFFFF"/>
    <ellipse cx="31" cy="33" rx="6.5" ry="8.5" transform="rotate(25 31 33)" fill="${K}" ${N}/><ellipse cx="49" cy="33" rx="6.5" ry="8.5" transform="rotate(-25 49 33)" fill="${K}" ${N}/>
    ${p ? `<g stroke="#fff">${pe(31)}${pe(49)}</g>` : pe(31) + pe(49)}<ellipse cx="40" cy="42" rx="3.4" ry="2.4" fill="${O}" ${N}/>${catMouth(40, 44.4, 2)}${blush(24, 44)}${blush(56, 44)}`);
}

export function pig(p) {
  const legs = p
    ? '<rect x="18" y="50" width="8" height="12" rx="3" fill="#FF8FAB"/><rect x="34" y="52" width="8" height="13" rx="3" fill="#FF8FAB"/><rect x="48" y="52" width="8" height="11" rx="3" fill="#FF8FAB"/><rect x="60" y="50" width="8" height="13" rx="3" fill="#FF8FAB"/>'
    : '<rect x="20" y="50" width="8" height="13" rx="3" fill="#FF8FAB"/><rect x="34" y="52" width="8" height="11" rx="3" fill="#FF8FAB"/><rect x="48" y="52" width="8" height="13" rx="3" fill="#FF8FAB"/><rect x="58" y="50" width="8" height="12" rx="3" fill="#FF8FAB"/>';
  return wrap(90, 68, `<path d="M13 36 Q5 36 6 30 Q8 25 12 28 Q14 32 10 33" fill="none" stroke-width="2.6"/>${legs}
    <ellipse cx="38" cy="40" rx="26" ry="17" fill="#FFB3C7"/>${shine('M22 30 Q30 25 40 25')}
    <path d="M54 20 L52 7 L62 15 Z" fill="#FF8FAB"/><path d="M72 15 L80 5 L80 20 Z" fill="#FF8FAB"/>
    <circle cx="66" cy="32" r="17" fill="#FFB3C7"/><ellipse cx="72" cy="38" rx="8" ry="6" fill="#FF8FAB"/>
    <ellipse cx="69.5" cy="38" rx="1.4" ry="2" fill="${O}" ${N}/><ellipse cx="74.5" cy="38" rx="1.4" ry="2" fill="${O}" ${N}/>
    ${eyes(61, 75, 26, 3.4, p)}${blush(56, 36, 3.6)}${p ? sparkle(84, 12, 0.7, '#FFE066') : ''}`);
}

export function chick(p) {
  const wings = p
    ? '<path d="M10 34 Q0 24 6 16 Q12 26 16 32 Z" fill="#FCC419"/><path d="M52 34 Q62 24 56 16 Q50 26 46 32 Z" fill="#FCC419"/>'
    : '<path d="M10 38 Q4 46 14 50 Q16 44 14 38 Z" fill="#FCC419"/><path d="M52 38 Q58 46 48 50 Q46 44 48 38 Z" fill="#FCC419"/>';
  return wrap(62, 68, `<path d="M24 58 L21 65 M24 58 L27 65 M38 58 L35 65 M38 58 L41 65" fill="none" stroke="#F08C00" stroke-width="2.6"/>
    ${wings}<circle cx="31" cy="36" r="23" fill="#FFE066"/><path d="M29 13 Q27 5 33 3 Q31 8 36 10" fill="none" stroke-width="2.6"/>${shine('M16 26 Q20 19 28 17')}
    ${eyes(23, 39, 33, 3.6, p)}<path d="M27 39 L35 39 L31 44 Z" fill="#FF922B" stroke-width="2"/>${blush(17, 41, 3.4)}${blush(45, 41, 3.4)}`);
}

export function elephant(p) {
  const trunk = p
    ? tube('M86 36 Q96 26 94 13', '#A5B4CC', 8) + '<circle cx="90" cy="5" r="2.6" fill="#74C0FC" stroke-width="1.6"/><circle cx="98" cy="7" r="2.2" fill="#74C0FC" stroke-width="1.6"/><circle cx="94" cy="-1" r="2" fill="#74C0FC" stroke-width="1.6"/>'
    : tube('M86 40 Q95 52 89 62', '#A5B4CC', 8);
  const legs = p
    ? '<rect x="20" y="56" width="11" height="17" rx="4" fill="#91A7C4"/><rect x="38" y="58" width="11" height="16" rx="4" fill="#91A7C4"/><rect x="52" y="58" width="11" height="15" rx="4" fill="#91A7C4"/><rect x="68" y="56" width="11" height="18" rx="4" fill="#91A7C4"/>'
    : '<rect x="22" y="56" width="11" height="18" rx="4" fill="#91A7C4"/><rect x="38" y="58" width="11" height="15" rx="4" fill="#91A7C4"/><rect x="52" y="58" width="11" height="16" rx="4" fill="#91A7C4"/><rect x="66" y="56" width="11" height="17" rx="4" fill="#91A7C4"/>';
  return wrap(104, 78, `<g transform="translate(0 2)"><path d="M15 40 Q6 46 8 55" fill="none" stroke-width="2.6"/>${legs}
    <ellipse cx="44" cy="44" rx="30" ry="22" fill="#A5B4CC"/>${shine('M24 32 Q34 24 46 24')}${trunk}
    <circle cx="72" cy="34" r="19" fill="#A5B4CC"/><path d="M63 22 Q45 22 47 40 Q49 54 63 50 Q67 40 63 22 Z" fill="#C3CFE2"/><path d="M60 28 Q52 30 53 40" fill="none" stroke="#FFC9DE" stroke-width="3" opacity=".8"/>
    ${p ? happy(77, 30, 3.8) : eye(77, 30, 3.8)}${blush(84, 39, 3.6)}<path d="M77 44 Q80 46 83 44" fill="none" stroke-width="2.2"/></g>`);
}

export function turtle(p) {
  const legs = p
    ? '<ellipse cx="22" cy="50" rx="7" ry="6" fill="#69DB7C"/><ellipse cx="60" cy="50" rx="7" ry="6" fill="#69DB7C"/>'
    : '<ellipse cx="27" cy="51" rx="7" ry="6" fill="#69DB7C"/><ellipse cx="55" cy="51" rx="7" ry="6" fill="#69DB7C"/>';
  return wrap(100, 60, `${legs}<path d="M12 40 L3 43 L12 46 Z" fill="#69DB7C"/>
    <circle cx="84" cy="32" r="12" fill="#69DB7C"/>
    <path d="M10 44 Q12 10 42 9 Q72 10 74 44 Z" fill="#2F9E44"/>
    <path d="M34 20 L50 20 L56 31 L50 42 L34 42 L28 31 Z" fill="#51CF66" stroke-width="2.2"/><path d="M34 20 L28 12 M50 20 L56 12 M28 31 L13 31 M56 31 L71 31" fill="none" stroke-width="2.2"/>
    ${shine('M20 26 Q24 17 32 14')}<path d="M8 42 Q42 50 76 42 L76 46 Q42 55 8 46 Z" fill="#FFD43B"/>
    ${p ? happy(87, 29, 3.4) : eye(87, 29, 3.4)}${smile(86, 36, 3)}${blush(91, 35, 3)}`);
}

// ================================================================ XE CỘ
export function bus(p) {
  return wrap(112, 64, `<path d="M6 14 Q6 6 14 6 L92 6 Q104 6 106 18 L108 46 Q108 52 102 52 L10 52 Q6 52 6 46 Z" fill="#FFC53D"/>
    <rect x="6" y="38" width="102" height="5" fill="#F08C00" ${N}/>${shine('M12 11 L60 11')}
    <rect x="14" y="14" width="16" height="15" rx="3" fill="#D0EBFF"/><rect x="34" y="14" width="16" height="15" rx="3" fill="#D0EBFF"/><rect x="54" y="14" width="16" height="15" rx="3" fill="#D0EBFF"/>
    <path d="M76 14 L96 14 Q101 14 102 22 L102 31 L76 31 Z" fill="#D0EBFF"/>${none(84, 95, 22, 2.8, p)}${none(97, 44, 3)}
    <circle cx="105" cy="34" r="2.6" fill="#FFF3BF" stroke-width="2"/>${wheel(28, 52, 9, p)}${wheel(86, 52, 9, p)}`);
}

export function plane(p) {
  const prop = p
    ? '<ellipse cx="109" cy="34" rx="2" ry="5" fill="#ADB5BD" stroke-width="2"/><ellipse cx="109" cy="34" rx="1.2" ry="13" fill="#ADB5BD" opacity=".45" stroke-width="1.2"/>'
    : '<ellipse cx="109" cy="34" rx="2.2" ry="13" fill="#ADB5BD" stroke-width="2"/>';
  return wrap(114, 62, `<path d="M48 26 L42 13 L52 13 L60 26 Z" fill="#74C0FC"/><path d="M10 30 L6 8 L20 8 L30 26 Z" fill="#4DABF7"/>
    <path d="M8 30 Q8 24 20 24 L84 24 Q102 24 108 34 Q102 44 84 44 L20 44 Q8 44 8 38 Z" fill="#F8F9FA"/>${shine('M22 28 L70 28')}
    <path d="M86 26 Q98 27 104 33 L88 33 Z" fill="#A5D8FF" stroke-width="2.4"/>
    <circle cx="40" cy="33" r="3.4" fill="#A5D8FF" stroke-width="2"/><circle cx="52" cy="33" r="3.4" fill="#A5D8FF" stroke-width="2"/><circle cx="64" cy="33" r="3.4" fill="#A5D8FF" stroke-width="2"/>
    <path d="M44 36 L36 58 L50 58 L62 36 Z" fill="#339AF0"/>
    ${prop}<circle cx="108" cy="34" r="3" fill="#FA5252" stroke-width="2"/>`);
}

export function heli(p) {
  const rotor = p ? '<rect x="30" y="4" width="44" height="5" rx="2.5" fill="#495057"/>' : '<rect x="8" y="4" width="88" height="5" rx="2.5" fill="#495057"/>';
  const tailRotor = p ? '<path d="M8 28 L8 40" stroke-width="3.4"/>' : '<path d="M2 34 L14 34" stroke-width="3.4"/>';
  return wrap(104, 74, `${rotor}<rect x="50" y="8" width="4" height="10" fill="#495057" stroke-width="2"/>
    <path d="M32 38 L8 32 L8 40 L32 48 Z" fill="#FF922B"/>${tailRotor}<circle cx="8" cy="34" r="2.4" fill="#ADB5BD" stroke-width="1.6"/>
    <path d="M36 68 L84 68 M44 60 L42 68 M74 60 L76 68" fill="none"/>
    <path d="M30 44 Q30 18 58 18 Q86 18 86 44 Q86 60 58 60 Q30 60 30 44 Z" fill="#FF922B"/>${shine('M38 32 Q42 24 52 22')}
    <path d="M60 24 Q80 24 82 42 L60 42 Z" fill="#D0EBFF"/>${none(68, 76, 33, 2.8, p)}${none(74, 50, 3)}${none(64, 48, 3)}`);
}

export function train(p) {
  const smoke = p
    ? '<circle cx="84" cy="8" r="7" fill="#F1F3F5" stroke-width="2"/><circle cx="96" cy="4" r="4.5" fill="#F1F3F5" stroke-width="2"/>'
    : '<circle cx="80" cy="10" r="6" fill="#F1F3F5" stroke-width="2"/><circle cx="91" cy="6" r="4" fill="#F1F3F5" stroke-width="2"/><circle cx="100" cy="3" r="2.6" fill="#F1F3F5" stroke-width="2"/>';
  return wrap(112, 84, `${smoke}<g transform="translate(0 10)">
    <path d="M72 28 L70 12 L84 12 L82 28 Z" fill="#343A40"/><rect x="68" y="9" width="18" height="5" rx="2" fill="#495057"/>
    <rect x="38" y="28" width="58" height="26" rx="10" fill="#339AF0"/>${shine('M46 33 L84 33')}<path d="M90 28 Q104 41 90 54" fill="#1C7ED6"/>
    <rect x="8" y="14" width="32" height="40" rx="4" fill="#FA5252"/><path d="M4 14 L44 14 L44 8 L4 8 Z" fill="#C92A2A"/>
    <rect x="15" y="20" width="18" height="14" rx="3" fill="#D0EBFF"/><circle cx="56" cy="41" r="3" fill="#FFD43B" stroke-width="2"/><circle cx="70" cy="41" r="3" fill="#FFD43B" stroke-width="2"/>
    <rect x="6" y="54" width="94" height="6" rx="2" fill="#343A40"/><path d="M98 54 L108 64 L96 64 Z" fill="#FFD43B"/>
    ${wheel(24, 62, 10, p, '#C92A2A', '#FFE066')}${wheel(56, 64, 8, p, '#C92A2A', '#FFE066')}${wheel(80, 64, 8, p, '#C92A2A', '#FFE066')}</g>`);
}

export function boat(p) {
  const waves = p
    ? '<path d="M0 76 Q8 82 16 76 T32 76 T48 76 T64 76 T80 76 T96 76 L96 88 L0 88 Z" fill="#74C0FC"/>'
    : '<path d="M0 76 Q8 70 16 76 T32 76 T48 76 T64 76 T80 76 T96 76 L96 88 L0 88 Z" fill="#74C0FC"/>';
  const flag = p ? '<path d="M46 4 L58 7 L46 11 Z" fill="#FA5252" stroke-width="2"/>' : '<path d="M46 4 L56 3 L58 10 L46 11 Z" fill="#FA5252" stroke-width="2"/>';
  return wrap(96, 88, `<g transform="translate(0 ${p ? 1.5 : 0})"><path d="M46 4 L46 58" fill="none"/>${flag}
    <path d="M49 12 L49 54 L80 54 Z" fill="#FFFFFF"/><path d="M43 18 L43 54 L20 54 Z" fill="#FFE066"/>${shine('M52 22 L52 46')}
    <path d="M8 58 L84 58 Q80 74 66 76 L28 76 Q12 74 8 58 Z" fill="#FA5252"/><path d="M12 63 L80 63" stroke="#FFFFFF" stroke-width="2" opacity=".8"/>
    ${none(38, 54, 68, 3, p)}${none(46, 72, 2.8)}</g>${waves}`);
}

export function bike(p) {
  const crank = p ? 'M44 46 L50 52' : 'M44 46 L38 40';
  return wrap(100, 66, `${wheel(22, 46, 16, p, '#495057', '#F1F3F5')}${wheel(78, 46, 16, p, '#495057', '#F1F3F5')}
    ${tube('M22 46 L44 46 L62 22 L36 22 Z M44 46 L36 22 M62 22 L78 46', '#FA5252', 3.4)}
    ${tube('M36 22 L33 14', '#495057', 3)}<path d="M26 13 Q33 10 41 13 L40 16 L27 16 Z" fill="#343A40"/>
    ${tube('M62 22 L60 12 L68 10', '#495057', 3)}
    <path d="M66 14 L82 14 L80 26 L68 26 Z" fill="#F4C38B" stroke-width="2.4"/><path d="M68 18 L80 18 M69 22 L79 22" stroke="#C08A52" stroke-width="1.4"/>
    <circle cx="71" cy="11" r="3" fill="#F06595" stroke-width="1.8"/><circle cx="77" cy="10" r="3" fill="#FFD43B" stroke-width="1.8"/>
    <path d="${crank}" stroke-width="3"/><circle cx="44" cy="46" r="4" fill="#FFD43B" stroke-width="2"/>`);
}

// ================================================================ ĐỒ VẬT QUEN THUỘC
export function bag(p) {
  return wrap(66, 74, `<path d="M24 14 Q33 1 42 14" fill="none" stroke-width="4"/>
    <rect x="8" y="12" width="50" height="58" rx="12" fill="#4DABF7"/>
    <path d="M8 30 Q8 12 20 12 L46 12 Q58 12 58 30 Q33 40 8 30 Z" fill="#339AF0"/>${shine('M15 22 Q18 16 26 16')}
    <rect x="29" y="30" width="8" height="7" rx="2" fill="#FFD43B" stroke-width="2"/>
    <rect x="15" y="44" width="36" height="20" rx="7" fill="#74C0FC"/>${none(26, 40, 52, 3, p)}${none(33, 57, 2.6)}${none(20, 56, 3)}${none(46, 56, 3)}`);
}

export function pencil(p) {
  return wrap(104, 36, `<rect x="4" y="8" width="13" height="20" rx="4" fill="#FF8FAB"/><rect x="15" y="8" width="7" height="20" fill="#ADB5BD"/>
    <rect x="22" y="8" width="58" height="20" fill="#FFD43B"/><path d="M22 14 L80 14 M22 22 L80 22" stroke="#F59F00" stroke-width="1.6"/>
    <path d="M80 8 L100 18 L80 28 Z" fill="#F4C38B"/><path d="M94 15 L100 18 L94 21 Z" fill="${O}" stroke-width="1.6"/>
    ${p ? none(44, 18, 3) + none(58, 18, 3) : none(44, 58, 18, 3, false)}${none(51, 22, 2.4)}${none(38, 23, 2.8)}${none(64, 23, 2.8)}`);
}

export function clock(p) {
  const body = `<path d="M18 62 L11 71 M52 62 L59 71" fill="none" stroke-width="4"/>
    <circle cx="17" cy="15" r="9" fill="#FFD43B"/><circle cx="53" cy="15" r="9" fill="#FFD43B"/><path d="M35 8 L35 13" stroke-width="3"/><rect x="28" y="5" width="14" height="5" rx="2.5" fill="#495057" stroke-width="2"/>
    <circle cx="35" cy="40" r="27" fill="#FA5252"/><circle cx="35" cy="40" r="20" fill="#FFFFFF"/>${shine('M16 30 Q20 20 30 16')}
    <path d="M35 24 L35 26.5 M35 53.5 L35 56 M19 40 L21.5 40 M48.5 40 L51 40" stroke-width="2"/>
    <path d="M35 40 L35 29 M35 40 L43 44" stroke-width="2.8"/><circle cx="35" cy="40" r="2" fill="${O}" ${N}/>${blush(24, 46, 3)}${blush(46, 46, 3)}`;
  return p
    ? wrap(72, 74, `<path d="M4 10 L0 5 M68 10 L72 5 M2 24 L-2 24 M70 24 L74 24" fill="none" stroke-width="2.6"/><g transform="rotate(-8 35 40)">${body}</g>`)
    : wrap(72, 74, body);
}

export function umbrella(p) {
  if (p) {
    return wrap(84, 88, `<path d="M42 4 L52 54 L32 54 Z" fill="#F06595"/><path d="M42 4 L42 54" stroke-width="2"/><rect x="34" y="34" width="16" height="5" rx="2" fill="#FFD43B" stroke-width="2"/>
      <path d="M42 54 L42 76 Q42 84 34 84 Q28 84 28 78" fill="none" stroke-width="4"/>`);
  }
  return wrap(84, 88, `<path d="M4 42 Q6 8 42 6 Q78 8 80 42 Q71 36 62 42 Q52 36 42 42 Q32 36 22 42 Q13 36 4 42 Z" fill="#F06595"/>
    <path d="M42 6 Q30 20 22 42 M42 6 L42 42 M42 6 Q54 20 62 42" fill="none" stroke-width="2.2"/>
    <circle cx="20" cy="28" r="3" fill="#FFFFFF" ${N}/><circle cx="34" cy="20" r="2.6" fill="#FFFFFF" ${N}/><circle cx="52" cy="22" r="3" fill="#FFFFFF" ${N}/><circle cx="66" cy="30" r="2.6" fill="#FFFFFF" ${N}/>
    <path d="M42 42 L42 76 Q42 84 34 84 Q28 84 28 78" fill="none" stroke-width="4"/><circle cx="42" cy="5" r="2.4" fill="#FFD43B" stroke-width="2"/>`);
}

export function bulb(p) {
  const glow = p ? '<circle cx="29" cy="28" r="27" fill="#FFF3BF" opacity=".9" stroke="none"/><path d="M29 -2 L29 2 M2 28 L-2 28 M56 28 L60 28 M8 8 L5 5 M50 8 L53 5" stroke="#FAB005" stroke-width="2.6"/>' : '';
  return wrap(58, 80, `${glow}<path d="M29 4 Q52 4 52 28 Q52 40 42 48 L40 58 L18 58 L16 48 Q6 40 6 28 Q6 4 29 4 Z" fill="${p ? '#FFE066' : '#F1F3F5'}"/>${shine('M14 22 Q16 12 24 10')}
    <rect x="18" y="58" width="22" height="12" rx="3" fill="#ADB5BD"/><path d="M18 62 L40 62 M18 66 L40 66" stroke-width="1.6"/><path d="M22 70 L36 70 L32 76 L26 76 Z" fill="#495057" stroke-width="2"/>
    ${none(22, 36, 30, 3.2, !p)}${none(29, 36, 2.8)}${none(16, 37, 3)}${none(42, 37, 3)}`);
}

export function cake(p) {
  const flame = p ? '<path d="M38 1 Q42 8 36 12 Q31 7 38 1 Z" fill="#FFD43B" stroke-width="2"/>' : '<path d="M36 1 Q41 7 36 12 Q31 7 36 1 Z" fill="#FFA94D" stroke-width="2"/>';
  return wrap(72, 80, `<ellipse cx="36" cy="73" rx="32" ry="5.5" fill="#E9ECEF"/>
    <rect x="8" y="44" width="56" height="27" rx="6" fill="#F8C4D4"/>
    <path d="M8 50 Q8 44 14 44 L58 44 Q64 44 64 50 Q60 56 56 50 Q52 58 46 50 Q40 58 34 50 Q28 58 22 50 Q16 56 8 50 Z" fill="#FFFFFF"/>
    <rect x="18" y="27" width="36" height="19" rx="5" fill="#FFE8CC"/><circle cx="24" cy="27" r="3.4" fill="#FA5252" stroke-width="2"/><circle cx="48" cy="27" r="3.4" fill="#FA5252" stroke-width="2"/>
    <rect x="33" y="13" width="6" height="14" rx="2" fill="#74C0FC" stroke-width="2"/>${flame}
    ${none(28, 44, 60, 3, p)}${none(36, 64, 2.6)}${none(21, 64, 3)}${none(51, 64, 3)}`);
}

export function milk(p) {
  return wrap(54, 78, `<path d="M44 20 L50 15 L50 68 L44 73 Z" fill="#DEE2E6"/><path d="M10 20 L27 6 L44 20 Z" fill="#E9ECEF"/><path d="M27 6 L33 2 L50 15 L44 20 Z" fill="#CED4DA"/>
    <circle cx="35" cy="12" r="3" fill="#339AF0" stroke-width="2"/>
    <rect x="10" y="20" width="34" height="53" fill="#FFFFFF"/><rect x="10" y="54" width="34" height="12" fill="#4DABF7"/>${shine('M15 26 L15 44')}
    ${none(21, 33, 36, 3, p)}${none(27, 42, 2.6)}${none(16, 43, 2.8)}${none(38, 43, 2.8)}<path d="M18 60 Q27 56 36 60" fill="none" stroke="#FFFFFF" stroke-width="2.2"/>`);
}

export function gift(p) {
  const lid = '<rect x="4" y="20" width="62" height="12" rx="3" fill="#9775FA"/><rect x="31" y="20" width="8" height="12" fill="#FFD43B" stroke-width="2"/><path d="M35 20 Q22 6 18 14 Q20 22 35 20 Z M35 20 Q48 6 52 14 Q50 22 35 20 Z" fill="#FFD43B" stroke-width="2.4"/>';
  return wrap(70, 72, `${p ? sparkle(14, 12, 0.8) + sparkle(58, 8, 0.6, '#FF8FAB') + sparkle(34, 4, 0.7, '#74C0FC') : ''}
    <rect x="8" y="30" width="54" height="38" rx="4" fill="#845EF7"/><rect x="31" y="30" width="8" height="38" fill="#FFD43B" stroke-width="2"/>
    ${p ? `<g transform="translate(10 -12) rotate(-18 35 26)">${lid}</g>` : lid}
    ${none(20, 50, 46, 3, p)}${none(35, 56, 3)}${none(15, 53, 3)}${none(55, 53, 3)}`);
}

// ================================================================ VŨ KHÍ ĐỒ CHƠI
export function sword(p) {
  return wrap(106, 36, `<path d="M30 12 L92 12 L103 18 L92 24 L30 24 Z" fill="#E9ECEF"/><path d="M32 16 L92 16" stroke="#FFFFFF" stroke-width="2"/><path d="M32 20 L94 20" stroke="#ADB5BD" stroke-width="1.4"/>
    <rect x="23" y="4" width="9" height="28" rx="3.5" fill="#FFD43B"/><circle cx="27.5" cy="18" r="2.6" fill="#4DABF7" stroke-width="1.6"/>
    <rect x="8" y="14" width="16" height="8" rx="3" fill="#A0612F"/><path d="M13 14 L13 22 M18 14 L18 22" stroke-width="1.6"/><circle cx="7" cy="18" r="5" fill="#FA5252"/>
    ${p ? sparkle(96, 8, 0.8, '#FFFFFF') + sparkle(70, 30, 0.5, '#FFE066') : ''}`);
}

export function shield(p) {
  return wrap(66, 76, `<path d="M33 4 Q48 10 62 8 Q64 44 33 72 Q2 44 4 8 Q18 10 33 4 Z" fill="#4DABF7"/>
    <path d="M33 11 Q46 16 56 14 Q57 42 33 63 Q9 42 10 14 Q20 16 33 11 Z" fill="#E7F5FF" stroke-width="2.4"/>
    <path d="${starPath(33, 35, 13)}" fill="#FFD43B" stroke-width="2.4"/>${shine('M14 18 Q14 30 18 38')}
    ${p ? sparkle(54, 10, 0.9, '#FFFFFF') + sparkle(12, 52, 0.55, '#FFE066') : ''}`);
}

export function bow(p) {
  const string = p ? '<path d="M14 6 L3 48 L14 90" fill="none" stroke="#868E96" stroke-width="1.6"/>' + tube('M3 48 L50 48', '#F4C38B', 2.4) + '<path d="M50 44 L58 48 L50 52 Z" fill="#F06595" stroke-width="2"/><path d="M3 44 L9 48 L3 52" fill="#FA5252" stroke-width="1.6"/>'
    : '<path d="M14 6 L14 90" fill="none" stroke="#868E96" stroke-width="1.6"/>';
  return wrap(60, 96, `${tube('M14 6 Q54 48 14 90', '#A0612F', 5)}${string}<rect x="30" y="40" width="8" height="16" rx="2.5" fill="#FA5252" stroke-width="2.4"/>
    <circle cx="14" cy="6" r="3" fill="#FFD43B" stroke-width="2"/><circle cx="14" cy="90" r="3" fill="#FFD43B" stroke-width="2"/>`);
}

export function arrow(p) {
  return wrap(94, 24, `${p ? '<path d="M2 3 L14 3 M0 21 L12 21" stroke="#74C0FC" stroke-width="2.4"/>' : ''}
    ${tube('M14 12 L78 12', '#F4C38B', 3.4)}<path d="M4 4 L20 10 L20 14 L4 20 L10 12 Z" fill="#FA5252" stroke-width="2.4"/>
    <path d="M76 8 L84 8 L84 16 L76 16 Z" fill="#FF8FAB" stroke-width="2.2"/><path d="M84 3 Q93 12 84 21 Z" fill="#F06595" stroke-width="2.4"/>`);
}

export function wand(p) {
  return wrap(92, 46, `${p ? '<circle cx="72" cy="16" r="18" fill="#FFF3BF" opacity=".85" stroke="none"/>' : ''}
    ${tube('M6 40 L60 18', '#845EF7', 4)}<path d="M8 38.5 L14 36" stroke="#FFFFFF" stroke-width="2.6"/>
    <path d="${starPath(72, 14, 12)}" fill="#FFD43B" stroke-width="2.6"/>${shine('M67 9 L70 6')}
    ${p ? magic(88, 6, 0.6, '#FF8FAB') + magic(86, 32, 0.55, '#74C0FC') + magic(54, 6, 0.5, '#FFE066') : ''}`);
}

export function hammer(p) {
  const tool = `<rect x="40" y="30" width="9" height="40" rx="3" fill="#FFD43B"/><path d="M40 52 L49 52 M40 60 L49 60" stroke-width="1.6"/>
    <rect x="16" y="8" width="57" height="26" rx="9" fill="#FA5252"/><rect x="8" y="10" width="11" height="22" rx="4.5" fill="#FF8FAB"/><rect x="70" y="10" width="11" height="22" rx="4.5" fill="#FF8FAB"/>${shine('M24 13 L50 13')}
    <path d="${starPath(44.5, 21, 6)}" fill="#FFE066" stroke-width="1.6"/>`;
  return p
    ? wrap(90, 76, `<path d="M6 44 L0 48 M8 54 L1 60 M14 62 L10 70" fill="none" stroke-width="2.6"/><g transform="rotate(-22 44 66)">${tool}</g>`)
    : wrap(90, 76, tool);
}

export function boomerang(p) {
  const b = `<path d="M12 10 Q4 12 6 20 L28 58 Q32 64 38 60 Q42 56 38 50 L22 22 L50 38 Q56 42 60 36 Q62 30 56 26 L20 8 Q16 6 12 10 Z" fill="#FF922B"/>
    <path d="M14 18 L30 50 M22 14 L52 30" stroke="#FFD43B" stroke-width="3"/><circle cx="16" cy="15" r="3" fill="#4DABF7" stroke-width="1.8"/>`;
  return wrap(70, 70, p ? `<g transform="rotate(90 34 34)">${b}</g>` : b);
}

// ================================================================ BÉ TÍ / BÉ NA (giữ cho dự án cũ — không hiện trong thư viện)
export function kid(girl, p) {
  const skin = '#FFE0C7', shirt = girl ? '#F783AC' : '#4DABF7', hairC = girl ? '#7A3B12' : '#5C3A21';
  const armR = p ? tube('M48 62 L60 46', skin, 5) : tube('M48 62 L54 78', skin, 5);
  const hair = girl
    ? `<circle cx="13" cy="40" r="8" fill="${hairC}"/><circle cx="59" cy="40" r="8" fill="${hairC}"/><path d="M14 38 Q12 12 36 12 Q60 12 58 38 Q54 26 46 24 Q40 30 30 26 Q22 28 14 38 Z" fill="${hairC}"/><circle cx="52" cy="20" r="4" fill="#FFD43B" stroke-width="2"/>`
    : `<path d="M14 36 Q12 12 36 12 Q60 12 58 36 Q54 24 44 22 Q36 28 22 26 Q16 30 14 36 Z" fill="${hairC}"/><path d="M34 13 Q36 4 42 6" fill="none" stroke-width="2.6"/>`;
  return wrap(72, 100, `<rect x="26" y="80" width="8" height="13" rx="3" fill="#495057"/><rect x="38" y="80" width="8" height="13" rx="3" fill="#495057"/>
    <ellipse cx="29" cy="94" rx="6" ry="3.4" fill="#FA5252"/><ellipse cx="43" cy="94" rx="6" ry="3.4" fill="#FA5252"/>
    ${tube('M24 62 L18 78', skin, 5)}${armR}<path d="M20 84 L24 58 L48 58 L52 84 Z" fill="${shirt}"/>
    <circle cx="36" cy="36" r="22" fill="${skin}"/>${hair}${eyes(28, 44, 38, 3.6, p)}${smile(36, 46, 3)}${blush(23, 45, 3.4)}${blush(49, 45, 3.4)}`);
}
