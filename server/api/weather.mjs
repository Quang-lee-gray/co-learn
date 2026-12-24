// Thời tiết thời gian thực (bản 2.21.0-beta.19): máy chủ hỏi hộ Open-Meteo (miễn phí, không cần khoá) rồi giữ trong bộ nhớ đệm
// 15 phút cho mỗi ô ~11 km. Trình duyệt chỉ gửi toạ độ đã làm tròn 0,1°; máy không cho lấy vị trí thì dùng thành phố mặc định
// của trung tâm (thầy cô / quản trị đổi trong Cài đặt). Mất mạng ra ngoài thì trả weather: null — giao diện vẫn có hiệu ứng mùa / lễ.
import { HttpError } from '../http.mjs';
import { requireUser, requireRole, audit } from '../core.mjs';
import { normalizeWeatherSettings, cityById, roundCoord, validCoord, fromOpenMeteo } from '../../src/fx/weatherCore.js';

const TTL = 15 * 60_000;
const FAIL_TTL = 3 * 60_000;     // lỗi thì 3 phút sau mới thử lại ô đó
const MAX_CELLS = 500;
const MAX_FETCH_PER_MIN = 30;    // trần số lần gọi ra ngoài (cả máy chủ)

export async function weatherSettings(q) {
  const row = (await q.query("SELECT data FROM content WHERE kind = 'weather'")).rows[0];
  return normalizeWeatherSettings(row ? row.data : null);
}

export function register(router, ctx) {
  const db = ctx.db;
  const cfg = ctx.config;
  const doFetch = cfg.weatherFetch === undefined ? globalThis.fetch : cfg.weatherFetch; // null = tắt (máy không có Internet)
  const cache = new Map(); // "lat,lon" -> { at, ttl, data | null, pending }
  let window = { start: 0, n: 0 };

  async function lookup(lat, lon) {
    const key = lat.toFixed(1) + ',' + lon.toFixed(1);
    const now = Date.now();
    const hit = cache.get(key);
    if (hit && hit.pending) return hit.pending;
    if (hit && now - hit.at < hit.ttl) return hit.data;
    if (!doFetch) return null;
    if (now - window.start > 60_000) window = { start: now, n: 0 };
    if (window.n >= MAX_FETCH_PER_MIN) return hit ? hit.data : null;
    window.n++;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      '&current=temperature_2m,weather_code,is_day,wind_speed_10m&timezone=auto';
    const pending = (async () => {
      try {
        const res = await doFetch(url, { signal: AbortSignal.timeout(6000), headers: { accept: 'application/json' } });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = fromOpenMeteo(await res.json());
        if (!data) throw new Error('bad data');
        cache.set(key, { at: Date.now(), ttl: TTL, data });
        return data;
      } catch (e) {
        ctx.log.warn && ctx.log.warn(`thời tiết: không lấy được (${e.message})`);
        const old = hit && hit.data ? hit.data : null; // lỗi thì giữ số cũ nếu có
        cache.set(key, { at: Date.now(), ttl: FAIL_TTL, data: old });
        return old;
      }
    })();
    cache.set(key, { ...(hit || {}), pending });
    if (cache.size > MAX_CELLS) cache.delete(cache.keys().next().value);
    return pending;
  }

  // ?lat=&lon= (toạ độ của máy, nếu có) — không có / sai thì dùng thành phố mặc định của trung tâm
  router.get('/weather', async (r) => {
    requireUser(r);
    const qs = r.query;
    const la = qs && qs.get('lat'), lo = qs && qs.get('lon');
    const lat0 = Number(la), lon0 = Number(lo);
    let place, lat, lon;
    if (la && lo && validCoord(lat0, lon0)) {
      lat = roundCoord(lat0); lon = roundCoord(lon0); place = { source: 'device', lat, lon };
    } else {
      const city = cityById((await weatherSettings(db)).city);
      lat = roundCoord(city.lat); lon = roundCoord(city.lon); place = { source: 'city', city: city.id, name: city.name, lat, lon };
    }
    const weather = await lookup(lat, lon);
    return { place, weather };
  });

  router.get('/weather/settings', async (r) => {
    requireUser(r);
    return { settings: await weatherSettings(db) };
  });

  router.put('/weather/settings', async (r) => {
    const actor = requireRole(r, 'admin', 'teacher');
    const raw = r.body && r.body.settings;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new HttpError(400, 'badWeather');
    const settings = normalizeWeatherSettings(raw);
    await db.tx(async (q) => {
      await q.query(`INSERT INTO content (kind, data, updated_at, updated_by) VALUES ('weather', ?, NOW(3), ?) AS n
        ON DUPLICATE KEY UPDATE data = n.data, updated_at = NOW(3), updated_by = n.updated_by`, [JSON.stringify(settings), actor.id]);
      await audit(q, actor, 'weather.settings', { type: 'content', name: 'weather' }, settings);
    });
    return { ok: true, settings };
  });
}
