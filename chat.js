// الدردشة مع Gemini. المفتاح يُحفظ خارج بادئة dq. فلا يدخل النسخة الاحتياطية
const AI_MODEL = 'gemini-flash-latest'; // اسم يشير دائماً إلى أحدث نموذج Flash
const AI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${AI_MODEL}:generateContent`;
const AI_SYSTEM = 'أنت مساعد داخل تطبيق أذكار. أجب بالعربية باختصار ووضوح ودون تنسيق ماركداون. لا تُفتِ، ووجّه أسئلة الأحكام إلى أهل العلم. لا تنقل نص آية أو حديث إلا إذا كنت متأكداً منه، ونبّه المستخدم إلى التحقق منه.';
const aiKey = () => { try { return localStorage.getItem('dqai.key') || ''; } catch { return ''; } };
let history = [], busy = false, session = 0; // المحادثة في الذاكرة فقط

function bubble(who, text) {
  const b = el('div', 'msg ' + who, text); $('msgs').append(b);
  b.scrollIntoView({ block: 'end' }); return b;
}
function renderChat() {
  $('ai-setup').hidden = !!aiKey(); $('ai-chat').hidden = !aiKey();
}
$('key-form').onsubmit = e => {
  e.preventDefault();
  const k = $('ai-key').value.trim(); if (!k) return;
  try { localStorage.setItem('dqai.key', k); } catch { return alert('تعذّر حفظ المفتاح'); }
  $('ai-key').value = ''; renderChat();
};
function newChat() { session++; history = []; busy = false; $('msgs').replaceChildren(); $('ai-send').disabled = false; }
$('ai-new').onclick = newChat;
$('ai-forget').onclick = () => {
  if (!confirm('حذف المفتاح من هذا الهاتف؟')) return;
  localStorage.removeItem('dqai.key'); newChat(); renderChat();
};

function errorText(status, message) {
  if (status === 429) return 'بلغت حد الاستخدام المجاني. انتظر قليلاً أو حاول غداً.';
  if (status === 401 || status === 403 || /api key/i.test(message)) return 'المفتاح غير مقبول. اضغط «حذف المفتاح» وأدخله من جديد.';
  if (status === 404) return 'النموذج لم يعد متاحاً. عدّل AI_MODEL في chat.js.';
  if (status >= 500) return 'الخدمة مشغولة الآن. حاول بعد قليل.';
  return `تعذّر الرد (${status}): ${message}`;
}
async function ask(text) {
  if (!navigator.onLine) return bubble('err', 'لا يوجد اتصال بالإنترنت.'), false;
  const mine = session, question = { role: 'user', parts: [{ text }] };
  bubble('me', text);
  const answer = bubble('ai', '… يكتب');
  busy = true; $('ai-send').disabled = true;
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 60000);
  let ok = false;
  try {
    const res = await fetch(AI_URL, {
      method: 'POST', signal: stop.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': aiKey() },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: AI_SYSTEM }] }, contents: [...history.slice(-20), question] }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(errorText(res.status, data.error?.message || ''));
    const reply = (data.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
    if (!reply) throw new Error('لم يصل رد. جرّب صياغة أخرى.');
    if (mine !== session) return true;
    history.push(question, { role: 'model', parts: [{ text: reply }] });
    answer.textContent = reply; ok = true;
  } catch (e) {
    if (mine !== session) return true;
    answer.className = 'msg err';
    answer.textContent = e.name === 'AbortError' ? 'استغرق الرد وقتاً طويلاً. حاول مجدداً.' : e instanceof TypeError ? 'تعذّر الاتصال بالخدمة.' : e.message;
  } finally {
    clearTimeout(timer);
    if (mine === session) { busy = false; $('ai-send').disabled = false; }
  }
  answer.scrollIntoView({ block: 'nearest' });
  return ok;
}
$('ask-form').onsubmit = async e => {
  e.preventDefault();
  const box = $('ai-text'), text = box.value.trim();
  if (!text || busy) return;
  box.value = '';
  if (!await ask(text) && !box.value) box.value = text; // نعيد السؤال إن فشل
};
