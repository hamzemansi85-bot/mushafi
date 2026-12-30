// أوقات الصلاة، التقويم، المهام، المنبه، والتنبيهات
const PRAYERS = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
const METHODS = {
  jordan: { name: 'الأردن (١٨°/١٨°)', fajr: 18, isha: 18, maghribAdd: 5, sunriseAdd: -5 },
  makkah: { name: 'أم القرى', fajr: 18.5, ishaAfter: 90 },
  mwl:    { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17 },
  egypt:  { name: 'الهيئة المصرية', fajr: 19.5, isha: 17.5 },
};
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (date, time) => new Date(`${date}T${time}:00`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const prefs = () => ({ method: 'jordan', notify: {}, adjust: {}, hijri: 0, ...store.get('prefs', {}) });
const setPref = (k, v) => store.set('prefs', { ...prefs(), [k]: v });

/* ---------- أوقات الصلاة ---------- */
function timesFor(day) {
  const loc = store.get('loc', null); if (!loc) return null;
  const p = prefs(), t = prayerTimes(day, loc.lat, loc.lon, METHODS[p.method]);
  if (!t) return null;
  const out = {};
  for (const k in PRAYERS) {
    const min = Math.round(t[k] * 60) + (p.adjust[k] || 0);
    out[k] = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, min);
  }
  return out;
}
const clock = d => d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });

function renderPrayer() {
  const now = new Date(), t = timesFor(now), p = prefs();
  $('pt-loc').hidden = !!t; $('pt-list').replaceChildren();
  if (!t) { $('pt-next').textContent = 'حدّد موقعك لحساب الأوقات'; return; }
  let next = Object.keys(PRAYERS).find(k => k !== 'sunrise' && t[k] > now), when = next && t[next];
  if (!next) { next = 'fajr'; when = timesFor(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)).fajr; }
  const left = Math.ceil((when - now) / 60000);
  $('pt-next').textContent = `${PRAYERS[next]} بعد ${left >= 60 ? ar(Math.floor(left / 60)) + ' س و ' : ''}${ar(left % 60)} د`;
  for (const [k, name] of Object.entries(PRAYERS)) {
    const row = el('div', 'row' + (k === next ? ' on' : ''));
    row.append(el('b', 'grow', name), el('span', '', clock(t[k])));
    const minus = el('button', 'mini', '−'), plus = el('button', 'mini', '+');
    for (const [b, d] of [[minus, -1], [plus, 1]]) {
      b.setAttribute('aria-label', `تعديل ${name} دقيقة`);
      b.onclick = () => { setPref('adjust', { ...p.adjust, [k]: (p.adjust[k] || 0) + d }); renderPrayer(); };
    }
    const bell = el('button', 'mini', p.notify[k] ? '🔔' : '🔕');
    bell.setAttribute('aria-label', `تنبيه ${name}`);
    bell.onclick = () => { askPermission(); setPref('notify', { ...p.notify, [k]: !p.notify[k] }); renderPrayer(); };
    row.append(minus, plus, bell); $('pt-list').append(row);
  }
}
$('pt-method').append(...Object.entries(METHODS).map(([k, m]) => new Option(m.name, k)));
$('pt-method').value = prefs().method;
$('pt-method').onchange = e => { setPref('method', e.target.value); renderPrayer(); };
$('pt-loc').onclick = () => navigator.geolocation.getCurrentPosition(
  p => { store.set('loc', { lat: p.coords.latitude, lon: p.coords.longitude }); renderPrayer(); },
  () => { $('pt-next').textContent = 'تعذّر تحديد الموقع'; });

