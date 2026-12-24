// Thời tiết (bản 2.21.0-beta.19): đổi mã thời tiết WMO (Open-Meteo) + nhiệt độ thành kiểu hiệu ứng; danh sách thành phố
// mặc định của trung tâm (khi máy không cho lấy vị trí). Hàm thuần, dùng chung máy chủ + trình duyệt.

export const CITIES = [
  { id: 'thanhhoa', name: 'Thanh Hóa', lat: 19.81, lon: 105.78 },
  { id: 'hanoi', name: 'Hà Nội', lat: 21.03, lon: 105.85 },
  { id: 'hcm', name: 'TP. Hồ Chí Minh', lat: 10.78, lon: 106.70 },
  { id: 'danang', name: 'Đà Nẵng', lat: 16.05, lon: 108.22 },
  { id: 'haiphong', name: 'Hải Phòng', lat: 20.86, lon: 106.68 },
  { id: 'cantho', name: 'Cần Thơ', lat: 10.03, lon: 105.78 },
  { id: 'hue', name: 'Huế', lat: 16.46, lon: 107.59 },
  { id: 'nhatrang', name: 'Nha Trang', lat: 12.24, lon: 109.19 },
  { id: 'dalat', name: 'Đà Lạt', lat: 11.94, lon: 108.44 },
  { id: 'vinh', name: 'Vinh', lat: 18.68, lon: 105.69 },
  { id: 'quangninh', name: 'Hạ Long', lat: 20.95, lon: 107.08 },
  { id: 'sapa', name: 'Sa Pa', lat: 22.34, lon: 103.84 },
  { id: 'buonmathuot', name: 'Buôn Ma Thuột', lat: 12.67, lon: 108.04 },
];
export const DEFAULT_CITY = 'thanhhoa';
export const cityById = (id) => CITIES.find((c) => c.id === id) || CITIES.find((c) => c.id === DEFAULT_CITY);

export function normalizeWeatherSettings(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return { city: CITIES.some((c) => c.id === r.city) ? r.city : DEFAULT_CITY };
}

// làm tròn toạ độ ~11 km: không gửi vị trí chính xác của máy em đi đâu, và các máy gần nhau dùng chung bộ nhớ đệm
export const roundCoord = (v) => Math.round(Number(v) * 10) / 10;
export const validCoord = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

// kind: clear | partly | cloudy | fog | drizzle | rain | storm | snow
export function weatherKind(code) {
  const c = Number(code);
  if (c === 0) return 'clear';
  if (c === 1 || c === 2) return 'partly';
  if (c === 3) return 'cloudy';
  if (c === 45 || c === 48) return 'fog';
  if (c >= 51 && c <= 57) return 'drizzle';
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
  if (c >= 95) return 'storm';
  return 'cloudy';
}

// cảm giác nhiệt: hot ≥ 33°, warm ≥ 26°, mild, cool ≤ 20°, cold ≤ 15°
export function tempFeel(t) {
  const v = Number(t);
  if (!Number.isFinite(v)) return 'mild';
  if (v >= 33) return 'hot';
  if (v >= 26) return 'warm';
  if (v <= 15) return 'cold';
  if (v <= 20) return 'cool';
  return 'mild';
}

export const KIND_NAME = {
  clear: { vi: 'Trời quang', en: 'Clear' }, partly: { vi: 'Có mây', en: 'Partly cloudy' }, cloudy: { vi: 'Nhiều mây', en: 'Cloudy' },
  fog: { vi: 'Sương mù', en: 'Foggy' }, drizzle: { vi: 'Mưa phùn', en: 'Drizzle' }, rain: { vi: 'Mưa', en: 'Rain' },
  storm: { vi: 'Dông', en: 'Thunderstorm' }, snow: { vi: 'Tuyết', en: 'Snow' },
};
export const FEEL_NAME = {
  hot: { vi: 'nắng nóng', en: 'hot' }, warm: { vi: 'ấm', en: 'warm' }, mild: { vi: 'dễ chịu', en: 'pleasant' },
  cool: { vi: 'mát', en: 'cool' }, cold: { vi: 'rét', en: 'cold' },
};

// từ câu trả lời "current" của Open-Meteo -> dữ liệu gọn gửi cho trình duyệt
export function fromOpenMeteo(json) {
  const cur = json && json.current;
  if (!cur || !Number.isFinite(Number(cur.temperature_2m))) return null;
  return {
    temp: Math.round(Number(cur.temperature_2m) * 10) / 10,
    code: Number(cur.weather_code) || 0,
    isDay: cur.is_day === undefined ? true : !!Number(cur.is_day),
    wind: Number.isFinite(Number(cur.wind_speed_10m)) ? Math.round(Number(cur.wind_speed_10m)) : null,
  };
}
