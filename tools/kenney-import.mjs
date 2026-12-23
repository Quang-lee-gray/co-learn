// Nhập nhân vật Kenney (CC0) vào thư viện sân khấu: cắt viền trong suốt (một khung chung cho mọi trang phục của một
// nhân vật — tâm không lệch khi đổi trang phục), xuất PNG vào public/sprites/kenney, sinh src/studio/kenneyLibrary.js.
// Ảnh nguồn là dữ liệu tải về (không tin cậy): chỉ đọc PNG, xử lý trong trình duyệt bằng canvas.
// Cách dùng: node tools/kenney-import.mjs <thư mục chứa toon/x và platformer/x đã giải nén> [<thư mục chứa animal/ và racing/>]
// (bản 2.21: thêm "Animal Pack Redux" — 30 con vật — và xe trong "Racing Pack", cũng của Kenney, CC0)
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../tests/lib/browser.mjs';

const SRC = process.argv[2];                     // thư mục dl-kenney
const SRC2 = process.argv[3] || null;            // thư mục dl-kenney2 (con vật, xe)
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'public/sprites/kenney');
mkdirSync(OUT, { recursive: true });

const toon = (folder, key, poses) => poses.map((p) => join(SRC, 'toon/x', folder, 'PNG/Poses', `character_${key}_${p}.png`));
const POSES = ['idle', 'walk0', 'walk1', 'walk2', 'walk3', 'walk4', 'walk5', 'walk6', 'walk7', 'jump', 'cheer0', 'cheer1', 'talk', 'think'];
const enemy = (names) => names.map((n) => join(SRC, 'platformer/x/PNG/Enemies', n + '.png'));
const item = (names) => names.map((n) => join(SRC, 'platformer/x/PNG/Items', n + '.png'));
const alien = (color, file = color) => ['front', 'stand', 'walk1', 'walk2', 'jump', 'duck', 'hit', 'climb1', 'climb2', 'swim1', 'swim2']
  .map((p) => join(SRC, 'platformer/x/PNG/Players/Variable sizes', color, `alien${file}_${p}.png`));

