// Đóng gói ứng dụng vào thư mục dist/ (chạy: npm run build; xem trực tiếp: npm run dev).
// - Gom mọi sân trong src/data/fields/*.json (thêm sân không cần sửa code).
// - Đóng gói JS + CSS (phông chữ nhúng sẵn) -> chạy được cả khi mở file index.html trực tiếp.
// - Sinh service worker để chạy offline sau lần tải đầu (khi chạy qua http/https).
import * as esbuild from 'esbuild';
import { readdirSync, mkdirSync, cpSync, writeFileSync, readFileSync, rmSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');
const watch = process.argv.includes('--watch');

function generateDataIndex() {
  const dir = join(root, 'src', 'data', 'fields');
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const ids = new Set();
  for (const f of files) {
    let def;
    try { def = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) {
      throw new Error(`File sân ${f} không phải JSON hợp lệ: ${e.message}`);
    }
    if (!def.id) throw new Error(`File sân ${f} thiếu "id"`);
    if (ids.has(def.id)) throw new Error(`Trùng id sân "${def.id}" (${f})`);
    ids.add(def.id);
  }
  const lines = ['// Tự sinh bởi build.mjs — không sửa tay. Thêm sân: đặt file JSON vào src/data/fields/'];
  files.forEach((f, i) => lines.push(`import f${i} from './fields/${f}';`));
  lines.push(`export default [${files.map((_, i) => 'f' + i).join(', ')}];`, '');
  const out = join(root, 'src', 'data', 'fields.generated.js');
  const text = lines.join('\n');
  if (!existsSync(out) || readFileSync(out, 'utf8') !== text) writeFileSync(out, text);
  return files.length;
}

// Gom mọi bài học trong src/data/lessons/*.json (robot: khối / Python) và src/data/stage-lessons/*.json
// (sân khấu — Level 2). Thêm bài không cần sửa code.
function generateLessonIndex() {
  const chapters = new Set(JSON.parse(readFileSync(join(root, 'src', 'data', 'levels.json'), 'utf8')).map((c) => c.level));
  const ids = new Set();
  let total = 0;
  for (const [folder, out] of [['lessons', 'lessons.generated.js'], ['stage-lessons', 'stageLessons.generated.js']]) {
    const dir = join(root, 'src', 'data', folder);
    const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
    for (const f of files) {
      let def;
      try { def = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) {
        throw new Error(`File bài học ${folder}/${f} không phải JSON hợp lệ: ${e.message}`);
      }
      if (!def.id) throw new Error(`File bài học ${f} thiếu "id"`);
      if (ids.has(def.id)) throw new Error(`Trùng id bài học "${def.id}" (${f})`);
      if (!chapters.has(def.level)) throw new Error(`Bài ${def.id}: "level" phải là mã một chương trong levels.json`);
      ids.add(def.id);
    }
    const lines = [`// Tự sinh bởi build.mjs — không sửa tay. Thêm bài: đặt file JSON vào src/data/${folder}/`];
    files.forEach((f, i) => lines.push(`import l${i} from './${folder}/${f}';`));
    lines.push(`export default [${files.map((_, i) => 'l' + i).join(', ')}];`, '');
    const target = join(root, 'src', 'data', out);
    const text = lines.join('\n');
    if (!existsSync(target) || readFileSync(target, 'utf8') !== text) writeFileSync(target, text);
    total += files.length;
  }
  return total;
}

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(relative(dist, p).split(sep).join('/'));
  }
  return out;
}

function writeServiceWorker() {
  const files = walk(dist).filter((f) => !f.endsWith('.map') && f !== 'sw.js' && !f.endsWith('.mp3') && !f.endsWith('.cur'));
  const h = createHash('sha256');
  for (const f of files.sort()) { h.update(f); h.update(readFileSync(join(dist, f))); }
  const version = h.digest('hex').slice(0, 12);
  const sw = `// Service worker tự sinh bởi build.mjs — giúp ứng dụng chạy offline sau lần tải đầu.
const CACHE = 'robonhi-${version}';
const FILES = ${JSON.stringify(['./', ...files])};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('robonhi-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // dữ liệu tài khoản / tiến độ luôn lấy từ máy chủ, không lưu đệm
  if (url.pathname.includes('/api/')) return;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
`;
  writeFileSync(join(dist, 'sw.js'), sw);
  return { version, count: files.length };
}

const jsOptions = {
  entryPoints: { app: join(root, 'src', 'ui', 'main.js') },
  bundle: true,
  format: 'iife',
  minify: !watch,
  sourcemap: true,
  target: ['es2020', 'chrome87', 'safari14', 'firefox90'],
  outdir: dist,
  loader: { '.json': 'json' },
  legalComments: 'none',
  logLevel: 'warning',
};
// góc nhìn 3D (Three.js): gói riêng, chỉ tải khi bật 3D lần đầu
const js3dOptions = { ...jsOptions, entryPoints: { view3d: join(root, 'src', 'ui', 'view3d', 'index.js') } };
const cssOptions = {
  entryPoints: { app: join(root, 'src', 'ui', 'styles.css') },
  bundle: true,
  minify: !watch,
  outdir: dist,
  loader: { '.woff2': 'dataurl' },
  logLevel: 'warning',
};

async function buildOnce() {
  const t0 = Date.now();
  const nFields = generateDataIndex();
  const nLessons = generateLessonIndex();
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });
  cpSync(join(root, 'public'), dist, { recursive: true });
  cpSync(join(root, 'node_modules', 'blockly', 'media'), join(dist, 'media'), { recursive: true });
  await esbuild.build(jsOptions);
  await esbuild.build(js3dOptions);
  await esbuild.build(cssOptions);
  const sw = writeServiceWorker();
  const size = (f) => (statSync(join(dist, f)).size / 1024).toFixed(0) + ' KB';
  console.log(`✓ Build xong sau ${Date.now() - t0} ms — ${nFields} sân, ${nLessons} bài học, app.js ${size('app.js')}, view3d.js ${size('view3d.js')}, app.css ${size('app.css')}, SW ${sw.version} (${sw.count} file)`);
}

if (!watch) {
  await buildOnce();
} else {
  await buildOnce();
  // khi sửa file sân / bài học, sinh lại danh sách để esbuild nạp lại
  const regen = () => { try { generateDataIndex(); generateLessonIndex(); } catch (e) { console.warn(e.message); } };
  for (const sub of ['fields', 'lessons']) {
    try { (await import('node:fs')).watch(join(root, 'src', 'data', sub), regen); } catch (_) { /* bỏ qua */ }
  }
  const ctxJs = await esbuild.context({ ...jsOptions, plugins: [{ name: 'sw', setup(b) { b.onEnd(() => { try { writeServiceWorker(); } catch (_) { /* bỏ qua */ } }); } }] });
  const ctxCss = await esbuild.context(cssOptions);
  const ctx3d = await esbuild.context(js3dOptions);
  await ctx3d.watch();
  await ctxJs.watch();
  await ctxCss.watch();
  console.log('Đang theo dõi thay đổi... (Ctrl+C để dừng)');
}
