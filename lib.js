// حسابات خالصة: القبلة، الانحراف المغناطيسي، أوقات الصلاة التقريبية
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const norm = a => ((a % 360) + 360) % 360;
const KAABA = { lat: 21.4225, lon: 39.8262 };

// اتجاه القبلة من الشمال الحقيقي (مسار الدائرة العظمى)
function qiblaBearing(lat, lon) {
  const φ = rad(lat), φk = rad(KAABA.lat), Δ = rad(KAABA.lon - lon);
  return norm(deg(Math.atan2(Math.sin(Δ), Math.cos(φ) * Math.tan(φk) - Math.sin(φ) * Math.cos(Δ))));
}

// الفرق بين الشمال المغناطيسي والحقيقي (استيفاء خطي من الجدول)
function declination(lat, lon) {
  const y = (lat + 90) / 5, x = (lon + 180) / 5;
  const i = Math.min(Math.floor(y), 35), j = Math.min(Math.floor(x), 71);
  const fy = y - i, fx = x - j;
  const mix = (a, b, f) => a + (((b - a + 540) % 360) - 180) * f;
  return mix(mix(DECL_GRID[i][j], DECL_GRID[i][j + 1], fx), mix(DECL_GRID[i + 1][j], DECL_GRID[i + 1][j + 1], fx), fy);
}

// أوقات الصلاة (ساعات محلية عشرية) حسب طريقة الحساب المختارة
function prayerTimes(date, lat, lon, method = { fajr: 18, isha: 18, maghribAdd: 5 }) {
  const noonUTC = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const n = noonUTC / 86400000 + 2440587.5 - 2451545;
  const g = rad(norm(357.529 + 0.98560028 * n)), q = norm(280.459 + 0.98564736 * n);
  const L = rad(q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)), e = rad(23.439 - 0.00000036 * n);
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const ra = norm(deg(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))));
  const eqt = (((q - ra + 540) % 360) - 180) / 15;
  const dhuhr = 12 - eqt - lon / 15 - date.getTimezoneOffset() / 60;
  const φ = rad(lat);
  const hourAngle = alt => {
    const c = (Math.sin(alt) - Math.sin(φ) * Math.sin(dec)) / (Math.cos(φ) * Math.cos(dec));
    return Math.abs(c) > 1 ? null : deg(Math.acos(c)) / 15;
  };
  const f = hourAngle(rad(-method.fajr)), a = hourAngle(Math.atan(1 / (1 + Math.tan(Math.abs(φ - dec))))), m = hourAngle(rad(-0.833));
  if (f === null || a === null || m === null) return null; // خطوط العرض العالية
  const maghrib = dhuhr + m + (method.maghribAdd || 0) / 60;
  const i = method.ishaAfter ? null : hourAngle(rad(-method.isha));
  if (!method.ishaAfter && i === null) return null;
  const isha = method.ishaAfter ? maghrib + method.ishaAfter / 60 : dhuhr + i;
  return { fajr: dhuhr - f, sunrise: dhuhr - m + (method.sunriseAdd || 0) / 60, dhuhr, asr: dhuhr + a, maghrib, isha };
}