// [mã, tên vi, tên en, ảnh nguồn]
const LIST = [
  ['kPersonM', 'Bạn trai', 'Boy', toon('Male person', 'malePerson', POSES)],
  ['kPersonF', 'Bạn gái', 'Girl', toon('Female person', 'femalePerson', POSES)],
  ['kAdventurerM', 'Nhà thám hiểm (nam)', 'Explorer (boy)', toon('Male adventurer', 'maleAdventurer', POSES)],
  ['kAdventurerF', 'Nhà thám hiểm (nữ)', 'Explorer (girl)', toon('Female adventurer', 'femaleAdventurer', POSES)],
  ['kRobot', 'Rô-bốt', 'Robot', toon('Robot', 'robot', POSES)],
  ['kZombie', 'Zombie vui nhộn', 'Funny zombie', toon('Zombie', 'zombie', POSES)],
  ['kAlienGreen', 'Người hành tinh xanh lá', 'Green alien', alien('Green'), 0.55],
  ['kAlienBlue', 'Người hành tinh xanh dương', 'Blue alien', alien('Blue'), 0.55],
  ['kAlienPink', 'Người hành tinh hồng', 'Pink alien', alien('Pink'), 0.55],
  ['kAlienYellow', 'Người hành tinh vàng', 'Yellow alien', alien('Yellow'), 0.55],
  ['kAlienBeige', 'Người hành tinh be', 'Beige alien', alien('Beige', 'Biege'), 0.55],
  ['kBee', 'Ong mật', 'Bee', enemy(['bee', 'bee_move']), 0.75, true],
  ['kLadybug', 'Bọ rùa', 'Ladybug', enemy(['ladybug', 'ladybug_move', 'ladybug_fly']), 0.75, true],
  ['kFrog', 'Ếch nhảy', 'Frog', enemy(['frog', 'frog_move']), 0.75, true],
  ['kMouse', 'Chuột nhắt', 'Mouse', enemy(['mouse', 'mouse_move']), 0.75, true],
  ['kSnail', 'Ốc sên', 'Snail', enemy(['snail', 'snail_move', 'snail_shell']), 0.75, true],
  ['kFish', 'Cá nhỏ', 'Little fish', enemy(['fishGreen', 'fishGreen_move', 'fishPink', 'fishPink_move', 'fishBlue', 'fishBlue_fall']), 0.75, true],
  ['kSlime', 'Thạch nhầy', 'Slime', enemy(['slimeGreen', 'slimeGreen_move', 'slimeBlue', 'slimeBlue_move', 'slimePurple', 'slimePurple_move']), 0.75, true],
  ['kWorm', 'Sâu', 'Worm', enemy(['wormGreen', 'wormGreen_move', 'wormPink', 'wormPink_move']), 0.75, true],
  ['kCoin', 'Đồng xu vàng', 'Gold coin', item(['coinGold', 'coinSilver', 'coinBronze'])],
  ['kGem', 'Viên ngọc', 'Gem', item(['gemBlue', 'gemGreen', 'gemRed', 'gemYellow'])],
  ['kKey', 'Chìa khóa', 'Key', item(['keyYellow', 'keyRed', 'keyBlue', 'keyGreen'])],
  ['kStar', 'Ngôi sao', 'Star', item(['star'])],
  ['kFlag', 'Lá cờ', 'Flag', item(['flagRed1', 'flagRed2', 'flagBlue1', 'flagBlue2', 'flagGreen1', 'flagGreen2', 'flagYellow1', 'flagYellow2']), 0.7],
];
// con vật (Animal Pack Redux): trang phục 1 có viền, trang phục 2 không viền
const ANIMALS = [
  ['dog', 'Chó con', 'Dog'], ['rabbit', 'Thỏ', 'Rabbit'], ['pig', 'Heo', 'Pig'], ['panda', 'Gấu trúc', 'Panda'], ['bear', 'Gấu', 'Bear'],
  ['monkey', 'Khỉ', 'Monkey'], ['elephant', 'Voi', 'Elephant'], ['giraffe', 'Hươu cao cổ', 'Giraffe'], ['zebra', 'Ngựa vằn', 'Zebra'], ['horse', 'Ngựa', 'Horse'],
  ['cow', 'Bò', 'Cow'], ['buffalo', 'Trâu', 'Buffalo'], ['goat', 'Dê', 'Goat'], ['chicken', 'Gà mái', 'Chicken'], ['chick', 'Gà con', 'Chick'],
  ['duck', 'Vịt', 'Duck'], ['owl', 'Cú mèo', 'Owl'], ['parrot', 'Vẹt', 'Parrot'], ['penguin', 'Chim cánh cụt', 'Penguin'], ['whale', 'Cá voi', 'Whale'],
  ['narwhal', 'Kỳ lân biển', 'Narwhal'], ['walrus', 'Hải mã', 'Walrus'], ['crocodile', 'Cá sấu', 'Crocodile'], ['hippo', 'Hà mã', 'Hippo'], ['rhino', 'Tê giác', 'Rhino'],
  ['gorilla', 'Khỉ đột', 'Gorilla'], ['sloth', 'Con lười', 'Sloth'], ['snake', 'Rắn', 'Snake'], ['moose', 'Nai sừng tấm', 'Moose'],
];
if (SRC2) {
  const cap = (x) => x[0].toUpperCase() + x.slice(1);
  for (const [k, vi, en] of ANIMALS) LIST.push(['k' + cap(k), vi, en, [join(SRC2, 'animal/PNG/Round (outline)', k + '.png'), join(SRC2, 'animal/PNG/Round', k + '.png')], 0.6]);
  const car = (c, n) => join(SRC2, 'racing/PNG/Cars', `car_${c}_${n}.png`);
  // xe nhìn từ trên xuống, mũi xe hướng lên: xoay 90° để mũi xe hướng sang phải (hướng 90° như Scratch)
  LIST.push(['kCar', 'Xe đua', 'Race car', [car('red', 1), car('blue', 1), car('green', 1), car('yellow', 1), car('black', 1)], 0.6, false, 90]);
  LIST.push(['kCar2', 'Xe con', 'Car', [car('blue', 3), car('red', 3), car('green', 3), car('yellow', 3), car('black', 3)], 0.6, false, 90]);
}

