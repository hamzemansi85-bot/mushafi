// واجهة القراءة العائمة ومشغّل التلاوة
const ICON_PLAY = "<svg viewBox=\"0 0 24 24\" fill=\"currentColor\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M8 5v14l11-7z\"/></svg>";
const ICON_PAUSE = "<svg viewBox=\"0 0 24 24\" fill=\"currentColor\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M7 5h3v14H7zM14 5h3v14h-3z\"/></svg>";

/* ---------- الأدوات العائمة ---------- */
const firstAyah = p => { const x = PAGES[p - 1][1].flat().find(s => typeof s[0] === 'number'); return { s: x[0], a: x[1] }; };
function updateChrome() {
  const { s } = firstAyah(page);
  $('c-surah').textContent = MUSHAF[s][0];
  $('c-page').querySelector('b').textContent = `صفحة ${ar(page)}`;
  $('c-page').querySelector('i').style.width = `${page / 604 * 100}%`;
  if (!cur) idleInfo();
  updatePrayerChip();
}
function updatePrayerChip() {
  const now = new Date(), today = timesFor(now);
  let label = 'حدّد موقعك لأوقات الصلاة';
  if (today) {
    const keys = Object.keys(PRAYERS).filter(k => k !== 'sunrise');
    let k = keys.find(x => today[x] > now), t = today;
    if (!k) { k = 'fajr'; t = timesFor(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)); }
    label = `${PRAYERS[k]} - ${clock(t[k])}`;
  }
  $('c-prayer').textContent = `${label} ‹`;
}
setInterval(() => { if (!$('mushaf').hidden) updatePrayerChip(); }, 30000);
// لمس الهامش أو الترويسة أو رقم الصفحة يظهر الأدوات أو يخفيها
$('page').addEventListener('click', () => document.body.classList.toggle('bare'));
$('c-menu').onclick = $('c-surah').onclick = () => show('quran');
$('c-search').onclick = () => { show('quran'); $('s-text').focus(); };
$('c-bell').onclick = $('c-prayer').onclick = () => show('prayer');
$('c-ai').onclick = () => show('chat');
$('c-goto').onclick = $('c-page').onclick = () => $('goto-dlg').showModal();
$('c-gear').onclick = () => { khatmaStatus(); $('set-dlg').showModal(); };
$('set-theme').onclick = () => $('theme').click();
$('set-backup').onclick = () => { $('set-dlg').close(); show('backup'); };

/* ---------- التلاوة ---------- */
const RECITERS = { Alafasy_128kbps: 'مشاري العفاسي', Husary_128kbps: 'محمود خليل الحصري', Minshawy_Murattal_128kbps: 'محمد صديق المنشاوي', Abdul_Basit_Murattal_192kbps: 'عبد الباسط عبد الصمد',
  'Abdurrahmaan_As-Sudais_192kbps': 'عبد الرحمن السديس', 'Saood_ash-Shuraym_128kbps': 'سعود الشريم', MaherAlMuaiqly128kbps: 'ماهر المعيقلي',
  'Abu_Bakr_Ash-Shaatree_128kbps': 'أبو بكر الشاطري', 'Yasser_Ad-Dussary_128kbps': 'ياسر الدوسري', Hudhaify_128kbps: 'علي الحذيفي', Muhammad_Ayyoub_128kbps: 'محمد أيوب',
  ahmed_ibn_ali_al_ajamy_128kbps: 'أحمد بن علي العجمي', Ghamadi_40kbps: 'سعد الغامدي', Ali_Jaber_64kbps: 'علي جابر', Nasser_Alqatami_128kbps: 'ناصر القطامي', Fares_Abbad_64kbps: 'فارس عباد',
  Muhammad_Jibreel_128kbps: 'محمد جبريل', Abdullah_Basfar_192kbps: 'عبد الله بصفر', Hani_Rifai_192kbps: 'هاني الرفاعي', Muhsin_Al_Qasim_192kbps: 'عبد المحسن القاسم', Salah_Al_Budair_128kbps: 'صلاح البدير',
  Mustafa_Ismail_48kbps: 'مصطفى إسماعيل', Husary_128kbps_Mujawwad: 'الحصري (مجوّد)', Minshawy_Mujawwad_192kbps: 'المنشاوي (مجوّد)', Abdul_Basit_Mujawwad_128kbps: 'عبد الباسط (مجوّد)', Husary_Muallim_128kbps: 'الحصري (المعلّم)' };
