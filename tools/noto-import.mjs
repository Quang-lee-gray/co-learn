// Nhập hình Noto Emoji của Google (giấy phép Apache 2.0 — dùng tự do kể cả thương mại, giữ thông báo giấy phép) vào thư
// viện nhân vật sân khấu (bản 2.21): con vật toàn thân, người, nhân vật tưởng tượng, khiêu vũ, nhạc cụ, thể thao, đồ ăn,
// thời trang, đồ vật — chia nhóm như thư viện của Scratch. Ảnh SVG tải về được lưu nguyên (không chạy, chỉ hiển thị qua <img>).
// Cách dùng: node tools/noto-import.mjs   (cần mạng; ghi public/sprites/noto/*.svg và src/studio/notoLibrary.js)
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'public/sprites/noto');
mkdirSync(OUT, { recursive: true });
const BASE = 'https://raw.githubusercontent.com/googlefonts/noto-emoji/main/';

// [mã nhân vật, mã emoji (một hoặc vài hình = vài trang phục), tên vi, tên en, nhóm]
const A = 'animals', P = 'people', F = 'fantasy', D = 'dance', M = 'music', S = 'sports', FO = 'food', FA = 'fashion', X = '';
// Chỉ lấy hình TOÀN THÂN (bỏ các emoji chỉ có đầu / bán thân như nghề nghiệp, công chúa, ông già Noel, phù thủy…)
const LIST = [
  ['nDog', ['1f415', '1f9ae'], 'Chó', 'Dog', A], ['nCat', ['1f408', '1f408_200d_2b1b'], 'Mèo', 'Cat', A], ['nTiger', ['1f405'], 'Hổ', 'Tiger', A],
  ['nLeopard', ['1f406'], 'Báo', 'Leopard', A], ['nHorse', ['1f40e'], 'Ngựa', 'Horse', A], ['nZebra', ['1f993'], 'Ngựa vằn', 'Zebra', A],
  ['nDeer', ['1f98c'], 'Hươu', 'Deer', A], ['nCow', ['1f404'], 'Bò', 'Cow', A], ['nOx', ['1f402'], 'Trâu', 'Ox', A], ['nPig', ['1f416'], 'Heo', 'Pig', A],
  ['nSheep', ['1f411'], 'Cừu', 'Sheep', A], ['nGoat', ['1f410'], 'Dê', 'Goat', A], ['nCamel', ['1f42a'], 'Lạc đà', 'Camel', A],
  ['nGiraffe', ['1f992'], 'Hươu cao cổ', 'Giraffe', A], ['nElephant', ['1f418'], 'Voi', 'Elephant', A], ['nRhino', ['1f98f'], 'Tê giác', 'Rhino', A],
  ['nHippo', ['1f99b'], 'Hà mã', 'Hippo', A], ['nMouse', ['1f401'], 'Chuột', 'Mouse', A], ['nRabbit', ['1f407'], 'Thỏ', 'Rabbit', A],
  ['nChipmunk', ['1f43f'], 'Sóc', 'Chipmunk', A], ['nHedgehog', ['1f994'], 'Nhím', 'Hedgehog', A], ['nBat', ['1f987'], 'Dơi', 'Bat', A],
  ['nSloth', ['1f9a5'], 'Con lười', 'Sloth', A], ['nOtter', ['1f9a6'], 'Rái cá', 'Otter', A], ['nKangaroo', ['1f998'], 'Chuột túi', 'Kangaroo', A],
  ['nRooster', ['1f413'], 'Gà trống', 'Rooster', A], ['nChick', ['1f425', '1f424'], 'Gà con', 'Chick', A],
  ['nBird', ['1f426'], 'Chim', 'Bird', A], ['nPenguin', ['1f427'], 'Chim cánh cụt', 'Penguin', A], ['nDove', ['1f54a'], 'Bồ câu', 'Dove', A],
  ['nEagle', ['1f985'], 'Đại bàng', 'Eagle', A], ['nDuck', ['1f986'], 'Vịt', 'Duck', A], ['nSwan', ['1f9a2'], 'Thiên nga', 'Swan', A],
  ['nOwl', ['1f989'], 'Cú mèo', 'Owl', A], ['nFlamingo', ['1f9a9'], 'Hồng hạc', 'Flamingo', A], ['nPeacock', ['1f99a'], 'Công', 'Peacock', A],
  ['nParrot', ['1f99c'], 'Vẹt', 'Parrot', A], ['nCrocodile', ['1f40a'], 'Cá sấu', 'Crocodile', A], ['nTurtle', ['1f422'], 'Rùa', 'Turtle', A],
  ['nLizard', ['1f98e'], 'Thằn lằn', 'Lizard', A], ['nSnake', ['1f40d'], 'Rắn', 'Snake', A], ['nWhale', ['1f40b', '1f433'], 'Cá voi', 'Whale', A],
  ['nDolphin', ['1f42c'], 'Cá heo', 'Dolphin', A], ['nFish', ['1f41f', '1f420'], 'Cá', 'Fish', A], ['nBlowfish', ['1f421'], 'Cá nóc', 'Blowfish', A],
  ['nShark', ['1f988'], 'Cá mập', 'Shark', A], ['nOctopus', ['1f419'], 'Bạch tuộc', 'Octopus', A], ['nCrab', ['1f980'], 'Cua', 'Crab', A],
  ['nLobster', ['1f99e'], 'Tôm hùm', 'Lobster', A], ['nSnail', ['1f40c'], 'Ốc sên', 'Snail', A], ['nButterfly', ['1f98b'], 'Bướm', 'Butterfly', A],
  ['nCaterpillar', ['1f41b'], 'Sâu', 'Caterpillar', A], ['nAnt', ['1f41c'], 'Kiến', 'Ant', A], ['nBee', ['1f41d'], 'Ong', 'Bee', A],
  ['nLadybug', ['1f41e'], 'Bọ rùa', 'Ladybug', A], ['nSpider', ['1f577'], 'Nhện', 'Spider', A], ['nTrex', ['1f996'], 'Khủng long bạo chúa', 'T-Rex', A],
  ['nSauropod', ['1f995'], 'Khủng long cổ dài', 'Sauropod', A],
  ['nDragon', ['1f409'], 'Rồng', 'Dragon', F], ['nFairy', ['1f9da', '1f9da_200d_2642'], 'Tiên', 'Fairy', F],
  ['nMerperson', ['1f9dc_200d_2640', '1f9dc_200d_2642'], 'Người cá', 'Merperson', F], ['nGenie', ['1f9de'], 'Thần đèn', 'Genie', F],
  ['nGhost', ['1f47b'], 'Con ma', 'Ghost', F], ['nMonster', ['1f47e'], 'Quái vật', 'Monster', F],
  ['nSuperhero', ['1f9b8', '1f9b8_200d_2640'], 'Siêu anh hùng', 'Superhero', F], ['nVillain', ['1f9b9', '1f9b9_200d_2640'], 'Siêu phản diện', 'Supervillain', F],
  ['nTroll', ['1f9cc'], 'Quỷ khổng lồ', 'Troll', F], ['nUfo', ['1f6f8'], 'Đĩa bay', 'UFO', F],
  ['nStanding', ['1f9cd', '1f9cd_200d_2640'], 'Người đứng', 'Standing person', P], ['nWalking', ['1f6b6', '1f6b6_200d_2640'], 'Người đi bộ', 'Walking', P],
  ['nRunning', ['1f3c3', '1f3c3_200d_2640'], 'Người chạy', 'Running', P], ['nKneeling', ['1f9ce', '1f9ce_200d_2640'], 'Người quỳ', 'Kneeling', P],
  ['nCartwheel', ['1f938', '1f938_200d_2640'], 'Nhào lộn', 'Cartwheel', P],
  ['nClimbing', ['1f9d7', '1f9d7_200d_2640'], 'Leo núi', 'Climbing', P], ['nYoga', ['1f9d8', '1f9d8_200d_2640'], 'Ngồi thiền', 'Lotus position', P],
  ['nCane', ['1f9d1_200d_1f9af'], 'Người chống gậy', 'Person with cane', P], ['nWheelchair', ['1f9d1_200d_1f9bd'], 'Bạn ngồi xe lăn', 'Wheelchair', P],
  ['nFriends', ['1f9d1_200d_1f91d_200d_1f9d1', '1f46b', '1f46d', '1f46c'], 'Đôi bạn', 'Holding hands', P], ['nSuit', ['1f574'], 'Người mặc com-lê', 'Person in suit', P],
  ['nDancer', ['1f483', '1f483_1f3fd'], 'Vũ công', 'Dancer', D], ['nDancerMan', ['1f57a', '1f57a_1f3fd'], 'Bạn nhảy', 'Man dancing', D],
  ['nBunnyDance', ['1f46f'], 'Nhảy đôi', 'Dancing pair', D], ['nBallet', ['1fa70'], 'Giày ba lê', 'Ballet shoes', D], ['nDiscoBall', ['1faa9'], 'Quả cầu disco', 'Mirror ball', D],
  ['nGuitar', ['1f3b8'], 'Ghi-ta', 'Guitar', M], ['nPiano', ['1f3b9'], 'Đàn phím', 'Keyboard', M],
  ['nDrum', ['1f941'], 'Trống', 'Drum', M], ['nTrumpet', ['1f3ba'], 'Kèn trumpet', 'Trumpet', M], ['nViolin', ['1f3bb'], 'Đàn vi-ô-lông', 'Violin', M],
  ['nSax', ['1f3b7'], 'Kèn saxophone', 'Saxophone', M], ['nAccordion', ['1fa97'], 'Đàn ác-coóc', 'Accordion', M], ['nMicrophone', ['1f3a4'], 'Micrô', 'Microphone', M],
  ['nHeadphone', ['1f3a7'], 'Tai nghe', 'Headphone', M], ['nNotes', ['1f3b5', '1f3b6'], 'Nốt nhạc', 'Music notes', M],
  ['nSoccer', ['26bd'], 'Bóng đá', 'Soccer ball', S], ['nBasketball', ['1f3c0'], 'Bóng rổ', 'Basketball', S], ['nFootball', ['1f3c8'], 'Bóng bầu dục', 'Football', S],
  ['nBaseball', ['26be'], 'Bóng chày', 'Baseball', S], ['nTennis', ['1f3be'], 'Bóng tennis', 'Tennis ball', S], ['nVolleyball', ['1f3d0'], 'Bóng chuyền', 'Volleyball', S],
  ['nPingpong', ['1f3d3'], 'Bóng bàn', 'Ping pong', S], ['nBadminton', ['1f3f8'], 'Cầu lông', 'Badminton', S], ['nBoxing', ['1f94a'], 'Găng đấm bốc', 'Boxing glove', S],
  ['nSkateboard', ['1f6f9'], 'Ván trượt', 'Skateboard', S], ['nBouncing', ['26f9', '26f9_200d_2640'], 'Người chơi bóng rổ', 'Bouncing ball', S],
  ['nGolfer', ['1f3cc', '1f3cc_200d_2640'], 'Người đánh golf', 'Golfer', S], ['nSurfer', ['1f3c4', '1f3c4_200d_2640'], 'Người lướt sóng', 'Surfer', S],
  ['nRowing', ['1f6a3'], 'Người chèo thuyền', 'Rowing', S], ['nLifter', ['1f3cb', '1f3cb_200d_2640'], 'Người cử tạ', 'Weight lifter', S],
  ['nHandball', ['1f93e', '1f93e_200d_2640'], 'Người ném bóng', 'Handball', S], ['nFencer', ['1f93a'], 'Người đấu kiếm', 'Fencer', S],
  ['nJockey', ['1f3c7'], 'Đua ngựa', 'Horse racing', S], ['nSkier', ['26f7'], 'Người trượt tuyết', 'Skier', S], ['nSnowboarder', ['1f3c2'], 'Trượt ván tuyết', 'Snowboarder', S],
  ['nCyclist', ['1f6b4', '1f6b4_200d_2640'], 'Người đạp xe', 'Cyclist', S], ['nSwimmer', ['1f3ca', '1f3ca_200d_2640'], 'Người bơi', 'Swimmer', S],
  ['nTrophy', ['1f3c6'], 'Cúp', 'Trophy', S], ['nMedal', ['1f947', '1f948', '1f949'], 'Huy chương', 'Medal', S],
  ['nApple', ['1f34e', '1f34f'], 'Táo', 'Apple', FO], ['nBanana', ['1f34c'], 'Chuối', 'Banana', FO], ['nWatermelon', ['1f349'], 'Dưa hấu', 'Watermelon', FO],
  ['nStrawberry', ['1f353'], 'Dâu tây', 'Strawberry', FO], ['nGrapes', ['1f347'], 'Nho', 'Grapes', FO], ['nOrange', ['1f34a'], 'Cam', 'Orange', FO],
  ['nPineapple', ['1f34d'], 'Dứa', 'Pineapple', FO], ['nMango', ['1f96d'], 'Xoài', 'Mango', FO], ['nTomato', ['1f345'], 'Cà chua', 'Tomato', FO],
  ['nCarrot', ['1f955'], 'Cà rốt', 'Carrot', FO], ['nCorn', ['1f33d'], 'Bắp ngô', 'Corn', FO], ['nPizza', ['1f355'], 'Pizza', 'Pizza', FO],
  ['nBurger', ['1f354'], 'Bánh hamburger', 'Hamburger', FO], ['nFries', ['1f35f'], 'Khoai tây chiên', 'Fries', FO], ['nDonut', ['1f369'], 'Bánh vòng', 'Donut', FO],
  ['nCupcake', ['1f9c1'], 'Bánh cupcake', 'Cupcake', FO], ['nCake', ['1f382', '1f370'], 'Bánh kem', 'Cake', FO], ['nIceCream', ['1f366', '1f368'], 'Kem', 'Ice cream', FO],
  ['nLollipop', ['1f36d'], 'Kẹo mút', 'Lollipop', FO], ['nMilk', ['1f95b'], 'Ly sữa', 'Milk', FO], ['nRice', ['1f35a'], 'Bát cơm', 'Rice', FO],
  ['nNoodles', ['1f35c'], 'Bát mì', 'Noodles', FO], ['nSandwich', ['1f96a'], 'Bánh mì kẹp', 'Sandwich', FO], ['nCroissant', ['1f950'], 'Bánh sừng bò', 'Croissant', FO],
  ['nTshirt', ['1f455'], 'Áo phông', 'T-shirt', FA], ['nDress', ['1f457'], 'Váy', 'Dress', FA], ['nJeans', ['1f456'], 'Quần jean', 'Jeans', FA],
  ['nSneaker', ['1f45f'], 'Giày thể thao', 'Sneaker', FA], ['nBackpack', ['1f392'], 'Ba lô', 'Backpack', FA], ['nTophat', ['1f3a9'], 'Mũ chóp', 'Top hat', FA],
  ['nCap', ['1f9e2'], 'Mũ lưỡi trai', 'Cap', FA], ['nCrown', ['1f451'], 'Vương miện', 'Crown', FA], ['nGlasses', ['1f453', '1f576'], 'Kính', 'Glasses', FA],
  ['nScarf', ['1f9e3'], 'Khăn quàng', 'Scarf', FA], ['nGloves', ['1f9e4'], 'Găng tay', 'Gloves', FA], ['nBoot', ['1f97e'], 'Giày leo núi', 'Hiking boot', FA],
  ['nHandbag', ['1f45c'], 'Túi xách', 'Handbag', FA],
  ['nCar', ['1f697', '1f699'], 'Ô tô', 'Car', X], ['nBus', ['1f68c'], 'Xe buýt', 'Bus', X], ['nTrain', ['1f682'], 'Tàu hỏa', 'Train', X],
  ['nPlane', ['2708'], 'Máy bay', 'Airplane', X], ['nHelicopter', ['1f681'], 'Trực thăng', 'Helicopter', X], ['nRocket', ['1f680'], 'Tên lửa', 'Rocket', X],
  ['nBoat', ['26f5'], 'Thuyền buồm', 'Sailboat', X], ['nBike', ['1f6b2'], 'Xe đạp', 'Bicycle', X], ['nBalloon', ['1f388'], 'Bóng bay', 'Balloon', X],
  ['nGift', ['1f381'], 'Hộp quà', 'Gift', X], ['nSun', ['1f31e'], 'Mặt trời', 'Sun', X], ['nMoon', ['1f319'], 'Mặt trăng', 'Moon', X],
  ['nCloud', ['2601'], 'Đám mây', 'Cloud', X], ['nLightning', ['26a1'], 'Tia chớp', 'Lightning', X], ['nFire', ['1f525'], 'Ngọn lửa', 'Fire', X],
  ['nWand', ['1fa84'], 'Đũa phép', 'Magic wand', X], ['nLaptop', ['1f4bb'], 'Máy tính xách tay', 'Laptop', X], ['nPhone', ['1f4f1'], 'Điện thoại', 'Phone', X],
  ['nBooks', ['1f4da'], 'Sách', 'Books', X], ['nPencil', ['270f'], 'Bút chì', 'Pencil', X], ['nPalette', ['1f3a8'], 'Bảng màu', 'Palette', X],
  ['nClock', ['23f0'], 'Đồng hồ báo thức', 'Alarm clock', X], ['nBulb', ['1f4a1'], 'Bóng đèn', 'Light bulb', X], ['nBell', ['1f514'], 'Chuông', 'Bell', X],
  ['nUmbrella', ['2602'], 'Cái ô', 'Umbrella', X], ['nTree', ['1f333'], 'Cây', 'Tree', X], ['nTulip', ['1f337'], 'Hoa tulip', 'Tulip', X],
  ['nSunflower', ['1f33b'], 'Hoa hướng dương', 'Sunflower', X], ['nMushroom', ['1f344'], 'Nấm', 'Mushroom', X], ['nHouse', ['1f3e0'], 'Ngôi nhà', 'House', X],
  ['nCastle', ['1f3f0'], 'Lâu đài', 'Castle', X], ['nHeart', ['2764'], 'Trái tim', 'Heart', X],
];

