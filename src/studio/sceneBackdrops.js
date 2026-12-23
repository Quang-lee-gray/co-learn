// Phông nền tự vẽ (bản 2.21.0-beta.6) cho các nhóm của thư viện phông nền kiểu Scratch mà bộ Kenney không có:
// Âm nhạc, Trong nhà, Thể thao, Vũ trụ, Dưới nước, Mẫu. Vẽ phẳng bằng SVG 480 × 360, cùng tông màu dịu với phông Kenney.
// Tự vẽ hoàn toàn (không sao chép phông nền của Scratch).

const bg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">${body}</svg>`;
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const circ = (cx, cy, r, fill, extra = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
const grad = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
function rng(seed) { let s = seed; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
const stars = (n, h, seed, col = '#FFFFFF') => { const r = rng(seed); let s = ''; for (let i = 0; i < n; i++) s += circ((r() * 480).toFixed(0), (r() * h).toFixed(0), (r() * 1.5 + 0.5).toFixed(1), col, `opacity="${(r() * 0.5 + 0.5).toFixed(2)}"`); return s; };
// sàn gỗ phối cảnh: các ván hội tụ về điểm giữa
function planks(y0, c1, c2, n = 12) {
  let s = rect(0, y0, 480, 360 - y0, c1);
  for (let i = 0; i <= n; i++) { const xt = 240 + (i - n / 2) * (300 / n); const xb = 240 + (i - n / 2) * (900 / n); s += `<path d="M${xt} ${y0}L${xb} 360" stroke="${c2}" stroke-width="2"/>`; }
  for (const [y, o] of [[y0 + 18, 0.5], [y0 + 46, 0.6], [y0 + 90, 0.7]]) if (y < 360) s += `<path d="M0 ${y}H480" stroke="${c2}" stroke-width="1.5" opacity="${o}"/>`;
  return s;
}
const windowPane = (x, y, w, h, sky = '#BFE9FA') => rect(x - 6, y - 6, w + 12, h + 12, '#FFFFFF', 'rx="4"') + rect(x, y, w, h, sky)
  + `<path d="M${x + w * 0.62} ${y + h * 0.35}q10-12 22-2q12-6 16 6h-38z" fill="#FFFFFF" opacity=".9"/>` + rect(x + w / 2 - 3, y, 6, h, '#FFFFFF') + rect(x, y + h / 2 - 3, w, 6, '#FFFFFF');
const book = (x, y, w, h, c) => rect(x, y - h, w, h, c, 'rx="1.5"') + rect(x + 1.5, y - h + 6, w - 3, 3, '#FFFFFF', 'opacity=".55"');
const BOOK_C = ['#E8505B', '#4C97FF', '#FFAB19', '#59C059', '#9966FF', '#2BB5B0', '#FF8C1A', '#F4D35E'];
function shelfRow(x, y, w, seed) { const r = rng(seed); let s = ''; let cx = x + 4; while (cx < x + w - 14) { const bw = 9 + Math.round(r() * 7); const bh = 30 + Math.round(r() * 14); s += book(cx, y, bw, bh, BOOK_C[Math.floor(r() * BOOK_C.length)]); cx += bw + 2; } return s; }

// ── Âm nhạc
function concert() {
  let s = `<defs>${grad('cc-bg', [[0, '#1C1A3C'], [1, '#3A2D6B']])}${grad('cc-beam', [[0, '#FFF3B0', 0.75], [1, '#FFF3B0', 0]])}${grad('cc-cur', [[0, '#C0283A'], [0.5, '#E8505B'], [1, '#C0283A']], 1, 0)}</defs>`
    + rect(0, 0, 480, 360, 'url(#cc-bg)');
  for (const x of [90, 240, 390]) s += `<path d="M${x - 14} 0L${x + 14} 0L${x + 90} 300L${x - 90} 300Z" fill="url(#cc-beam)"/>`;
  s += planks(250, '#B9783F', '#9A6031', 14) + rect(0, 246, 480, 8, '#7D4C26');
  for (let i = 0; i < 4; i++) s += rect(i * 22, 0, 22, 300, 'url(#cc-cur)') + rect(480 - (i + 1) * 22, 0, 22, 300, 'url(#cc-cur)');
  s += rect(0, 0, 480, 34, '#B0202F');
  for (let x = 0; x < 480; x += 40) s += `<path d="M${x} 34q20 22 40 0z" fill="#B0202F"/>`;
  s += rect(0, 30, 480, 6, '#F4C542');
  // micro + loa
  s += `<path d="M240 300V196" stroke="#2E3140" stroke-width="5"/><path d="M222 304h36" stroke="#2E3140" stroke-width="6" stroke-linecap="round"/>` + `<rect x="230" y="176" width="20" height="26" rx="10" fill="#4A4F63"/>`;
  for (const x of [118, 362]) s += rect(x - 24, 196, 48, 74, '#2E3140', 'rx="6"') + circ(x, 216, 11, '#4A4F63') + circ(x, 216, 5, '#8A90A6') + circ(x, 248, 15, '#4A4F63') + circ(x, 248, 7, '#8A90A6');
  return s;
}
function musicRoom() {
  let s = rect(0, 0, 480, 360, '#FFE8D1') + rect(0, 0, 480, 18, '#F7D2AC') + windowPane(300, 50, 120, 92) + planks(262, '#D9A066', '#BF864F');
  s += rect(0, 254, 480, 10, '#E6B98A');
  // đàn piano
  s += rect(40, 140, 170, 120, '#2E3140', 'rx="6"') + rect(48, 128, 154, 18, '#3B3F52', 'rx="4"') + rect(50, 196, 150, 22, '#FFFFFF');
  for (let i = 0; i < 15; i++) s += `<path d="M${50 + i * 10} 196V218" stroke="#C9CCD6" stroke-width="1"/>`;
  for (const i of [0, 1, 3, 4, 5, 7, 8, 10, 11, 12]) s += rect(56 + i * 10, 196, 6, 13, '#2E3140');
  s += rect(56, 230, 10, 30, '#3B3F52') + rect(184, 230, 10, 30, '#3B3F52');
  // đàn ghi-ta treo tường
  s += `<g transform="rotate(-18 255 120)"><rect x="251" y="48" width="8" height="70" fill="#7D4C26"/><circle cx="255" cy="132" r="22" fill="#F29E4C"/><circle cx="255" cy="108" r="16" fill="#F29E4C"/><circle cx="255" cy="128" r="6" fill="#5A3A1A"/><rect x="246" y="40" width="18" height="12" rx="3" fill="#5A3A1A"/></g>`;
  // nốt nhạc trên tường
  const note = (x, y, c) => `<path d="M${x} ${y}V${y - 26}l16-5V${y - 5}" stroke="${c}" stroke-width="3.5" fill="none"/>${circ(x - 5, y, 6, c)}${circ(x + 11, y - 5, 6, c)}`;
  s += note(110, 92, '#9966FF') + note(170, 70, '#4C97FF') + note(440, 196, '#E8505B');
  // trống
  s += `<ellipse cx="380" cy="282" rx="44" ry="12" fill="#E8505B"/><rect x="336" y="244" width="88" height="38" fill="#E8505B"/><ellipse cx="380" cy="244" rx="44" ry="12" fill="#F4F6FA" stroke="#C9CCD6" stroke-width="2"/>`
    + `<path d="M340 250L420 278M420 250L340 278" stroke="#F4C542" stroke-width="2.5"/>`;
  return s;
}
function party() {
  let s = rect(0, 0, 480, 360, '#FDE4EC') + planks(270, '#C98C5A', '#AE7446') + rect(0, 262, 480, 10, '#F3C3D2');
  const flags = (y0, sag, seed) => { const r = rng(seed); let p = `<path d="M0 ${y0}Q240 ${y0 + sag} 480 ${y0}" stroke="#7A5C8E" stroke-width="2" fill="none"/>`; for (let i = 0; i < 12; i++) { const x = 20 + i * 40; const t = x / 480; const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag) + t * t * y0; p += `<path d="M${x - 12} ${y}L${x + 12} ${y}L${x} ${y + 24}Z" fill="${BOOK_C[Math.floor(r() * BOOK_C.length)]}"/>`; } return p; };
  s += flags(20, 50, 3) + flags(70, 40, 9);
  const balloon = (x, y, c) => `<path d="M${x} ${y + 26}q-6 30 4 60" stroke="#7A5C8E" stroke-width="1.5" fill="none"/><ellipse cx="${x}" cy="${y}" rx="20" ry="25" fill="${c}"/><ellipse cx="${x - 7}" cy="${y - 9}" rx="5" ry="8" fill="#FFFFFF" opacity=".45"/><path d="M${x - 4} ${y + 25}h8l-4 6z" fill="${c}"/>`;
  s += balloon(60, 150, '#E8505B') + balloon(100, 135, '#4C97FF') + balloon(400, 140, '#FFAB19') + balloon(440, 160, '#59C059');
  // bàn + bánh kem
  s += rect(150, 236, 180, 12, '#FFFFFF', 'rx="3"') + `<path d="M150 248h180l-10 40h-160z" fill="#F7A8C0"/>` + rect(172, 288, 8, 40, '#C98C5A') + rect(300, 288, 8, 40, '#C98C5A');
  s += rect(196, 190, 88, 46, '#FFF1D6', 'rx="6"') + `<path d="M196 204q11 10 22 0t22 0t22 0t22 0" stroke="#F77FA6" stroke-width="7" fill="none"/>` + rect(212, 170, 56, 22, '#FFD1E0', 'rx="5"');
  for (const x of [222, 240, 258]) s += rect(x - 2, 154, 4, 16, '#4C97FF') + `<path d="M${x} 144q5 6 0 10q-5-4 0-10z" fill="#FFAB19"/>`;
  const r = rng(21); for (let i = 0; i < 40; i++) s += rect((r() * 480).toFixed(0), (r() * 250).toFixed(0), 5, 9, BOOK_C[Math.floor(r() * 8)], `transform="rotate(${Math.round(r() * 90)} ${(r() * 480).toFixed(0)} ${(r() * 250).toFixed(0)})" opacity=".8"`);
  return s;
}
function spotlight() {
  return `<defs>${grad('sp-bg', [[0, '#14122B'], [1, '#2B2552']])}${grad('sp-b', [[0, '#FFFBE0', 0.85], [1, '#FFFBE0', 0.08]])}<radialGradient id="sp-f"><stop offset="0" stop-color="#FFF6C8" stop-opacity=".95"/><stop offset="1" stop-color="#FFF6C8" stop-opacity="0"/></radialGradient></defs>`
    + rect(0, 0, 480, 360, 'url(#sp-bg)') + rect(0, 270, 480, 90, '#1E1A3D') + `<path d="M210 0H270L380 300H100Z" fill="url(#sp-b)"/>`
    + `<ellipse cx="240" cy="300" rx="150" ry="34" fill="url(#sp-f)"/>` + stars(26, 230, 4, '#FFE9A8')
    + `<path d="M196 0h88v14q-44 18-88 0z" fill="#3E3A66"/>`;
}
function disco() {
  let s = `<defs>${grad('dc-bg', [[0, '#2A1446'], [1, '#55236E']])}</defs>` + rect(0, 0, 480, 360, 'url(#dc-bg)');
  // sàn đèn màu phối cảnh
  const cols = ['#FF5C8A', '#FFD23F', '#3EC1D3', '#9B5DE5', '#00F5A0', '#FF8C42'];
  const rows = 6; const y0 = 220;
  for (let j = 0; j < rows; j++) {
    const ya = y0 + (140 * j) / rows; const yb = y0 + (140 * (j + 1)) / rows;
    const wa = 300 + (660 * j) / rows; const wb = 300 + (660 * (j + 1)) / rows;
    for (let i = 0; i < 8; i++) {
      const xa1 = 240 - wa / 2 + (wa * i) / 8, xa2 = 240 - wa / 2 + (wa * (i + 1)) / 8;
      const xb1 = 240 - wb / 2 + (wb * i) / 8, xb2 = 240 - wb / 2 + (wb * (i + 1)) / 8;
      s += `<path d="M${xa1} ${ya}L${xa2} ${ya}L${xb2} ${yb}L${xb1} ${yb}Z" fill="${cols[(i + j * 3) % cols.length]}" opacity="${(i + j) % 2 ? 0.95 : 0.55}" stroke="#2A1446" stroke-width="2"/>`;
    }
  }
  s += `<path d="M240 0V44" stroke="#C9CCD6" stroke-width="2"/>` + circ(240, 74, 32, '#C9CCD6');
  for (let a = -24; a <= 24; a += 8) s += `<path d="M${240 + a} 44Q${240 + a * 1.6} 74 ${240 + a} 104" stroke="#8A90A6" stroke-width="1" fill="none"/>`;
  for (let b = 52; b <= 96; b += 9) s += `<path d="M208 ${b}H272" stroke="#8A90A6" stroke-width="1"/>`;
  for (const [x, y, c] of [[90, 120, '#FF5C8A'], [380, 100, '#3EC1D3'], [150, 60, '#FFD23F'], [330, 170, '#00F5A0'], [60, 190, '#9B5DE5'], [420, 200, '#FF8C42']]) s += `<path d="M240 74L${x} ${y}" stroke="${c}" stroke-width="2" opacity=".55"/>` + circ(x, y, 4, c);
  return s;
}

// ── Trong nhà
function bedroom() {
  let s = rect(0, 0, 480, 360, '#DCEBFF') + windowPane(60, 50, 110, 90) + `<path d="M48 40h134v12h-134z" fill="#7D5BA6"/><path d="M48 52h22v110h-22zM160 52h22v110h-22z" fill="#9F7BCB"/>`
    + planks(256, '#E0B282', '#C99A69') + rect(0, 248, 480, 10, '#BFD6F5');
  // giường
  s += rect(240, 150, 14, 120, '#B07A4A', 'rx="4"') + rect(250, 196, 200, 50, '#FFFFFF', 'rx="8"') + rect(250, 214, 200, 46, '#4C97FF', 'rx="8"')
    + `<path d="M262 214h176" stroke="#3373CC" stroke-width="3"/>` + rect(258, 176, 60, 26, '#FFF6E0', 'rx="10"') + rect(446, 186, 12, 90, '#B07A4A', 'rx="4"');
  for (let x = 270; x < 440; x += 26) s += circ(x, 238, 4, '#FFFFFF', 'opacity=".6"');
  // tủ đầu giường + đèn
  s += rect(186, 210, 46, 52, '#C98C5A', 'rx="4"') + rect(192, 226, 34, 4, '#A86F40') + rect(204, 186, 6, 24, '#5A5F72') + `<path d="M192 186h30l-6-22h-18z" fill="#FFD23F"/>`;
  // thảm + kệ sách nhỏ
  s += `<ellipse cx="150" cy="310" rx="110" ry="26" fill="#F7A8C0"/><ellipse cx="150" cy="310" rx="84" ry="18" fill="#FFD1E0"/>` + rect(300, 70, 130, 8, '#B07A4A') + shelfRow(306, 70, 120, 5);
  return s;
}
function kitchen() {
  let s = rect(0, 0, 480, 360, '#FFF7E6');
  for (let y = 120; y < 240; y += 20) for (let x = (y / 20) % 2 ? 0 : 10; x < 480; x += 20) s += rect(x, y, 19, 19, '#E3F4F1');
  s += windowPane(196, 36, 96, 70) + rect(0, 240, 480, 120, '#E5C9A6');
  for (let x = 0; x < 480; x += 40) for (let y = 240; y < 360; y += 40) s += rect(x + ((y / 40) % 2 ? 20 : 0), y, 20, 40, '#D9B98F', 'opacity=".6"');
  // tủ bếp
  s += rect(0, 170, 330, 12, '#9AA6B8') + rect(0, 182, 330, 78, '#2BB5B0');
  for (const x of [8, 90, 172, 254]) s += rect(x, 190, 74, 62, '#3FCAC4', 'rx="4"') + rect(x + 32, 214, 10, 4, '#FFFFFF', 'rx="2"');
  s += rect(110, 152, 90, 18, '#4A4F63', 'rx="3"') + circ(135, 152, 10, '#2E3140') + circ(175, 152, 10, '#2E3140');
  s += `<path d="M240 170v-26h34v26" fill="#E8505B"/><rect x="236" y="138" width="42" height="8" rx="4" fill="#C0283A"/>`;
  // tủ lạnh
  s += rect(352, 70, 100, 190, '#F4F6FA', 'rx="10"') + `<path d="M352 140h100" stroke="#C9CCD6" stroke-width="3"/>` + rect(436, 96, 6, 30, '#9AA6B8', 'rx="3"') + rect(436, 160, 6, 44, '#9AA6B8', 'rx="3"')
    + circ(380, 100, 6, '#FFAB19') + circ(400, 110, 5, '#E8505B') + rect(372, 160, 26, 18, '#FFFFFF', 'stroke="#C9CCD6"');
  // tủ treo
  s += rect(20, 40, 150, 60, '#3FCAC4', 'rx="4"') + `<path d="M95 40v60" stroke="#2BB5B0" stroke-width="3"/>` + rect(318, 40, 26, 60, '#3FCAC4', 'rx="4"');
  return s;
}
function library() {
  let s = rect(0, 0, 480, 360, '#F3E5CF') + planks(270, '#B07A4A', '#935F33');
  for (const x0 of [10, 170, 330]) {
    s += rect(x0, 30, 140, 240, '#8A5A33', 'rx="4"') + rect(x0 + 8, 38, 124, 226, '#6E4526');
    for (let k = 0; k < 4; k++) { const y = 92 + k * 56; s += shelfRow(x0 + 8, y, 124, x0 + k * 7) + rect(x0 + 8, y, 124, 6, '#8A5A33'); }
  }
  s += `<path d="M150 360L190 120M200 360L240 120" stroke="#C98C5A" stroke-width="6"/>`;
  for (let i = 0; i < 6; i++) { const y = 340 - i * 40; const t = (360 - y) / 240; s += `<path d="M${150 + 40 * t} ${y}H${200 + 40 * t}" stroke="#C98C5A" stroke-width="5"/>`; }
  return s;
}
function livingRoom() {
  let s = rect(0, 0, 480, 360, '#E9F6EC') + rect(0, 0, 480, 12, '#CBE8D2') + planks(258, '#DDB07E', '#C69563') + rect(0, 250, 480, 10, '#CBE8D2');
  // tranh + đèn cây
  s += rect(70, 50, 100, 70, '#FFFFFF', 'rx="3"') + rect(78, 58, 84, 54, '#BFE9FA') + `<path d="M78 112l26-28 18 18 14-12 26 22z" fill="#59C059"/>` + circ(146, 74, 7, '#FFD23F');
  s += rect(420, 120, 6, 140, '#4A4F63') + `<path d="M400 120h46l-10-36h-26z" fill="#FFAB19"/>`;
  // tivi + kệ
  s += rect(250, 70, 140, 86, '#2E3140', 'rx="6"') + rect(258, 78, 124, 70, '#3E5C9A') + `<path d="M266 140l30-34 22 22 18-14 38 26z" fill="#4C97FF" opacity=".6"/>` + rect(240, 196, 160, 60, '#B07A4A', 'rx="4"') + rect(250, 206, 66, 40, '#C98C5A') + rect(324, 206, 66, 40, '#C98C5A');
  // sofa
  s += rect(30, 200, 190, 30, '#E8505B', 'rx="12"') + rect(30, 168, 190, 46, '#F06B74', 'rx="14"') + rect(18, 196, 28, 64, '#E8505B', 'rx="10"') + rect(204, 196, 28, 64, '#E8505B', 'rx="10"') + rect(46, 222, 158, 34, '#F06B74', 'rx="8"')
    + rect(52, 186, 40, 28, '#FFD23F', 'rx="8"') + rect(30, 256, 8, 14, '#5A3A1A') + rect(212, 256, 8, 14, '#5A3A1A');
  // cây cảnh + thảm
  s += `<ellipse cx="240" cy="318" rx="150" ry="24" fill="#9F7BCB"/><ellipse cx="240" cy="318" rx="118" ry="16" fill="#B998E0"/>`
    + rect(442, 236, 28, 30, '#C98C5A', 'rx="4"') + `<path d="M456 236q-24-30-6-56q6 28 6 56q2-34 20-50q-4 30-20 50z" fill="#59C059"/>`;
  return s;
}

// ── Thể thao
function basketball() {
  let s = rect(0, 0, 480, 360, '#DCE6F2');
  for (let r = 0; r < 4; r++) s += rect(0, 30 + r * 26, 480, 22, r % 2 ? '#B8C7DA' : '#C7D4E4');
  const r = rng(13); for (let i = 0; i < 60; i++) s += circ((r() * 480).toFixed(0), (36 + Math.floor(r() * 4) * 26).toFixed(0), 5, BOOK_C[Math.floor(r() * 8)]);
  s += planks(150, '#E8B276', '#D09A5E', 16) + `<path d="M40 360L150 150H330L440 360" fill="none" stroke="#FFFFFF" stroke-width="4"/>`
    + `<path d="M190 150L170 250H310L290 150" fill="#E8505B" opacity=".55" stroke="#FFFFFF" stroke-width="3"/><ellipse cx="240" cy="250" rx="70" ry="16" fill="none" stroke="#FFFFFF" stroke-width="3"/>`;
  s += rect(236, 30, 8, 90, '#4A4F63') + rect(186, 30, 108, 70, '#FFFFFF', 'stroke="#4A4F63" stroke-width="4" rx="4"') + rect(222, 56, 36, 28, 'none', 'stroke="#E8505B" stroke-width="3"')
    + `<ellipse cx="240" cy="98" rx="22" ry="5" fill="none" stroke="#FF8C1A" stroke-width="4"/><path d="M220 100l6 22h28l6-22M228 100l4 22M252 100l-4 22" stroke="#FFFFFF" stroke-width="1.6" fill="none"/>`;
  return s;
}
function pool() {
  let s = rect(0, 0, 480, 360, '#E7F3FA');
  for (let x = 0; x < 480; x += 24) for (let y = 0; y < 110; y += 24) s += rect(x + 1, y + 1, 22, 22, '#D2E8F5');
  s += rect(0, 110, 480, 20, '#F4F6FA') + `<defs>${grad('pl-w', [[0, '#5EC8F2'], [1, '#2A8CD6']])}</defs>` + rect(0, 130, 480, 230, 'url(#pl-w)');
  for (let y = 150; y < 360; y += 24) s += `<path d="M0 ${y}q20-8 40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0" stroke="#A9E4FA" stroke-width="2" fill="none" opacity=".6"/>`;
  for (const x of [120, 240, 360]) { for (let y = 140; y < 360; y += 14) s += circ(x, y, 4.5, (y / 14) % 2 ? '#E8505B' : '#FFFFFF'); }
  s += `<path d="M40 130V70M70 130V70" stroke="#C9CCD6" stroke-width="6"/><path d="M40 86H70M40 104H70" stroke="#C9CCD6" stroke-width="4"/>`
    + rect(370, 92, 110, 14, '#4C97FF', 'rx="4"') + rect(452, 106, 16, 24, '#3373CC');
  return s;
}
function baseball() {
  let s = `<defs>${grad('bb-sky', [[0, '#8FD3F5'], [1, '#D8F1FC']])}</defs>` + rect(0, 0, 480, 120, 'url(#bb-sky)') + rect(0, 96, 480, 30, '#3E8E5A');
  for (let x = 0; x < 480; x += 40) s += rect(x, 70, 30, 30, '#4A4F63', 'opacity=".25"');
  s += rect(0, 120, 480, 240, '#5DBB63');
  for (let i = 0; i < 8; i++) s += `<path d="M${-240 + i * 120} 360L${120 + i * 60} 120L${150 + i * 60} 120L${-180 + i * 120} 360Z" fill="#52AE58" opacity=".7"/>`;
  s += `<path d="M240 340L380 230L240 150L100 230Z" fill="#D9A066"/><path d="M240 318L352 230L240 168L128 230Z" fill="#5DBB63"/>`;
  for (const [x, y] of [[240, 336], [376, 230], [240, 154], [104, 230]]) s += rect(x - 7, y - 7, 14, 14, '#FFFFFF', `transform="rotate(45 ${x} ${y})"`);
  s += circ(240, 238, 16, '#D9A066') + `<path d="M240 340L480 160M240 340L0 160" stroke="#FFFFFF" stroke-width="3"/>`;
  return s;
}
function playground() {
  let s = `<defs>${grad('pg-sky', [[0, '#9FDCF7'], [1, '#E3F6FD']])}</defs>` + rect(0, 0, 480, 360, 'url(#pg-sky)') + circ(410, 60, 26, '#FFE066')
    + `<path d="M0 230Q240 200 480 232V360H0Z" fill="#7ED36F"/>` + `<path d="M0 290Q240 270 480 292V360H0Z" fill="#63C45A"/>`;
  // xích đu
  s += `<path d="M40 250L70 120L100 250M160 250L190 120L220 250M70 120H190" stroke="#E8505B" stroke-width="7" fill="none" stroke-linejoin="round"/>`
    + `<path d="M100 120V210M124 120V210M140 120V210M164 120V210" stroke="#7A7F92" stroke-width="2"/>` + rect(94, 208, 36, 8, '#4C97FF', 'rx="3"') + rect(134, 208, 36, 8, '#FFAB19', 'rx="3"');
  // cầu trượt
  s += `<path d="M290 270V130H330V270" stroke="#9966FF" stroke-width="6" fill="none"/>` + rect(284, 122, 52, 12, '#9966FF', 'rx="3"');
  for (let y = 150; y < 270; y += 24) s += `<path d="M290 ${y}H330" stroke="#9966FF" stroke-width="4"/>`;
  s += `<path d="M330 128Q370 140 400 230Q410 262 440 268" stroke="#FFD23F" stroke-width="16" fill="none" stroke-linecap="round"/>` + `<path d="M330 120L310 96L350 96Z" fill="#E8505B"/>`;
  // hố cát
  s += `<ellipse cx="240" cy="320" rx="70" ry="18" fill="#C98C5A"/><ellipse cx="240" cy="316" rx="62" ry="13" fill="#F4D58D"/>` + `<path d="M226 310l12-14 12 14z" fill="#E8505B"/>`;
  return s;
}
function tennis() {
  let s = `<defs>${grad('tn-sky', [[0, '#A7DDF7'], [1, '#E6F7FD']])}</defs>` + rect(0, 0, 480, 120, 'url(#tn-sky)') + rect(0, 96, 480, 30, '#2E7D5B') + rect(0, 120, 480, 240, '#4FAF7A');
  s += `<path d="M30 360L130 140H350L450 360Z" fill="#3E7CC9"/><path d="M30 360L130 140H350L450 360Z" fill="none" stroke="#FFFFFF" stroke-width="4"/>`
    + `<path d="M74 360L156 140M406 360L324 140M98 230H382M240 230V140" stroke="#FFFFFF" stroke-width="3"/>`;
  s += rect(84, 196, 312, 6, '#FFFFFF') + `<path d="M84 202H396L400 250H80Z" fill="#2E3140" opacity=".35"/>`;
  for (let x = 84; x <= 396; x += 12) s += `<path d="M${x} 202L${x + (x - 240) * 0.02} 250" stroke="#FFFFFF" stroke-width=".8" opacity=".55"/>`;
  s += rect(78, 190, 8, 64, '#C9CCD6') + rect(394, 190, 8, 64, '#C9CCD6') + circ(300, 296, 9, '#D7F25C') + `<path d="M293 290q7 6 14 12" stroke="#FFFFFF" stroke-width="1.5" fill="none"/>`;
  return s;
}

// ── Vũ trụ
function moon() {
  let s = `<defs>${grad('mo-sky', [[0, '#090B1E'], [1, '#1D2350']])}</defs>` + rect(0, 0, 480, 360, 'url(#mo-sky)') + stars(80, 250, 17)
    + circ(370, 90, 44, '#3E8BE0') + `<path d="M340 64q16-8 24 6t-10 22q-14 2-14-28zM380 100q20-6 26 10q-6 18-26 10z" fill="#59C059"/>` + circ(362, 78, 44, '#FFFFFF', 'opacity=".08"');
  s += `<path d="M0 250Q120 220 240 248T480 240V360H0Z" fill="#9AA0B4"/><path d="M0 290Q160 270 320 294T480 286V360H0Z" fill="#B7BCCC"/>`;
  for (const [x, y, rx] of [[90, 300, 34], [300, 320, 46], [420, 296, 22], [200, 270, 18]]) s += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.32}" fill="#8A90A6"/><ellipse cx="${x}" cy="${y - 2}" rx="${rx * 0.8}" ry="${rx * 0.22}" fill="#7A8096"/>`;
  s += `<path d="M150 250V200" stroke="#C9CCD6" stroke-width="3"/><path d="M150 200h32v20h-32z" fill="#E8505B"/><path d="M150 206h32M150 214h32" stroke="#FFFFFF" stroke-width="2"/>`;
  return s;
}
function galaxy() {
  let s = `<defs><radialGradient id="ga-bg" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#4B2A8C"/><stop offset=".6" stop-color="#1E1446"/><stop offset="1" stop-color="#0A0920"/></radialGradient>`
    + `<radialGradient id="ga-c"><stop offset="0" stop-color="#FFF4D6"/><stop offset=".3" stop-color="#FFB8E0" stop-opacity=".8"/><stop offset="1" stop-color="#9B5DE5" stop-opacity="0"/></radialGradient></defs>`
    + rect(0, 0, 480, 360, 'url(#ga-bg)') + stars(120, 360, 29);
  const r = rng(31);
  for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 70; i++) { const t = i / 70; const a = arm * 2.09 + t * 5.2; const rad = 12 + t * 170; const x = 240 + Math.cos(a) * rad + (r() - 0.5) * 18; const y = 180 + Math.sin(a) * rad * 0.55 + (r() - 0.5) * 12; s += circ(x.toFixed(1), y.toFixed(1), (2.6 - t * 1.8 + r()).toFixed(1), ['#FFFFFF', '#FFD1F0', '#B9E6FF', '#E0C3FF'][Math.floor(r() * 4)], `opacity="${(0.9 - t * 0.5).toFixed(2)}"`); }
  s += `<ellipse cx="240" cy="180" rx="90" ry="50" fill="url(#ga-c)"/>`;
  return s;
}
function spaceship() {
  let s = rect(0, 0, 480, 360, '#3A4157') + `<defs>${grad('ss-sp', [[0, '#0D1030'], [1, '#26205C']])}</defs>`;
  s += `<path d="M60 40H420L460 80V230L420 260H60L20 230V80Z" fill="#596079"/>` + `<path d="M80 60H400L430 92V214L400 240H80L50 214V92Z" fill="url(#ss-sp)"/>` + stars(50, 240, 41);
  s += `<clipPath id="ss-clip"><path d="M80 60H400L430 92V214L400 240H80L50 214V92Z"/></clipPath><g clip-path="url(#ss-clip)">${circ(330, 190, 80, '#FF8C42')}<path d="M250 170q80 20 160 0" stroke="#FFC08A" stroke-width="10" fill="none" opacity=".7"/>${circ(150, 110, 18, '#C9CCD6')}${circ(144, 104, 5, '#A4A9BC')}</g>`;
  s += `<path d="M240 40V260" stroke="#4A5068" stroke-width="10"/>` + rect(0, 270, 480, 90, '#2C3244') + `<path d="M40 270L80 360H400L440 270Z" fill="#4A5068"/>`;
  const btn = ['#E8505B', '#59C059', '#FFD23F', '#4C97FF'];
  for (let i = 0; i < 12; i++) s += rect(110 + i * 22, 292 + (i % 2) * 16, 14, 10, btn[i % 4], 'rx="3"');
  s += rect(200, 320, 80, 26, '#1E2335', 'rx="4"') + `<path d="M206 334l14-8 12 10 16-14 14 12 12-4" stroke="#00F5A0" stroke-width="2" fill="none"/>`;
  return s;
}
function alienPlanet() {
  let s = `<defs>${grad('ap-sky', [[0, '#2B1055'], [1, '#D46FA6']])}</defs>` + rect(0, 0, 480, 360, 'url(#ap-sky)') + stars(50, 180, 53)
    + circ(110, 80, 30, '#FFD3A5') + circ(380, 60, 16, '#A5F0FF');
  s += `<path d="M0 240Q80 200 160 236T320 226T480 238V360H0Z" fill="#6A2C91"/><path d="M0 286Q120 262 240 290T480 280V360H0Z" fill="#8E3FB5"/>`;
  const crystal = (x, y, h, c) => `<path d="M${x} ${y}L${x - h * 0.22} ${y - h * 0.6}L${x} ${y - h}L${x + h * 0.22} ${y - h * 0.6}Z" fill="${c}"/><path d="M${x} ${y}L${x} ${y - h}L${x + h * 0.22} ${y - h * 0.6}Z" fill="#FFFFFF" opacity=".25"/>`;
  s += crystal(80, 300, 80, '#3EC1D3') + crystal(108, 304, 50, '#00F5A0') + crystal(390, 296, 90, '#FF5C8A') + crystal(420, 300, 56, '#FFD23F') + crystal(250, 250, 40, '#9B5DE5');
  s += `<path d="M190 300q10-30 20 0" fill="#00F5A0"/><path d="M196 300v-24" stroke="#00F5A0" stroke-width="3"/>` + circ(196, 272, 5, '#FFD23F');
  return s;
}

