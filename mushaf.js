// عرض صفحات مصحف المدينة. الخطوط (مجمع الملك فهد) لا تُضمَّن في الملفات، بل تُنزَّل عند الحاجة وتُحفظ على الجهاز
const FONT_BASE = 'https://cdn.jsdelivr.net/npm/quran-qcf4@1.1.0/fonts-woff2/';
const FONT_COUNT = 47;
const fontFile = n => n === 0 ? 'QCF4_QBSML.woff2' : `QCF4_Hafs_${pad(n)}_W.woff2`;
const loaded = new Map(); // رقم الخط -> وعد التحميل

async function fontBytes(n) {
  const url = FONT_BASE + fontFile(n);
  const cache = await window.caches?.open('mushaf-fonts').catch(() => null);
  const hit = await cache?.match(url);
  if (hit) return hit.arrayBuffer();
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status);
  await cache?.put(url, res.clone()).catch(() => {});
  return res.arrayBuffer();
}
function loadFont(n) {
  if (!loaded.has(n)) loaded.set(n, fontBytes(n)
    .then(b => new FontFace('qcf' + n, b).load()).then(f => document.fonts.add(f))
    .catch(e => { loaded.delete(n); throw e; }));
  return loaded.get(n);
}

let page = Math.min(604, Math.max(1, store.get('page', 1))), drawing = 0, turning = null;
const clamp = p => Math.min(604, Math.max(1, p));
const fontsFor = p => Promise.all([0, 1, PAGES[p - 1][0]].map(loadFont));

// ورقة واحدة كاملة: الترويسة ثم الأسطر ثم رقم الصفحة
function buildSheet(p) {
  const [font, lines] = PAGES[p - 1], mark = store.get('mark', null);
  const sheet = el('div', 'sheet ' + (p % 2 ? 'odd' : 'even')), body = el('div', 'mbody'), head = el('div', 'mhead');
  const first = lines.flat().find(s => typeof s[0] === 'number');
  head.append(el('span', '', `سورة ${MUSHAF[first[0]][0]}`), el('span', '', `الجزء ${ar(JUZ_PAGES.findLastIndex(x => x <= p) + 1)}`));
  for (const segs of lines) {
    const line = el('div', segs[0]?.[0] === 'h' ? 'mline surah' : 'mline'), inner = el('span');
    for (const s of segs) {
      const special = typeof s[0] === 'string';
      const span = el('span', '', special ? s[1] : s[3] ? s[2].slice(0, -1) : s[2]);
      if (s[3]) span.append(el('span', 'end', s[2].slice(-1))); // علامة نهاية الآية ملوّنة
      span.style.fontFamily = 'qcf' + (s[0] === 'h' ? 0 : s[0] === 'b' ? 1 : font);
      if (!special) {
        const [su, a] = s;
        span.dataset.v = `${su}:${a}`;
        if (mark?.s === su && mark.a === a) span.classList.add('marked');
        if (typeof isPlaying === 'function' && isPlaying(su, a)) span.classList.add('playing');
        // والأدوات ظاهرة: أول لمسة تخفيها لتظهر الصفحة كاملة
        span.onclick = e => { e.stopPropagation(); if (turning) return; if (document.body.classList.contains('bare')) showTafsir(su, a); else document.body.classList.add('bare'); };
      }
      inner.append(span);
    }
    line.append(inner); body.append(line);
  }
  sheet.append(head, body, el('div', 'mfoot', ar(p)));
  return sheet;
}
// أكبر خط يتسع له عرض الصفحة وارتفاعها معاً، فتظهر كاملة بتوزيع المطبوع
function fitSheet(sheet) {
  const body = sheet.querySelector('.mbody');
  body.style.fontSize = '40px';
  const widest = Math.max(...[...body.querySelectorAll('.mline > span')].map(s => s.offsetWidth));
  const size = Math.min(40 * (body.clientWidth - 6) / widest, body.clientHeight / (15 * 1.72 + .3));
  body.style.fontSize = `${size}px`;
  // نوزّع الأسطر على طول الشاشة
  const height = Math.min(2.25, body.clientHeight / (15 * size + .3 * size));
  for (const line of body.children) line.style.height = line.style.lineHeight = `${height}em`;
}
const sizeBook = () => { $('page').style.height = `${Math.max(440, innerHeight)}px`; };

function syncControls() {
  $('m-num').value = page; $('m-juz').value = JUZ_PAGES.findLastIndex(x => x <= page) + 1;
  $('m-prev').disabled = page === 1; $('m-next').disabled = page === 604;
  if (typeof updateChrome === 'function') updateChrome();
}
async function renderMushaf() {
  const turn = ++drawing, box = $('page');
  turning = null; sizeBook(); syncControls();
  $('m-mark').textContent = '';
  if (!box.firstChild) box.replaceChildren(el('p', 'sub', 'جارٍ تحميل الصفحة…'));
  try { await fontsFor(page); }
  catch {
    if (turn === drawing) box.replaceChildren(el('p', 'sub', 'هذه الصفحة تحتاج إلى اتصال بالإنترنت أول مرة.'));
    return;
  }
  if (turn !== drawing || $('mushaf').hidden) return;
  const sheet = buildSheet(page);
  box.replaceChildren(sheet); fitSheet(sheet); preload();
}
// نجهّز خطوط الصفحتين المجاورتين حتى يبدأ القلب فوراً
function preload() { for (const p of [page - 1, page + 1]) if (p >= 1 && p <= 604) fontsFor(p).catch(() => {}); }

