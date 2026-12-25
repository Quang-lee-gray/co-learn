// Thế giới 3D quanh sân khấu Level 2 (bản 2.16 "thế giới mặt đất") — như đang xem phim hoạt hình:
// - mặt đất trải tới chân trời (màu lấy từ mép dưới của phông), khoảng sân 480 × 450 có viền mờ để biết chỗ nhân vật đi được;
// - ảnh phông thành bức tranh toàn cảnh cong bao quanh 360° ở xa (như cảnh nền vẽ tay trong phim), vòm trời, sương xa;
// - cảnh vật 3D kiểu hoạt hình theo từng phông (cây, bụi, hoa, nấm, thông phủ tuyết, người tuyết, xương rồng, đồi cát,
//   san hô, rong biển, nhà, đèn đường, bàn ghế lớp học, hố thiên thạch, hành tinh…), tô bóng kiểu hoạt hình (cel shading);
//   các vật cùng chất liệu được gộp thành một khối (ít lệnh vẽ, máy yếu vẫn chạy);
// - ánh sáng phim: nắng chính đổ bóng thật của nhân vật xuống đất (chỉ nhân vật đổ bóng), ánh trời / đất, viền sáng;
// - chuyển động nền: mây trôi, rong biển đung đưa, hạt không khí (tuyết, bong bóng, sao, bụi cát, hạt sáng);
//   máy bật "giảm chuyển động" thì đứng yên.
import {
  Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshToonMaterial, PlaneGeometry, SphereGeometry, CylinderGeometry,
  ConeGeometry, BoxGeometry, TorusGeometry, CircleGeometry, BackSide, Color, Fog, HemisphereLight, AmbientLight,
  DirectionalLight, Points, PointsMaterial, BufferGeometry, BufferAttribute, RepeatWrapping, MirroredRepeatWrapping,
  PCFSoftShadowMap, DataTexture, RedFormat, NearestFilter, Matrix4, Euler, Quaternion, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTexture, gfx3d } from './common.js';
import { STAGE_W, PLAY_DEPTH } from '../../view3d/stageScene.js';

const PANO_R = 3000, PANO_TILES = 8;
const N_PARTICLES = 80;
const BOX = { x0: -700, x1: 700, y0: 0, y1: 430, z0: -700, z1: 520 };

// phông có sẵn -> cảnh vật, hiệu ứng không khí, màu nắng (phông tự vẽ / tải lên: đồng cỏ)
const THEMES = {
  sky: { set: 'meadow' }, park: { set: 'meadow' }, castle: { set: 'meadow' }, stadium: { set: 'meadow', sparse: true },
  forest: { set: 'forest' }, beach: { set: 'beach' }, desert: { set: 'desert', fx: 'dust', key: '#FFE2B0' },
  snow: { set: 'snow', fx: 'snow' }, sea: { set: 'sea', fx: 'bubbles', key: '#CFEFFF', fog: [700, 2800] },
  city: { set: 'city', key: '#FFD6E8' }, night: { set: 'night', fx: 'stars', key: '#B9C8FF', dim: true },
  space: { set: 'space', fx: 'stars', key: '#C7CEFF', dim: true }, classroom: { set: 'classroom' },
  blank: { set: 'studio' }, grid: { set: 'studio' },
  // bản 2.21.0-beta.6: phông Kenney + phông tự vẽ
  kbMeadow: { set: 'meadow' }, kbVillage: { set: 'meadow' }, kbFarm: { set: 'meadow' }, kbCastleBlue: { set: 'meadow' }, kbMountains: { set: 'forest' },
  kbPines: { set: 'forest' }, kbAutumn: { set: 'forest', key: '#FFD9B0' }, kbMaya: { set: 'forest' }, kbPyramids: { set: 'desert', fx: 'dust', key: '#FFE2B0' },
  kbOasis: { set: 'desert', fx: 'dust', key: '#FFE2B0' }, kbCastleRed: { set: 'desert', key: '#FFE2B0' }, kbWinter: { set: 'snow', fx: 'snow' }, kbIceCastle: { set: 'snow', fx: 'snow' },
  kbSunset: { set: 'meadow', key: '#FFC9A0' }, kbSpooky: { set: 'night', fx: 'stars', key: '#C9B8FF', dim: true }, kbNightTown: { set: 'night', fx: 'stars', key: '#B9C8FF', dim: true },
  sdConcert: { set: 'studio', key: '#FFE9B0' }, sdMusicRoom: { set: 'classroom' }, sdParty: { set: 'classroom' }, sdSpotlight: { set: 'studio', dim: true },
  sdDisco: { set: 'studio', fx: 'stars', dim: true }, sdBedroom: { set: 'classroom' }, sdKitchen: { set: 'classroom' }, sdLibrary: { set: 'classroom' }, sdLiving: { set: 'classroom' },
  sdBasketball: { set: 'studio' }, sdPool: { set: 'beach' }, sdBaseball: { set: 'meadow', sparse: true }, sdPlayground: { set: 'meadow' }, sdTennis: { set: 'meadow', sparse: true },
  sdMoon: { set: 'space', fx: 'stars', key: '#C7CEFF', dim: true }, sdGalaxy: { set: 'space', fx: 'stars', key: '#D7C7FF', dim: true },
  sdSpaceship: { set: 'space', fx: 'stars', key: '#C7CEFF', dim: true }, sdAlienPlanet: { set: 'space', fx: 'stars', key: '#FFC7E8', dim: true },
  sdReef: { set: 'sea', fx: 'bubbles', key: '#CFEFFF', fog: [700, 2800] }, sdDeepSea: { set: 'sea', fx: 'bubbles', key: '#9FD6FF', fog: [500, 2200], dim: true },
  sdStripes: { set: 'studio' }, sdDots: { set: 'studio' }, sdHearts: { set: 'studio' }, sdRays: { set: 'studio' }, sdChecker: { set: 'studio' },
};
export const themeOf = (backdropId) => THEMES[backdropId] || { set: 'meadow' };
export const fxOf = (backdropId) => themeOf(backdropId).fx || 'motes';