const MODES = { surah: 'إلى آخر السورة', one: 'آية واحدة', khatma: 'ختمة', full: 'سورة متصلة (للخلفية)' };
// ملف واحد لكل سورة: يستمر مع قفل الشاشة لأنه لا يحتاج إلى تحميل بين الآيات (خوادم mp3quran.net)
const FULL = Object.fromEntries(Object.entries({ Alafasy_128kbps: '8/afs', Husary_128kbps: '13/husr', Minshawy_Murattal_128kbps: '10/minsh', Abdul_Basit_Murattal_192kbps: '7/basit',
  'Abdurrahmaan_As-Sudais_192kbps': '11/sds', 'Saood_ash-Shuraym_128kbps': '7/shur', MaherAlMuaiqly128kbps: '12/maher', 'Yasser_Ad-Dussary_128kbps': '11/yasser', Hudhaify_128kbps: '9/hthfi',
  ahmed_ibn_ali_al_ajamy_128kbps: '10/ajm', Ghamadi_40kbps: '7/s_gmd', Fares_Abbad_64kbps: '8/frs_a', Muhammad_Jibreel_128kbps: '8/jbrl' })
  .map(([k, v]) => [k, `https://server${v.replace('/', '.mp3quran.net/')}/`]));
const player = new Audio();
let cur = null, repeat = false;
const mode = () => (MODES[store.get('listen', '')] ? store.get('listen') : 'surah');
let playMode = mode(); // نمط التلاوة الجارية (قد يختلف مؤقتاً عن المختار)
const khatma = () => ({ s: 0, a: 0, times: 0, ...store.get('khatma', {}) });
const AYAT = MUSHAF.reduce((n, x) => n + x[1].length, 0);
const percent = ({ s, a }) => Math.floor((MUSHAF.slice(0, s).reduce((n, x) => n + x[1].length, 0) + a) / AYAT * 100);
const describe = ({ s, a }) => `${MUSHAF[s][0]} • الآية ${ar(a + 1)}`;
function idleInfo() {
  const k = khatma();
  $('a-info').textContent = mode() === 'khatma' ? `تتابع من: ${describe(k)} (${ar(percent(k))}٪)` : MUSHAF[firstAyah(page).s][0];
}
// في السورة المتصلة لا يظهر إلا من له ملفات سور كاملة، ويبقى اختيارك الأصلي محفوظاً للأنماط الأخرى
const listed = k => !!RECITERS[k] && (mode() !== 'full' || !!FULL[k]);
const reciter = () => (listed(store.get('reciter', '')) ? store.get('reciter') : 'Alafasy_128kbps');
function fillReciters() {
  $('reciter').replaceChildren(...Object.entries(RECITERS).filter(([k]) => listed(k)).map(([k, n]) => new Option(n, k)));
  $('reciter').value = reciter();
}
const isPlaying = (s, a) => cur?.s === s && cur.a === a;
const three = n => String(n).padStart(3, '0');
const pageOf = (s, a) => PAGES.findIndex(([, lines]) => lines.some(l => l.some(x => x[0] === s && x[1] === a))) + 1;
let noteTimer;
function note(text) { $('m-mark').textContent = text; clearTimeout(noteTimer); noteTimer = setTimeout(() => { $('m-mark').textContent = ''; }, 4000); }
function paint() {
  for (const x of $('page').querySelectorAll('[data-v]')) x.classList.toggle('playing', !!cur && x.dataset.v === `${cur.s}:${cur.a}`);
}
function button() {
  $('a-play').innerHTML = player.paused ? ICON_PLAY : ICON_PAUSE;
  $('a-play').setAttribute('aria-label', player.paused ? 'تشغيل' : 'إيقاف مؤقت');
}
const start = () => player.play().catch(e => { if (e.name !== 'AbortError') { note('تعذّر تشغيل التلاوة. تحقق من الإنترنت.'); button(); } });
function playFull(s) {
  cur = { s, a: -1 };
  player.src = `${FULL[reciter()]}${three(s + 1)}.mp3`;
  $('a-info').textContent = `سورة ${MUSHAF[s][0]} • متصلة`;
  if (!PAGES[page - 1][1].some(l => l.some(x => x[0] === s))) {
    const p = pageOf(s, 0);
    if (document.hidden) { page = p; store.set('page', p); } else goPage(p);
  }
  paint(); start(); lockScreen(s, -1);
}
function playAyah(s, a) {
  cur = { s, a };
  player.src = audioUrl(s, a);
  if (playMode === 'khatma') store.set('khatma', { ...khatma(), s, a });
  $('a-info').textContent = describe(cur) + (playMode === 'khatma' ? ` • ختمة ${ar(percent(cur))}٪` : '');
  const p = pageOf(s, a);
  // والشاشة مطفأة لا نقلب الورقة (الحركة تتوقف هناك)، وتُرسم الصفحة عند العودة
  if (p !== page) { if (document.hidden) { page = p; store.set('page', p); } else goPage(p); }
  paint(); start(); prefetch(s, a); lockScreen(s, a);
}

