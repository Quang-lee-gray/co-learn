// Giao diện theo trời & theo ngày (bản 2.21.0-beta.19): âm lịch, dịp lễ, mùa, đổi mã thời tiết, chọn hiệu ứng.
import { test, eq, ok, run } from './lib/assert.mjs';
import { solarToLunar } from '../src/fx/lunar.js';
import { occasionOn, OCCASIONS, seasonOf } from '../src/fx/occasions.js';
import { weatherKind, tempFeel, fromOpenMeteo, normalizeWeatherSettings, roundCoord, validCoord, CITIES } from '../src/fx/weatherCore.js';
import { pickLook } from '../src/ui/fx/fxController.js';
import { decoSvg, DECO_IDS, starPath } from '../src/ui/fx/logoDeco.js';
import { AMBIENT_KINDS } from '../src/ui/fx/ambient.js';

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

await run('Thời tiết + dịp lễ');
