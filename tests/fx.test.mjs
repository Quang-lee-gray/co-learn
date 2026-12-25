// Giao diện theo trời & theo ngày (bản 2.21.0-beta.19): âm lịch, dịp lễ, mùa, đổi mã thời tiết, chọn hiệu ứng.
import { test, eq, ok, run } from './lib/assert.mjs';
import { solarToLunar } from '../src/fx/lunar.js';
import { occasionOn, OCCASIONS, seasonOf } from '../src/fx/occasions.js';
import { weatherKind, tempFeel, fromOpenMeteo, normalizeWeatherSettings, roundCoord, validCoord, CITIES } from '../src/fx/weatherCore.js';
import { pickLook } from '../src/ui/fx/fxController.js';
import { decoSvg, DECO_IDS, starPath } from '../src/ui/fx/logoDeco.js';
import { AMBIENT_KINDS } from '../src/ui/fx/ambient.js';
import { detectProfile, classifyGpu, classifyDevice, stepDown, minTier } from '../src/ui/gfxCore.js';

const D = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };

test('âm lịch Việt Nam khớp các ngày đã biết', () => {
  const cases = [
    [[17, 2, 2026], [1, 1, 2026]], [[6, 2, 2027], [1, 1, 2027]], [[29, 1, 2025], [1, 1, 2025]], [[10, 2, 2024], [1, 1, 2024]],
    [[25, 9, 2026], [15, 8, 2026]], [[26, 4, 2026], [10, 3, 2026]], [[19, 6, 2026], [5, 5, 2026]],
  ];
  for (const [[d, m, y], [ld, lm, ly]] of cases) {
    const l = solarToLunar(d, m, y);
    eq([l.day, l.month, l.year], [ld, lm, ly], `${d}/${m}/${y}`);
  }
});

test('dịp lễ: đúng ngày thì có, hết dịp thì tự về ngày thường', () => {
  const want = {
    '2026-12-24': 'christmas', '2026-12-25': 'christmas', '2026-12-26': null, '2026-12-31': 'newyear', '2027-01-01': 'newyear',
    '2027-02-01': 'tet', '2027-02-06': 'tet', '2027-02-14': null, '2026-03-08': 'womensday', '2026-04-26': 'hungkings',
    '2026-04-30': 'reunification', '2026-05-01': 'reunification', '2026-05-02': null, '2026-06-01': 'children', '2026-06-19': 'doanngo',
    '2026-09-02': 'national', '2026-09-05': 'school', '2026-09-25': 'midautumn', '2026-10-20': 'vnwomen', '2026-10-31': 'halloween',
    '2026-11-20': 'teachers', '2026-07-15': null,
  };
  for (const [s, id] of Object.entries(want)) {
    const o = occasionOn(D(s));
    eq(o ? o.id : null, id, s);
  }
  for (const o of OCCASIONS) {
    ok(o.name.vi && o.name.en && o.greet.vi && o.greet.en, 'đủ chữ hai thứ tiếng: ' + o.id);
    for (const k of [].concat(o.fx)) ok(AMBIENT_KINDS.includes(k), 'kiểu hạt có thật: ' + o.id + ' – ' + k);
    ok(DECO_IDS.includes(o.deco), 'phụ kiện logo có thật: ' + o.id);
  }
});

test('mùa: miền Bắc 4 mùa, miền Nam mùa mưa / khô', () => {
  eq(seasonOf(D('2026-12-24'), 21), 'winter');
  eq(seasonOf(D('2026-06-10'), 21), 'summer');
  eq(seasonOf(D('2026-03-10'), 21), 'spring');
  eq(seasonOf(D('2026-09-10'), 21), 'autumn');
  eq(seasonOf(D('2026-08-10'), 10.8), 'rainy');
  eq(seasonOf(D('2026-01-10'), 10.8), 'dry');
});

