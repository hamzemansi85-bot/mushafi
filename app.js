const $ = id => document.getElementById(id);
const store = {
  get(k, def) { try { const v = localStorage.getItem('dq.' + k); return v === null ? def : JSON.parse(v); } catch { return def; } },
  set(k, v) { try { localStorage.setItem('dq.' + k, JSON.stringify(v)); } catch {} },
};
const buzz = p => navigator.vibrate && navigator.vibrate(p);
const ar = n => Number(n).toLocaleString('ar-EG', { useGrouping: false });

/* ---------- المظهر وحجم الخط ---------- */
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  $('theme').textContent = t === 'dark' ? '☀️' : '🌙';
  document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#0d131c' : '#e9eef6';
}
setTheme(document.documentElement.dataset.theme || 'light');
$('theme').onclick = () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(t); store.set('theme', t);
};
let scale = store.get('scale', 1);
function setScale(s) {
  scale = Math.min(1.8, Math.max(0.8, Math.round(s * 10) / 10));
  document.documentElement.style.setProperty('--scale', scale); store.set('scale', scale);
}
setScale(scale);
$('bigger').onclick = () => setScale(scale + 0.1);
$('smaller').onclick = () => setScale(scale - 0.1);

/* ---------- التنقل ---------- */
let view = store.get('view', { tab: 'home', cat: null });
const TITLES = { mushaf: 'مصحفي', tools: 'أدوات', home: 'الأذكار', prayer: 'أوقات الصلاة', planner: 'جدولي', qibla: 'القبلة',
  sebha: 'السبحة', chat: 'الدردشة', quran: 'السور والبحث', backup: 'النسخ الاحتياطي', track: 'متابعة الصلوات', hadith: 'كتب الحديث', library: 'الفقه والسيرة والعقيدة' };
let previous = 'mushaf'; // لزر الرجوع من فهرس السور
function show(tab, cat = null) {
  if (tab !== view.tab) previous = view.tab;
  view = { tab, cat }; store.set('view', view);
  const id = tab === 'home' && cat ? 'reader' : tab;
  for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== id;
  const group = ['mushaf', 'quran'].includes(tab) ? 'mushaf' : tab === 'home' ? 'home' : 'tools';
  document.body.classList.toggle('reading', id === 'mushaf');
  if (id !== 'mushaf') document.body.classList.remove('bare');
  for (const b of document.querySelectorAll('nav button[data-tab]')) b.classList.toggle('on', b.dataset.tab === group);
  $('back').hidden = id === 'mushaf' || id === 'tools';
  $('title').textContent = id === 'reader' ? ADHKAR[cat].title : TITLES[tab];
  if (id === 'reader') openCategory(cat);
  if (id === 'home') renderHome();
  if (id === 'quran') renderQuran();
  if (id === 'chat') renderChat();
  if (id === 'mushaf') renderMushaf();
  if (id === 'track') renderTrack();
  if (id === 'prayer') renderPrayer();
  if (id === 'planner') { renderPlanner(); renderAlarms(); }
  if (id === 'library' && typeof libIndex === 'function') libIndex();
  tab === 'qibla' ? startQibla(false) : stopCompass();
  scrollTo(0, 0);
}
for (const b of document.querySelectorAll('nav button[data-tab]')) b.onclick = () => show(b.dataset.tab);
$('back').onclick = () => show(view.tab === 'home' && view.cat ? 'home' : view.tab === 'quran' && previous !== 'tools' ? 'mushaf' : 'tools');
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => show(b.dataset.go);

/* ---------- الرئيسية ---------- */
function currentPeriod(now = new Date()) {
  const loc = store.get('loc', null);
  // دون موقع محفوظ: أوقات ثابتة تقريبية
  const t = (loc && prayerTimes(now, loc.lat, loc.lon)) || { fajr: 5, dhuhr: 12, asr: 15.5, maghrib: 18 };
  const h = now.getHours() + now.getMinutes() / 60;
  if (h >= t.fajr && h < t.dhuhr) return ['morning', 'من الفجر حتى الظهر'];
  if (h >= t.dhuhr && h < t.asr) return ['prayer', 'بين الظهر والعصر'];
  if (h >= t.asr && h < t.maghrib) return ['evening', 'من العصر حتى المغرب'];
  return ['sleep', 'وقت الليل'];
}
function renderHome() {
  const [key, sub] = currentPeriod();
  $('now').onclick = () => show('home', key);
  $('now-title').textContent = ADHKAR[key].title;
  $('now-sub').textContent = sub;
  $('grid').replaceChildren(...Object.entries(ADHKAR).map(([k, c]) => {
    const b = document.createElement('button'), s = load(k), done = s.left.filter(x => x === 0).length;
    b.textContent = c.title;
    const sm = document.createElement('small');
    sm.textContent = done === c.items.length ? 'تمّت ✓' : done ? `${ar(done)} من ${ar(c.items.length)}` : `${ar(c.items.length)} ذكراً`;
    b.append(sm); b.onclick = () => show('home', k);
    return b;
  }));
}