const mix = (a, b, t) => new Color(a).lerp(new Color(b), t);

// màu trung bình của một dải ngang trong ảnh phông (y0..y1: phần của chiều cao)
function bandColor(canvas, y0, y1, fallback) {
  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const h = Math.max(1, Math.round((y1 - y0) * canvas.height));
    const d = ctx.getImageData(0, Math.round(y0 * canvas.height), canvas.width, h).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 16) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    return new Color(`rgb(${Math.round(r / n)}, ${Math.round(g / n)}, ${Math.round(b / n)})`);
  } catch (_) {
    return new Color(fallback);
  }
}

function canvasOf(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
const dotCanvas = () => canvasOf(64, 64, (ctx, w) => {
  const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
});
const bubbleCanvas = () => canvasOf(64, 64, (ctx, w) => {
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(w / 2, w / 2, w * 0.4, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(w * 0.36, w * 0.34, w * 0.08, 0, Math.PI * 2); ctx.fill();
});
// mặt đất: lấm tấm nhẹ (nhân với màu đất)
const groundCanvas = () => canvasOf(256, 256, (ctx, w) => {
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, w, w);
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 900; i++) { const v = 205 + Math.floor(r() * 50); ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(r() * w, r() * w, 1 + r() * 3, 1 + r() * 3); }
});
// viền khoảng sân: khung bo tròn mờ + 4 góc đậm hơn (biết chỗ nhân vật đi được, không che cảnh)
const matCanvas = () => canvasOf(480, 450, (ctx, w, h) => {
  const r = 28, p = 6;
  ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 3; ctx.setLineDash([16, 14]);
  ctx.beginPath(); ctx.roundRect(p, p, w - 2 * p, h - 2 * p, r); ctx.stroke();
  ctx.setLineDash([]); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  for (const [x, y, dx, dy] of [[p, p, 1, 1], [w - p, p, -1, 1], [p, h - p, 1, -1], [w - p, h - p, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x, y + dy * 46); ctx.lineTo(x, y + dy * r); ctx.quadraticCurveTo(x, y, x + dx * r, y); ctx.lineTo(x + dx * 46, y); ctx.stroke();
  }
});

// ------------------------------------------------------------------ cảnh vật 3D kiểu hoạt hình
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// bộ dựng: thêm các khối (hình học + màu + vị trí / quay / co) vào danh sách, cuối cùng gộp theo màu
class Kit {
  constructor(toon) { this.toon = toon; this.parts = []; this.mats = new Map(); }
  mat(color, emissive) {
    const key = color + (emissive ? '*' : '');
    if (!this.mats.has(key)) {
      this.mats.set(key, emissive
        ? new MeshBasicMaterial({ color })
        : new MeshToonMaterial({ color, gradientMap: this.toon }));
    }
    return key;
  }
  add(geo, color, [x, y, z], { rot = [0, 0, 0], scale = [1, 1, 1], glow = false } = {}) {
    const m = new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(...scale));
    this.parts.push({ geo, key: this.mat(color, glow), m });
  }
  build() {
    const g = new Group();
    const byKey = new Map();
    for (const p of this.parts) {
      let geo = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      geo.applyMatrix4(p.m);
      for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
      if (!byKey.has(p.key)) byKey.set(p.key, []);
      byKey.get(p.key).push(geo);
    }
    for (const [key, geos] of byKey) {
      const merged = mergeGeometries(geos, false);
      for (const x of geos) x.dispose();
      if (merged) g.add(new Mesh(merged, this.mats.get(key)));
    }
    return g;
  }
}