test('mã thời tiết WMO + nhiệt độ -> kiểu hiệu ứng', () => {
  eq([0, 2, 3, 45, 53, 63, 81, 73, 95].map(weatherKind), ['clear', 'partly', 'cloudy', 'fog', 'drizzle', 'rain', 'rain', 'snow', 'storm']);
  eq([36, 28, 22, 18, 12].map(tempFeel), ['hot', 'warm', 'mild', 'cool', 'cold']);
  eq(fromOpenMeteo({ current: { temperature_2m: 24.44, weather_code: 61, is_day: 0, wind_speed_10m: 7.6 } }), { temp: 24.4, code: 61, isDay: false, wind: 8 });
  eq(fromOpenMeteo({}), null);
  eq(normalizeWeatherSettings({ city: 'hcm' }), { city: 'hcm' });
  eq(normalizeWeatherSettings({ city: '<x>' }), { city: 'thanhhoa' });
  eq(roundCoord(21.0368), 21);
  ok(validCoord(21, 105) && !validCoord(NaN, 1) && !validCoord(91, 0));
  ok(CITIES.length >= 10);
});

test('chọn hiệu ứng: lễ trước, rồi thời tiết, rồi mùa', () => {
  const xmas = OCCASIONS.find((o) => o.id === 'christmas');
  eq(pickLook({ occasion: xmas, wx: { temp: 30, code: 63 }, season: 'winter' }).fx, ['snow']);
  eq(pickLook({ occasion: xmas, wx: null, season: 'winter' }).deco, 'santa');
  eq(pickLook({ occasion: null, wx: { temp: 27, code: 95 }, season: 'summer' }).fx, ['rain', 'storm']);
  eq(pickLook({ occasion: null, wx: { temp: 27, code: 95 }, season: 'summer' }).deco, 'storm');
  eq(pickLook({ occasion: null, wx: { temp: 11, code: 3 }, season: 'winter' }), { fx: ['snow'], deco: 'scarf', kind: 'cloudy', feel: 'cold' });
  eq(pickLook({ occasion: null, wx: { temp: 37, code: 0 }, season: 'summer', isDay: true }).fx, ['heat']);
  eq(pickLook({ occasion: null, wx: { temp: 25, code: 0 }, season: 'autumn', isDay: false }).deco, 'moon');
  eq(pickLook({ occasion: null, wx: { temp: 24, code: 2 }, season: 'autumn' }).fx, ['leaves']);
  eq(pickLook({ occasion: null, wx: null, season: 'winter' }), { fx: [], deco: null, kind: null, feel: null });
});

test('phụ kiện logo: SVG tự vẽ, không có mã lạ', () => {
  for (const id of DECO_IDS) {
    const s = decoSvg(id);
    ok(s.startsWith('<svg') && s.endsWith('</svg>'), id);
    ok(!/NaN|undefined|<script|href=/i.test(s), 'sạch: ' + id);
  }
  eq(decoSvg('khong-co'), '');
  ok(/^M[\d. L-]+Z$/.test(starPath(10, 10, 5)), 'sao 5 cánh');
  eq(starPath(0, 0, 5).split('L').length, 10);
});