/* ---------- التقويم والمهام ---------- */
const items = () => store.get('items', []);
const saveItems = v => store.set('items', v);
function occurs(it, date) {
  if (date < it.date) return false;
  if (date === it.date) return true;
  const a = at(it.date, '12:00'), b = at(date, '12:00');
  return it.repeat === 'daily'
    || (it.repeat === 'weekly' && a.getDay() === b.getDay())
    || (it.repeat === 'monthly' && a.getDate() === b.getDate())
    || (it.repeat === 'yearly' && a.getDate() === b.getDate() && a.getMonth() === b.getMonth());
}
let selected = iso(new Date()), month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
const hijri = (d, o) => {
  const x = new Date(d); x.setDate(x.getDate() + prefs().hijri);
  return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', o).format(x);
};
function renderPlanner() {
  $('cal-title').textContent = month.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
  const list = items(), cells = [...'أحد إثنين ثلاثاء أربعاء خميس جمعة سبت'.split(' ')].map(n => el('small', '', n));
  for (let i = 0; i < month.getDay(); i++) cells.push(el('span'));
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  for (let n = 1; n <= days; n++) {
    const d = new Date(month.getFullYear(), month.getMonth(), n), key = iso(d);
    const b = el('button', 'day' + (key === selected ? ' on' : '') + (key === iso(new Date()) ? ' today' : ''));
    b.append(el('b', '', ar(n)), el('i', '', hijri(d, { day: 'numeric' })));
    if (list.some(it => occurs(it, key))) b.classList.add('has');
    b.onclick = () => { selected = key; renderPlanner(); };
    cells.push(b);
  }
  $('cal').replaceChildren(...cells);
  const d = at(selected, '12:00');
  $('day-title').textContent = d.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }) + ' • ' + hijri(d, { day: 'numeric', month: 'long', year: 'numeric' });
  const today = list.filter(it => occurs(it, selected)).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  $('day-list').replaceChildren(...(today.length ? today.map(itemRow) : [el('p', 'sub', 'لا مواعيد ولا مهام في هذا اليوم')]));
}
function itemRow(it) {
  const row = el('div', 'row'), done = !!it.done?.[selected];
  const check = el('input'); check.type = 'checkbox'; check.checked = done; check.setAttribute('aria-label', 'تم');
  check.onchange = () => { saveItems(items().map(x => x.id === it.id ? { ...x, done: { ...x.done, [selected]: check.checked } } : x)); renderPlanner(); };
  const text = el('button', 'grow plain' + (done ? ' struck' : ''));
  text.append(el('b', '', it.title), el('small', '', it.time ? clock(at(selected, it.time)) : 'دون وقت'));
  text.onclick = () => editItem(it);
  const cal = el('button', 'mini', '📅'); cal.setAttribute('aria-label', 'إضافة إلى تقويم الهاتف');
  cal.onclick = () => exportIcs([itemEvent(it)], 'mawid.ics');
  row.append(check, text, cal); return row;
}
let editing = null;
function editItem(it) {
  editing = it; const f = $('item-form');
  f.reset(); f.title.value = it?.title || ''; f.date.value = it?.date || selected; f.time.value = it?.time || '';
  f.remind.value = it?.remind ?? '0'; f.repeat.value = it?.repeat || 'none';
  $('item-del').hidden = !it; $('item-dlg').showModal();
}
$('add-item').onclick = () => editItem(null);
$('item-form').onsubmit = e => {
  e.preventDefault(); const f = e.target;
  if (!f.title.value.trim()) return;
  const it = { id: editing?.id || uid(), done: editing?.done || {}, title: f.title.value.trim(), date: f.date.value, time: f.time.value, remind: +f.remind.value, repeat: f.repeat.value };
  saveItems([...items().filter(x => x.id !== it.id), it]);
  if (it.time) askPermission();
  selected = it.date; month = new Date(at(it.date, '12:00').getFullYear(), at(it.date, '12:00').getMonth(), 1);
  $('item-dlg').close(); renderPlanner();
};
$('item-del').onclick = () => {
  if (!confirm('حذف هذا الموعد (بكل تكراراته)؟')) return;
  saveItems(items().filter(x => x.id !== editing.id)); $('item-dlg').close(); renderPlanner();
};
$('cal-prev').onclick = () => { month.setMonth(month.getMonth() - 1); renderPlanner(); };
$('cal-next').onclick = () => { month.setMonth(month.getMonth() + 1); renderPlanner(); };
$('hijri-adj').value = prefs().hijri;
$('hijri-adj').onchange = e => { setPref('hijri', +e.target.value); renderPlanner(); };

