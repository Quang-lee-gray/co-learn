// Hình thu nhỏ của một sân (SVG): vùng màu, đường line, tường, vật, nét mẫu, đường đi gợi ý, vị trí xuất phát.
// Dùng cho hình minh họa bài học và danh sách dự án. Trục y của sân hướng lên -> lật hình.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n = (v) => Math.round(v * 10) / 10;

export function fieldThumb(field, opts = {}) {
  const W = field.width, H = field.height;
  const parts = [];
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${esc(field.background)}"/>`);
  if (field.grid && field.grid.style !== 'dots') {
    const step = field.grid.major || 50;
    let d = '';
    for (let x = step; x < W; x += step) d += `M${x} 0V${H}`;
    for (let y = step; y < H; y += step) d += `M0 ${y}H${W}`;
    if (d) parts.push(`<path d="${d}" stroke="#1E293B" stroke-opacity=".12" stroke-width="${Math.max(W, H) / 250}" fill="none"/>`);
  }
  for (const z of field.zones) {
    if (z.hidden) continue;
    const attrs = z.outline ? `fill="none" stroke="${esc(z.color)}" stroke-width="2" stroke-dasharray="4 3"` : `fill="${esc(z.color)}"`;
    if (z.shape === 'circle') parts.push(`<circle cx="${n(z.x)}" cy="${n(z.y)}" r="${n(z.r)}" ${attrs}/>`);
    else if (z.shape === 'polygon' && z.points) parts.push(`<polygon points="${z.points.map((p) => p.map(n).join(',')).join(' ')}" ${attrs}/>`);
    else parts.push(`<rect x="${n(z.x)}" y="${n(z.y)}" width="${n(z.w)}" height="${n(z.h)}" ${attrs}/>`);
  }
  for (const ln of field.lines) {
    if (ln.points.length < 2) continue;
    const d = ln.points.map((p, i) => `${i ? 'L' : 'M'}${n(p[0])} ${n(p[1])}`).join('') + (ln.closed ? 'Z' : '');
    parts.push(`<path d="${d}" fill="none" stroke="${esc(ln.color)}" stroke-width="${ln.width}" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  for (const b of field.boxes) parts.push(`<rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" fill="${esc(b.color)}"/>`);
  for (const w of field.walls) parts.push(`<path d="M${n(w.x1)} ${n(w.y1)}L${n(w.x2)} ${n(w.y2)}" stroke="#5B6475" stroke-width="${w.t}" stroke-linecap="square"/>`);
  for (const g of field.guides || []) {
    const d = g.points.map((p, i) => `${i ? 'L' : 'M'}${n(p[0])} ${n(p[1])}`).join('') + (g.closed ? 'Z' : '');
    parts.push(`<path d="${d}" fill="none" stroke="${esc(g.color)}" stroke-opacity=".75" stroke-width="3" stroke-dasharray="6 5" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  for (const o of field.objects) {
    if (o.shape === 'square') parts.push(`<rect x="${n(o.x - o.size / 2)}" y="${n(o.y - o.size / 2)}" width="${o.size}" height="${o.size}" rx="1.5" fill="${esc(o.color)}"/>`);
    else parts.push(`<circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(o.size / 2)}" fill="${esc(o.color)}"/>`);
  }
  if (opts.path && opts.path.length > 1) {
    const d = opts.path.map((p, i) => `${i ? 'L' : 'M'}${n(p[0])} ${n(p[1])}`).join('');
    parts.push(`<path d="${d}" fill="none" stroke="#E8590C" stroke-width="3" stroke-dasharray="2 5" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  // lớp vẽ thêm (cùng hệ toạ độ sân, y hướng lên): vd đường đi + robot phát lại của thầy cô xem quá trình giải bài
  if (opts.extra) parts.push(opts.extra);
  // robot ở chỗ xuất phát: hình tròn + mũi tên chỉ hướng
  const s = field.start;
  const rad = (s.heading * Math.PI) / 180;
  const R = 11;
  const tip = [s.x + Math.sin(rad) * R * 1.25, s.y + Math.cos(rad) * R * 1.25];
  const l = [s.x + Math.sin(rad + 2.5) * R * 0.75, s.y + Math.cos(rad + 2.5) * R * 0.75];
  const r = [s.x + Math.sin(rad - 2.5) * R * 0.75, s.y + Math.cos(rad - 2.5) * R * 0.75];
  parts.push(`<circle cx="${n(s.x)}" cy="${n(s.y)}" r="${R}" fill="#059669" stroke="#fff" stroke-width="2"/>`);
  parts.push(`<polygon points="${[tip, l, r].map((p) => p.map(n).join(',')).join(' ')}" fill="#fff"/>`);
  const frame = field.border ? `<rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="#4B5565" stroke-width="${Math.max(W, H) / 70}"/>` : '';
  const pad = Math.max(W, H) * 0.02;
  return `<svg class="field-thumb" viewBox="${-pad} ${-pad} ${W + 2 * pad} ${H + 2 * pad}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><g transform="translate(0 ${H}) scale(1 -1)">${parts.join('')}${frame}</g></svg>`;
}