// ── Dưới nước
function reef() {
  let s = `<defs>${grad('rf-w', [[0, '#5ED3F3'], [1, '#1F7FC4']])}${grad('rf-ray', [[0, '#FFFFFF', 0.35], [1, '#FFFFFF', 0]])}</defs>` + rect(0, 0, 480, 360, 'url(#rf-w)');
  for (const x of [80, 200, 330, 430]) s += `<path d="M${x - 10} 0H${x + 16}L${x + 60} 260H${x + 10}Z" fill="url(#rf-ray)"/>`;
  s += `<path d="M0 290Q120 266 240 292T480 284V360H0Z" fill="#F4D58D"/><path d="M0 320Q160 306 320 324T480 318V360H0Z" fill="#E8C273"/>`;
  const coral = (x, y, c) => `<path d="M${x} ${y}C${x - 4} ${y - 30} ${x - 26} ${y - 40} ${x - 24} ${y - 64}M${x} ${y}C${x + 2} ${y - 40} ${x + 4} ${y - 60} ${x + 2} ${y - 86}M${x} ${y}C${x + 6} ${y - 26} ${x + 28} ${y - 34} ${x + 26} ${y - 58}" stroke="${c}" stroke-width="11" stroke-linecap="round" fill="none"/>`;
  s += coral(70, 300, '#FF6F91') + coral(400, 296, '#FF9F45') + coral(300, 310, '#C77DFF');
  const weed = (x, h, c) => `<path d="M${x} 320q-14-${h / 4} 0-${h / 2}t0-${h / 2}" stroke="${c}" stroke-width="8" fill="none" stroke-linecap="round"/>`;
  s += weed(150, 120, '#2FB86E') + weed(176, 90, '#3ED598') + weed(450, 110, '#2FB86E') + weed(240, 70, '#3ED598');
  s += `<ellipse cx="220" cy="306" rx="26" ry="12" fill="#A0A7BA"/><ellipse cx="350" cy="320" rx="18" ry="8" fill="#8A90A6"/>`;
  const r = rng(61); for (let i = 0; i < 18; i++) s += circ((r() * 480).toFixed(0), (r() * 260).toFixed(0), (r() * 5 + 2).toFixed(1), 'none', 'stroke="#E6FBFF" stroke-width="1.6" opacity=".8"');
  return s;
}
function deepSea() {
  let s = `<defs>${grad('ds-w', [[0, '#123A72'], [1, '#050F2A']])}</defs>` + rect(0, 0, 480, 360, 'url(#ds-w)');
  const r = rng(71); for (let i = 0; i < 50; i++) s += circ((r() * 480).toFixed(0), (r() * 300).toFixed(0), (r() * 1.8 + 0.6).toFixed(1), '#8EF6FF', `opacity="${(r() * 0.5 + 0.3).toFixed(2)}"`);
  s += `<path d="M0 280Q100 250 200 282T400 270T480 276V360H0Z" fill="#1A2D4F"/><path d="M0 320Q140 300 280 324T480 316V360H0Z" fill="#22385F"/>`;
  s += `<path d="M30 300l30-70 40 30 20-40 34 80z" fill="#2B4470"/><path d="M360 300l26-56 26 22 22-44 30 78z" fill="#2B4470"/>`;
  // rương báu
  s += rect(200, 280, 84, 44, '#8A5A33', 'rx="4"') + `<path d="M200 284q42-34 84 0z" fill="#A86F40"/>` + rect(200, 292, 84, 6, '#F4C542') + rect(236, 290, 12, 16, '#F4C542', 'rx="2"');
  for (const [x, y] of [[214, 278], [228, 272], [262, 274], [250, 268]]) s += circ(x, y, 5, '#FFD23F');
  s += `<path d="M120 320q-10-40 6-80" stroke="#1F8A70" stroke-width="7" fill="none"/>` + circ(126, 238, 6, '#8EF6FF', 'opacity=".9"');
  return s;
}