const G = {
  ball: new SphereGeometry(1, 10, 8), ballHi: new SphereGeometry(1, 16, 12), cyl: new CylinderGeometry(1, 1, 1, 10),
  cone: new ConeGeometry(1, 1, 10), cone6: new ConeGeometry(1, 1, 6), box: new BoxGeometry(1, 1, 1),
  ring: new TorusGeometry(1, 0.08, 6, 32), disc: new CircleGeometry(1, 24),
};

const PROPS = {
  tree(k, x, z, s, r) {
    k.add(G.cyl, '#8B5A2B', [x, 28 * s, z], { scale: [6 * s, 56 * s, 6 * s] });
    const greens = ['#4CAF50', '#43A047', '#66BB6A'];
    k.add(G.ball, greens[Math.floor(r() * 3)], [x, 72 * s, z], { scale: [34 * s, 30 * s, 34 * s] });
    k.add(G.ball, greens[Math.floor(r() * 3)], [x + 16 * s, 92 * s, z + 6 * s], { scale: [24 * s, 22 * s, 24 * s] });
    k.add(G.ball, greens[Math.floor(r() * 3)], [x - 14 * s, 96 * s, z - 6 * s], { scale: [22 * s, 20 * s, 22 * s] });
  },
  pine(k, x, z, s, r, set) {
    const snow = set === 'snow';
    k.add(G.cyl, '#7A4E2A', [x, 14 * s, z], { scale: [5 * s, 28 * s, 5 * s] });
    for (let i = 0; i < 3; i++) {
      const y = (40 + i * 26) * s, w = (32 - i * 8) * s;
      k.add(G.cone, '#2E7D32', [x, y, z], { scale: [w, 40 * s, w] });
      if (snow) k.add(G.cone, '#FFFFFF', [x, y + 12 * s, z], { scale: [w * 0.62, 16 * s, w * 0.62] });
    }
  },
  bush(k, x, z, s, r) {
    const c = r() < 0.5 ? '#558B2F' : '#7CB342';
    k.add(G.ball, c, [x, 10 * s, z], { scale: [18 * s, 14 * s, 18 * s] });
    k.add(G.ball, c, [x + 13 * s, 8 * s, z + 4 * s], { scale: [12 * s, 10 * s, 12 * s] });
    if (r() < 0.6) for (const [dx, dz] of [[-6, 10], [8, -9], [2, 12]]) k.add(G.ball, ['#FF6B9D', '#FFD43B', '#FFFFFF'][Math.floor(r() * 3)], [x + dx * s, 18 * s, z + dz * s], { scale: [3 * s, 3 * s, 3 * s] });
  },
  flowers(k, x, z, s, r) {
    for (let i = 0; i < 5; i++) {
      const fx = x + (r() - 0.5) * 50 * s, fz = z + (r() - 0.5) * 50 * s;
      k.add(G.cyl, '#5A9E3A', [fx, 6 * s, fz], { scale: [1 * s, 12 * s, 1 * s] });
      k.add(G.ball, ['#FF5D8F', '#FFD43B', '#B197FC', '#FF922B'][Math.floor(r() * 4)], [fx, 13 * s, fz], { scale: [4 * s, 3 * s, 4 * s] });
    }
  },
  rock(k, x, z, s, r, set) {
    const color = set === 'space' ? '#7D8392' : set === 'desert' ? '#C9925A' : set === 'sea' ? '#7A8B99' : '#9AA3AE';
    k.add(G.ball, color, [x, 6 * s, z], { rot: [r(), r() * 3, r()], scale: [16 * s, 10 * s, 13 * s] });
    if (r() < 0.5) k.add(G.ball, color, [x + 12 * s, 4 * s, z + 6 * s], { scale: [8 * s, 6 * s, 7 * s] });
  },
  mushroom(k, x, z, s) {
    k.add(G.cyl, '#FFF3E0', [x, 8 * s, z], { scale: [4 * s, 16 * s, 4 * s] });
    k.add(G.ball, '#E53935', [x, 17 * s, z], { scale: [12 * s, 7 * s, 12 * s] });
    for (const [dx, dz] of [[4, 5], [-5, 3], [1, -6]]) k.add(G.ball, '#FFFFFF', [x + dx * s, 21 * s, z + dz * s], { scale: [2 * s, 1.4 * s, 2 * s] });
  },
  palm(k, x, z, s, r) {
    for (let i = 0; i < 6; i++) k.add(G.cyl, '#A1887F', [x + i * 2.4 * s, (8 + i * 15) * s, z], { rot: [0, 0, -0.12], scale: [5 * s, 16 * s, 5 * s] });
    const tx = x + 14 * s, ty = 98 * s;
    for (let a = 0; a < 6; a++) {
      const ang = (a / 6) * Math.PI * 2;
      k.add(G.cone6, '#43A047', [tx + Math.cos(ang) * 18 * s, ty - 4 * s, z + Math.sin(ang) * 18 * s], { rot: [Math.sin(ang) * 1.9, 0, -Math.cos(ang) * 1.9], scale: [7 * s, 40 * s, 3 * s] });
    }
    k.add(G.ball, '#795548', [tx, ty - 6 * s, z], { scale: [5 * s, 5 * s, 5 * s] });
  },
  cactus(k, x, z, s) {
    k.add(G.cyl, '#43A047', [x, 30 * s, z], { scale: [8 * s, 60 * s, 8 * s] });
    k.add(G.ball, '#43A047', [x, 60 * s, z], { scale: [8 * s, 8 * s, 8 * s] });
    k.add(G.cyl, '#43A047', [x + 12 * s, 38 * s, z], { scale: [5 * s, 22 * s, 5 * s] });
    k.add(G.cyl, '#43A047', [x + 7 * s, 28 * s, z], { rot: [0, 0, Math.PI / 2], scale: [4.5 * s, 12 * s, 4.5 * s] });
    k.add(G.cyl, '#43A047', [x - 11 * s, 30 * s, z], { scale: [5 * s, 16 * s, 5 * s] });
    k.add(G.cyl, '#43A047', [x - 6 * s, 23 * s, z], { rot: [0, 0, Math.PI / 2], scale: [4.5 * s, 10 * s, 4.5 * s] });
    k.add(G.ball, '#FF6B9D', [x, 69 * s, z], { scale: [3 * s, 3 * s, 3 * s] });
  },
  dune(k, x, z, s) { k.add(G.ballHi, '#E8B96A', [x, 0, z], { scale: [120 * s, 30 * s, 70 * s] }); },
  snowman(k, x, z, s) {
    k.add(G.ballHi, '#FFFFFF', [x, 14 * s, z], { scale: [15 * s, 15 * s, 15 * s] });
    k.add(G.ballHi, '#FFFFFF', [x, 34 * s, z], { scale: [10 * s, 10 * s, 10 * s] });
    k.add(G.cone, '#FF922B', [x, 35 * s, z + 10 * s], { rot: [Math.PI / 2, 0, 0], scale: [2 * s, 8 * s, 2 * s] });
    k.add(G.cyl, '#E03131', [x, 26 * s, z], { scale: [11 * s, 3 * s, 11 * s] });
    for (const dx of [-3.5, 3.5]) k.add(G.ball, '#222831', [x + dx * s, 38 * s, z + 8.5 * s], { scale: [1.4 * s, 1.4 * s, 1.4 * s] });
  },
  mound(k, x, z, s) { k.add(G.ballHi, '#F4F9FF', [x, 0, z], { scale: [60 * s, 18 * s, 44 * s] }); },
  coral(k, x, z, s, r) {
    const c = ['#FF6B6B', '#FF922B', '#F783AC', '#B197FC'][Math.floor(r() * 4)];
    for (let i = 0; i < 5; i++) {
      const a = r() * Math.PI * 2, tilt = 0.3 + r() * 0.5;
      k.add(G.cyl, c, [x + Math.cos(a) * 6 * s, 16 * s, z + Math.sin(a) * 6 * s], { rot: [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt], scale: [3.5 * s, 32 * s, 3.5 * s] });
      k.add(G.ball, c, [x + Math.cos(a) * 14 * s, 31 * s, z + Math.sin(a) * 14 * s], { scale: [4.5 * s, 4.5 * s, 4.5 * s] });
    }
  },
  shell(k, x, z, s) { k.add(G.ball, '#FFE3E3', [x, 2 * s, z], { scale: [8 * s, 4 * s, 7 * s] }); },
  house(k, x, z, s, r, set) {
    const lit = set === 'night' || set === 'city';
    const walls = ['#F4A261', '#90CAF9', '#FFE082', '#CE93D8', '#A5D6A7'];
    const w = walls[Math.floor(r() * walls.length)], h = (50 + r() * 30) * s;
    k.add(G.box, w, [x, h / 2, z], { scale: [60 * s, h, 50 * s] });
    k.add(G.cone, '#D84315', [x, h + 18 * s, z], { rot: [0, Math.PI / 4, 0], scale: [48 * s, 36 * s, 48 * s] });
    for (const dx of [-15, 15]) k.add(G.box, lit ? '#FFE066' : '#E3F2FD', [x + dx * s, h * 0.55, z + 25.5 * s], { scale: [12 * s, 12 * s, 1 * s], glow: lit });
    k.add(G.box, '#6D4C41', [x, 12 * s, z + 25.5 * s], { scale: [12 * s, 24 * s, 1 * s] });
  },
  lamp(k, x, z, s, r, set) {
    const lit = set === 'night' || set === 'city';
    k.add(G.cyl, '#37474F', [x, 40 * s, z], { scale: [2.5 * s, 80 * s, 2.5 * s] });
    k.add(G.ball, lit ? '#FFF3BF' : '#FFFDE7', [x, 84 * s, z], { scale: [7 * s, 7 * s, 7 * s], glow: lit });
  },
  desk(k, x, z, s) {
    k.add(G.box, '#E8590C', [x, 34 * s, z], { scale: [70 * s, 5 * s, 38 * s] });
    for (const [dx, dz] of [[-30, -15], [30, -15], [-30, 15], [30, 15]]) k.add(G.box, '#495057', [x + dx * s, 16 * s, z + dz * s], { scale: [4 * s, 32 * s, 4 * s] });
  },
  shelf(k, x, z, s, r) {
    k.add(G.box, '#8D6E63', [x, 45 * s, z], { scale: [60 * s, 90 * s, 20 * s] });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) k.add(G.box, ['#E64980', '#4DABF7', '#FFD43B', '#51CF66'][(i + j) % 4], [x + (-21 + j * 14) * s, (20 + i * 26) * s, z + 8 * s], { scale: [10 * s, 18 * s, 5 * s] });
  },
  pot(k, x, z, s) {
    k.add(G.cyl, '#D9480F', [x, 9 * s, z], { scale: [9 * s, 18 * s, 9 * s] });
    k.add(G.ball, '#40C057', [x, 28 * s, z], { scale: [14 * s, 16 * s, 14 * s] });
  },
  crater(k, x, z, s) {
    k.add(G.disc, '#2B2F3A', [x, 0.6, z], { rot: [-Math.PI / 2, 0, 0], scale: [30 * s, 22 * s, 1] });
    k.add(G.ring, '#5C6170', [x, 0.8, z], { rot: [-Math.PI / 2, 0, 0], scale: [32 * s, 24 * s, 40 * s] });
  },
  block(k, x, z, s, r) {
    const c = ['#FF8787', '#74C0FC', '#FFD43B', '#8CE99A', '#B197FC'][Math.floor(r() * 5)];
    k.add(G.box, c, [x, 14 * s, z], { rot: [0, r() * 3, 0], scale: [28 * s, 28 * s, 28 * s] });
    if (r() < 0.5) k.add(G.ballHi, ['#FFA94D', '#63E6BE'][Math.floor(r() * 2)], [x + 10 * s, 40 * s, z], { scale: [12 * s, 12 * s, 12 * s] });
  },
};

