// Hình ảnh và âm thanh tự tạo của dự án sân khấu (tải ảnh lên, tự vẽ, ghi âm / tải file âm thanh).
//   project.assets = {
//     images: { <id>: { name, kind: 'costume' | 'backdrop', src: 'data:image/...', w, h } },   // w, h: cỡ trên sân khấu khi cỡ 100%
//     sounds: { <id>: { name, src: 'data:audio/...', dur } },                                    // dur: số giây
//   }
//   Nhân vật: sprite.costumes (không bắt buộc) = [{ lib, i } | { img: <id> }]; không có thì dùng trang phục thư viện (sprite.lib).
//   Phông nền tự tạo có mã "img:<id>"; âm thanh tự tạo có mã "snd:<id>".
import { SPRITES, BACKDROPS, BACKDROP_IDS, SOUNDS, SOUND_IDS } from './library.js';

export const IMG = 'img:';
export const SND = 'snd:';
export const ASSET_LIMITS = {
  images: 40,            // ảnh mỗi dự án
  sounds: 20,            // âm thanh mỗi dự án
  soundSecs: 10,         // độ dài tối đa của một âm thanh
  imageBytes: 400000,    // một ảnh (sau khi thu nhỏ)
  soundBytes: 600000,    // một âm thanh
  projectBytes: 1600000, // cả dự án (máy chủ nhận tối đa 2 MB mỗi dự án)
};
const NAME_MAX = 40;

export const emptyAssets = () => ({ images: {}, sounds: {} });
export const newAssetId = (p = 'a') => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const num = (v, def, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def; };
const okId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(id);