/* ---------- المنبه ---------- */
const alarms = () => store.get('alarms', []);
const DAY_NAMES = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
function renderAlarms() {
  $('alarm-list').replaceChildren(...alarms().map(a => {
    const row = el('div', 'row'), info = el('div', 'grow');
    info.append(el('b', 'big', clock(at(iso(new Date()), a.time))),
      el('small', '', (a.label ? a.label + ' • ' : '') + (a.days.length === 0 ? 'مرة واحدة' : a.days.length === 7 ? 'يومياً' : a.days.map(d => DAY_NAMES[d]).join('، '))));
    const on = el('input'); on.type = 'checkbox'; on.checked = a.on; on.setAttribute('aria-label', 'تفعيل المنبه');
    on.onchange = () => store.set('alarms', alarms().map(x => x.id === a.id ? { ...x, on: on.checked, since: Date.now() } : x));
    const del = el('button', 'mini', '✕'); del.setAttribute('aria-label', 'حذف المنبه');
    del.onclick = () => { if (confirm('حذف المنبه؟')) { store.set('alarms', alarms().filter(x => x.id !== a.id)); renderAlarms(); } };
    row.append(info, on, del); return row;
  }));
}
$('alarm-days').append(...DAY_NAMES.map((n, i) => {
  const l = el('label', 'chip'), c = el('input'); c.type = 'checkbox'; c.name = 'day'; c.value = i;
  l.append(c, el('span', '', n)); return l;
}));
$('add-alarm').onclick = () => { $('alarm-form').reset(); $('alarm-dlg').showModal(); };
$('alarm-form').onsubmit = e => {
  e.preventDefault(); const f = e.target;
  const days = [...f.querySelectorAll('[name=day]:checked')].map(c => +c.value);
  store.set('alarms', [...alarms(), { id: uid(), time: f.time.value, label: f.label.value.trim(), days, on: true, since: Date.now() }]);
  askPermission(); $('alarm-dlg').close(); renderAlarms();
};
let wake = null;
async function keepAwake() {
  if (!$('awake').checked) { wake?.release(); wake = null; return; }
  try { wake = await navigator.wakeLock.request('screen'); }
  catch { $('awake').checked = false; alert('المتصفح لا يسمح بإبقاء الشاشة مضاءة'); }
}
$('awake').onchange = keepAwake;
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('awake').checked) keepAwake(); });
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();

/* ---------- محرك التنبيهات (يعمل ما دام التطبيق مفتوحاً) ---------- */
let audio = null, ringer = null, queue = [];
// المتصفح لا يسمح بالصوت قبل أول لمسة
addEventListener('pointerdown', () => { try { audio ||= new AudioContext(); audio.resume(); } catch {} });
function askPermission() { if (window.Notification?.permission === 'default') Notification.requestPermission(); }
function beep() {
  if (!audio) return;
  for (let i = 0; i < 3; i++) {
    const o = audio.createOscillator(), g = audio.createGain(), s = audio.currentTime + i * 0.3;
    o.frequency.value = 880; g.gain.value = 0.25; o.connect(g).connect(audio.destination); o.start(s); o.stop(s + 0.18);
  }
}
function showAlert() {
  const a = queue[0]; if (!a) return;
  $('ring-title').textContent = a.title; $('ring-body').textContent = a.body;
  $('snooze').hidden = !a.alarm;
  if (!$('ring-dlg').open) $('ring-dlg').showModal();
  clearInterval(ringer); beep(); buzz([300, 200, 300]);
  let n = 0; // المنبه يتكرر حتى ٥ دقائق، وغيره مرة واحدة
  if (a.alarm) ringer = setInterval(() => { if (++n > 200) return clearInterval(ringer); beep(); buzz([300, 200, 300]); }, 1500);
}
function notify(a) {
  queue.push(a); if (queue.length === 1) showAlert();
  if (window.Notification?.permission === 'granted')
    navigator.serviceWorker?.ready.then(r => r.showNotification(a.title, { body: a.body, icon: 'icon-192.png', tag: a.title + a.body, lang: 'ar', dir: 'rtl' }));
}
function dismiss() { clearInterval(ringer); queue.shift(); queue.length ? showAlert() : $('ring-dlg').close(); }
$('ring-ok').onclick = dismiss;
$('snooze').onclick = () => {
  store.set('snooze', [...store.get('snooze', []), { at: Date.now() + 5 * 60e3, title: queue[0].title }]); dismiss();
};
$('ring-dlg').oncancel = e => { e.preventDefault(); dismiss(); };

