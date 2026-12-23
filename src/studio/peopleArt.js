// Nhân vật người + chữ cái / chữ số có TAY CHÂN thật (bản 2.21.0-beta.4) — phản ánh "chân tay nhân vật đâu".
// Phong cách như nhân vật người của Scratch: tô màu phẳng, viền cùng tông đậm hơn, tỉ lệ thiếu nhi (đầu ≈ 1/3,6 chiều cao),
// tay và chân có khớp (vai – khuỷu, hông – gối) nên có trang phục đi bộ 4 nhịp, vẫy tay, nhảy, reo hò, suy nghĩ.
// Tự vẽ hoàn toàn bằng SVG (không sao chép nhân vật của Scratch).

const R = Math.PI / 180;
const hex2 = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
function shade(hex, f) { // f < 0: tối hơn, f > 0: sáng hơn
  const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255];
  return '#' + c.map((v) => hex2(f < 0 ? v * (1 + f) : v + (255 - v) * f)).join('');
}
const f1 = (v) => Math.round(v * 10) / 10;

// đoạn chi: [điểm đầu, góc tuyệt đối (0 = thẳng xuống, + = sang phải), độ dài] → điểm cuối
const end = ([x, y], a, len) => [x + Math.sin(a * R) * len, y + Math.cos(a * R) * len];

