// كتب الفقه والسيرة والعقيدة: تصفح وبحث. الملفات تُنزَّل عند أول استعمال وتُحفظ في الكاش
const el = (tag, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const LIB_BOOKS = {
  fiqh: ['الفقه (تفقّه في الدين)', '٠٫١'],
  salah: ['دليل الصلاة والطهارة', '٠٫٠٦'],
  seerah: ['السيرة النبوية', '٠٫٥'],
  tahawiyyah: ['العقيدة الطحاوية', '٠٫١٢'],
  names: ['أسماء الله الحسنى', '٠٫٠٥'],
};
const libData = {};
let libHits = [], libShown = 0, libRun = 0;

async function libLoad(id) {
  if (libData[id]) return libData[id];
  const urlMap = {
    fiqh: 'fiqh.json',
    salah: 'salah_guide.json',
    seerah: 'seerah.json',
    tahawiyyah: 'tahawiyyah.json',
    names: 'names_allah.json',
  };
  const url = urlMap[id] || `${id}.json`;
  const cache = await window.caches?.open('library').catch(() => null);
  let res = await cache?.match(url);
  if (!res) {
    res = await fetch(url);
    if (!res.ok) throw new Error(res.status);
    await cache?.put(url, res.clone()).catch(() => {});
  }
  return (libData[id] = await res.json());
}

function libNormalize(s) {
  const n = (typeof normalize === 'function'
    ? normalize
    : (x => String(x || '').toLowerCase().replace(/[ًٌٍَُِّْـ]/g, '')))(s || '');
  return n.replace(/[ـ]/g, '');
}

function libTextOf(blocks) {
  if (!blocks) return '';
  return blocks.map(b => {
    if (typeof b === 'string') return b;
    if (b.text) return b.text;
    if (b.x) return b.x;
    return '';
  }).join(' ');
}

async function libSearch(query) {
  const mine = ++libRun;
  const q = libNormalize(query);
  $('lib-out').replaceChildren();
  $('lib-more').hidden = true;
  $('lib-msg').textContent = 'جارٍ البحث…';
  if (q.length < 2) {
    $('lib-msg').textContent = 'اكتب حرفين على الأقل.';
    return;
  }
  let found = [];
  try {
    const id = $('lib-book').value;
    const d = await libLoad(id);
    if (id === 'fiqh' || id === 'salah') {
      for (const cat of (d.categories || [])) {
        for (const t of (cat.topics || [])) {
          const hay = libNormalize((t.question || '') + ' ' + (t.intro || '') + ' ' + libTextOf(t.blocks));
          if (hay.includes(q)) found.push({ type: 'fiqh', book: id, cat, topic: t });
        }
      }
    } else if (id === 'seerah') {
      for (const part of (d.parts || [])) {
        for (const ch of (part.chapters || [])) {
          for (const les of (ch.lessons || [])) {
            const hay = libNormalize((les.title || '') + ' ' + libTextOf(les.blocks));
            if (hay.includes(q)) found.push({ type: 'seerah', part, chapter: ch, lesson: les });
          }
        }
      }
    } else if (id === 'tahawiyyah') {
      for (const item of (Array.isArray(d) ? d : [])) {
        const hay = libNormalize((item.title || '') + ' ' + (item.text || '') + ' ' + (item.explanation || '') + ' ' + (item.category || ''));
        if (hay.includes(q)) found.push({ type: 'tahawiyyah', item });
      }
    } else if (id === 'names') {
      const list = d.namesOfAlluh || d.names || (Array.isArray(d) ? d : []);
      for (const n of list) {
        const hay = libNormalize((n.nameOfAllah || n.name || '') + ' ' + (n.meaning || '') + ' ' + (n.effect || '') + ' ' + (n.en || ''));
        if (hay.includes(q)) found.push({ type: 'names', item: n });
      }
    }
  } catch {
    if (mine === libRun) $('lib-msg').textContent = 'تعذّر تنزيل الكتاب. تحقق من الإنترنت.';
    return;
  }
  if (mine !== libRun) return;
  libList(found, found.length ? `${query}: ${ar(found.length)} نتيجة` : 'لا توجد نتائج.');
}

function libList(found, message) {
  libHits = found;
  libShown = 0;
  $('lib-msg').textContent = message;
  $('lib-out').replaceChildren();
  libPage();
}

function libRenderBlocks(blocks) {
  const frag = document.createDocumentFragment();
  for (const b of (blocks || [])) {
    if (typeof b === 'string') {
      frag.append(el('p', 'text', b));
      continue;
    }
    if (b.type === 'heading' || b.t === 'h') {
      frag.append(el('h3', '', b.text || b.x || ''));
    } else if (b.type === 'verse' || b.t === 'q') {
      const p = el('p', 'text verse-like', b.text || b.x || '');
      if (b.reference) p.append(document.createElement('br'), el('small', '', b.reference));
      frag.append(p);
    } else {
      frag.append(el('p', 'text', b.text || b.x || ''));
    }
  }
  return frag;
}

function libCard(item) {
  const card = el('article', 'hd-card');
  if (item.type === 'fiqh') {
    card.append(el('small', '', `${LIB_BOOKS[item.book][0]} • ${item.cat.title}`));
    card.append(el('b', '', item.topic.question || item.topic.title || ''));
    if (item.topic.intro) card.append(el('p', 'sub', item.topic.intro));
    const body = el('div', 'lib-body');
    body.append(libRenderBlocks(item.topic.blocks));
    card.append(body);
  } else if (item.type === 'seerah') {
    card.append(el('small', '', `السيرة • ${item.part.title} • ${item.chapter.title}`));
    card.append(el('b', '', item.lesson.title || ''));
    const body = el('div', 'lib-body');
    body.append(libRenderBlocks(item.lesson.blocks));
    card.append(body);
  } else if (item.type === 'tahawiyyah') {
    const it = item.item;
    card.append(el('small', '', `العقيدة الطحاوية${it.category ? ' • ' + it.category : ''} • رقم ${ar(it.no || '')}`));
    card.append(el('b', '', it.title || ''));
    if (it.text) card.append(el('p', 'text', it.text));
    if (it.explanation) {
      const exp = el('div', 'lib-body');
      exp.append(el('h3', '', 'الشرح'));
      exp.append(el('p', 'text', it.explanation));
      card.append(exp);
    }
  } else if (item.type === 'names') {
    const n = item.item;
    const name = n.nameOfAllah || n.name || '';
    card.append(el('small', '', 'أسماء الله الحسنى'));
    card.append(el('b', '', name + (n.en ? ` — ${n.en}` : '')));
    if (n.meaning) card.append(el('p', 'text', n.meaning));
    if (n.effect) card.append(el('p', 'sub', 'أثره في القلب: ' + n.effect));
    if (n.evidence) {
      const ev = n.evidence;
      card.append(el('small', '', `دليل: سورة ${ar(ev.surah || '')} آية ${ar(ev.ayah || '')}${ev.word ? ' («' + ev.word + '»)' : ''}`));
    }
  }
  const copy = el('button', 'link', 'نسخ');
  copy.onclick = () => {
    const text = card.innerText.replace(/\nنسخ$/, '').trim();
    navigator.clipboard?.writeText(text).then(() => { copy.textContent = '✓ نُسخ'; });
  };
  card.append(copy);
  return card;
}

function libPage() {
  const slice = libHits.slice(libShown, libShown + 15);
  libShown += slice.length;
  $('lib-out').append(...slice.map(libCard));
  $('lib-more').hidden = libShown >= libHits.length;
}

async function libIndex() {
  const id = $('lib-book').value;
  const mine = ++libRun;
  $('lib-index').replaceChildren();
  $('lib-msg').textContent = '';
  let d;
  try { d = await libLoad(id); }
  catch {
    if (mine === libRun) $('lib-msg').textContent = 'تعذّر تنزيل الكتاب. تحقق من الإنترنت.';
    return;
  }
  if (mine !== libRun) return;

  if (id === 'fiqh' || id === 'salah') {
    for (const cat of (d.categories || [])) {
      const details = el('details', 'lib-cat');
      details.append(el('summary', '', `${cat.icon || '📖'} ${cat.title}`));
      const list = el('div');
      for (const t of (cat.topics || [])) {
        const b = el('button', '', t.question || t.title || t.id);
        b.onclick = () => {
          libList([{ type: 'fiqh', book: id, cat, topic: t }], cat.title);
          $('lib-msg').scrollIntoView({ behavior: 'smooth' });
        };
        list.append(b);
      }
      details.append(list);
      $('lib-index').append(details);
    }
    $('lib-msg').textContent = d.subtitle || d.title || '';
  } else if (id === 'seerah') {
    for (const part of (d.parts || [])) {
      const details = el('details', 'lib-cat');
      details.append(el('summary', '', `${part.emoji || '📖'} ${part.title} — ${part.subtitle || ''}`));
      const list = el('div');
      for (const ch of (part.chapters || [])) {
        const chBtn = el('button', 'lib-ch', `${ch.emoji || ''} ${ch.title}`);
        chBtn.onclick = () => {
          const items = (ch.lessons || []).map(les => ({ type: 'seerah', part, chapter: ch, lesson: les }));
          libList(items, `${part.title} • ${ch.title}`);
          $('lib-msg').scrollIntoView({ behavior: 'smooth' });
        };
        list.append(chBtn);
      }
      details.append(list);
      $('lib-index').append(details);
    }
  } else if (id === 'tahawiyyah') {
    const byCat = {};
    for (const item of (Array.isArray(d) ? d : [])) {
      const c = item.category || 'عام';
      (byCat[c] ||= []).push(item);
    }
    for (const [cat, items] of Object.entries(byCat)) {
      const details = el('details', 'lib-cat');
      details.append(el('summary', '', `📖 ${cat} (${ar(items.length)})`));
      const list = el('div');
      for (const it of items) {
        const b = el('button', '', `${ar(it.no)}. ${it.title || ''}`);
        b.onclick = () => {
          libList([{ type: 'tahawiyyah', item: it }], it.title);
          $('lib-msg').scrollIntoView({ behavior: 'smooth' });
        };
        list.append(b);
      }
      details.append(list);
      $('lib-index').append(details);
    }
    $('lib-msg').textContent = 'العقيدة الطحاوية — متن الإمام أبي جعفر الطحاوي رحمه الله';
  } else if (id === 'names') {
    const list = d.namesOfAlluh || d.names || (Array.isArray(d) ? d : []);
    const grid = el('div', 'lib-names');
    list.forEach((n, i) => {
      const b = el('button', '', `${ar(i + 1)}. ${n.nameOfAllah || n.name || ''}`);
      b.onclick = () => {
        libList([{ type: 'names', item: n }], n.nameOfAllah || n.name);
        $('lib-msg').scrollIntoView({ behavior: 'smooth' });
      };
      grid.append(b);
    });
    $('lib-index').append(grid);
    $('lib-msg').textContent = 'أسماء الله الحسنى التسعة والتسعون — مع المعنى والأثر والدليل';
  }
}

function libSetBook() {
  store.set('libbook', $('lib-book').value);
  $('lib-text').value = '';
  libList([], '');
  libIndex();
}

(function initLib() {
  const sel = $('lib-book');
  if (!sel) return;
  sel.append(...Object.entries(LIB_BOOKS).map(([id, [name, size]]) => new Option(`${name} (${size} م.ب)`, id)));
  const saved = store.get('libbook', 'fiqh');
  sel.value = LIB_BOOKS[saved] ? saved : 'fiqh';
  sel.onchange = libSetBook;
  $('lib-form').onsubmit = e => { e.preventDefault(); libSearch($('lib-text').value); };
  $('lib-more').onclick = () => libPage();
})();
