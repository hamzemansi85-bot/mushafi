// تحسينات الهاتف: زر الرجوع، وتذكير النسخ الاحتياطي، وتنبيه التنزيل الكبير

/* ---------- زر الرجوع في الهاتف ينتقل بين أقسام التطبيق بدل الخروج منه ---------- */
// window.history صراحةً: الاسم history مستعمل في الدردشة
const showSection = show;
let goingBack = false;
show = (tab, cat = null) => {
  showSection(tab, cat);
  if (goingBack) return;
  const now = window.history.state, next = { tab, cat };
  if (!now?.tab) window.history.replaceState(next, '');
  else if (now.tab !== tab || now.cat !== cat) window.history.pushState(next, '');
};
addEventListener('popstate', e => {
  if (!e.state?.tab) return;
  for (const d of document.querySelectorAll('dialog[open]')) if (d.id !== 'ring-dlg') d.close();
  goingBack = true;
  try { show(e.state.tab, e.state.cat); } finally { goingBack = false; }
});

/* ---------- آخر نسخة احتياطية ---------- */
const MONTH = 30 * 864e5;
if (!store.get('since', 0)) store.set('since', Date.now());
const lastLine = el('p', 'sub'), remind = el('button', 'wide', '💾 مرّ أكثر من ٣٠ يوماً دون نسخة احتياطية');
$('backup-save').before(lastLine);
$('tools').prepend(remind);
remind.onclick = () => show('backup');
function backupState() {
  const last = store.get('lastBackup', 0);
  lastLine.textContent = last ? `آخر نسخة: ${new Date(last).toLocaleString('ar-EG', { dateStyle: 'long', timeStyle: 'short' })}` : 'لم تُحفظ نسخة بعد.';
  remind.hidden = Date.now() - (last || store.get('since', 0)) < MONTH;
}
const saveBackup = $('backup-save').onclick;
$('backup-save').onclick = async e => {
  store.set('lastBackup', Date.now()); // قبل الحفظ ليدخل التاريخ في الملف
  await saveBackup(e);
  backupState();
};
backupState();

/* ---------- تفسير ابن كثير كبير الحجم ---------- */
const downloadTafsir = $('t-all').onclick;
$('t-all').onclick = e => {
  if ($('t-all-src').value === 'ar-tafsir-ibn-kathir' && !confirm('تفسير ابن كثير أكبر بكثير من المختصر، ويُفضَّل تنزيله عبر Wi-Fi. متابعة؟')) return;
  return downloadTafsir(e);
};