// Vẽ một chi 2 đoạn có viền liền mạch: viền cả chi trước, rồi tô từng đoạn.
// segs: [{ len, w, color }], angles tuyệt đối; tip: { r, color } (bàn tay) hoặc { shoe } (giày)
function limb(start, angles, segs, tip) {
  const pts = [start];
  segs.forEach((s, i) => pts.push(end(pts[i], angles[i], s.len)));
  const line = (a, b, w, c) => `<path d="M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
  let out = '';
  const last = pts[pts.length - 1];
  const tipShape = (stroke) => {
    if (!tip) return '';
    if (tip.shoe) { // giày: hình bầu dục mũi hướng sang phải (hướng 90° như Scratch)
      const [x, y] = last; const c = tip.shoe;
      return `<path d="M${f1(x - 6)} ${f1(y - 3)}Q${f1(x - 7)} ${f1(y + 5)} ${f1(x)} ${f1(y + 5)}L${f1(x + 9)} ${f1(y + 5)}Q${f1(x + 13)} ${f1(y + 5)} ${f1(x + 12)} ${f1(y + 1)}Q${f1(x + 10)} ${f1(y - 4)} ${f1(x + 2)} ${f1(y - 4)}Z" fill="${stroke ? shade(c, -0.35) : c}" stroke="${stroke ? shade(c, -0.35) : 'none'}" stroke-width="${stroke ? 4.4 : 0}" stroke-linejoin="round"/>`
        + (stroke ? '' : `<path d="M${f1(x - 5)} ${f1(y + 3.6)}L${f1(x + 11)} ${f1(y + 3.6)}" stroke="#FFFFFF" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/>`);
    }
    return `<circle cx="${f1(last[0])}" cy="${f1(last[1])}" r="${stroke ? tip.r + 2.2 : tip.r}" fill="${stroke ? shade(tip.color, -0.28) : tip.color}"/>`;
  };
  out += segs.map((s, i) => line(pts[i], pts[i + 1], s.w + 4.4, shade(s.color, -0.3))).join('') + tipShape(true);
  out += segs.map((s, i) => line(pts[i], pts[i + 1], s.w, s.color)).join('') + tipShape(false);
  return out;
}

// ── Tư thế: góc vai / khuỷu (tương đối) / hông / gối (tương đối); y = nhún người
// tay trái (bên trái màn hình) góc âm = dang ra; tay phải góc dương = dang ra
export const POSES = {
  stand: { la: [-9, 4], ra: [9, -4], ll: [-3, 0], rl: [3, 0], y: 0, mouth: 'smile' },
  walk1: { la: [-24, 14], ra: [4, -2], ll: [-20, -2], rl: [18, -16], y: 0, mouth: 'smile' },
  walk2: { la: [-12, 8], ra: [12, -8], ll: [-2, 0], rl: [26, -52], y: -2, mouth: 'smile' },
  walk3: { la: [-4, 2], ra: [24, -14], ll: [-18, 16], rl: [20, 2], y: 0, mouth: 'smile' },
  walk4: { la: [-12, 8], ra: [12, -8], ll: [24, -52], rl: [2, 0], y: -2, mouth: 'smile' },
  wave: { la: [-9, 4], ra: [140, 30], ll: [-3, 0], rl: [3, 0], y: 0, mouth: 'open' },
  jump: { la: [-150, -14], ra: [150, 14], ll: [-26, 46], rl: [26, -46], y: -12, mouth: 'open' },
  cheer: { la: [-140, -22], ra: [140, 22], ll: [-10, 0], rl: [10, 0], y: 0, mouth: 'open' },
  think: { la: [-9, 4], ra: [12, -158], ll: [-3, 0], rl: [3, 0], y: 0, mouth: 'flat' },
};
const POSE_ORDER = ['stand', 'walk1', 'walk2', 'walk3', 'walk4', 'wave', 'jump', 'cheer', 'think'];

// ── Nhân vật người (bản 2.21.0-beta.8 vẽ lại): dáng nghiêng 3/4 nhìn sang phải như nhân vật người của Scratch;
// tay chân thon dần (vẽ bằng hình thang bo tròn, không phải que), bàn tay hình găng, ống tay áo / ống quần phồng,
// viền đậm cùng tông, chi phía sau tối hơn, tóc có khối + vệt bóng, mắt to nhìn sang phải.
const CX = 60; const HEAD_Y = 38; const HR = 21;
const W = 120; const H = 172;

// tư thế người: [góc, gập] cho tay sau (b…) / tay trước (f…), chân sau / chân trước; 0 = thẳng xuống, + = về phía trước (sang phải)
const PERSON_POSES = {
  stand: { ba: [-8, -10], fa: [10, -16], bl: [-4, 0], fl: [5, 0], y: 0, mouth: 'smile' },
  walk1: { ba: [24, -26], fa: [-22, -8], bl: [-20, -10], fl: [24, -8], y: 0, mouth: 'smile' },
  walk2: { ba: [8, -20], fa: [-6, -16], bl: [-4, -2], fl: [14, -48], y: -2, mouth: 'smile' },
  walk3: { ba: [-22, -8], fa: [24, -26], bl: [24, -8], fl: [-20, -10], y: 0, mouth: 'smile' },
  walk4: { ba: [-6, -16], fa: [8, -20], bl: [14, -48], fl: [-4, -2], y: -2, mouth: 'smile' },
  wave: { ba: [-6, -14], fa: [150, 22], bl: [-4, 0], fl: [5, 0], y: 0, mouth: 'open' },
  jump: { ba: [160, -10], fa: [148, 12], bl: [-28, 62], fl: [10, 58], y: -14, mouth: 'open' },
  cheer: { ba: [-150, 10], fa: [150, -10], bl: [-8, 0], fl: [10, 0], y: -2, mouth: 'open' },
  think: { ba: [-6, -14], fa: [30, -150], bl: [-4, 0], fl: [5, 0], y: 0, mouth: 'flat' },
};

// hình thang bo tròn hai đầu từ a tới b (bề rộng w1 → w2): chi thon dần như tranh vẽ tay
function taper(a, b, w1, w2) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  const r1 = w1 / 2, r2 = w2 / 2;
  const p = (q, r, s) => `${f1(q[0] + nx * r * s)} ${f1(q[1] + ny * r * s)}`;
  return `M${p(a, r1, 1)}L${p(b, r2, 1)}A${f1(r2)} ${f1(r2)} 0 0 0 ${p(b, r2, -1)}L${p(a, r1, -1)}A${f1(r1)} ${f1(r1)} 0 0 0 ${p(a, r1, 1)}Z`;
}
// vẽ một nhóm hình có viền liền mạch: lượt viền (nét dày màu đậm) rồi lượt tô — mối nối giữa các đoạn không lộ viền
function inked(parts, w = 4.4) {
  return parts.map(([d, c]) => `<path d="${d}" fill="${shade(c, -0.34)}" stroke="${shade(c, -0.34)}" stroke-width="${w}" stroke-linejoin="round"/>`).join('')
    + parts.map(([d, c]) => `<path d="${d}" fill="${c}"/>`).join('');
}
const ellipseD = (cx, cy, rx, ry, rot = 0) => {
  const c = Math.cos(rot * R), s = Math.sin(rot * R);
  const pt = (t) => [cx + rx * Math.cos(t) * c - ry * Math.sin(t) * s, cy + rx * Math.cos(t) * s + ry * Math.sin(t) * c];
  const a = pt(0), b = pt(Math.PI);
  return `M${f1(a[0])} ${f1(a[1])}A${rx} ${ry} ${rot} 1 1 ${f1(b[0])} ${f1(b[1])}A${rx} ${ry} ${rot} 1 1 ${f1(a[0])} ${f1(a[1])}Z`;
};

// tay: ống tay áo (phồng) + cẳng tay + bàn tay găng; back = tay phía sau (tối hơn)
function arm(kid, s0, [a, e], back) {
  const dim = (c) => (back ? shade(c, -0.12) : c);
  const sh = dim(kid.shirt), skin = dim(kid.skin);
  const p1 = end(s0, a, 20), p2 = end(p1, a + e, 18);
  const sleeveEnd = kid.sleeves === 'long' ? p2 : end(s0, a, 15);
  const parts = [];
  if (kid.sleeves === 'long') parts.push([taper(s0, p1, 11, 9.5), sh], [taper(p1, end(p1, a + e, 15), 9.5, 8.5), sh]);
  else parts.push([taper(p1, p2, 8, 7), skin], [taper(s0, sleeveEnd, 12, 11), sh]);
  // bàn tay găng: lòng bàn tay + ngón cái
  const ha = a + e;
  parts.push([ellipseD(p2[0] + Math.sin(ha * R) * 3, p2[1] + Math.cos(ha * R) * 3, 5.6, 6.6, -ha), skin]);
  const th = end(p2, ha + 70, 4.5);
  parts.push([ellipseD(th[0], th[1], 2.6, 3.4, -ha - 40), skin]);
  if (kid.sleeves === 'long') parts.push([taper(p1, end(p1, a + e, 14), 9.5, 9), sh]);
  return inked(parts, 4);
}

// chân: quần / váy + bắp chân + giày to mũi hướng sang phải
function leg(kid, h0, [a, k], back) {
  const dim = (c) => (back ? shade(c, -0.12) : c);
  const pants = dim(kid.pants || kid.shirt), skin = dim(kid.skin), shoe = dim(kid.shoes);
  const p1 = end(h0, a, 25), p2 = end(p1, a + k, 23);
  const parts = [];
  if (kid.bottom === 'pants') parts.push([taper(h0, p1, 13.5, 11.5), pants], [taper(p1, p2, 11.5, 10), pants]);
  else if (kid.bottom === 'shorts') parts.push([taper(p1, p2, 9, 8), skin], [taper(h0, end(h0, a, 17), 14, 13), pants]);
  else parts.push([taper(h0, p1, 9.5, 8.5), skin], [taper(p1, p2, 8.5, 7.5), skin]);
  // giày: mũi tròn hướng về phía trước, đế đậm
  const [x, y] = p2;
  const toe = `M${f1(x - 6)} ${f1(y - 4)}Q${f1(x - 8)} ${f1(y + 6)} ${f1(x - 1)} ${f1(y + 6)}L${f1(x + 11)} ${f1(y + 6)}Q${f1(x + 16)} ${f1(y + 6)} ${f1(x + 15)} ${f1(y + 1)}Q${f1(x + 13)} ${f1(y - 5)} ${f1(x + 3)} ${f1(y - 6)}Z`;
  parts.push([toe, shoe]);
  return inked(parts, 4) + `<path d="M${f1(x - 6)} ${f1(y + 4.2)}L${f1(x + 13)} ${f1(y + 4.2)}" stroke="${shade(shoe, -0.45)}" stroke-width="2.4" stroke-linecap="round"/>`
    + `<path d="M${f1(x + 1)} ${f1(y - 3)}Q${f1(x + 7)} ${f1(y - 4)} ${f1(x + 11)} ${f1(y - 1)}" stroke="#FFFFFF" stroke-opacity=".45" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
}

