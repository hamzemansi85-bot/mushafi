// التفسير: يُنزَّل لكل سورة عند أول طلب ثم يُحفظ على الجهاز
const TAFSIR_BASE = 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@a0f5f1a114fcbbd476b296424faf60ab986d4b66/tafsir/';
const TAFSIRS = {
  'ar-tafsir-al-mukhtasar': 'المختصر في التفسير',
  'ar-tafsir-ibn-kathir': 'تفسير ابن كثير (مطوّل)',
};
let ayah = { s: 0, a: 0 }, request = 0;
const source = () => (TAFSIRS[store.get('tafsir2', '')] ? store.get('tafsir2') : 'ar-tafsir-al-mukhtasar');

async function tafsirSurah(src, s) {
  const url = `${TAFSIR_BASE}${src}/${s + 1}.json`;
  const cache = await window.caches?.open('tafsir').catch(() => null);
  const hit = await cache?.match(url);
  if (hit) return hit.json();
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status);
  const copy = res.clone(), data = await res.json(); // لا نحفظ إلا ما قُرئ سليماً
  await cache?.put(url, copy).catch(() => {});
  return data;
}

async function showTafsir(s, a) {
  const mine = ++request, src = source(), dlg = $('tafsir-dlg');
  ayah = { s, a };
  $('t-title').textContent = `سورة ${MUSHAF[s][0]} • الآية ${ar(a + 1)}`;
  $('t-ayah').textContent = `${MUSHAF[s][1][a]} ﴿${ar(a + 1)}﴾`;
  $('t-src').value = src;
  $('t-note').textContent = ''; $('t-text').textContent = 'جارٍ تحميل التفسير…';
  $('t-prev').disabled = s === 0 && a === 0;
  $('t-next').disabled = s === 113 && a === MUSHAF[113][1].length - 1;
  markButton(); highlight();
  if (!dlg.open) dlg.showModal();
  $('t-body').scrollTop = 0;
  try {
    const list = await tafsirSurah(src, s);
    if (mine !== request) return;
    const texts = new Map(list.map(x => [x.ayah, x.text.trim()]));
    let n = a + 1;
    while (n > 1 && !texts.get(n)) n--; // بعض التفاسير تجمع عدة آيات تحت أولها
    if (n !== a + 1) $('t-note').textContent = `ورد ضمن تفسير الآية ${ar(n)}`;
    $('t-text').textContent = texts.get(n) || 'لا يوجد تفسير لهذه الآية في هذا المصدر.';
  } catch {
    if (mine === request) $('t-text').textContent = 'تعذّر تحميل التفسير. أول مرة لكل سورة تحتاج إلى اتصال بالإنترنت.';
  }
}
function highlight() {
  const on = $('tafsir-dlg').open || request;
  for (const x of $('page').querySelectorAll('[data-v]')) x.classList.toggle('picked', on && x.dataset.v === `${ayah.s}:${ayah.a}`);
}
const isMarked = () => { const m = store.get('mark', null); return m?.s === ayah.s && m.a === ayah.a; };
function markButton() { $('t-mark').textContent = isMarked() ? '🔖 موضعك محفوظ هنا' : '🔖 احفظ موضعي هنا'; }
$('t-mark').onclick = () => {
  store.set('mark', { ...ayah }); buzz(15); markButton();
  const key = `${ayah.s}:${ayah.a}`;
  for (const x of $('page').querySelectorAll('[data-v]')) x.classList.toggle('marked', x.dataset.v === key);
  [...$('verses').children].forEach((v, i) => v.classList.toggle('marked', surah === ayah.s && i === ayah.a));
};
function step(by) {
  let { s, a } = ayah;
  a += by;
  if (a < 0) { s--; a = MUSHAF[s][1].length - 1; }
  else if (a >= MUSHAF[s][1].length) { s++; a = 0; }
  showTafsir(s, a);
}
$('t-prev').onclick = () => step(-1);
$('t-next').onclick = () => step(1);
$('t-src').append(...Object.entries(TAFSIRS).map(([k, name]) => new Option(name, k)));
$('t-src').onchange = e => { store.set('tafsir2', e.target.value); showTafsir(ayah.s, ayah.a); };
$('tafsir-dlg').onclose = () => {
  request = 0;
  for (const x of document.querySelectorAll('.picked')) x.classList.remove('picked');
};

$('t-all').onclick = async () => {
  const b = $('t-all'), src = $('t-all-src').value; b.disabled = true;
  try {
    for (let s = 0; s < 114; s++) { await tafsirSurah(src, s); b.textContent = `جارٍ التنزيل ${ar(s + 1)} من ${ar(114)}`; }
    b.textContent = '✓ التفسير محفوظ للعمل دون إنترنت';
  } catch { b.textContent = 'انقطع التنزيل. اضغط للمتابعة'; }
  b.disabled = false;
};
$('t-all-src').append(...Object.entries(TAFSIRS).map(([k, name]) => new Option(name, k)));
$('t-all-src').onchange = () => { $('t-all').textContent = '⬇️ تنزيل التفسير كاملاً'; };