export function normalizeAssets(a) {
  const out = emptyAssets();
  if (!a || typeof a !== 'object') return out;
  for (const [id, im] of Object.entries(a.images || {})) {
    if (!okId(id) || !im || typeof im.src !== 'string' || !/^data:image\/(png|jpeg|webp|gif|svg\+xml)[;,]/.test(im.src)) continue;
    if (Object.keys(out.images).length >= ASSET_LIMITS.images) break;
    const w = num(im.w, 100, 1, 960), h = num(im.h, 100, 1, 720);
    out.images[id] = {
      name: String(im.name || '').slice(0, NAME_MAX) || 'Ảnh',
      kind: im.kind === 'backdrop' ? 'backdrop' : 'costume',
      src: im.src,
      w, h,
      // tâm xoay (tính từ góc trên bên trái của ảnh); mặc định là giữa ảnh
      cx: num(im.cx, w / 2, -480, 960),
      cy: num(im.cy, h / 2, -360, 720),
    };
  }
  for (const [id, s] of Object.entries(a.sounds || {})) {
    if (!okId(id) || !s || typeof s.src !== 'string' || !/^data:audio\//.test(s.src)) continue;
    if (Object.keys(out.sounds).length >= ASSET_LIMITS.sounds) break;
    out.sounds[id] = { name: String(s.name || '').slice(0, NAME_MAX) || 'Âm thanh', src: s.src, dur: num(s.dur, 1, 0.05, ASSET_LIMITS.soundSecs + 1) };
  }
  return out;
}

// tham chiếu trang phục hợp lệ của nhân vật (bỏ ảnh đã bị xóa); null = dùng trang phục thư viện
export function normalizeCostumeRefs(refs, assets) {
  if (!Array.isArray(refs)) return null;
  const out = [];
  for (const r of refs.slice(0, 60)) {
    if (!r || typeof r !== 'object') continue;
    if (typeof r.img === 'string') { if (assets.images[r.img] && assets.images[r.img].kind === 'costume') out.push({ img: r.img }); } else if (SPRITES[r.lib]) {
      const i = Math.max(0, Math.floor(Number(r.i) || 0));
      if (i < SPRITES[r.lib].costumes.length) out.push({ lib: r.lib, i });
    }
  }
  return out.length ? out : null;
}

// trang phục của thư viện, dạng tham chiếu
export const libraryRefs = (lib) => (SPRITES[lib] || SPRITES.robo).costumes.map((_, i) => ({ lib: SPRITES[lib] ? lib : 'robo', i }));
export const costumeRefs = (sprite) => (Array.isArray(sprite.costumes) && sprite.costumes.length ? sprite.costumes.map((r) => ({ ...r })) : libraryRefs(sprite.lib));

// danh sách trang phục để vẽ: [{ key, w, h, svg?, src?, img?, lib?, i?, name? }]
export function costumeList(sprite, assets) {
  const refs = costumeRefs(sprite);
  const list = [];
  for (const r of refs) {
    if (r.img) {
      const im = assets && assets.images && assets.images[r.img];
      if (im) list.push({ key: IMG + r.img, img: r.img, name: im.name, src: im.src, w: im.w, h: im.h, cx: im.cx === undefined ? im.w / 2 : im.cx, cy: im.cy === undefined ? im.h / 2 : im.cy });
    } else if (SPRITES[r.lib]) {
      const c = SPRITES[r.lib].costumes[r.i || 0];
      if (c) list.push({ key: `${r.lib}:${r.i || 0}`, lib: r.lib, i: r.i || 0, svg: c.svg, src: c.src, w: c.w, h: c.h });
    }
  }
  if (!list.length) {
    const lib = SPRITES[sprite.lib] ? sprite.lib : 'robo';
    const c = SPRITES[lib].costumes[0];
    list.push({ key: `${lib}:0`, lib, i: 0, svg: c.svg, src: c.src, w: c.w, h: c.h });
  }
  return list;
}

export function costumeAt(list, idx) {
  const n = list.length;
  return list[((Math.round(idx) % n) + n) % n];
}

// ---------------------------------------------------------------- phông nền
export const isCustomBackdrop = (id) => typeof id === 'string' && id.startsWith(IMG);
export function customBackdrops(assets) {
  return Object.entries((assets && assets.images) || {}).filter(([, im]) => im.kind === 'backdrop').map(([id, im]) => ({ id: IMG + id, name: im.name, src: im.src }));
}
export const backdropIds = (assets) => [...BACKDROP_IDS, ...customBackdrops(assets).map((b) => b.id)];
export function backdropValid(id, assets) {
  if (BACKDROPS[id]) return true;
  if (!isCustomBackdrop(id)) return false;
  const im = assets && assets.images && assets.images[id.slice(IMG.length)];
  return !!im && im.kind === 'backdrop';
}
// { svg } (thư viện) hoặc { src } (ảnh tải lên)
export function backdropInfo(id, assets) {
  if (BACKDROPS[id]) return BACKDROPS[id];
  if (isCustomBackdrop(id)) {
    const im = assets && assets.images && assets.images[id.slice(IMG.length)];
    if (im && im.kind === 'backdrop') return { name: { vi: im.name, en: im.name }, src: im.src };
  }
  return BACKDROPS.blank;
}

// ---------------------------------------------------------------- âm thanh
export const isCustomSound = (id) => typeof id === 'string' && id.startsWith(SND);
export function customSounds(assets) {
  return Object.entries((assets && assets.sounds) || {}).map(([id, s]) => ({ id: SND + id, name: s.name, src: s.src, dur: s.dur }));
}
export const soundIds = (assets) => [...SOUND_IDS, ...customSounds(assets).map((s) => s.id)];
// { dur, src? } hoặc null nếu không có
export function soundInfo(id, assets) {
  if (SOUNDS[id]) return SOUNDS[id];
  if (isCustomSound(id)) {
    const s = assets && assets.sounds && assets.sounds[id.slice(SND.length)];
    if (s) return { name: { vi: s.name, en: s.name }, dur: s.dur, src: s.src };
  }
  return null;
}

// cỡ dự án (số ký tự JSON) — máy chủ nhận tối đa 2 MB mỗi dự án
export const projectBytes = (project) => JSON.stringify(project).length;