// mặt nghiêng 3/4 nhìn sang phải: mắt to (mắt xa nhỏ hơn), lông mày, mũi nhô bên phải, má hồng, miệng
function face(cx, cy, mouth, kid) {
  const ink = shade(kid.skin, -0.55);
  const eye = (x, rx, ry) => `<ellipse cx="${x}" cy="${cy + 1}" rx="${rx}" ry="${ry}" fill="#FFFFFF" stroke="${ink}" stroke-width="1.4"/>`
    + `<ellipse cx="${x + rx * 0.35}" cy="${cy + 1.8}" rx="${rx * 0.62}" ry="${ry * 0.66}" fill="#3B2A22"/><circle cx="${x + rx * 0.55}" cy="${cy - 0.6}" r="${f1(rx * 0.26)}" fill="#FFFFFF"/>`;
  const lash = kid.lashes ? `<path d="M${cx + 13} ${cy - 5}l3 -2.5M${cx + 15} ${cy - 3}l3.4 -1.4" stroke="${ink}" stroke-width="1.4" stroke-linecap="round"/>` : '';
  const brow = `<path d="M${cx - 1} ${cy - 8}Q${cx + 3} ${cy - 10.5} ${cx + 6} ${cy - 8.5}M${cx + 9} ${cy - 9}Q${cx + 13} ${cy - 11} ${cx + 17} ${cy - 8.5}" stroke="${shade(kid.hairColor, -0.1)}" stroke-width="2.1" fill="none" stroke-linecap="round"/>`;
  const my = cy + 12;
  const m = mouth === 'open'
    ? `<path d="M${cx + 3} ${my - 1}Q${cx + 10} ${my + 9} ${cx + 16} ${my - 2}Z" fill="#8E2C3A" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round"/><path d="M${cx + 7} ${my + 3.5}Q${cx + 10} ${my + 1.5} ${cx + 13} ${my + 2.6}" fill="#FF8A9A"/>`
    : mouth === 'flat'
      ? `<path d="M${cx + 5} ${my + 1}L${cx + 14} ${my - 0.5}" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`
      : `<path d="M${cx + 4} ${my - 1}Q${cx + 10} ${my + 5.5} ${cx + 16} ${my - 2}" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" fill="none"/>`;
  const glasses = kid.glasses ? `<g fill="none" stroke="#33334D" stroke-width="1.8"><circle cx="${cx + 3}" cy="${cy + 1}" r="5.4"/><circle cx="${cx + 14}" cy="${cy + 1}" r="6.4"/><path d="M${cx + 8.4} ${cy}L${cx + 7.6} ${cy}M${cx - 2.4} ${cy}L${cx - 12} ${cy - 2}"/></g>` : '';
  return eye(cx + 3, 3.6, 5) + eye(cx + 14, 4.6, 6) + lash + brow
    + `<ellipse cx="${cx + 15}" cy="${cy + 9}" rx="3.6" ry="2.4" fill="#FF7A8A" opacity=".4"/>`
    + m + glasses;
}

