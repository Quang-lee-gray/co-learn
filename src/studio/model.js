// Dự án sân khấu (Level 2): phông nền, các nhân vật (mỗi nhân vật một bộ kịch bản khối), biến dùng chung,
// ảnh và âm thanh tự tạo (assets.js).
import { SPRITES, MAIN_SPRITE } from './library.js';
import { normalizeAssets, normalizeCostumeRefs, backdropValid, emptyAssets } from './assets.js';
import { ROTATION_STYLES, BY_TYPE, EXTENSIONS } from './spec.js';

export const STAGE_FORMAT = 'robonhi-stage';
export const SPRITE_MAX = 30;
export const NAME_MAX = 30;

const num = (v, def, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def; };
const uid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const emptyBlocks = () => ({ languageVersion: 0, blocks: [] });

export function uniqueName(base, taken) {
  const clean = String(base || '').trim().slice(0, NAME_MAX) || 'Nhân vật';
  if (!taken.has(clean.toLowerCase())) return clean;
  for (let i = 2; i < 1000; i++) {
    const n = `${clean.slice(0, NAME_MAX - 3)} ${i}`;
    if (!taken.has(n.toLowerCase())) return n;
  }
  return clean + Date.now().toString(36);
}

export function newSprite(lib, { name, x = 0, y = 0, taken = new Set(), lang = 'vi' } = {}) {
  const def = SPRITES[lib] ? lib : MAIN_SPRITE;
  return {
    id: uid('s'),
    name: uniqueName(name || SPRITES[def].name[lang] || SPRITES[def].name.vi, taken),
    lib: def, costume: 0, x, y, dir: 90, size: 100, visible: true, rotation: 'all',
    blocks: emptyBlocks(),
  };
}

// nhân vật từ ảnh tự tạo (tải lên / tự vẽ)
export function newImageSprite(imgId, opts = {}) {
  const s = newSprite('robo', { ...opts, name: opts.name || (opts.lang === 'en' ? 'Character' : 'Nhân vật') });
  s.costumes = [{ img: imgId }];
  return s;
}

export function newStageProject(name, lang = 'vi') {
  // nhân vật chính (Qung) với sẵn khối "khi bấm cờ xanh"
  const main = newSprite(MAIN_SPRITE, { lang });
  main.blocks = {
    languageVersion: 0,
    blocks: [{ type: 'st_when_flag', id: 'start', x: 30, y: 30 }],
  };
  return {
    kind: 'stage', version: 1, id: uid('st'), name: name || '', createdAt: Date.now(), updatedAt: Date.now(),
    backdrop: 'sky', sprites: [main], variables: [], selected: main.id, assets: emptyAssets(),
  };
}