// danh sách vật theo từng cảnh: [tên, tỉ lệ xuất hiện]
const SETS = {
  meadow: [['tree', 4], ['bush', 3], ['flowers', 3], ['rock', 1.5], ['mushroom', 0.6]],
  forest: [['tree', 4], ['pine', 4], ['bush', 2.5], ['mushroom', 1.5], ['rock', 1]],
  beach: [['palm', 3], ['rock', 2], ['shell', 2], ['bush', 0.8]],
  desert: [['cactus', 3], ['rock', 2], ['dune', 2.5]],
  snow: [['pine', 4], ['snowman', 1], ['mound', 2.5], ['rock', 0.8]],
  sea: [['coral', 4], ['rock', 2], ['shell', 2.5]],
  city: [['house', 4], ['lamp', 2], ['tree', 1.5], ['bush', 1]],
  night: [['house', 4], ['lamp', 2.5], ['pine', 1.5]],
  space: [['crater', 4], ['rock', 3]],
  classroom: [['desk', 4], ['shelf', 1.5], ['pot', 2]],
  studio: [['block', 3], ['pot', 1.5], ['bush', 1]],
};
const CLOUDY = new Set(['meadow', 'forest', 'beach', 'desert', 'snow', 'city', 'classroom', 'studio']);

function inPlayOrView(x, z) {
  if (Math.abs(x) < STAGE_W / 2 + 70 && z > -PLAY_DEPTH / 2 - 80 && z < PLAY_DEPTH / 2 + 110) return true;   // khoảng sân
  if (Math.abs(x) < 440 && z > 150) return true;                                                          // trước mặt camera
  return false;
}