/* ---------- قلب الورقة ----------
   التجليد على اليمين: للتالية ترتفع الحافة اليسرى للورقة الحالية فتنكشف التي تحتها،
   وللسابقة تعود ورقتها من جهة التجليد فتغطي الحالية. t من 0 إلى 1 */
function setTurn(t) {
  turning.t = t;
  const lift = turning.dir > 0 ? t : 1 - t;
  turning.leaf.style.transform = `rotateY(${lift * 96}deg)`;
  turning.leaf.style.setProperty('--shade', lift);
}
async function startTurn(dir) {
  const target = page + dir, current = $('page').querySelector('.sheet');
  if (turning || !current || target < 1 || target > 604) return null;
  const me = turning = { dir, target, current, t: 0 }, turn = drawing;
  try { await fontsFor(target); }
  catch { if (turning === me) turning = null; $('m-mark').textContent = 'هذه الصفحة تحتاج إلى اتصال بالإنترنت أول مرة.'; return null; }
  if (turning !== me || turn !== drawing) return null;
  me.other = buildSheet(target);
  $('page').append(me.other); fitSheet(me.other);
  me.leaf = dir > 0 ? current : me.other;
  me.under = dir > 0 ? me.other : current;
  me.leaf.classList.add('leaf'); me.under.classList.add('under');
  setTurn(0);
  return me;
}
function endTurn(me, commit) {
  if (turning !== me || me.ending) return;
  me.ending = true;
  const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.round(520 * Math.abs((commit ? 1 : 0) - me.t)) + 80;
  me.leaf.offsetWidth; // تثبيت وضع البداية قبل الحركة
  me.leaf.style.transition = `transform ${ms}ms ease-in-out`;
  setTurn(commit ? 1 : 0);
  setTimeout(() => {
    if (turning !== me) return;
    const keep = commit ? me.other : me.current;
    keep.classList.remove('leaf', 'under'); keep.removeAttribute('style');
    $('page').replaceChildren(keep);
    turning = null;
    if (commit) { page = me.target; store.set('page', page); syncControls(); $('m-mark').textContent = ''; preload(); }
  }, ms);
}
async function flip(dir) { const me = await startTurn(dir); if (me) endTurn(me, true); }
function goPage(p) {
  p = clamp(p);
  if ($('mushaf').hidden) { page = p; store.set('page', p); return; }
  if (Math.abs(p - page) === 1 && !turning) return flip(p - page);
  page = p; store.set('page', page); renderMushaf();
}
let resizing;
addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(() => { if (!$('mushaf').hidden) renderMushaf(); }, 150); });

$('m-prev').onclick = () => flip(-1);
$('m-next').onclick = () => flip(1);
$('m-num').onchange = e => goPage(Math.round(+e.target.value) || page);
$('m-juz').append(...JUZ_PAGES.map((p, i) => new Option(`الجزء ${ar(i + 1)}`, i + 1)));
$('m-juz').onchange = e => goPage(JUZ_PAGES[e.target.value - 1]);

// الورقة تتبع الإصبع: السحب إلى اليمين للتالية، وإلى اليسار للسابقة
let drag = null;
const book = $('page');
book.addEventListener('touchstart', e => {
  if (e.touches.length > 1) return release(true);
  const t = e.touches[0];
  drag = { x: t.clientX, y: t.clientY, dx: 0, speed: 0, at: e.timeStamp, turn: null };
}, { passive: true });
book.addEventListener('touchmove', e => {
  if (!drag) return;
  if (e.touches.length > 1) return release(true);
  const t = e.touches[0], dx = t.clientX - drag.x, dy = t.clientY - drag.y;
  drag.speed = (dx - drag.dx) / Math.max(1, e.timeStamp - drag.at); drag.dx = dx; drag.at = e.timeStamp;
  if (!drag.turn) {
    if (Math.abs(dx) < 12 || Math.abs(dx) < 1.4 * Math.abs(dy)) return;
    const d = drag, dir = dx > 0 ? 1 : -1;
    d.dir = dir;
    document.body.classList.add('bare');
    d.turn = startTurn(dir);
    d.turn.then(me => { d.me = me; if (me) follow(d); });
  } else follow(drag);
}, { passive: true });
const progress = d => Math.min(1, Math.max(0, d.dir * d.dx / (book.clientWidth * .85)));
function follow(d) { if (d.me && turning === d.me && !d.me.ending) setTurn(progress(d)); }
function release(cancel) {
  const d = drag; drag = null;
  if (!d?.turn) return;
  d.turn.then(me => me && endTurn(me, !cancel && (progress(d) > .35 || d.dir * d.speed > .4)));
}
book.addEventListener('touchend', () => release(false));
book.addEventListener('touchcancel', () => release(true));

$('m-all').onclick = async () => {
  const b = $('m-all'); b.disabled = true;
  try {
    for (let n = 0; n <= FONT_COUNT; n++) { await fontBytes(n); b.textContent = `جارٍ التنزيل ${ar(n)} من ${ar(FONT_COUNT)}`; }
    b.textContent = '✓ كل الصفحات محفوظة للعمل دون إنترنت';
  } catch { b.textContent = 'انقطع التنزيل. اضغط للمتابعة'; b.disabled = false; }
};

// فتح المصحف على صفحة آية معيّنة
function openPageOf(s, a) {
  const p = PAGES.findIndex(([, lines]) => lines.some(l => l.some(x => x[0] === s && x[1] === a)));
  page = p + 1; store.set('page', page); show('mushaf');
}
$('open-pages').onclick = () => show('mushaf');
$('surah-pages').onclick = () => { const m = store.get('mark', null); openPageOf(surah, m?.s === surah ? m.a : 0); };