/* ---------- قارئ الأذكار ---------- */
// «اليوم» يبدأ الساعة ٣ فجراً حتى لا يُصفَّر ورد النوم عند منتصف الليل
const dayKey = () => new Date(Date.now() - 3 * 3600e3).toDateString();
function fresh(k) { return { day: dayKey(), at: Date.now(), i: 0, left: ADHKAR[k].items.map(x => x.n) }; }
function load(k) {
  const s = store.get('p.' + k, null);
  const stale = !s || s.day !== dayKey() || s.left.length !== ADHKAR[k].items.length
    || (k === 'prayer' && Date.now() - s.at > 45 * 60e3); // صلاة جديدة
  return stale ? fresh(k) : s;
}
let cat, st, timer;
const save = () => { st.at = Date.now(); store.set('p.' + cat, st); };
function openCategory(k) {
  clearTimeout(timer); timer = null; cat = k; st = load(k);
  if (!st.left[st.i]) st.i = Math.max(0, st.left.findIndex(x => x)); // لا نقف على ذكر مكتمل
  renderCard();
}

function renderCard() {
  const items = ADHKAR[cat].items, done = st.left.filter(x => x === 0).length;
  $('prog').value = done / items.length;
  const card = $('card');
  if (done === items.length) {
    $('pos').textContent = 'اكتمل الورد';
    card.innerHTML = '<p class="done">✓ تقبّل الله منك</p>';
    return;
  }
  const it = items[st.i];
  $('pos').textContent = `الذكر ${ar(st.i + 1)} من ${ar(items.length)}`;
  card.innerHTML = '<p class="text"></p><div class="counter" aria-live="polite"><b></b><small></small></div>' +
    '<details><summary>المصدر والفضل</summary><p class="src"></p><p class="virtue"></p></details>';
  card.querySelector('.text').textContent = it.t;
  card.querySelector('b').textContent = st.left[st.i] ? ar(st.left[st.i]) : '✓';
  card.querySelector('small').textContent = `من ${ar(it.n)}`;
  card.querySelector('.src').textContent = it.s;
  card.querySelector('.virtue').textContent = it.f || '';
}
function go(i) {
  clearTimeout(timer); timer = null;
  st.i = Math.min(ADHKAR[cat].items.length - 1, Math.max(0, i)); save(); renderCard(); scrollTo(0, 0);
}
// «click» لا يُطلق أثناء التمرير، فلا يُحتسب السحب عدّاً
$('card').onclick = e => {
  if (e.target.closest('details') || timer || !st.left[st.i]) return;
  st.left[st.i]--; save(); buzz(15); renderCard();
  if (st.left[st.i] === 0) {
    buzz([40, 40, 40]);
    timer = setTimeout(() => {
      // أول ذكر غير مكتمل بعد الحالي، وإلا من البداية
      let j = st.left.findIndex((x, k) => k > st.i && x);
      if (j < 0) j = st.left.findIndex(x => x);
      go(j < 0 ? st.i : j);
    }, 450);
  }
};
$('prev').onclick = () => go(st.i - 1);
$('next').onclick = () => go(st.i + 1);
$('reset-cat').onclick = () => { if (confirm('إعادة هذا الورد من أوله؟')) { st = fresh(cat); go(0); } };

/* ---------- القبلة ---------- */
let heading = null, listening = false, sensorAbsolute = false, wasAligned = false, shown = 0, noSensor;
$('ticks').innerHTML = Array.from({ length: 72 }, (_, i) =>
  `<line y1="-90" y2="${i % 9 ? -86 : -82}" transform="rotate(${i * 5})"/>`).join('');
const status = t => { $('q-status').textContent = t; };