test('mức đồ hoạ tự động: nhận biết máy tính / máy tính bảng / điện thoại và cấu hình mạnh / yếu', () => {
  const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
  const AND = 'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
  const ANDTAB = 'Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
  // loại thiết bị
  eq(classifyDevice({ ua: WIN }), 'desktop');
  eq(classifyDevice({ ua: AND, screenW: 412, screenH: 915 }), 'phone');
  eq(classifyDevice({ ua: ANDTAB, screenW: 800, screenH: 1340 }), 'tablet');
  eq(classifyDevice({ ua: IPHONE, screenW: 390, screenH: 844 }), 'phone');
  eq(classifyDevice({ ua: IPAD, touchPoints: 5, screenW: 820, screenH: 1180 }), 'tablet', 'iPad giả làm máy Mac');
  eq(classifyDevice({ ua: IPAD, touchPoints: 0 }), 'desktop', 'máy Mac thật');
  // card đồ hoạ
  eq(classifyGpu('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'strong');
  eq(classifyGpu('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'strong');
  eq(classifyGpu('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'normal');
  eq(classifyGpu('ANGLE (Intel, Intel(R) HD Graphics 4000 Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'weak');
  eq(classifyGpu('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)'), 'software');
  eq(classifyGpu('Microsoft Basic Render Driver'), 'software');
  eq(classifyGpu('Adreno (TM) 506'), 'weak');
  eq(classifyGpu('Adreno (TM) 740'), 'strong');
  eq(classifyGpu('Mali-G57 MC2'), 'normal');
  eq(classifyGpu('Mali-T830'), 'weak');
  eq(classifyGpu('Apple GPU'), 'strong');
  eq(classifyGpu(''), 'unknown');
  // mức đồ hoạ
  const base = { ua: WIN, screenW: 1920, screenH: 1080, dpr: 1 };
  eq(detectProfile({ ...base, cores: 12, mem: 16, gpuName: 'NVIDIA GeForce RTX 3060' }).tier, 'high', 'máy chơi game');
  eq(detectProfile({ ...base, cores: 8, mem: 8, gpuName: 'Intel(R) UHD Graphics 620' }).tier, 'high', 'laptop văn phòng đời mới');
  eq(detectProfile({ ...base, cores: 4, mem: 8, gpuName: 'Intel(R) UHD Graphics 620' }).tier, 'medium', 'laptop 4 nhân 8 GB');
  eq(detectProfile({ ...base, cores: 4, mem: 4, gpuName: 'Intel(R) HD Graphics 4000' }).tier, 'low', 'laptop cũ');
  eq(detectProfile({ ...base, cores: 2, mem: 4, gpuName: 'Intel(R) HD Graphics' }).tier, 'low', 'máy 2 nhân');
  eq(detectProfile({ ...base, cores: 16, mem: 32, gpuName: 'SwiftShader' }).tier, 'low', 'không có tăng tốc phần cứng');
  eq(detectProfile({ ...base, cores: 8, mem: 8, gpuName: 'NVIDIA GeForce RTX 3060', saveData: true }).tier, 'low', 'bật tiết kiệm dữ liệu');
  const ph = detectProfile({ ua: AND, screenW: 412, screenH: 915, dpr: 2.6, cores: 8, mem: 8, gpuName: 'Mali-G68 MC4' });
  eq([ph.device, ph.tier], ['phone', 'medium'], 'điện thoại tầm trung tối đa mức Vừa');
  eq(detectProfile({ ua: AND, screenW: 360, screenH: 760, dpr: 2, cores: 4, mem: 2, gpuName: 'Adreno (TM) 308' }).tier, 'low', 'điện thoại rẻ');
  eq(detectProfile({ ua: IPHONE, screenW: 390, screenH: 844, dpr: 3, cores: 6, gpuName: 'Apple GPU' }).tier, 'medium', 'iPhone (Safari không cho biết RAM, mọi đời đều báo "Apple GPU") -> mức Vừa cho chắc');
  eq(detectProfile({ ua: ANDTAB, screenW: 800, screenH: 1340, dpr: 1.5, cores: 8, mem: 4, gpuName: 'Mali-G57 MC2' }).tier, 'medium', 'máy tính bảng phổ thông');
  eq(detectProfile({ ua: WIN, screenW: 3840, screenH: 2160, dpr: 1.5, cores: 6, mem: 8, gpuName: 'Intel(R) UHD Graphics 630' }).tier, 'medium', 'màn 4K, card thường');
  // hạ bậc khi giật
  eq([stepDown('high'), stepDown('medium'), stepDown('low')], ['medium', 'low', 'low']);
  eq([minTier('high', 'medium'), minTier('low', 'high')], ['medium', 'low']);
});

await run('Thời tiết + dịp lễ');