// tóc: [sau đầu, trước đầu] — có khối và vệt bóng
function hair(kid, cx, cy) {
  const c = kid.hairColor, o = shade(c, -0.38), hi = shade(c, 0.28);
  const st = `fill="${c}" stroke="${o}" stroke-width="2.4" stroke-linejoin="round"`;
  const r = HR;
  const shine = `<path d="M${cx - 9} ${cy - r + 6}Q${cx - 1} ${cy - r + 1} ${cx + 7} ${cy - r + 5}" stroke="${hi}" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".8"/>`;
  // mái tóc nghiêng: phủ đỉnh + phía sau đầu (bên trái), chừa mặt bên phải
  const cap = `<path d="M${cx - r - 2} ${cy + 8}C${cx - r - 5} ${cy - 10} ${cx - 10} ${cy - r - 7} ${cx + 4} ${cy - r - 4}C${cx + 15} ${cy - r - 2} ${cx + r + 3} ${cy - 10} ${cx + r + 1} ${cy - 3}C${cx + 14} ${cy - 9} ${cx + 6} ${cy - 8} ${cx - 1} ${cy - 12}C${cx - 3} ${cy - 4} ${cx - 8} ${cy + 1} ${cx - 10} ${cy + 9}Z" ${st}/>`;
  switch (kid.hair) {
    case 'spiky': return ['', `<path d="M${cx - r - 2} ${cy + 6}L${cx - r - 5} ${cy - 8}L${cx - 14} ${cy - 13}L${cx - 15} ${cy - 25}L${cx - 6} ${cy - 19}L${cx - 2} ${cy - 30}L${cx + 5} ${cy - 20}L${cx + 15} ${cy - 26}L${cx + 14} ${cy - 15}L${cx + r + 5} ${cy - 10}L${cx + r + 1} ${cy - 3}C${cx + 12} ${cy - 9} ${cx + 4} ${cy - 9} ${cx - 2} ${cy - 11}C${cx - 4} ${cy - 3} ${cx - 8} ${cy + 1} ${cx - 10} ${cy + 8}Z" ${st}/>` + shine];
    case 'curly': {
      const balls = [[-20, 4], [-21, -6], [-16, -15], [-7, -21], [4, -22], [13, -18], [19, -10]].map(([x, y]) => `<circle cx="${cx + x}" cy="${cy + y}" r="8.6"/>`).join('');
      return [`<g ${st}>${balls}</g>`, `<g fill="${c}">${[[-12, -10], [-2, -14], [8, -13], [-15, 0]].map(([x, y]) => `<circle cx="${cx + x}" cy="${cy + y}" r="7.4"/>`).join('')}</g><g fill="${hi}" opacity=".55"><circle cx="${cx - 6}" cy="${cy - 18}" r="2.4"/><circle cx="${cx + 4}" cy="${cy - 19}" r="2"/></g>`];
    }
    case 'ponytail': return [`<path d="M${cx - r + 2} ${cy - 8}C${cx - r - 20} ${cy - 10} ${cx - r - 22} ${cy + 18} ${cx - r - 8} ${cy + 32}C${cx - r - 8} ${cy + 16} ${cx - r - 2} ${cy + 4} ${cx - r + 6} ${cy - 1}Z" ${st}/><circle cx="${cx - r + 1}" cy="${cy - 6}" r="3.6" fill="${kid.accent || '#FF4D88'}" stroke="${shade(kid.accent || '#FF4D88', -0.3)}" stroke-width="1.4"/>`, cap + shine];
    case 'long': return [`<path d="M${cx - r - 3} ${cy - 4}C${cx - r - 8} ${cy + 22} ${cx - r - 4} ${cy + 38} ${cx - r + 6} ${cy + 42}L${cx + 4} ${cy + 42}C${cx + 8} ${cy + 30} ${cx + 4} ${cy + 18} ${cx - 2} ${cy + 10}Z" ${st}/>`, cap + shine];
    case 'bob': return [`<path d="M${cx - r - 4} ${cy - 2}C${cx - r - 7} ${cy + 14} ${cx - r - 3} ${cy + 22} ${cx - r + 5} ${cy + 22}L${cx - 2} ${cy + 22}C${cx + 2} ${cy + 14} ${cx} ${cy + 6} ${cx - 4} ${cy}Z" ${st}/>`,
      `<path d="M${cx - r - 3} ${cy + 10}C${cx - r - 4} ${cy - 12} ${cx - 8} ${cy - r - 6} ${cx + 4} ${cy - r - 4}C${cx + 16} ${cy - r - 2} ${cx + r + 4} ${cy - 10} ${cx + r + 2} ${cy}C${cx + 14} ${cy - 5} ${cx + 8} ${cy - 6} ${cx + 2} ${cy - 8}C${cx - 2} ${cy - 2} ${cx - 6} ${cy + 4} ${cx - 8} ${cy + 12}Z" ${st}/>` + shine];
    case 'bun': return [`<circle cx="${cx - 8}" cy="${cy - r - 6}" r="9.5" ${st}/>`, cap + shine];
    case 'pigtails': return [`<path d="M${cx - r + 1} ${cy - 2}C${cx - r - 17} ${cy - 4} ${cx - r - 17} ${cy + 20} ${cx - r - 8} ${cy + 25}C${cx - r - 8} ${cy + 12} ${cx - r - 3} ${cy + 6} ${cx - r + 2} ${cy + 4}Z" ${st}/><path d="M${cx - 4} ${cy - r + 1}C${cx - 10} ${cy - r - 14} ${cx + 10} ${cy - r - 18} ${cx + 8} ${cy - r - 4}Z" ${st}/>`
      + `<circle cx="${cx - r}" cy="${cy}" r="3.4" fill="${kid.accent || '#FFD43B'}"/>`, cap + shine];
    case 'cap': {
      const k = kid.accent || '#E6394A';
      return [`<path d="M${cx - r - 1} ${cy + 6}C${cx - r - 3} ${cy - 2} ${cx - r} ${cy - 6} ${cx - r + 4} ${cy - 6}L${cx - 6} ${cy + 6}Z" fill="${c}"/>`,
        `<path d="M${cx - r - 2} ${cy - 6}C${cx - r} ${cy - r - 8} ${cx + r} ${cy - r - 8} ${cx + r + 1} ${cy - 8}Z" fill="${k}" stroke="${shade(k, -0.35)}" stroke-width="2.4" stroke-linejoin="round"/>`
        + `<path d="M${cx + 4} ${cy - 10}L${cx + r + 17} ${cy - 8}Q${cx + r + 19} ${cy - 4} ${cx + r + 12} ${cy - 4}L${cx + 4} ${cy - 5}Z" fill="${shade(k, -0.12)}" stroke="${shade(k, -0.35)}" stroke-width="2.4" stroke-linejoin="round"/>`
        + `<path d="M${cx - 10} ${cy - r + 4}Q${cx - 2} ${cy - r} ${cx + 6} ${cy - r + 3}" stroke="${shade(k, 0.35)}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`];
    }
    default: return ['', cap + shine]; // short
  }
}

