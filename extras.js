// المصحف، متابعة الصلوات، النسخ الاحتياطي

/* ---------- المصحف ---------- */
function renderQuran() {
  const mark = store.get('mark', null);
  $('resume').hidden = !mark;
  if (mark) $('resume').textContent = `🔖 تابع القراءة: ${MUSHAF[mark.s][0]}، الآية ${ar(mark.a + 1)}`;
  $('surah').hidden = true; $('surah-index').hidden = false;
}
$('surah-list').append(...MUSHAF.map(([name, verses], s) => {
  const b = el('button'); b.append(el('b', '', `${ar(s + 1)}. ${name}`), el('small', '', `${ar(verses.length)} آية`));
  b.onclick = () => openSurah(s); return b;
}));
let surah = 0;
function openSurah(s, verse) {
  surah = s;
  const [name, verses] = MUSHAF[s], mark = store.get('mark', null);
  $('surah-index').hidden = true; $('surah').hidden = false;
  $('surah-name').textContent = `سورة ${name}`;
  // الفاتحة تبدأ بالبسملة آيةً أولى، والتوبة دون بسملة
  $('bism').hidden = s === 0 || s === 8;
  $('verses').replaceChildren(...verses.map((t, a) => {
    const v = el('span', 'verse' + (mark?.s === s && mark.a === a ? ' marked' : ''), `${t} ﴿${ar(a + 1)}﴾ `);
    v.onclick = () => showTafsir(s, a);
    return v;
  }));
  $('surah-next').hidden = s === 113;
  verse === undefined ? scrollTo(0, 0) : $('verses').children[verse].scrollIntoView({ block: 'center' });
}
$('resume').onclick = () => { const m = store.get('mark', null); openSurah(m.s, m.a); };
$('surah-back').onclick = () => { renderQuran(); scrollTo(0, 0); };
$('surah-next').onclick = () => openSurah(surah + 1);
for (const b of document.querySelectorAll('[data-surah]')) b.onclick = () => openSurah(+b.dataset.surah);

/* ---------- متابعة الصلوات والقضاء ---------- */
const FARD = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
let trackDay = iso(new Date());
function renderTrack() {
  const log = store.get('track', {}), qada = store.get('qada', {}), today = iso(new Date());
  const d = at(trackDay, '12:00');
  $('track-date').textContent = trackDay === today ? 'اليوم' : d.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
  $('track-next').disabled = trackDay >= today;
  $('track-list').replaceChildren(...FARD.map(k => {
    const row = el('label', 'row'), c = el('input'); c.type = 'checkbox'; c.checked = !!log[trackDay]?.[k];
    c.onchange = () => { store.set('track', { ...log, [trackDay]: { ...log[trackDay], [k]: c.checked } }); buzz(15); renderTrack(); };
    row.append(el('b', 'grow', PRAYERS[k]), c); return row;
  }));
  let done = 0;
  for (let n = 0; n < 7; n++) {
    const x = new Date(); x.setDate(x.getDate() - n);
    done += FARD.filter(k => log[iso(x)]?.[k]).length;
  }
  $('track-week').textContent = `آخر ٧ أيام: ${ar(done)} من ${ar(35)} صلاة`;
  $('qada-list').replaceChildren(...FARD.map(k => {
    const row = el('div', 'row'), n = qada[k] || 0;
    const step = (label, by, what) => {
      const b = el('button', 'mini', label); b.setAttribute('aria-label', `${what} ${PRAYERS[k]}`);
      b.onclick = () => { store.set('qada', { ...qada, [k]: Math.max(0, n + by) }); buzz(15); renderTrack(); };
      return b;
    };
    row.append(el('b', 'grow', PRAYERS[k]), step('−', -1, 'قضيت صلاة'), el('b', 'qn', ar(n)), step('+', 1, 'أضف فائتة'));
    return row;
  }));
}
const moveDay = by => { const d = at(trackDay, '12:00'); d.setDate(d.getDate() + by); trackDay = iso(d); renderTrack(); };
$('track-prev').onclick = () => moveDay(-1);
$('track-next').onclick = () => moveDay(1);

/* ---------- النسخ الاحتياطي ---------- */
const SKIP = ['dq.checked', 'dq.snooze', 'dq.view'];
$('backup-save').onclick = async () => {
  const data = {};
  for (const k of Object.keys(localStorage)) if (k.startsWith('dq.') && !SKIP.includes(k)) data[k] = localStorage.getItem(k);
  const file = new File([JSON.stringify({ app: 'dhikr-qibla', data })], `dhikr-backup-${iso(new Date())}.json`, { type: 'application/json' });
  const a = el('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  $('backup-msg').textContent = 'نُزّل الملف. احفظه خارج الهاتف أيضاً (البريد أو Drive).';
};
$('backup-file').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const { app, data } = JSON.parse(await file.text());
    const entries = Object.entries(data).filter(([k]) => k.startsWith('dq.') && !SKIP.includes(k));
    if (app !== 'dhikr-qibla' || !entries.length) throw 0;
    for (const [, v] of entries) JSON.parse(v); // نتحقق من الجميع قبل حذف أي شيء
    if (!confirm('ستحل بيانات الملف محل بياناتك الحالية. متابعة؟')) return;
    const old = Object.keys(localStorage).filter(k => k.startsWith('dq.')).map(k => [k, localStorage.getItem(k)]);
    try {
      for (const [k] of old) localStorage.removeItem(k);
      for (const [k, v] of entries) localStorage.setItem(k, v);
    } catch (err) { for (const [k, v] of old) localStorage.setItem(k, v); throw err; }
    location.reload();
  } catch { $('backup-msg').textContent = 'تعذّرت الاستعادة: الملف غير صالح. لم تتغير بياناتك.'; }
};