/* ---------- التلاوة في الخلفية ---------- */
const audioUrl = (s, a) => `https://everyayah.com/data/${reciter()}/${three(s + 1)}${three(a + 1)}.mp3`;
const ahead = new Audio(); // نجهّز الآية التالية حتى لا يطول الصمت بين الآيتين فيوقف الهاتف التطبيق
ahead.preload = 'auto';
function prefetch(s, a) {
  if (playMode === 'one') return;
  if (a + 1 < MUSHAF[s][1].length) a++; else if (playMode !== 'surah' && s < 113) { s++; a = 0; } else return;
  ahead.src = audioUrl(s, a);
}
// اسم السورة والقارئ وأزرار التحكم على شاشة القفل وفي الإشعارات
function lockScreen(s, a) {
  if (!navigator.mediaSession || !window.MediaMetadata) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: a < 0 ? `سورة ${MUSHAF[s][0]}` : `سورة ${MUSHAF[s][0]} • الآية ${ar(a + 1)}`, artist: RECITERS[reciter()], album: 'مصحفي',
    artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] });
}
for (const [action, run] of [['play', () => cur && start()], ['pause', () => player.pause()], ['nexttrack', () => move(1)], ['previoustrack', () => move(-1)], ['stop', () => stopAudio()]]) {
  try { navigator.mediaSession?.setActionHandler(action, run); } catch { /* زر غير مدعوم في هذا المتصفح */ }
}
function stopAudio() {
  cur = null; player.pause(); player.removeAttribute('src'); player.load(); ahead.removeAttribute('src');
  if (navigator.mediaSession) navigator.mediaSession.metadata = null;
  playMode = mode(); paint(); button(); updateChrome();
}
function move(by) {
  if (!cur) return;
  let { s, a } = cur;
  if (playMode === 'full') return s + by < 0 ? undefined : s + by > 113 ? stopAudio() : playFull(s + by);
  a += by;
  if (a < 0) { if (!s) return; s--; a = MUSHAF[s][1].length - 1; }
  else if (a >= MUSHAF[s][1].length) { if (s === 113) return stopAudio(); s++; a = 0; }
  playAyah(s, a);
}
const onPage = () => !!cur && PAGES[page - 1][1].some(l => l.some(x => x[0] === cur.s && x[1] === cur.a));
function startAt(s, a, how) { playMode = how; return how === 'full' ? playFull(s) : playAyah(s, a); }
function toggle() {
  if (!player.paused) return player.pause();
  if (mode() === 'khatma') {
    const k = khatma();
    if (playMode === 'khatma' && isPlaying(k.s, k.a) && !player.error) return start();
    return startAt(k.s, k.a, 'khatma');
  }
  if (mode() === 'full' && playMode === 'full' && cur && PAGES[page - 1][1].some(l => l.some(x => x[0] === cur.s))) return player.error ? playFull(cur.s) : start();
  if (onPage() && playMode === mode()) return player.error ? playAyah(cur.s, cur.a) : start();
  // نبدأ من العلامة إن كانت في هذه الصفحة، وإلا من أولها
  const mark = store.get('mark', null), from = mark && pageOf(mark.s, mark.a) === page ? mark : firstAyah(page);
  startAt(from.s, from.a, mode());
}
function ended() {
  if (repeat) { player.currentTime = 0; return start(); }
  if (playMode === 'one') return stopAudio();
  if (playMode === 'full') return move(1);
  const { s, a } = cur, last = a === MUSHAF[s][1].length - 1;
  if (playMode === 'surah' && last) { stopAudio(); return note(`انتهت سورة ${MUSHAF[s][0]}`); }
  if (playMode === 'khatma' && last && s === 113) {
    store.set('khatma', { s: 0, a: 0, times: khatma().times + 1 });
    stopAudio(); return note('تمّت الختمة، تقبّل الله منك');
  }
  move(1);
}
player.onplay = player.onpause = button;
player.onended = ended;
player.onerror = () => { if (cur) { note('تعذّر تشغيل التلاوة. تحقق من الإنترنت.'); button(); } };
$('a-play').onclick = toggle;
$('a-next').onclick = () => move(1);
$('a-prev').onclick = () => move(-1);
$('a-stop').onclick = stopAudio;
$('a-repeat').onclick = () => { repeat = !repeat; $('a-repeat').setAttribute('aria-pressed', repeat); note(repeat ? 'تكرار الآية مفعّل' : 'أُلغي التكرار'); };
$('a-fold').onclick = () => $('player').classList.toggle('folded');
fillReciters();
$('reciter').onchange = e => { store.set('reciter', e.target.value); if (cur) { const playing = !player.paused; startAt(cur.s, cur.a, playMode); if (!playing) player.pause(); } };
$('a-mode').append(...Object.entries(MODES).map(([k, n]) => new Option(n, k)));
$('a-mode').value = mode();
$('a-mode').onchange = e => {
  store.set('listen', e.target.value); fillReciters();
  const wasPlaying = cur && !player.paused;
  const s = cur?.s;
  if (e.target.value === 'full' || playMode === 'full') { stopAudio(); if (wasPlaying) mode() === 'khatma' ? toggle() : startAt(s, 0, mode()); return; }
  if (e.target.value === 'khatma') { stopAudio(); if (wasPlaying) toggle(); return; }
  playMode = e.target.value;
  if (!cur) idleInfo();
};
$('k-reset').onclick = () => {
  if (!confirm('بدء الختمة من أول المصحف؟')) return;
  if (playMode === 'khatma') stopAudio();
  store.set('khatma', { ...khatma(), s: 0, a: 0 }); if (!cur) idleInfo(); khatmaStatus();
};
function khatmaStatus() {
  const k = khatma();
  $('k-status').textContent = `الختمة: ${describe(k)} (${ar(percent(k))}٪) • ختمات مكتملة: ${ar(k.times)}`;
}