function personSvg(kid, poseName) {
  const p = PERSON_POSES[poseName];
  const dy = p.y;
  const skin = kid.skin, so = shade(skin, -0.32);
  const shirt = kid.shirt;
  const top = 61 + dy, bot = 102 + dy, hipY = 98 + dy;
  const backS = [CX - 11, top + 6], frontS = [CX + 11, top + 6];
  const backH = [CX - 5, hipY], frontH = [CX + 5, hipY];
  // thân áo: vai tròn, eo thon, vạt áo hơi xòe; mảng tối bên khuất (trái)
  const torsoD = `M${CX - 14} ${top + 2}Q${CX - 17} ${top + 3} ${CX - 17} ${top + 9}L${CX - 16} ${bot - 4}Q${CX - 16} ${bot + 1} ${CX - 11} ${bot + 1}L${CX + 12} ${bot + 1}Q${CX + 17} ${bot + 1} ${CX + 16} ${bot - 4}L${CX + 15} ${top + 9}Q${CX + 15} ${top + 2} ${CX + 11} ${top + 1}Z`;
  const torso = inked([[torsoD, shirt]], 4.4)
    + `<path d="M${CX - 16} ${top + 10}L${CX - 15} ${bot - 2}Q${CX - 10} ${bot - 1} ${CX - 8} ${bot}L${CX - 9} ${top + 8}Z" fill="${shade(shirt, -0.14)}" opacity=".9"/>`;
  const collar = `<path d="M${CX - 4} ${top + 0.5}Q${CX + 2} ${top + 7} ${CX + 8} ${top}" fill="none" stroke="${shade(shirt, -0.34)}" stroke-width="1.8" stroke-linecap="round"/>`;
  const deco = kid.deco === 'stripe' ? `<path d="M${CX - 16} ${top + 18}H${CX + 15.5}M${CX - 15.8} ${top + 27}H${CX + 15.8}" stroke="${kid.decoColor || '#FFFFFF'}" stroke-width="4"/>`
    : kid.deco === 'star' ? `<path d="M${CX + 3} ${top + 12}l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" fill="${kid.decoColor || '#FFD43B'}"/>`
      : kid.deco === 'pocket' ? `<path d="M${CX + 4} ${top + 14}h8v7q-4 3-8 0z" fill="${shade(shirt, -0.12)}" stroke="${shade(shirt, -0.3)}" stroke-width="1.4"/>`
        : kid.deco === 'zip' ? `<path d="M${CX + 2} ${top + 6}L${CX + 2} ${bot}" stroke="${shade(shirt, -0.32)}" stroke-width="1.8"/><path d="M${CX - 10} ${bot - 12}h22" stroke="${shade(shirt, -0.32)}" stroke-width="1.6"/>` : '';
  let bottom = '';
  if (kid.bottom === 'skirt' || kid.bottom === 'dress') {
    const c = kid.bottom === 'dress' ? shirt : kid.pants;
    bottom = inked([[`M${CX - 16} ${hipY - 8}L${CX + 15} ${hipY - 8}L${CX + 24} ${hipY + 15}Q${CX} ${hipY + 21} ${CX - 25} ${hipY + 15}Z`, c]], 4.4)
      + `<path d="M${CX - 6} ${hipY - 6}L${CX - 9} ${hipY + 16}M${CX + 7} ${hipY - 6}L${CX + 10} ${hipY + 15}" stroke="${shade(c, -0.2)}" stroke-width="1.6"/>`;
  } else {
    bottom = inked([[`M${CX - 16} ${hipY - 8}L${CX + 15} ${hipY - 8}L${CX + 16} ${hipY + 6}L${CX - 16.5} ${hipY + 6}Z`, kid.pants]], 4.4);
  }
  const hy = HEAD_Y + dy;
  const [hairBack, hairFront] = hair(kid, CX, hy);
  // đầu nghiêng: tai bên trái, cằm hơi nhô sang phải
  const headD = `M${CX - HR} ${hy - 2}C${CX - HR} ${hy - HR - 2} ${CX + HR} ${hy - HR - 2} ${CX + HR + 1} ${hy}C${CX + HR + 2} ${hy + 12} ${CX + 12} ${hy + HR} ${CX + 1} ${hy + HR}C${CX - 12} ${hy + HR} ${CX - HR} ${hy + 12} ${CX - HR} ${hy - 2}Z`;
  const head = inked([[`M${CX - 4} ${hy + 14}h9v11h-9z`, skin]], 4)
    + inked([[headD, skin]], 4.4)
    + `<ellipse cx="${CX - 8}" cy="${hy + 3}" rx="4.6" ry="6" fill="${skin}" stroke="${so}" stroke-width="2"/><path d="M${CX - 9} ${hy + 1}q2 2 0 4" stroke="${so}" stroke-width="1.4" fill="none"/>`
    + `<path d="M${CX + HR} ${hy + 2}q4 1.5 0 4.5" fill="${skin}" stroke="${so}" stroke-width="1.8" stroke-linecap="round"/>`;
  const shadow = `<ellipse cx="${CX + 3}" cy="${H - 5}" rx="${dy < -5 ? 18 : 26}" ry="3.6" fill="#000000" opacity=".12"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${shadow}`
    + arm(kid, backS, p.ba, true) + leg(kid, backH, p.bl, true) + hairBack
    + (kid.bottom === 'skirt' || kid.bottom === 'dress' ? leg(kid, frontH, p.fl, false) + torso + bottom : leg(kid, frontH, p.fl, false) + bottom + torso)
    + collar + deco + head + face(CX, hy, p.mouth, kid) + hairFront + arm(kid, frontS, p.fa, false)
    + '</svg>';
}

