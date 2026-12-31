// كتب الحديث: قراءة وبحث بالكلمة والموضوع والراوي. ملف كل كتاب يُنزَّل عند أول استعمال ويُحفظ
const HD_BOOKS = { bukhari: ['صحيح البخاري', '٨٫٥'], muslim: ['صحيح مسلم', '٧٫٥'], riyad: ['رياض الصالحين', '١'] };
// الموضوع = أسماء «الكتب» التي صنّف المؤلفون أحاديثهم تحتها
const HD_TOPICS = { 'الإيمان': 'الايمان|التوحيد|القدر', 'العلم': 'العلم', 'الطهارة': 'الطهاره|الوضو|الغسل|الحيض|التيمم', 'الصلاة': 'الصلاه|الاذان|الجمعه|الوتر|التهجد|العيدين|المساجد|الكسوف|الاستسقا|صلاه',
  'الزكاة والصدقة': 'الزكاه', 'الصيام': 'الصوم|الصيام|التراويح|ليله القدر|الاعتكاف', 'الحج والعمرة': 'الحج|العمره|المناسك|المحصر|الصيد', 'الأذكار والدعاء': 'الدعوات|الدعا|الاذكار|الذكر|الاستغفار|حمد الله',
  'الأدب والأخلاق': 'الادب|البر|السلام|الاستيذان|المقدمات', 'الجنائز والمرض': 'الجنايز|المرضي|عياده المريض', 'الطعام واللباس والطب': 'الاطعمه|الاشربه|الطعام|اللباس|الطب',
  'النكاح والأسرة': 'النكاح|الطلاق|الرضاع|النفقات|العقيقه', 'البيوع والمعاملات': 'البيوع|السلم|الاجاره|المزارعه|المساقاه|الشركه|الرهن|الهبه|الوصايا|الفرايض', 'الجهاد والسير': 'الجهاد|المغازي|السير|الخمس|الجزيه',
  'الفضائل والمناقب': 'فضايل|المناقب|الفضايل', 'الرقائق والتوبة': 'الرقاق|الرقايق|التوبه|الزهد', 'الفتن والآخرة': 'الفتن|الجنه|صفه القيامه|المنافقين' };
// الراوي وصيغ اسمه في الأسانيد
const HD_NARRATORS = { 'أبو هريرة': 'أبو هريرة', 'عائشة': 'عائشة', 'ابن عمر': 'ابن عمر|عبد الله بن عمر', 'أنس بن مالك': 'أنس بن مالك|أنس رضي', 'ابن عباس': 'ابن عباس|عبد الله بن عباس',
  'جابر': 'جابر بن عبد الله|جابر رضي', 'أبو سعيد الخدري': 'أبو سعيد', 'ابن مسعود': 'ابن مسعود|عبد الله بن مسعود', 'عمر بن الخطاب': 'عمر بن الخطاب', 'علي': 'علي بن أبي طالب|عن علي رضي', 'أبو موسى': 'أبو موسى' };
const hdData = {};
let hdMode = store.get('hdmode', 'word'), hdHits = [], hdWords = [], hdShown = 0, hdRun = 0;