const b = await launch();
const page = await b.newPage();
await page.setContent('<!doctype html><body></body>');
const out = {};
for (const [id, vi, en, files, scale = 1, flip = false, rot = 0] of LIST) {
  const urls = files.map((f) => 'data:image/png;base64,' + readFileSync(f).toString('base64'));
  // khung chung (hợp các khung có điểm ảnh) cho mọi trang phục, chừa 2 px
  const res = await page.evaluate(async ([list, k, flip, rot]) => {
    let imgs = await Promise.all(list.map((u) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = u; })));
    if (rot) {
      // xoay trước (góc vuông), dùng canvas thay cho ảnh
      imgs = imgs.map((im) => {
        const c = document.createElement('canvas');
        const sw = rot % 180 ? im.naturalHeight : im.naturalWidth, sh = rot % 180 ? im.naturalWidth : im.naturalHeight;
        c.width = sw; c.height = sh;
        const x = c.getContext('2d');
        x.translate(sw / 2, sh / 2); x.rotate(rot * Math.PI / 180); x.drawImage(im, -im.naturalWidth / 2, -im.naturalHeight / 2);
        c.naturalWidth = sw; c.naturalHeight = sh;
        return c;
      });
    }
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    const W = Math.max(...imgs.map((i) => i.naturalWidth)), H = Math.max(...imgs.map((i) => i.naturalHeight));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    for (const im of imgs) {
      ctx.clearRect(0, 0, W, H);
      // căn giữa ngang, đáy chạm đáy (ảnh khác cỡ: chân cùng một đường)
      ctx.drawImage(im, Math.round((W - im.naturalWidth) / 2), H - im.naturalHeight);
      const d = ctx.getImageData(0, 0, W, H).data;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    const P = 2;
    x0 = Math.max(0, x0 - P); y0 = Math.max(0, y0 - P); x1 = Math.min(W - 1, x1 + P); y1 = Math.min(H - 1, y1 + P);
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const ow = Math.round(w * k), oh = Math.round(h * k);
    const o = document.createElement('canvas'); o.width = ow; o.height = oh;
    const octx = o.getContext('2d');
    octx.imageSmoothingEnabled = true; octx.imageSmoothingQuality = 'high';
    return imgs.map((im) => {
      octx.clearRect(0, 0, ow, oh);
      octx.setTransform(flip ? -1 : 1, 0, 0, 1, flip ? ow : 0, 0);
      octx.drawImage(im, (Math.round((W - im.naturalWidth) / 2) - x0) * k, (H - im.naturalHeight - y0) * k, im.naturalWidth * k, im.naturalHeight * k);
      octx.setTransform(1, 0, 0, 1, 0, 0);
      return { data: o.toDataURL('image/png'), w: ow, h: oh };
    });
  }, [urls, scale, flip, rot]);
  out[id] = { name: { vi, en }, costumes: res.map((r, i) => {
    const file = `${id}-${i}.png`;
    writeFileSync(join(OUT, file), Buffer.from(r.data.split(',')[1], 'base64'));
    return { src: `sprites/kenney/${file}`, w: r.w, h: r.h };
  }) };
  console.log(id, res.length, res[0].w + 'x' + res[0].h);
}
await b.close();
// giấy phép CC0 của Kenney (kèm theo ảnh)
let lic = readFileSync(join(SRC, 'toon/x/License.txt'), 'utf8').trim() + '\n\n\t--- Platformer Pack Redux ---\n\n' + readFileSync(join(SRC, 'platformer/x/License.txt'), 'utf8').trim() + '\n';
if (SRC2) lic += '\n\t--- Animal Pack Redux ---\n\n' + readFileSync(join(SRC2, 'animal/License.txt'), 'utf8').trim() + '\n\n\t--- Racing Pack ---\n\n' + readFileSync(join(SRC2, 'racing/License.txt'), 'utf8').trim() + '\n';
writeFileSync(join(OUT, 'LICENSE-Kenney-CC0.txt'), lic);
const js = `// Nhân vật Kenney (www.kenney.nl) — giấy phép CC0 (dùng tự do, kể cả thương mại; xem public/sprites/kenney/LICENSE-Kenney-CC0.txt).
// Nguồn: "Toon Characters 1", "Platformer Pack Redux", "Animal Pack Redux", "Racing Pack" trên OpenGameArt.org. Tệp này sinh tự động bởi công cụ nhập ảnh
// (cắt viền trong suốt, một khung chung cho mọi trang phục của một nhân vật). Không sửa tay.
export const KENNEY_SPRITES = ${JSON.stringify(out, null, 1)};
`;
writeFileSync(join(ROOT, 'src/studio/kenneyLibrary.js'), js);
console.log('done', Object.keys(out).length);