function renderQibla() {
  const loc = store.get('loc', null);
  if (!loc) { $('needle').setAttribute('hidden', ''); return status('اضغط الزر لتحديد موقعك'); }
  const q = qiblaBearing(loc.lat, loc.lon);
  $('needle').removeAttribute('hidden');
  $('needle').setAttribute('transform', `rotate(${q})`);
  $('q-deg').textContent = `${ar(Math.round(q))}°`;
  $('q-info').textContent = `من الشمال الحقيقي • الموقع المحفوظ: ${loc.lat.toFixed(3)}، ${loc.lon.toFixed(3)}`;
  if (heading === null) {
    status('لا توجد قراءة من البوصلة بعد: استعمل الزاوية مع أي بوصلة');
    return $('qibla').classList.remove('aligned');
  }
  const trueHeading = norm(heading + declination(loc.lat, loc.lon));
  shown += ((-trueHeading - shown) % 360 + 540) % 360 - 180; // أقصر دوران دون قفزة
  $('rose').style.transform = `rotate(${shown}deg)`;
  const diff = ((q - trueHeading + 540) % 360) - 180;
  const aligned = Math.abs(diff) <= (wasAligned ? 6 : 3);
  $('qibla').classList.toggle('aligned', aligned);
  if (aligned && !wasAligned) buzz(60);
  wasAligned = aligned;
  status(aligned ? '✓ أنت باتجاه القبلة' : diff > 0 ? `استدر يميناً ${ar(Math.round(diff))}°` : `استدر يساراً ${ar(Math.round(-diff))}°`);
}

function onOrient(e) {
  let h = null;
  const screenAngle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading; // iOS
  else if (e.alpha !== null && (e.absolute || e.type === 'deviceorientationabsolute')) h = 360 - e.alpha; // Android
  if (h === null) return;
  clearTimeout(noSensor);
  h = norm(h + screenAngle);
  // تنعيم الاهتزاز
  heading = heading === null ? h : norm(heading + (((h - heading + 540) % 360) - 180) * 0.25);
  renderQibla();
  if (Math.abs(e.beta) > 45 || Math.abs(e.gamma) > 45) status('ضع الهاتف أفقياً');
}

function locate() {
  if (!navigator.geolocation) return status('المتصفح لا يدعم تحديد الموقع');
  navigator.geolocation.getCurrentPosition(
    p => { store.set('loc', { lat: p.coords.latitude, lon: p.coords.longitude }); renderQibla(); },
    () => { if (!store.get('loc', null)) status('تعذّر تحديد الموقع. اسمح بالوصول إليه، وتأكد أن الرابط يبدأ بـ https'); },
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
}

function listen() {
  if (listening) return;
  listening = true;
  addEventListener('deviceorientationabsolute', onOrient);
  addEventListener('deviceorientation', onOrient);
  noSensor = setTimeout(() => { if (heading === null && store.get('loc', null)) status('البوصلة غير متاحة: استعمل الزاوية مع أي بوصلة'); }, 3000);
}
function stopCompass() {
  listening = false; heading = null; wasAligned = false; clearTimeout(noSensor);
  removeEventListener('deviceorientationabsolute', onOrient);
  removeEventListener('deviceorientation', onOrient);
}
function startQibla(fromTap) {
  renderQibla();
  listen(); // حيث لا يلزم إذن تصل القراءات مباشرة
  if (!fromTap) return;
  const D = window.DeviceOrientationEvent;
  // iOS (وبعض المتصفحات) يشترط طلب الإذن بضغطة من المستخدم
  if (D && typeof D.requestPermission === 'function')
    D.requestPermission().then(r => { if (r !== 'granted') return status('لم يُسمح بالوصول إلى البوصلة'); stopCompass(); listen(); })
      .catch(() => status('تعذّر تشغيل البوصلة'));
  locate();
}
$('q-start').onclick = () => startQibla(true);

/* ---------- السبحة ---------- */
let count = store.get('count', 0);
const renderCount = () => { $('count').textContent = ar(count); };
renderCount();
$('bead').onclick = () => {
  count++; store.set('count', count); renderCount();
  buzz(count % 33 === 0 ? [60, 40, 60] : 15);
};
$('zero').onclick = () => { if (count && confirm('تصفير العدّاد؟')) { count = 0; store.set('count', 0); renderCount(); } };

/* ---------- التشغيل ---------- */
// يُستدعى بعد تحميل planner.js
function boot() { show('mushaf'); tick(); } // المصحف هو الصفحة الرئيسية
document.addEventListener('visibilitychange', () => { if (!document.hidden && !['quran', 'chat'].includes(view.tab)) show(view.tab, view.cat); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.();