const hdName = s => normalize(s).replace(/(^| )(ابي|ابا)(?= |$)/g, '$1ابو').replace(/(^| )بن(?= |$)/g, '$1ابن');
async function hdLoad(id) {
  if (hdData[id]) return hdData[id];
  const url = `hadith-${id}.json`;
  const cache = await window.caches?.open('hadith').catch(() => null);
  let res = await cache?.match(url);
  if (!res) {
    res = await fetch(url);
    if (!res.ok) throw new Error(res.status);
    await cache?.put(url, res.clone()).catch(() => {});
  }
  return (hdData[id] = await res.json());
}
const hdScope = () => ($('hd-book').value === 'all' ? Object.keys(HD_BOOKS) : [$('hd-book').value]);
// السند: ما قبل أول ذكر للصلاة على النبي ﷺ
function hdChain(text) {
  const n = hdName(text), end = n.indexOf('صلي الله عليه');
  return ` ${end > 0 ? n.slice(0, end) : n.slice(0, 300)} `;
}
// يعيد [الكتاب، الحديث] لكل ما يحقق الشرط
async function hdFind(test) {
  const found = [];
  for (const id of hdScope()) {
    const d = await hdLoad(id);
    for (const h of d.h) if (test(h, d, id)) found.push([id, h]);
  }
  return found;
}
async function hdSearch(query, label = query) {
  const mine = ++hdRun, q = normalize(query);
  $('hd-out').replaceChildren(); $('hd-more').hidden = true; $('hd-msg').textContent = 'جارٍ البحث… (أول مرة يُنزَّل الكتاب)';
  let test, words = [];
  if (hdMode === 'word') {
    const num = query.trim().replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c));
    if (/^\d+$/.test(num)) {
      if (hdScope().length > 1) return void ($('hd-msg').textContent = 'للبحث برقم الحديث اختر كتاباً واحداً.');
      test = h => Math.floor(h[0]) === +num;
    } else {
      if (q.length < 2) return void ($('hd-msg').textContent = 'اكتب حرفين على الأقل.');
      const whole = $('hd-whole').checked;
      words = q.split(' ');
      test = h => ` ${h.n ||= normalize(h[2])} `.includes(whole ? ` ${q} ` : q);
    }
  } else if (hdMode === 'narrator') {
    if (q.length < 2) return void ($('hd-msg').textContent = 'اكتب اسم الراوي.');
    const names = (HD_NARRATORS[query.trim()] || query).split('|').map(hdName);
    words = names.flatMap(n => n.split(' ')).filter(w => !['ابن', 'ابو', 'عبد', 'الله', 'عن', 'رضي'].includes(w));
    test = h => { const c = h.c ||= hdChain(h[2]); return names.some(n => c.includes(` ${n} `) || c.includes(` و${n} `)); };
  } else {
    const re = new RegExp(HD_TOPICS[query] || q);
    if (!q) return void ($('hd-msg').textContent = 'اختر موضوعاً أو اكتبه.');
    test = (h, d) => h[1] >= 0 && re.test(normalize(d.k[h[1]]));
  }
  let found;
  try { found = await hdFind(test); }
  catch { if (mine === hdRun) $('hd-msg').textContent = 'تعذّر تنزيل الكتاب. تحقق من الإنترنت.'; return; }
  if (mine !== hdRun) return;
  hdList(found, words, found.length ? `${label}: ${ar(found.length)} نتيجة` : 'لا توجد نتائج.');
}
function hdList(found, words, message) {
  hdHits = found; hdWords = words; hdShown = 0;
  $('hd-msg').textContent = message; $('hd-out').replaceChildren(); hdPage();
}
function hdCard([id, h]) {
  const card = el('article', 'hd-card'), text = el('p', 'text'), d = hdData[id];
  const cite = `${HD_BOOKS[id][0]}${h[1] >= 0 ? ' • ' + d.k[h[1]] : ''}${h[0] ? ` • رقم ${ar(Math.floor(h[0]))}` : ''}`;
  for (const part of h[2].split(/(\s+)/)) {
    const n = hdWords.length && part.trim() ? hdName(part) : '';
    text.append(n && hdWords.some(w => n.includes(w)) ? el('mark', '', part) : part);
  }
  const copy = el('button', 'link', 'نسخ');
  copy.onclick = () => navigator.clipboard?.writeText(`${h[2]}\n[${cite}]`).then(() => { copy.textContent = '✓ نُسخ'; });
  card.append(el('small', '', cite), text, copy);
  return card;
}
function hdPage() {
  $('hd-out').append(...hdHits.slice(hdShown, hdShown += 20).map(hdCard));
  $('hd-more').hidden = hdShown >= hdHits.length;
}
// فهرس كتب (أبواب) الكتاب المختار للقراءة بالترتيب
async function hdIndex() {
  const id = $('hd-book').value, mine = ++hdRun;
  $('hd-index').replaceChildren();
  if (id === 'all') return;
  let d;
  try { d = await hdLoad(id); }
  catch { if (mine === hdRun) $('hd-msg').textContent = 'تعذّر تنزيل الكتاب. تحقق من الإنترنت.'; return; }
  if (mine !== hdRun) return;
  $('hd-index').append(...d.k.map((name, k) => {
    const b = el('button', '', name);
    b.onclick = () => { hdRun++; hdList(d.h.filter(h => h[1] === k).map(h => [id, h]), [], `${HD_BOOKS[id][0]} • ${name}`); $('hd-msg').scrollIntoView(); };
    return b;
  }));
}
function hdSetMode(mode) {
  hdMode = mode; store.set('hdmode', mode);
  for (const b of document.querySelectorAll('#hd-modes button')) b.setAttribute('aria-pressed', b.dataset.mode === mode);
  $('hd-text').placeholder = { word: 'كلمة أو عبارة أو رقم حديث', topic: 'اسم الموضوع أو الكتاب', narrator: 'اسم الراوي' }[mode];
  $('hd-whole').closest('label').hidden = mode !== 'word';
  const chips = mode === 'topic' ? Object.keys(HD_TOPICS) : mode === 'narrator' ? Object.keys(HD_NARRATORS) : [];
  $('hd-chips').replaceChildren(...chips.map(name => {
    const b = el('button', '', name);
    b.onclick = () => { $('hd-text').value = name; hdSearch(name); };
    return b;
  }));
  hdRun++; hdList([], [], '');
}
for (const b of document.querySelectorAll('#hd-modes button')) b.onclick = () => { $('hd-text').value = ''; hdSetMode(b.dataset.mode); };
$('hd-book').append(new Option('كل الكتب', 'all'), ...Object.entries(HD_BOOKS).map(([id, [name, size]]) => new Option(`${name} (${size} م.ب)`, id)));
$('hd-book').onchange = () => { store.set('hdbook', $('hd-book').value); $('hd-text').value = ''; hdList([], [], ''); hdIndex(); };
$('hd-book').value = HD_BOOKS[store.get('hdbook', '')] ? store.get('hdbook') : 'all';
$('hd-form').onsubmit = e => { e.preventDefault(); hdSearch($('hd-text').value); };
$('hd-more').onclick = hdPage;
hdSetMode(hdMode);
// الفهرس يُحمَّل عند فتح القسم فقط
document.querySelector('[data-go=hadith]').addEventListener('click', () => { if (!$('hd-index').firstChild) hdIndex(); });