function buildSet(set, toon, sparse) {
  const k = new Kit(toon);
  const r = seeded(set.length * 7919 + 13);
  const list = SETS[set] || SETS.meadow;
  const total = list.reduce((s, [, w]) => s + w, 0);
  const pick = () => { let v = r() * total; for (const [name, w] of list) { v -= w; if (v <= 0) return name; } return list[0][0]; };
  const n = sparse ? 26 : 62;
  let placed = 0, guard = 0;
  while (placed < n && guard++ < 900) {
    const ang = r() * Math.PI * 2, rad = 330 + Math.pow(r(), 0.8) * 1350;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad - 120;
    if (inPlayOrView(x, z)) continue;
    const s = 0.9 + r() * 0.8 + rad / 1600;
    const name = pick();
    PROPS[name](k, x, z, s, r, set);
    placed++;
  }
  const g = k.build();
  // rong biển: từng cây riêng để đung đưa
  g.userData.sway = [];
  if (set === 'sea') {
    const weedMat = new MeshToonMaterial({ color: '#2F9E44', gradientMap: toon });
    for (let i = 0; i < 22; i++) {
      const ang = r() * Math.PI * 2, rad = 340 + r() * 900;
      const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad - 120;
      if (inPlayOrView(x, z)) continue;
      const weed = new Group();
      const h = 60 + r() * 70;
      const m = new Mesh(G.cyl, weedMat);
      m.scale.set(3.5, h, 3.5); m.position.y = h / 2;
      weed.add(m);
      weed.position.set(x, 0, z);
      weed.userData.phase = r() * 6;
      g.add(weed);
      g.userData.sway.push(weed);
    }
  }
  return g;
}