// كل ما استحق في الفترة (from, to]
function due(from, to) {
  const out = [], add = (t, title, body, alarm) => { if (t > from && t <= to) out.push({ t, title, body, alarm }); };
  const days = [-1, 0, 1, 2].map(n => { const d = new Date(to); d.setDate(d.getDate() + n); return d; });
  for (const d of days) {
    const key = iso(d), t = timesFor(d), p = prefs();
    if (t) for (const k in PRAYERS) if (p.notify[k]) add(+t[k], `حان وقت ${PRAYERS[k]}`, clock(t[k]));
    for (const it of items()) if (it.time && !it.done?.[key] && occurs(it, key))
      add(+at(key, it.time) - it.remind * 60e3, it.title, `الموعد ${clock(at(key, it.time))}`);
    for (const a of alarms()) if (a.on && (!a.days.length || a.days.includes(d.getDay()))) {
      const when = +at(key, a.time);
      if (when > a.since) add(when, a.label || 'المنبه', clock(at(key, a.time)), a.id);
    }
  }
  for (const s of store.get('snooze', [])) add(s.at, s.title, 'بعد الغفوة', 'snooze');
  return out.sort((a, b) => a.t - b.t);
}
function tick() {
  const now = Date.now(), last = store.get('checked', now);
  const found = due(Math.max(last, now - 12 * 3600e3), now);
  store.set('checked', now);
  const fired = new Set();
  for (const a of found) {
    if (a.alarm && a.alarm !== 'snooze') {
      if (fired.has(a.alarm)) continue;
      fired.add(a.alarm);
      store.set('alarms', alarms().map(x => x.id === a.alarm && !x.days.length ? { ...x, on: false } : x));
      renderAlarms();
    }
    const late = now - a.t > 2 * 60e3;
    notify(late ? { title: 'فاتك: ' + a.title, body: a.body } : a);
  }
  store.set('snooze', store.get('snooze', []).filter(s => s.at > now));
}
setInterval(tick, 5000);
setInterval(() => { if (!$('prayer').hidden) renderPrayer(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

/* ---------- التصدير إلى تقويم الهاتف (.ics) ---------- */
const stamp = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
const local = d => `${iso(d).replace(/-/g, '')}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const esc = s => s.replace(/\\/g, '\\\\').replace(/[,;]/g, '\\$&').replace(/\n/g, '\\n');
function itemEvent(it) {
  const lines = ['BEGIN:VEVENT', `UID:${it.id}@dhikr`, `DTSTAMP:${stamp(new Date())}`, `SUMMARY:${esc(it.title)}`];
  if (it.time) lines.push(`DTSTART:${local(at(it.date, it.time))}`, 'DURATION:PT30M');
  else lines.push(`DTSTART;VALUE=DATE:${it.date.replace(/-/g, '')}`);
  if (it.repeat !== 'none') lines.push(`RRULE:FREQ=${it.repeat.toUpperCase()}`);
  if (it.time) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(it.title)}`, `TRIGGER:-PT${it.remind}M`, 'END:VALARM');
  return [...lines, 'END:VEVENT'];
}
async function exportIcs(events, name) {
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//dhikr-qibla//AR', ...events.flat(), 'END:VCALENDAR'].join('\r\n') + '\r\n';
  const file = new File([text], name, { type: 'text/calendar' });
  if (navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = el('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
$('pt-export').onclick = () => {
  if (!timesFor(new Date())) return alert('حدّد موقعك أولاً');
  const events = [];
  for (let n = 0; n < 30; n++) {
    const d = new Date(); d.setDate(d.getDate() + n);
    const t = timesFor(d);
    for (const k in PRAYERS) if (k !== 'sunrise' && t[k] > new Date()) events.push(['BEGIN:VEVENT', `UID:${k}-${iso(d)}@dhikr`, `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(t[k])}`, 'DURATION:PT10M', `SUMMARY:صلاة ${PRAYERS[k]}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:صلاة ${PRAYERS[k]}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT']);
  }
  exportIcs(events, 'prayer-times.ics');
};