// Nhân vật (mã: [tên vi, tên en, mô tả])
const KIDS = [
  ['kidNam', 'Nam', 'Nam', { skin: '#F6CBA5', hair: 'short', hairColor: '#2A211C', shirt: '#4C97FF', pants: '#2F4A7A', bottom: 'pants', shoes: '#E6394A', deco: 'star' }],
  ['kidHoa', 'Hoa', 'Hoa', { lashes: true, skin: '#F9D3B4', hair: 'ponytail', hairColor: '#3A2618', shirt: '#FF6FA8', pants: '#8E5BD9', bottom: 'skirt', shoes: '#8E5BD9', accent: '#FFD43B' }],
  ['kidMinh', 'Minh', 'Minh', { skin: '#E8B48A', hair: 'spiky', hairColor: '#1E1A18', shirt: '#3DBB6B', pants: '#6B7380', bottom: 'pants', shoes: '#33334D', sleeves: 'long', deco: 'zip' }],
  ['kidLan', 'Lan', 'Lan', { lashes: true, skin: '#F6CBA5', hair: 'long', hairColor: '#2A1C14', shirt: '#FFC530', bottom: 'dress', shoes: '#FF8C1A' }],
  ['kidBao', 'Bảo', 'Bao', { skin: '#9A6440', hair: 'curly', hairColor: '#1C1410', shirt: '#FF8C1A', pants: '#3D6FD9', bottom: 'shorts', shoes: '#FFFFFF', deco: 'stripe' }],
  ['kidMai', 'Mai', 'Mai', { lashes: true, skin: '#EFC09A', hair: 'bun', hairColor: '#4A2E1C', shirt: '#2BB5B0', pants: '#F2F2F2', bottom: 'pants', shoes: '#E6394A', deco: 'pocket' }],
  ['kidAn', 'An', 'An', { skin: '#D9A07A', hair: 'cap', hairColor: '#2A211C', shirt: '#FFFFFF', pants: '#3E5F99', bottom: 'pants', shoes: '#4C97FF', accent: '#E6394A', deco: 'stripe', decoColor: '#E6394A' }],
  ['kidVy', 'Vy', 'Vy', { lashes: true, skin: '#FADAC0', hair: 'bob', hairColor: '#E3A93C', shirt: '#E6394A', bottom: 'dress', shoes: '#5A3A2A' }],
  ['kidKhoa', 'Khoa', 'Khoa', { skin: '#F2C29B', hair: 'short', hairColor: '#6B4226', shirt: '#9966FF', pants: '#C8A46E', bottom: 'pants', shoes: '#5A3A2A', sleeves: 'long', glasses: true }],
  ['kidLinh', 'Linh', 'Linh', { lashes: true, skin: '#C98B5E', hair: 'pigtails', hairColor: '#24180F', shirt: '#7CC8F2', pants: '#FF6FA8', bottom: 'shorts', shoes: '#FFFFFF', accent: '#FF6FA8', deco: 'star', decoColor: '#FFFFFF' }],
  ['kidTuan', 'Tuấn', 'Tuan', { skin: '#FADAC0', hair: 'short', hairColor: '#B5532B', shirt: '#59C059', pants: '#33334D', bottom: 'shorts', shoes: '#FF8C1A', deco: 'stripe', decoColor: '#FFE066' }],
  ['kidNgoc', 'Ngọc', 'Ngoc', { lashes: true, skin: '#7A4A2C', hair: 'long', hairColor: '#120C08', shirt: '#B266FF', pants: '#33334D', bottom: 'skirt', shoes: '#B266FF', sleeves: 'long' }],
];