function buildClouds(toon) {
  const k = new Kit(toon);
  const r = seeded(99);
  for (let i = 0; i < 9; i++) {
    const ang = r() * Math.PI * 2, rad = 1300 + r() * 1200, y = 520 + r() * 420, s = 1.2 + r() * 1.4;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    for (const [dx, dy, rr] of [[0, 0, 40], [42, -8, 30], [-40, -10, 30], [18, 18, 28], [-16, 16, 26]]) {
      k.add(G.ballHi, '#FFFFFF', [x + dx * s, y + dy * s, z], { scale: [rr * s, rr * 0.8 * s, rr * 0.9 * s] });
    }
  }
  return k.build();
}

export class StageWorld {
  constructor(scene, renderer, bdTex) {
    this.scene = scene;
    this.renderer = renderer;
    renderer.shadowMap.enabled = gfx3d().shadows; // mức đồ hoạ thấp / máy cảm ứng ở mức vừa: bỏ bóng đổ
    renderer.shadowMap.type = PCFSoftShadowMap;
    this.reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.root = new Group();
    scene.add(this.root);
    scene.fog = new Fog('#CFE3F7', 1400, 4200);
    // tô bóng kiểu hoạt hình: 3 bậc sáng
    this.toon = new DataTexture(new Uint8Array([110, 190, 255]), 3, 1, RedFormat);
    this.toon.minFilter = this.toon.magFilter = NearestFilter;
    this.toon.needsUpdate = true;
    // ánh sáng
    this.hemi = new HemisphereLight('#FFFFFF', '#C9B48F', 1.0);
    this.amb = new AmbientLight('#FFFFFF', 0.9);
    this.key = new DirectionalLight('#FFF4E0', 1.6);
    this.key.position.set(-320, 620, 420);
    this.key.target.position.set(0, 0, 0);
    this.key.castShadow = true;
    const sc = this.key.shadow.camera;
    sc.left = -460; sc.right = 460; sc.top = 460; sc.bottom = -460; sc.near = 100; sc.far = 1800;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.8;
    this.key.shadow.radius = 4;
    this.rim = new DirectionalLight('#DDEBFF', 0.7);
    this.rim.position.set(200, 300, -600);
    this.root.add(this.hemi, this.amb, this.key, this.key.target, this.rim);
    // vòm trời
    this.skyCanvas = canvasOf(4, 256, () => {});
    this.skyTex = canvasTexture(this.skyCanvas, renderer);
    this.sky = new Mesh(new SphereGeometry(4600, 32, 16), new MeshBasicMaterial({ map: this.skyTex, side: BackSide, fog: false, depthWrite: false }));
    this.sky.renderOrder = -10;
    this.root.add(this.sky);
    // tranh phông toàn cảnh cong bao quanh (ảnh phông lặp soi gương — liền mạch), ở xa, không bị sương che mất
    bdTex.wrapS = MirroredRepeatWrapping;
    bdTex.repeat.set(PANO_TILES, 1);
    bdTex.offset.set(0.5, 0);
    const panoH = (2 * Math.PI * PANO_R / PANO_TILES) * 0.75;
    this.panoMat = new MeshBasicMaterial({ map: bdTex, side: BackSide, fog: false, color: '#F6F8FB' });
    this.pano = new Mesh(new CylinderGeometry(PANO_R, PANO_R, panoH, 96, 1, true), this.panoMat);
    this.pano.scale.x = -1;   // nhìn từ bên trong: ảnh không bị ngược
    this.pano.position.y = panoH / 2 - 180;
    this.root.add(this.pano);
    // mặt đất
    const gTex = canvasTexture(groundCanvas(), renderer);
    gTex.wrapS = gTex.wrapT = RepeatWrapping;
    gTex.repeat.set(40, 40);
    this.groundMat = new MeshLambertMaterial({ map: gTex, color: '#9BD18B' });
    this.ground = new Mesh(new PlaneGeometry(9000, 9000), this.groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.root.add(this.ground);
    // viền khoảng sân
    this.mat = new Mesh(new PlaneGeometry(STAGE_W + 12, PLAY_DEPTH + 12), new MeshBasicMaterial({ map: canvasTexture(matCanvas(), renderer), transparent: true, depthWrite: false }));
    this.mat.rotation.x = -Math.PI / 2;
    this.mat.position.y = 0.4;
    this.mat.renderOrder = 1;
    this.root.add(this.mat);
    // nét bút trên mặt đất (như vệt phấn)
    this.penMesh = new Mesh(new PlaneGeometry(STAGE_W, PLAY_DEPTH), new MeshBasicMaterial({ transparent: true, depthWrite: false }));
    this.penMesh.rotation.x = -Math.PI / 2;
    this.penMesh.position.y = 0.8;
    this.penMesh.renderOrder = 2;
    this.penMesh.visible = false;
    this.root.add(this.penMesh);
    // cảnh vật + mây
    this.sets = new Map();
    this.props = null;
    this.clouds = buildClouds(this.toon);
    this.root.add(this.clouds);
    // hạt không khí
    this.tex = { dot: canvasTexture(dotCanvas(), renderer), bubble: canvasTexture(bubbleCanvas(), renderer) };
    const pos = new Float32Array(N_PARTICLES * 3), col = new Float32Array(N_PARTICLES * 3);
    this.seed = new Float32Array(N_PARTICLES);
    for (let i = 0; i < N_PARTICLES; i++) {
      this.seed[i] = Math.random();
      pos[i * 3] = BOX.x0 + Math.random() * (BOX.x1 - BOX.x0);
      pos[i * 3 + 1] = BOX.y0 + Math.random() * (BOX.y1 - BOX.y0);
      pos[i * 3 + 2] = BOX.z0 + Math.random() * (BOX.z1 - BOX.z0);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('color', new BufferAttribute(col, 3));
    this.pointsMat = new PointsMaterial({ size: 6, map: this.tex.dot, vertexColors: true, transparent: true, depthWrite: false, opacity: 0.8, sizeAttenuation: true });
    this.points = new Points(geo, this.pointsMat);
    this.points.frustumCulled = false;
    this.root.add(this.points);
    this.fx = null;
    this.set = null;
    this.t = 0;
    this.setTheme(null, null);
  }

  // ảnh nét bút (canvas của sân khấu 2D) -> vệt trên mặt đất
  setPen(canvas, hasLines) {
    if (canvas && !this.penTex) {
      this.penTex = canvasTexture(canvas, this.renderer);
      this.penMesh.material.map = this.penTex;
      this.penMesh.material.needsUpdate = true;
    }
    this.penMesh.visible = !!(canvas && hasLines);
    if (this.penTex && hasLines) this.penTex.needsUpdate = true;
  }

  // phông đổi: tô lại trời, đất, sương, nắng; đổi cảnh vật và hiệu ứng không khí
  setTheme(backdropId, canvas) {
    const th = themeOf(backdropId);
    const top = canvas ? bandColor(canvas, 0, 0.08, '#8EC5FF') : new Color('#8EC5FF');
    const bottom = canvas ? bandColor(canvas, 0.9, 1, '#9BD18B') : new Color('#9BD18B');
    const horizon = mix(top, '#FFFFFF', th.dim ? 0.08 : 0.35);
    const zenith = mix(top, th.dim ? '#05061A' : '#3B82F6', 0.25);
    const ctx = this.skyCanvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, `#${zenith.getHexString()}`);
    g.addColorStop(0.36, `#${top.getHexString()}`);
    g.addColorStop(0.5, `#${horizon.getHexString()}`);
    g.addColorStop(1, `#${bottom.getHexString()}`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
    this.skyTex.needsUpdate = true;
    this.scene.background = horizon.clone();
    this.scene.fog.color.copy(th.fog ? mix(top, '#0B3D91', 0.2) : horizon);
    [this.scene.fog.near, this.scene.fog.far] = th.fog || [1400, 4200];
    this.groundMat.color.copy(bottom);
    this.hemi.color.set(th.dim ? '#AFC0FF' : '#FFFFFF');
    this.hemi.groundColor.copy(mix(bottom, '#FFFFFF', 0.2));
    this.key.color.set(th.key || '#FFF4E0');
    this.key.intensity = th.dim ? 1.15 : 1.6;
    this.setSet(th.set, th.sparse);
    this.clouds.visible = CLOUDY.has(th.set);
    this.setFx(th.fx || 'motes');
  }

  setSet(set, sparse) {
    const key = set + (sparse ? '-sparse' : '');
    if (key === this.set) return;
    this.set = key;
    if (this.props) this.root.remove(this.props);
    if (!this.sets.has(key)) this.sets.set(key, buildSet(set, this.toon, sparse));
    this.props = this.sets.get(key);
    this.root.add(this.props);
  }

  setFx(kind) {
    if (kind === this.fx) return;
    this.fx = kind;
    const m = this.pointsMat;
    m.map = kind === 'bubbles' ? this.tex.bubble : this.tex.dot;
    m.size = { snow: 8, bubbles: 12, stars: 7, dust: 4, motes: 5 }[kind];
    m.opacity = { snow: 0.95, bubbles: 0.8, stars: 1, dust: 0.55, motes: 0.7 }[kind];
    m.needsUpdate = true;
    const col = this.points.geometry.attributes.color;
    const c = new Color({ snow: '#FFFFFF', bubbles: '#E7F8FF', stars: '#FFF6C8', dust: '#F2D3A0', motes: '#FFF8DC' }[kind]);
    for (let i = 0; i < N_PARTICLES; i++) col.setXYZ(i, c.r, c.g, c.b);
    col.needsUpdate = true;
    if (kind === 'stars') {
      // sao: trên cao, quanh sân
      const pos = this.points.geometry.attributes.position;
      for (let i = 0; i < N_PARTICLES; i++) pos.setY(i, 180 + this.seed[i] * 250);
      pos.needsUpdate = true;
    }
    this.update(0);
  }

  // có chuyển động nền không (để vòng vẽ biết có cần vẽ liên tục)
  get animated() { return !this.reduced; }

  // dt: giây kể từ khung trước
  update(dt) {
    if (this.reduced && dt) return;
    this.t += dt;
    const t = this.t, fx = this.fx;
    this.clouds.rotation.y = t * 0.004;
    if (this.props) for (const w of this.props.userData.sway || []) { w.rotation.z = Math.sin(t * 1.4 + w.userData.phase) * 0.18; w.rotation.x = Math.cos(t * 1.1 + w.userData.phase) * 0.1; }
    const pos = this.points.geometry.attributes.position, col = this.points.geometry.attributes.color;
    const wrap = (v, a, b) => (v < a ? b - ((a - v) % (b - a)) : v > b ? a + ((v - b) % (b - a)) : v);
    for (let i = 0; i < N_PARTICLES; i++) {
      const s = this.seed[i];
      let x = pos.getX(i), y = pos.getY(i);
      if (fx === 'snow') { y -= (18 + s * 20) * dt; x += Math.sin(t * 0.9 + s * 20) * 10 * dt; }
      else if (fx === 'bubbles') { y += (22 + s * 24) * dt; x += Math.sin(t * 2.2 + s * 30) * 14 * dt; }
      else if (fx === 'dust') { x += (30 + s * 34) * dt; y += Math.sin(t * 1.3 + s * 9) * 5 * dt; }
      else if (fx === 'motes') { y += (4 + s * 6) * dt; x += Math.sin(t * 0.5 + s * 12) * 6 * dt; }
      else if (fx === 'stars') {
        const k = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.8 + s * 1.6) + s * 40));
        col.setXYZ(i, k, k * 0.97, k * 0.85);
      }
      pos.setX(i, wrap(x, BOX.x0, BOX.x1));
      pos.setY(i, wrap(y, BOX.y0, BOX.y1));
    }
    pos.needsUpdate = true;
    if (fx === 'stars') col.needsUpdate = true;
  }

  stats() {
    return { set: this.set, fx: this.fx, particles: N_PARTICLES, shadows: true, animated: this.animated, props: this.props ? this.props.children.length : 0 };
  }
}
