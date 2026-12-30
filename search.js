// البحث في المصحف وإحصاءاته (على النص الإملائي)
const normalize = s => s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/[^\u0621-\u064A]+/g, ' ').trim();

let index = null; // يُبنى عند أول بحث
function buildIndex() {
  return SIMPLE.suras.flatMap((verses, s) => verses.map((text, a) => {
    const words = text.split(/\s+/), starts = [], at = [];
    let norm = ' ';
    words.forEach((w, i) => { const n = normalize(w); if (n) { starts.push(norm.length); at.push(i); norm += n + ' '; } });
    return { s, a, words, norm, starts, at };
  }));
}

function searchQuran(query, whole) {
  const q = normalize(query), hits = [], forms = new Map();
  if (q.length < 2) return null;
  index ||= buildIndex();
  const needle = whole ? ` ${q} ` : q;
  for (const v of index) {
    let from = 0, count = 0; const marked = new Set();
    for (let p; (p = v.norm.indexOf(needle, from)) >= 0;) {
      const start = p + (whole ? 1 : 0), end = start + q.length - 1;
      const first = v.starts.findLastIndex(x => x <= start), last = v.starts.findLastIndex(x => x <= end);
      for (let i = first; i <= last; i++) marked.add(v.at[i]);
      const form = v.norm.slice(v.starts[first], v.norm.indexOf(' ', end));
      forms.set(form, (forms.get(form) || 0) + 1);
      count++; from = end + 1;
    }
    if (count) hits.push({ s: v.s, a: v.a, words: v.words, marked, count });
  }
  return { q, hits, forms };
}

function stats({ hits, forms }) {
  const bySura = new Map(); let total = 0, meccan = 0;
  for (const h of hits) {
    total += h.count; if (SIMPLE.meccan[h.s]) meccan += h.count;
    bySura.set(h.s, (bySura.get(h.s) || 0) + h.count);
  }
  return { total, ayat: hits.length, suras: bySura.size, meccan, medinan: total - meccan,
    top: [...bySura].sort((a, b) => b[1] - a[1] || a[0] - b[0]),
    forms: [...forms].sort((a, b) => b[1] - a[1]) };
}

let result = null, shownHits = 0, filter = null;
function statBox(label, value) { const d = el('div', 'stat'); d.append(el('b', '', ar(value)), el('small', '', label)); return d; }
function renderStats() {
  const s = stats(result);
  $('s-boxes').replaceChildren(statBox('مرة وردت', s.total), statBox('آية', s.ayat), statBox('سورة', s.suras),
    statBox('في المكية', s.meccan), statBox('في المدنية', s.medinan));
  $('s-details').hidden = !s.total;
  const max = s.top[0]?.[1] || 1;
  $('s-suras').replaceChildren(...s.top.map(([n, c]) => {
    const b = el('button', 'bar-row' + (filter === n ? ' on' : ''));
    const track = el('span', 'track'), fill = el('i'); fill.style.width = `${c / max * 100}%`; track.append(fill);
    b.append(el('span', 'name', MUSHAF[n][0]), track, el('b', '', ar(c)));
    b.onclick = () => { filter = filter === n ? null : n; renderStats(); renderHits(true); };
    return b;
  }));
  $('s-forms').replaceChildren(...s.forms.map(([f, c]) => el('span', 'form', `${f} (${ar(c)})`)));
}
function renderHits(reset) {
  if (reset) { shownHits = 0; $('s-hits').replaceChildren(); }
  const hits = filter === null ? result.hits : result.hits.filter(h => h.s === filter);
  for (const h of hits.slice(shownHits, shownHits + 40)) {
    const b = el('button', 'hit'), text = el('span', 'text');
    h.words.forEach((w, i) => text.append(h.marked.has(i) ? el('mark', '', w) : w, ' '));
    b.append(el('small', '', `سورة ${MUSHAF[h.s][0]} • الآية ${ar(h.a + 1)}`), text);
    b.onclick = () => { openSurah(h.s, h.a); $('verses').children[h.a].classList.add('found'); };
    $('s-hits').append(b);
  }
  shownHits = Math.min(hits.length, shownHits + 40);
  $('s-more').hidden = shownHits >= hits.length;
}
function runSearch() {
  result = searchQuran($('s-text').value, $('s-whole').checked); filter = null;
  $('s-out').hidden = !result; $('surah-list').hidden = !!result;
  $('s-msg').textContent = result ? (result.hits.length ? '' : 'لا توجد نتائج. جرّب إلغاء «الكلمة كاملة فقط».') : 'اكتب حرفين على الأقل.';
  if (result) { renderStats(); renderHits(true); }
}
$('s-form').onsubmit = e => { e.preventDefault(); $('s-text').blur(); runSearch(); };
$('s-whole').onchange = () => { if (result) runSearch(); };
$('s-more').onclick = () => renderHits(false);
$('s-clear').onclick = () => {
  result = null; $('s-text').value = ''; $('s-msg').textContent = ''; $('s-out').hidden = true; $('surah-list').hidden = false;
};