const SCALE = 0.62; // cỡ trên sân khấu (≈ 74 × 107)
const costume = (svg, w, h) => ({ svg, w: Math.round(w * SCALE), h: Math.round(h * SCALE) });

export const PEOPLE_SPRITES = Object.fromEntries(KIDS.map(([id, vi, en, kid]) => [id, {
  name: { vi, en }, cat: 'people',
  costumes: POSE_ORDER.map((pose) => costume(personSvg(kid, pose), W, H)),
}]));
export const PEOPLE_POSES = POSE_ORDER;

// ── Chữ cái / chữ số có mắt, miệng, tay chân (nhóm "Ký tự")
const LW = 120; const LH = 160; const VB = { x: -8, y: 26, w: 136, h: 134 }; // khung cắt sát (tay dang rộng, tay giơ cao)
const NARROW = new Set(['I', 'J', '1', 'L', 'T', 'F', '7']);
const WIDE = new Set(['M', 'W']);
const LCOL = ['#4C97FF', '#FF6680', '#FFAB19', '#59C059', '#9966FF', '#2BB5B0', '#FF8C1A', '#E64D9A'];

function letterSvg(ch, color, poseName) {
  const p = POSES[poseName];
  const dy = p.y;
  const edge = shade(color, -0.3);
  const half = NARROW.has(ch) ? 15 : WIDE.has(ch) ? 34 : 27;
  const base = 112 + dy; // chân chữ
  const limbC = '#4D4D66';
  const arm = (side) => {
    const [a, e] = p[side === 'l' ? 'la' : 'ra'];
    const x = 60 + (side === 'l' ? -half + 3 : half - 3);
    const sp = Math.abs(a) < 90 ? (side === 'l' ? -42 : 42) : 0; // dang tay ra khỏi thân chữ
    return limb([x, 82 + dy], [a + sp, a + e + sp * 0.5], [{ len: 18, w: 5, color: limbC }, { len: 16, w: 5, color: limbC }], { r: 5.4, color: '#FFFFFF' });
  };
  const leg = (side) => {
    const [a, k] = p[side === 'l' ? 'll' : 'rl'];
    return limb([60 + (side === 'l' ? -9 : 9), base - 4], [a, a + k], [{ len: 15, w: 5.5, color: limbC }, { len: 14, w: 5.5, color: limbC }], { shoe: color === '#FF6680' ? '#4C97FF' : '#FF4D6A' });
  };
  const text = (dx, dy2, fill, stroke) => `<text x="${60 + dx}" y="${base + dy2}" text-anchor="middle" font-family="Arial Black, Arial, Helvetica, sans-serif" font-weight="900" font-size="96" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"` : ''}>${ch}</text>`;
  const ey = 68 + dy;
  const eye = (x) => `<ellipse cx="${x}" cy="${ey}" rx="7" ry="8.4" fill="#FFFFFF" stroke="#33334D" stroke-width="2"/><circle cx="${x + 2}" cy="${ey + 1.5}" r="4" fill="#26263A"/><circle cx="${x + 3.4}" cy="${ey - 0.6}" r="1.4" fill="#FFFFFF"/>`;
  const my = ey + 15;
  const mouth = p.mouth === 'open'
    ? `<path d="M52 ${my}Q60 ${my + 11} 68 ${my}Z" fill="#9C2F3E" stroke="#33334D" stroke-width="2" stroke-linejoin="round"/>`
    : `<path d="M52.5 ${my}Q60 ${my + 7} 67.5 ${my}" stroke="#33334D" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${VB.w}" height="${VB.h}" viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}">`
    + `<ellipse cx="62" cy="${LH - 6}" rx="${dy < -5 ? 16 : 22}" ry="3.4" fill="#000000" opacity=".12"/>`
    + leg('l') + leg('r') + arm('l') + arm('r')
    + text(0, 0, edge, edge) + text(0, -2, color, null)
    + eye(52) + eye(68) + mouth
    + '</svg>';
}

const LETTER_POSES = ['stand', 'walk1', 'walk2', 'walk3', 'walk4', 'wave', 'jump', 'cheer'];
export const LETTER_CHAR_SPRITES = {};
[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...'0123456789'].forEach((ch, i) => {
  const color = LCOL[i % LCOL.length];
  LETTER_CHAR_SPRITES['ch' + ch] = {
    name: { vi: /\d/.test(ch) ? `Số ${ch}` : `Chữ ${ch}`, en: /\d/.test(ch) ? `Number ${ch}` : `Letter ${ch}` },
    cat: 'letters',
    costumes: LETTER_POSES.map((pose) => ({ svg: letterSvg(ch, color, pose), w: Math.round(VB.w * 0.6), h: Math.round(VB.h * 0.6) })),
  };
});