export function normalizeStageProject(p) {
  if (!p || typeof p !== 'object') throw new Error('Dự án sân khấu không hợp lệ');
  const assets = normalizeAssets(p.assets);
  const taken = new Set();
  const ids = new Set();
  const sprites = (Array.isArray(p.sprites) ? p.sprites : []).slice(0, SPRITE_MAX).filter((s) => s && typeof s === 'object').map((s) => {
    let id = typeof s.id === 'string' && s.id ? s.id : uid('s');
    if (ids.has(id)) id = uid('s');
    ids.add(id);
    const name = uniqueName(s.name, taken);
    taken.add(name.toLowerCase());
    const blocks = s.blocks && typeof s.blocks === 'object' && Array.isArray(s.blocks.blocks) ? s.blocks : emptyBlocks();
    const out = {
      id, name,
      lib: SPRITES[s.lib] ? s.lib : 'robo',
      costume: Math.max(0, Math.floor(num(s.costume, 0, 0, 99))),
      x: num(s.x, 0, -400, 400), y: num(s.y, 0, -300, 300),
      dir: num(s.dir, 90, -360, 360), size: num(s.size, 100, 5, 500),
      visible: s.visible !== false,
      rotation: ROTATION_STYLES.includes(s.rotation) ? s.rotation : 'all',
      blocks: { languageVersion: 0, blocks: blocks.blocks },
    };
    const refs = normalizeCostumeRefs(s.costumes, assets);
    if (refs) out.costumes = refs;
    return out;
  });
  const variables = (Array.isArray(p.variables) ? p.variables : []).filter((v) => v && typeof v.name === 'string' && v.id)
    .map((v) => (v.type === 'list' ? { name: v.name.slice(0, 40), id: String(v.id), type: 'list' } : { name: v.name.slice(0, 40), id: String(v.id) }));
  return {
    kind: 'stage',
    version: 1,
    id: typeof p.id === 'string' && p.id ? p.id : uid('st'),
    name: String(p.name || '').slice(0, 80),
    createdAt: Number(p.createdAt) || Date.now(),
    updatedAt: Number(p.updatedAt) || Date.now(),
    backdrop: backdropValid(p.backdrop, assets) ? p.backdrop : 'blank',
    sprites,
    variables,
    selected: sprites.some((s) => s.id === p.selected) ? p.selected : (sprites[0] ? sprites[0].id : null),
    // phần mở rộng đã thêm (như Scratch) + phần mở rộng mà kịch bản đang dùng khối của nó (dự án cũ)
    extensions: projectExtensions(p, sprites),
    assets,
    // ảnh thu nhỏ (cho danh sách dự án)
    ...(typeof p.thumb === 'string' && /^data:image\/(webp|jpeg|png);base64,/.test(p.thumb) && p.thumb.length <= 60000 ? { thumb: p.thumb } : {}),
  };
}

// phần mở rộng của dự án: đã thêm (p.extensions) hoặc đang có khối trong kịch bản
export function projectExtensions(p, sprites = p.sprites || []) {
  const out = new Set((Array.isArray(p.extensions) ? p.extensions : []).filter((x) => EXTENSIONS.includes(x)));
  const visit = (b) => {
    if (!b || typeof b !== 'object') return;
    const s = BY_TYPE[b.type];
    if (s && EXTENSIONS.includes(s.cat)) out.add(s.cat);
    for (const inp of Object.values(b.inputs || {})) if (inp) { visit(inp.block); visit(inp.shadow); }
    if (b.next) visit(b.next.block);
  };
  for (const sp of sprites || []) for (const top of (sp.blocks && sp.blocks.blocks) || []) visit(top);
  return EXTENSIONS.filter((x) => out.has(x));
}

// ---------------------------------------------------------------- sửa hàng loạt ô chọn trong mọi kịch bản
// kind: 'target' (ô chọn nhân vật), 'sound', 'backdrop'. Dùng khi đổi tên nhân vật, xóa âm thanh / phông nền tự tạo.
const FIELD_KINDS = {};
for (const [type, s] of Object.entries(BY_TYPE)) {
  for (const [name, kind] of s.args || []) {
    const k = kind.startsWith('target:') ? 'target' : (kind === 'field:sound' ? 'sound' : (kind === 'field:backdrop' ? 'backdrop' : null));
    if (k) (FIELD_KINDS[type] || (FIELD_KINDS[type] = [])).push({ name, kind: k });
  }
}

export function replaceFieldValues(project, kind, from, to) {
  let n = 0;
  const visit = (b) => {
    if (!b || typeof b !== 'object') return;
    for (const f of FIELD_KINDS[b.type] || []) {
      if (f.kind === kind && b.fields && b.fields[f.name] === from) { b.fields[f.name] = to; n++; }
    }
    for (const inp of Object.values(b.inputs || {})) if (inp) { visit(inp.block); visit(inp.shadow); }
    if (b.next) visit(b.next.block);
  };
  for (const sp of project.sprites || []) for (const top of (sp.blocks && sp.blocks.blocks) || []) visit(top);
  return n;
}