// ── Mẫu
function stripes() { let s = ''; const c = ['#FF8FA3', '#FFD6A5', '#FDFFB6', '#CAFFBF', '#9BF6FF', '#A0C4FF', '#BDB2FF', '#FFC6FF']; for (let i = 0; i < 16; i++) s += `<path d="M${i * 60 - 360} 360L${i * 60} 0H${i * 60 + 30}L${i * 60 - 330} 360Z" fill="${c[i % 8]}"/>`; return rect(0, 0, 480, 360, '#FFFFFF') + s; }
function dots() { let s = rect(0, 0, 480, 360, '#FFF3C4'); const c = ['#FF6F91', '#4C97FF', '#59C059', '#9966FF']; for (let y = 20, j = 0; y < 380; y += 40, j++) for (let x = j % 2 ? 40 : 20; x < 500; x += 40) s += circ(x, y, 10, c[(x / 40 + j) % 4 | 0]); return s; }
function hearts() { let s = rect(0, 0, 480, 360, '#FFE3EC'); const h = (x, y, k, c) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 6C-6-4-20 0-18 10C-16 18-6 22 0 28C6 22 16 18 18 10C20 0 6-4 0 6Z" fill="${c}"/>`; for (let y = 10, j = 0; y < 380; y += 50, j++) for (let x = j % 2 ? 50 : 20; x < 500; x += 60) s += h(x, y, 0.9, j % 2 ? '#FF6F91' : '#FF9EB5'); return s; }
function rays() { let s = rect(0, 0, 480, 360, '#FFB347'); for (let i = 0; i < 24; i += 2) { const a1 = (i * 15 * Math.PI) / 180; const a2 = ((i + 1) * 15 * Math.PI) / 180; s += `<path d="M240 180L${240 + Math.cos(a1) * 600} ${180 + Math.sin(a1) * 600}L${240 + Math.cos(a2) * 600} ${180 + Math.sin(a2) * 600}Z" fill="#FFD166"/>`; } return s + circ(240, 180, 36, '#FFF3C4'); }
function checker() { let s = rect(0, 0, 480, 360, '#FFFFFF'); const c = ['#A0C4FF', '#CAFFBF', '#FFD6A5', '#FFC6FF']; for (let y = 0, j = 0; y < 360; y += 40, j++) for (let x = 0, i = 0; x < 480; x += 40, i++) if ((i + j) % 2) s += rect(x, y, 40, 40, c[(i + j * 3) % 4 | 0]); return s; }

// ── Phông cũ vẽ lại cùng phong cách (bản 2.21.0-beta.7) — giữ nguyên mã phông (sea, space, city, classroom, stadium)
function seaRedraw() {
  let s = `<defs>${grad('sr-w', [[0, '#6FD6F6'], [0.6, '#2C9BE0'], [1, '#1A6FC0']])}${grad('sr-ray', [[0, '#FFFFFF', 0.3], [1, '#FFFFFF', 0]])}</defs>` + rect(0, 0, 480, 360, 'url(#sr-w)');
  for (const x of [60, 170, 290, 400]) s += `<path d="M${x - 12} 0H${x + 14}L${x + 54} 250H${x + 6}Z" fill="url(#sr-ray)"/>`;
  s += `<path d="M0 300Q120 280 240 302T480 294V360H0Z" fill="#F2D898"/><path d="M0 330Q160 318 320 334T480 328V360H0Z" fill="#E6C67B"/>`;
  s += `<path d="M20 306q20-36 52-30q26 6 30 34z" fill="#7F8AA3"/><path d="M380 300q14-30 44-26q30 6 34 30z" fill="#6E7891"/><path d="M400 300q10-18 28-14" stroke="#A3ACC0" stroke-width="3" fill="none"/>`;
  const weed = (x, h, c) => `<path d="M${x} 310q-12-${h / 4} 0-${h / 2}t0-${h / 2}" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  s += weed(110, 110, '#2FB86E') + weed(128, 80, '#3ED598') + weed(340, 120, '#2FB86E') + weed(356, 86, '#3ED598') + weed(460, 70, '#2FB86E');
  s += `<path transform="translate(200 322)" d="M0-12l3.5 7.5 8 1-6 5.5 1.6 8-7.1-4-7.1 4 1.6-8-6-5.5 8-1z" fill="#FF8C42"/>` + `<path d="M268 330q8-14 16 0z" fill="#FFB3C6"/><path d="M272 330l4-10 4 10" stroke="#F78FA7" stroke-width="1.4" fill="none"/>`;
  const r = rng(83); for (let i = 0; i < 16; i++) s += circ((r() * 480).toFixed(0), (r() * 270).toFixed(0), (r() * 5 + 2).toFixed(1), 'none', 'stroke="#E6FBFF" stroke-width="1.6" opacity=".8"');
  return s;
}
function spaceRedraw() {
  let s = `<defs>${grad('spr-bg', [[0, '#0F1230'], [1, '#2C2363']])}${grad('spr-tail', [[0, '#FFFFFF', 0], [1, '#FFFFFF', 0.9]], 1, 0)}</defs>` + rect(0, 0, 480, 360, 'url(#spr-bg)') + stars(110, 360, 91);
  s += `<ellipse cx="380" cy="86" rx="70" ry="14" fill="none" stroke="#FFD8A8" stroke-width="6" transform="rotate(-14 380 86)"/>` + circ(380, 86, 40, '#FF922B')
    + `<path d="M344 70q36 10 72 0M342 92q38 10 76 0" stroke="#F76707" stroke-width="5" fill="none" opacity=".6"/>` + `<path d="M312 98A70 14 -14 0 0 450 66" fill="none" stroke="#FFD8A8" stroke-width="6" transform="rotate(0)"/>`;
  s += circ(90, 250, 26, '#4C97FF') + `<path d="M72 236q12-6 18 4t-8 16q-12 0-10-20zM100 258q14-4 18 6q-4 12-18 6z" fill="#59C059"/>` + circ(84, 244, 26, '#FFFFFF', 'opacity=".1"');
  s += circ(200, 120, 9, '#B9A8FF') + `<path d="M120 50L190 86" stroke="url(#spr-tail)" stroke-width="4" stroke-linecap="round"/>` + circ(192, 87, 4, '#FFFFFF');
  return s;
}
function cityRedraw() {
  let s = `<defs>${grad('cr-sky', [[0, '#7B5CD6'], [0.7, '#F78FB3'], [1, '#FFC6A8']])}</defs>` + rect(0, 0, 480, 360, 'url(#cr-sky)') + circ(380, 110, 30, '#FFE3A3', 'opacity=".9"');
  const tower = (x, w, h, c, win, seed) => { let t = rect(x, 270 - h, w, h, c); const r = rng(seed); for (let y = 270 - h + 10; y < 260; y += 16) for (let xx = x + 6; xx < x + w - 8; xx += 12) t += rect(xx, y, 6, 9, win, `opacity="${r() < 0.7 ? 0.95 : 0.35}"`); return t; };
  s += tower(0, 60, 150, '#6A4FB0', '#B9A7F0', 1) + tower(70, 50, 190, '#5B43A0', '#B9A7F0', 2) + tower(150, 70, 130, '#6A4FB0', '#B9A7F0', 3) + tower(250, 46, 210, '#5B43A0', '#B9A7F0', 4) + tower(330, 64, 160, '#6A4FB0', '#B9A7F0', 5) + tower(420, 60, 120, '#5B43A0', '#B9A7F0', 6);
  s += tower(20, 70, 90, '#3D3A7A', '#FFD86B', 7) + tower(120, 56, 120, '#46418A', '#FFD86B', 8) + tower(200, 80, 80, '#3D3A7A', '#FFD86B', 9) + tower(300, 60, 110, '#46418A', '#FFD86B', 10) + tower(380, 84, 96, '#3D3A7A', '#FFD86B', 11);
  s += rect(0, 268, 480, 14, '#8C8FB0') + rect(0, 282, 480, 78, '#3A3D52');
  for (let x = 10; x < 480; x += 60) s += rect(x, 318, 32, 6, '#FFE066', 'rx="3"');
  for (const x of [60, 240, 420]) s += rect(x - 2, 220, 4, 50, '#2E3140') + `<path d="M${x - 2} 222h14" stroke="#2E3140" stroke-width="4"/>` + circ(x + 14, 226, 6, '#FFF2B3');
  for (const x of [150, 330]) s += rect(x - 3, 246, 6, 24, '#7A4E2C') + circ(x, 238, 16, '#3DBB6B');
  return s;
}
function classroomRedraw() {
  let s = rect(0, 0, 480, 360, '#FFF1DC') + rect(0, 0, 480, 14, '#F6DDB8') + planks(262, '#D9A066', '#BF864F') + rect(0, 254, 480, 10, '#E9C79A');
  // bảng + phấn
  s += rect(110, 44, 260, 136, '#8A5A33', 'rx="6"') + rect(120, 54, 240, 116, '#2F7D5B') + `<text x="150" y="110" font-family="Arial, Helvetica, sans-serif" font-size="30" font-weight="700" fill="#FFFFFF">1 + 1 = 2</text>`
    + `<path d="M268 150q20-30 40 0t40 0" stroke="#FFE066" stroke-width="3.5" fill="none"/>` + rect(150, 176, 180, 8, '#8A5A33') + rect(170, 171, 18, 5, '#FFFFFF') + rect(196, 171, 12, 5, '#FFB3C6');
  // dây chữ cái
  s += `<path d="M0 22Q240 48 480 22" stroke="#7A5C44" stroke-width="2" fill="none"/>`;
  'ABCDEFGH'.split('').forEach((ch, i) => { const x = 30 + i * 60; const t = x / 480; const y = (1 - t) * (1 - t) * 22 + 2 * (1 - t) * t * 48 + t * t * 22; s += rect(x - 13, y, 26, 26, BOOK_C[i % 8], 'rx="3"') + `<text x="${x}" y="${y + 19}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="700" fill="#FFFFFF">${ch}</text>`; });
  // cửa sổ + đồng hồ + kệ sách
  s += windowPane(400, 70, 64, 80) + circ(56, 80, 22, '#FFFFFF', 'stroke="#4A4F63" stroke-width="4"') + `<path d="M56 80V66M56 80l10 6" stroke="#4A4F63" stroke-width="3" stroke-linecap="round"/>`
    + rect(14, 150, 80, 104, '#B07A4A', 'rx="4"') + shelfRow(18, 196, 72, 3) + rect(18, 196, 72, 5, '#8A5A33') + shelfRow(18, 248, 72, 9);
  // bàn học
  const desk = (x, y) => rect(x, y, 120, 14, '#FF8C42', 'rx="4"') + rect(x + 8, y + 14, 8, 44, '#4A4F63') + rect(x + 104, y + 14, 8, 44, '#4A4F63') + rect(x + 30, y + 30, 60, 8, '#4C97FF', 'rx="3"') + rect(x + 40, y - 8, 30, 8, '#FFFFFF', 'rx="1"');
  s += desk(110, 270) + desk(270, 270);
  return s;
}
function stadiumRedraw() {
  let s = `<defs>${grad('st-sky', [[0, '#7FC8F5'], [1, '#CDEBFB']])}</defs>` + rect(0, 0, 480, 110, 'url(#st-sky)');
  // khán đài nhiều tầng
  for (let k = 0; k < 4; k++) s += rect(0, 46 + k * 18, 480, 18, k % 2 ? '#5A6075' : '#4A4F63');
  const r = rng(97); const cols = ['#E8505B', '#FFD23F', '#FFFFFF', '#4C97FF', '#59C059', '#FF8C42'];
  for (let k = 0; k < 4; k++) for (let x = 6; x < 480; x += 11) s += circ(x + (k % 2) * 5, 55 + k * 18, 3.6, cols[Math.floor(r() * 6)]);
  for (const x of [40, 440]) s += rect(x - 3, 0, 6, 46, '#8A90A6') + rect(x - 22, 0, 44, 14, '#C9CCD6', 'rx="2"') + circ(x - 12, 7, 4, '#FFFBE0') + circ(x, 7, 4, '#FFFBE0') + circ(x + 12, 7, 4, '#FFFBE0');
  s += rect(0, 118, 480, 242, '#4FBF5E');
  for (let i = 0; i < 6; i++) s += rect(i * 80, 118, 40, 242, '#46B254');
  s += `<g fill="none" stroke="#FFFFFF" stroke-width="4"><rect x="20" y="134" width="440" height="210"/><path d="M240 134V344"/><circle cx="240" cy="239" r="40"/><rect x="20" y="194" width="56" height="90"/><rect x="404" y="194" width="56" height="90"/></g>`
    + circ(240, 239, 4, '#FFFFFF');
  for (const [x, d] of [[6, 1], [474, -1]]) { s += rect(Math.min(x, x + d * 16) - (d < 0 ? 0 : 0), 210, 16, 58, 'none', 'stroke="#F4F6FA" stroke-width="3"'); for (let y = 216; y < 268; y += 8) s += `<path d="M${x} ${y}h${d * 14}" stroke="#F4F6FA" stroke-width="1" opacity=".7"/>`; }
  s += circ(300, 280, 9, '#FFFFFF') + `<path d="M296 276l4 3 4-3-1 5h-6z" fill="#2E3140"/>`;
  return s;
}
export const REDRAWN_SVG = {
  sea: bg(seaRedraw()), space: bg(spaceRedraw()), city: bg(cityRedraw()), classroom: bg(classroomRedraw()), stadium: bg(stadiumRedraw()),
};

const S = (vi, en, cat, body) => ({ name: { vi, en }, cat, svg: bg(body) });
export const SCENE_BACKDROPS = {
  sdConcert: S('Sân khấu ca nhạc', 'Concert stage', 'music indoors', concert()),
  sdMusicRoom: S('Phòng âm nhạc', 'Music room', 'music indoors', musicRoom()),
  sdParty: S('Bữa tiệc', 'Party', 'music indoors', party()),
  sdSpotlight: S('Ánh đèn sân khấu', 'Spotlight', 'music', spotlight()),
  sdDisco: S('Sàn nhảy', 'Dance floor', 'music', disco()),
  sdBedroom: S('Phòng ngủ', 'Bedroom', 'indoors', bedroom()),
  sdKitchen: S('Nhà bếp', 'Kitchen', 'indoors', kitchen()),
  sdLibrary: S('Thư viện', 'Library', 'indoors', library()),
  sdLiving: S('Phòng khách', 'Living room', 'indoors', livingRoom()),
  sdBasketball: S('Sân bóng rổ', 'Basketball court', 'sports indoors', basketball()),
  sdPool: S('Bể bơi', 'Swimming pool', 'sports', pool()),
  sdBaseball: S('Sân bóng chày', 'Baseball field', 'sports outdoors', baseball()),
  sdPlayground: S('Sân chơi', 'Playground', 'sports outdoors', playground()),
  sdTennis: S('Sân quần vợt', 'Tennis court', 'sports outdoors', tennis()),
  sdMoon: S('Mặt Trăng', 'The Moon', 'space', moon()),
  sdGalaxy: S('Thiên hà', 'Galaxy', 'space', galaxy()),
  sdSpaceship: S('Tàu vũ trụ', 'Spaceship', 'space indoors', spaceship()),
  sdAlienPlanet: S('Hành tinh lạ', 'Alien planet', 'space fantasy', alienPlanet()),
  sdReef: S('Rạn san hô', 'Coral reef', 'underwater', reef()),
  sdDeepSea: S('Biển sâu', 'Deep sea', 'underwater', deepSea()),
  sdStripes: S('Sọc cầu vồng', 'Rainbow stripes', 'patterns', stripes()),
  sdDots: S('Chấm bi', 'Polka dots', 'patterns', dots()),
  sdHearts: S('Trái tim', 'Hearts', 'patterns', hearts()),
  sdRays: S('Tia nắng', 'Sun rays', 'patterns', rays()),
  sdChecker: S('Ô vuông', 'Checkers', 'patterns', checker()),
};