const fetchText = async (url) => { const r = await fetch(url); return r.ok ? r.text() : null; };
const out = {};
let ok = 0, miss = [];
for (const [id, codes, vi, en, cat] of LIST) {
  const costumes = [];
  for (const c of codes) {
    const file = `u${c}.svg`;
    const dest = join(OUT, file);
    let svg = existsSync(dest) ? readFileSync(dest, 'utf8') : await fetchText(`${BASE}2D/svg/emoji_u${c}.svg`);
    if (!svg || !svg.includes('<svg')) { miss.push(c); continue; }
    if (!existsSync(dest)) writeFileSync(dest, svg);
    costumes.push({ src: `sprites/noto/${file}`, w: 96, h: 96 });
  }
  if (!costumes.length) continue;
  out[id] = cat ? { name: { vi, en }, cat, costumes } : { name: { vi, en }, costumes };
  ok++;
}
const lic = await fetchText(BASE + 'LICENSE');
if (lic) writeFileSync(join(OUT, 'LICENSE-Noto-Emoji-Apache-2.0.txt'), 'Hình emoji trong thư mục này lấy từ Noto Emoji của Google (https://github.com/googlefonts/noto-emoji), giấy phép Apache 2.0:\n\n' + lic);
writeFileSync(join(ROOT, 'src/studio/notoLibrary.js'), `// Nhân vật / đồ vật từ Noto Emoji của Google — giấy phép Apache 2.0 (xem public/sprites/noto/LICENSE-Noto-Emoji-Apache-2.0.txt).
// Tệp này sinh tự động bởi tools/noto-import.mjs. Không sửa tay. cat: nhóm trong thư viện (như thư viện của Scratch).
export const NOTO_SPRITES = ${JSON.stringify(out, null, 1)};
`);
console.log('ok', ok, 'missing', miss.join(' '));