/* ---------- أزرار الاستماع في نافذة التفسير ---------- */
function fromDialog(how) { const { s, a } = ayah; $('tafsir-dlg').close(); startAt(s, a, how); }
$('t-play-one').onclick = () => fromDialog('one');
$('t-play-surah').onclick = () => fromDialog('surah');
$('t-play-khatma').onclick = () => {
  if (!confirm('متابعة الختمة من هذه الآية؟ سيُستبدل موضعها السابق.')) return;
  store.set('listen', 'khatma'); $('a-mode').value = 'khatma'; fillReciters(); fromDialog('khatma');
};

/* ---------- ضغطة مطولة على الآية: تقرؤها وحدها ---------- */
let press = null, held = false;
const cancelPress = () => { clearTimeout(press?.timer); press = null; };
$('page').addEventListener('pointerdown', e => {
  cancelPress(); held = false;
  const target = e.target.closest('[data-v]');
  if (!target || !e.isPrimary) return;
  press = { x: e.clientX, y: e.clientY, timer: setTimeout(() => {
    if (turning) return;
    held = true; buzz(30);
    const [s, a] = target.dataset.v.split(':').map(Number);
    startAt(s, a, 'one');
  }, 500) };
});
$('page').addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancelPress(); });
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) $('page').addEventListener(type, cancelPress);
// لا نفتح التفسير بعد الضغطة المطولة
$('page').addEventListener('click', e => { if (held) { held = false; e.stopPropagation(); } }, true);
$('page').addEventListener('contextmenu', e => e.preventDefault());

/* ---------- تبويبا الاستماع والتفسير ---------- */
document.querySelector('[data-act=listen]').onclick = () => {
  show('mushaf'); $('player').classList.remove('folded');
  if (player.paused) toggle();
};
document.querySelector('[data-act=tafsir]').onclick = () => { const x = cur || firstAyah(page); showTafsir(x.s, x.a); };
