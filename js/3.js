const APP_VERSION = '232';   // v232: تذكير الجرد كل شهر ونصف (45 يومًا).   // v231: الجرد: × لكل لون يحذفه من الموقع، وأحمر بدل أحمر ناري.   // v230: الجرد: حذف «رقم اللون» من الواجهة (الرابط تحت كل لون وخانة اللون الجديد)، والأرقام المحفوظة تبقى بالبيانات.   // v229: الجرد: أقسام الفلمنت ثابتة PLA و PETG و TPU بنفس ألوان الإضافة السريعة الستة عشر، وخانة لون جديد يختار قسمه.   // v228: «أزرق» يظهر «أزرق غامق» (نفس اللون #2a5cc8، والجرد والموقع يحتفظان بالمفتاح «أزرق»).   // v227: البنفسجي (#7a4cc2) رجع لقائمة الألوان، نفس لون الموقع.   // v226: «أخضر فاتح» و«أزرق فاتح».   // v225: نص اللون/التفاصيل في سطر الفاتورة حتى 160 حرفًا (مثل الموقع) عند الاستيراد والتعديل، فلا ينقطع اسم ميدالية النادي وتاريخها ومقاسها.
// v224: إضافات التعليق في الفاتورة مثل الموقع: أول إضافة مجانية وكل إضافة بعدها +2 للحبة. v223: v223: الجملة من 6 حبات للقطعة 50 غرام وفوق (كان 100 غرام)، وطلب المتجر بعربون يظهر «عربون مدفوع + المتبقي عند الاستلام» بدل مدفوع كامل. v222: الحسبة الوسطى للمفرد والجملة (السعر يشمل رسوم الدفع). v221: حاسبة التوزيعات. v220: إصلاح: الاسم يُقرأ من حقل العميل (client) في الفاتورة، وأول فتح للبرنامج بعد التحديث (جوال الدعم الفني) ينشر الأرصدة مع الأسماء الأولى تلقائيًا، بدون ما تحتاج تعدّل فاتورة. v219: نشر الاسم الأول لكل جوال في points_private.json عشان المتجر يعبّي اسم العميل من رقمه. v218: ملف 3MF جديد باسم رمز القطعة في المستودع الخاص يظهر تلقائيًا في زر التحميل (بدون بطاقة json). v217: زر «⬇️ تحميل ملف 3MF» في بطاقة طلب المتجر (يظهر فقط إذا القطعة لها ملف 3MF في المستودع الخاص)، والتحميل مباشر بدل المشاركة/الطباعة. v213: تاريخ ومكان وطريقة التسليم تتعدّل من تبويب الطلبات (لطلبات المتجر وغيرها)، والفواتير القديمة بلا بيانات تسليم ما تطلع بقيم تقديرية. v212: الفاتورة حسب نظام التجارة الإلكترونية: طريقة التسليم ومكانه وتاريخه المتوقع، رسوم التوصيل سطر مستقل، مهلة العيب والإرجاع 7 أيام، والمدينة (الدمام). v211: توكن GitHub ما يُحفظ على الجوالات: يبقى في السيرفر فقط، وكل جوال يدخل برقمه السري (نقل تلقائي أول فتح). v210: تنظيف بعد فحص الأمان (التوكن على rax3d-data فقط، شيل الكتابة القديمة على المتجر، شيل إيميل شخصي من الكود). v209: فاتورة المشتريات المفردة لصنف من الجرد تُربط بالجرد وقائمة الشراء (زر «نشر»). v208: نسخة سحابية كاملة تلقائية (الفواتير + الجرد + المشتريات + ريمدي...) واسترجاع تلقائي للجوال الفاضي
const FL_NO = 'FL-672379757';   // v202: رقم وثيقة العمل الحر (يظهر في كل الفواتير والمستندات)
// ================= RAX3D — v25: حسابين + الدعم الفني + تحديث تلقائي =================
// كل البيانات محفوظة داخل الجوال. لا Google ولا إيميل.
const DB_KEY = 'rax3d_db';
const DEF_SETTINGS = { partnerSet: 0, spool: 115, spoolW: 1000, run: 1.15, waste: 0.1, pack: 2.3, multSet: 3.5, multOne: 4.5, netOne: 58, payFee: 3.2, payFix: 1.2, printer: 5521.74, printerLife: 4000, watt: 150, kwh: 0.18, goalStart: 10000, bankName: 'مصرف الراجحي', bankHolder: '', bankIban: '', nfcLink: 'https://rax3d.com/links', nfcApp: 'https://apps.apple.com/sa/app/nfc-tools/id1252962749' };
const STR_SET = ['bankName', 'bankHolder', 'bankIban', 'nfcLink', 'nfcApp', 'nfcRem'];   // إعدادات نصية (بيانات التحويل البنكي في الفاتورة)
function ibanOk(v) { v = String(v || '').replace(/\s+/g, '').toUpperCase(); if (!/^SA\d{22}$/.test(v)) return false; const r = v.slice(4) + v.slice(0, 4); let m = 0; for (const ch of r) m = (m * (/\d/.test(ch) ? 10 : 100) + (/\d/.test(ch) ? +ch : ch.charCodeAt(0) - 55)) % 97; return m === 1; }
// v76: فواتير محفوظة قبل حقل اللون: اللون المكتوب بعد اسم القطعة (« — أسود ») ينتقل لحقل اللون، والوصف الملخّص يتحدث
function migrateColors(d) {
  const C = ['أبيض', 'أسود', 'رمادي', 'أحمر', 'برتقالي', 'أصفر', 'أخضر', 'أزرق', 'بنفسجي', 'وردي', 'ذهبي', 'بني'], re = new RegExp('^(.*?)\\s+[—–]\\s+(' + C.join('|') + ')(?:\\s*·\\s*(.*))?$');
  let n = 0;
  d.log.forEach(r => {
    let ch = false;
    (r.items || []).forEach(i => {
      if (!i || i.gift || (i.color !== undefined && i.color !== null)) return;
      const m = re.exec(String(i.desc || ''));
      if (m) { i.color = m[2]; i.desc = m[1] + (m[3] ? ' — ' + m[3] : ''); ch = true; } else i.color = '';
    });
    if (ch) { r.desc = r.items.map(i => i.desc + (i.color ? ' — ' + i.color : '') + (i.gift ? ' (هدية)' : ' (' + i.q + ')')).join(' ، '); n++; }
  });
  return n;
}
// v210: بصمة FNV-1a لنص (تُستخدم عشان ما يبقى إيميل قديم مكتوب في الكود العام)
const strH = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };
const OLD_REC_H = ['79a4ab2a', '93a31cef'];   // إيميلات الاسترجاع القديمة
function loadDb() {
  let d = null; try { d = JSON.parse(localStorage.getItem(DB_KEY) || 'null'); } catch (e) {}
  if (!d || typeof d !== 'object') d = {};
  d.settings = Object.assign({}, DEF_SETTINGS, d.settings || {});
  d.log = Array.isArray(d.log) ? d.log : []; d.catalog = Array.isArray(d.catalog) ? d.catalog : [];
  d.nextNum = Number(d.nextNum) || 1; d.pins = d.pins || null; d.fails = d.fails || { n: 0, until: 0 };
  d.role = d.role || (d.pins && (d.pins.admin || d.pins.adminH) ? 'admin' : null);   // جوال الدعم الفني أو جوال مدخل البيانات
  d.shared = d.shared || null; d.pending = Array.isArray(d.pending) ? d.pending : []; d.redeems = Array.isArray(d.redeems) ? d.redeems : [];
  if (d.recMail && OLD_REC_H.includes(strH(String(d.recMail).toLowerCase()))) d.recMail = null;   // الإيميل المعتمد الجديد (v210: الإيميلات القديمة محفوظة كبصمة بدل نصها)
  if (migrateColors(d)) { try { saveDb(d); } catch (e) {} }   // يحفظها مرة وحدة (والنسخة السحابية تلحقها)
  return d;
}
function saveDb(d) { localStorage.setItem(DB_KEY, JSON.stringify(d)); try { cloudBackupSoon(); } catch (e) {} }
const isLive = r => !!r && r.status !== 'ملغاة';   // v47: الفاتورة الملغاة تبقى برقمها بس ما تدخل في المجاميع والنقاط
// v54: النقطة تنتهي بعد 12 شهراً من تاريخ كسبها (تاريخ الفاتورة)
const ptsAlive = r => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String((r && r.date) || '')); if (!m) return true; const c = new Date(); c.setFullYear(c.getFullYear() - 1); return new Date(+m[1], +m[2] - 1, +m[3]) >= c; };
// v55: رصيد العميل = نقاط فواتيره (ما انتهت) ناقص ما استبدله. الاستبدال يخصم من الأقدم أولاً (FIFO).
const PTS_RULES = { discPts: 1000, discSar: 10, shipPts: 3000, shipSar: 25, freePts: 5000, freeMax: 250 };   // 3000 نقطة = توصيل مجاني: يُخصم رسوم التوصيل (25 ريال، نفس سعر الخصم 1000 = 10)
// v56: رصيد الاستبدال المعلّق للعميل، يُطبَّق تلقائياً على فاتورته القادمة
function pendingCredit(db, ph) {
  const rd = (db.redeems || []).filter(x => normPhone(x.phone) === ph);
  return { sar: rd.filter(x => x.kind === 'disc').reduce((a, x) => a + Math.max(0, (+x.sar || 0) - (+x.used || 0)), 0), free: rd.filter(x => x.kind === 'free' && !x.applied) };
}
function applyLoyalty(db, rec) {
  const ph = normPhone(rec.phone); if (ph.length < 9) return;
  const pc = pendingCredit(db, ph); let left = Math.min(pc.sar, rec.total); const use = left;
  if (use > 0) {
    (db.redeems || []).filter(x => x.kind === 'disc' && normPhone(x.phone) === ph).forEach(x => { const room = Math.max(0, (+x.sar || 0) - (+x.used || 0)), t = Math.min(left, room); if (t > 0) { x.used = R2((+x.used || 0) + t); (x.invs = x.invs || []).push(rec.num); left -= t; } });
    rec.disc = R2(rec.disc + use); rec.total = R2(rec.total - use); rec.profit = R2(rec.profit - use); rec.loy = use;
  }
  pc.free.forEach(x => { x.applied = true; x.inv = rec.num; rec.items.push({ desc: '🎁 قطعة مجانية من نقاط الولاء' + (x.item ? ': ' + x.item : ''), q: 1, unit: 0, line: 0, cost: 0, w: 0, h: 0, m: 0, sec: 0, type: 'واحدة', auto: false, dp: 0 }); rec.desc += ' ، 🎁 ' + (x.item || 'قطعة مجانية'); rec.qty += 1; rec.loyFree = (rec.loyFree || 0) + 1; });
}
function ptsBalanceFor(ph, db) {
  db = db || loadDb();
  const lots = (db.log || []).filter(r => isLive(r) && normPhone(r.phone) === ph).map(r => ({ date: String(r.date || ''), amt: Math.floor(+r.total || 0) })).filter(l => l.amt > 0).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  let red = (db.redeems || []).filter(x => normPhone(x.phone) === ph).reduce((a, x) => a + (+x.pts || 0), 0), bal = 0;
  for (const l of lots) { let a = l.amt; const t = Math.min(a, red); a -= t; red -= t; if (a > 0 && ptsAlive({ date: l.date })) bal += a; }
  return bal;
}
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
const todayStr = () => { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); };
const R2 = v => Math.round(Number(v || 0) * 100) / 100;
const rk = r => (r.by || 'admin') + ':' + r.num;   // مفتاح الفاتورة (مين أنشأها + رقمها)
// أسماء القطع القديمة ← الجديدة (الموقع صار بأسماء وصفية 12-08): الفواتير والقطع المحفوظة بالاسم القديم تبقى تطابق الجديد (السعر المقترح وكلفة طلبات المتجر).
const NAME_ALIAS = (() => {
  const P = { 'قاطعة كوكيز هارلي': 'قاطعة كوكيز مجنّحة', 'ساعة هارلي ديفيدسون الجدارية': 'ساعة جدارية لعشاق الدراجات', 'صينية هارلي لحفظ الأغراض': 'صينية مجنّحة لحفظ الأغراض', 'مجسم هارلي المتحرك': 'مجسم الدراجين المتحرك', 'لوحة ميكي وميني الجدارية': 'لوحة الفأرين الجدارية', 'لوحة سنوبي تشيل': 'لوحة تشيل الجدارية', 'كوب أقلام أفنجرز': 'كوب أقلام الأبطال', 'كأس بطولة FNCS': 'كأس البطولة', 'خاتم الفانوس الأخضر': 'خاتم الفانوس', 'سبينر البات مان': 'سبينر الخفاش', 'سبينر الباتارنج': 'سبينر الخفاش', 'كوب ويلسون تيكي': 'كوب تيكي بالوجه', 'حامل البرينجلز مع صينية': 'حامل العلب الأسطوانية مع صينية' };
  const D = 'نيقوشيتر لأومني دريبر xBloom', M = {};
  Object.keys(P).forEach(k => { M[k.toLowerCase()] = P[k].toLowerCase(); });
  ['', ' (تصميم 1)', ' (تصميم 2)'].forEach(s => { ['أومني دريبر (نيقوشيتر) xBloom Studio', 'أومني دريبر 2 (نيقوشيتر) xBloom Studio'].forEach(o => { M[(o + s).toLowerCase()] = (D + s).toLowerCase(); }); });
  return M;
})();
const normN = t => { const s = String(t || '').trim().replace(/\s+/g, ' ').toLowerCase(); return NAME_ALIAS[s] || s; };
function upsertCat(list, c) { const k = list.findIndex(x => normN(x.desc) === normN(c.desc)); if (k >= 0) list[k] = c; else list.push(c); }
async function hashPin(p) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('rax3d:' + p));
  return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
}
// ===== v47: أدوات تشفير (WebCrypto): PBKDF2 + AES-GCM =====
const hex = u => Array.from(new Uint8Array(u)).map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = h => new Uint8Array((String(h).match(/../g) || []).map(x => parseInt(x, 16)));
function bytesB64u(u) { u = new Uint8Array(u); let o = ''; for (let i = 0; i < u.length; i += 0x8000) o += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(o).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function b64uBytes(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
async function pbkdf2(pass, salt, iter, bits) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pass)), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: typeof salt === 'string' ? new TextEncoder().encode(salt) : salt, iterations: iter }, k, bits || 256));
}
// رمز الدعم الفني: ينحفظ هاش PBKDF2 مع ملح عشوائي فقط (مو نص صريح)
const PIN_ITER = 200000;
async function pinHashNew(p) { const s = crypto.getRandomValues(new Uint8Array(16)); return 'p2$' + PIN_ITER + '$' + hex(s) + '$' + hex(await pbkdf2(p, s, PIN_ITER)); }
async function pinCheck(p, stored) { const a = String(stored || '').split('$'); if (a[0] !== 'p2' || !a[3]) return false; return hex(await pbkdf2(p, unhex(a[2]), +a[1])) === a[3]; }
// رمز مدخل البيانات: نفس تشفير الأدمن (PBKDF2 + ملح). القديم (SHA-256 بلا ملح) يظل يعمل ويترقّى عند أول دخول ناجح
async function partnerOk(p, stored) { stored = String(stored || ''); if (!p || !stored) return false; if (stored.indexOf('p2$') === 0) return pinCheck(p, stored); return (await hashPin(p)) === stored; }
let PIN_MEMO = null;   // آخر رمز صحيح بهذي الجلسة (بالذاكرة فقط) عشان ما نعيد الحساب الثقيل مع كل عملية
async function adminPinOk(db, p) {
  const P = db.pins || {}; if (!p) return false;
  if (P.adminH) { if (PIN_MEMO && PIN_MEMO.h === P.adminH && PIN_MEMO.p === p) return true; const ok = await pinCheck(p, P.adminH); if (ok) PIN_MEMO = { h: P.adminH, p: p }; return ok; }
  return p === P.admin;   // نسخة قديمة قبل الترحيل
}
async function migratePins() {   // ترحيل الرموز المحفوظة نص صريح ← هاش (مرة وحدة عند أول فتح)
  const P = Object.assign({}, loadDb().pins || {}); let ch = false;
  if (P.admin) { P.adminH = await pinHashNew(P.admin); ch = true; }
  if (P.partner) { P.partnerSH = await pinHashNew(P.partner); ch = true; }
  if (!ch) return false;
  const d2 = loadDb(); d2.pins = Object.assign({}, d2.pins || {}, { adminH: P.adminH || (d2.pins || {}).adminH, partnerSH: P.partnerSH || (d2.pins || {}).partnerSH });
  if (!d2.pins.partnerSH) delete d2.pins.partnerSH; if (!d2.pins.adminH) delete d2.pins.adminH;
  delete d2.pins.admin; delete d2.pins.partner; saveDb(d2); return true;
}
// رابط الربط/الاستعادة: التوكن مشفّر AES-GCM بمفتاح PBKDF2 من «رمز الرابط» اللي يقوله الدعم الفني بالصوت أو برسالة منفصلة
const JOIN_ITER = 250000;
async function joinKey(pass, salt, use) { return crypto.subtle.importKey('raw', await pbkdf2(String(pass).trim(), salt, JOIN_ITER), 'AES-GCM', false, [use]); }
async function sealJoin(obj, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, await joinKey(pass, salt, 'encrypt'), new TextEncoder().encode(JSON.stringify(obj)));
  return 'RXJ2-' + bytesB64u(salt) + '.' + bytesB64u(iv) + '.' + bytesB64u(ct);
}
async function openJoin(code, pass) {
  let c = String(code || '').trim(); try { c = decodeURIComponent(c); } catch (e) {}
  if (/^RAX3D-/.test(c)) throw new Error('الرابط قديم، اطلب رابط جديد');
  const m = c.match(/^RXJ2-([\w-]+)\.([\w-]+)\.([\w-]+)$/);
  if (!m) throw new Error('رمز الربط غير صحيح — افتح الرابط من رسالة الدعم الفني مرة ثانية');
  if (!String(pass || '').trim()) throw new Error('اكتب «رمز الرابط» اللي قاله لك الدعم الفني');
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64uBytes(m[2]) }, await joinKey(pass, b64uBytes(m[1]), 'decrypt'), b64uBytes(m[3]));
    const j = JSON.parse(new TextDecoder().decode(pt)); if (j && j.r && (j.t || j.k)) return j;   // v211: k = تذكرة السيرفر (بدون توكن)
  } catch (e) {}
  throw new Error('رمز الرابط غلط — تأكد منه من الدعم الفني');
}
function askLinkPass() {
  const v = prompt('اختر «رمز الرابط» (6 خانات أو أكثر، أرقام أو حروف).\nقوله لمدخل البيانات بالصوت أو برسالة منفصلة — لا ترسله مع الرابط:');
  if (v === null) return null; const t = String(v).trim();
  if (t.length < 6) { alert('رمز الرابط لازم يكون 6 خانات أو أكثر'); return null; }
  return t;
}
// سعر الجملة = سعر المجموعة: من 12 حبة لو القطعة أقل من 50 غرام، ومن 6 حبات لو 50 غرام أو أكثر (v223، قرار المالك 12-29: كان 100 غرام، نفس قاعدة المتجر WQ)
const bulkQ = w => (+w || 0) >= 50 ? 6 : 12;
const isBulk = it => it.type === 'مجموعة' || (+it.q || 1) >= bulkQ(it.w);
// عربون الجملة: طلب جملة (أي قطعة بسعر الجملة/المجموعة) ← 25% من قيمة الطلب تنحسب تلقائيًا (تقريب لأعلى ريال). فواتير المتجر الأونلاين مدفوعة أصلًا فما لها عربون
// ألوان المتجر (نفس قائمة الموقع). اللون يطلع في الفاتورة بجانب اسم القطعة
const SHOP_COLORS = [['كما بالصورة', ''], ['أبيض', '#f3f1ec'], ['أسود', '#242424'], ['رمادي', '#8f969a'], ['أحمر', '#cc2f2f'], ['برتقالي', '#ee7a1f'], ['أصفر', '#f2c22c'], ['أخضر', '#2f9a57'], ['أزرق', '#2a5cc8'], ['بنفسجي', '#7a4cc2'], ['وردي', '#ee6f9e'], ['ذهبي', '#c79a32'], ['بني', '#6e4a2e']];
// ألوان الجرد الجديدة (Blue Sky، Dark green، Beige...) تظهر مع الأساسية الاثنتي عشرة: من سجل الجرد المحلي المزامَن
const COL_REN = { 'أخضر': 'أخضر فاتح', 'أزرق سماوي': 'أزرق فاتح', 'أزرق': 'أزرق غامق' }, colLbl = n => COL_REN[n] || n;   // v226: الاسم الظاهر (الجرد والموقع يحتفظان بالمفتاح القديم)
function allColors() {
  const out = SHOP_COLORS.map(c => [colLbl(c[0]), c[1]]), have = new Set(out.map(c => CN(c[0])));
  try {
    const d = JSON.parse(localStorage.getItem('rax3d_stock') || 'null'); if (!d) return out;
    const add = (n, h) => { n = colLbl(String(n || '').trim()); if (n && !have.has(CN(n))) { have.add(CN(n)); out.push([n, h || '#8a8a8a']); } };
    (d.sc || []).forEach(x => x && add(x.ar, x.h));
    (d.rows || []).forEach(r => { if (!r || !r.c) return; const ty = (d.types || []).find(t => t.name === r.t); if (ty && ty.acc) return; const k = STK_BYN[CN(r.c)] || (typeof stkSiteKey === 'function' ? stkSiteKey(r.c) : ''); if (k && !String(k).startsWith('x:')) return; add(typeof stkArName === 'function' ? stkArName(r.c) : r.c, typeof stkHexR === 'function' ? stkHexR(r) : ''); });
  } catch (e) {}
  return out;
}
const colorChips = sel => '<div class="cchips" role="group" aria-label="اللون">' + SHOP_COLORS.map(([k, h]) => [colLbl(k), h]).map(([n, h]) => `<button type="button" class="cchip${sel === n ? ' on' : ''}" data-color="${n}" aria-pressed="${sel === n}"><i style="${h ? 'background:' + h : ''}"></i>${n}</button>`).join('') + '</div>';
const EN_COL = { white: 'أبيض', black: 'أسود', grey: 'رمادي', gray: 'رمادي', red: 'أحمر', orange: 'برتقالي', yellow: 'أصفر', green: 'أخضر', blue: 'أزرق', purple: 'بنفسجي', pink: 'وردي', gold: 'ذهبي', brown: 'بني' };
const colSet = v => String(v || '').split('،').map(x => x.trim()).filter(Boolean);
const colorBtn = sel => `<button type="button" class="cpick" data-cpick="1">🎨 ${sel ? '<b>' + String(sel).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) + '</b>' : 'اختر اللون (اختياري)'} <span>▾</span></button>`;
const withColor = i => i.desc + (i.an ? ' + ' + i.an : '') + (i.color ? ' — ' + i.color : '');
// إضافات جاهزة (أسعار الموقع: الزهور في المزهريات، الحروف في الدريبر، وإضافات التوزيعات). الضغط يضيف سعرها لـ«القطع الإضافية للحبة» ويكتب اسمها بجانب القطعة في الفاتورة
const ADDONS = [['زهور طبيعية', 50], ['زهور اصطناعية', 30], ['كتابة حروف', 10]];
// v224: إضافات التعليق (لاصق 3M، ميدالية، مغناطيس، تعليقتان) مثل الموقع (DIST_ADD تحت): أول إضافة يختارها العميل مجانية، وكل إضافة بعدها +DIST_EXTRA للحبة.
// تنحفظ في it.ha (معرّفات بترتيب الاختيار) ولا تدخل «القطع الإضافية للحبة»: السعر يزيد بقدر الإضافات المدفوعة فقط، والكلفة تزيد بكلفة كل الإضافات (DIST_ADD[3]).
// أسعار الأزرار القديمة قبل v224 (كانت تنضاف لـacc): لإزالتها صح من فاتورة قديمة عند تعديلها
const HANG_OLD = { 'ميدالية': 3, 'مغناطيس': 5.5, 'تعليقة يد 20 سم': 4, 'تعليقة سيارة 40 سم': 6 };
const anList = it => String(it.an || '').split(' + ').map(x => x.trim()).filter(Boolean);
const haList = it => String((it && it.ha) || '').split(',').filter(k => DIST_ADD.some(x => x[0] === k));
function hangOf(it) { const ids = haList(it); return { n: ids.length, sell: Math.max(0, ids.length - 1) * DIST_EXTRA, cost: ids.reduce((s, k) => s + DIST_ADD.find(x => x[0] === k)[3], 0) }; }
const addonChips = it => {
  const on = anList(it), ha = haList(it);
  return '<div class="cchips" role="group" aria-label="الإضافات">' + ADDONS.map(([n, p]) => `<button type="button" class="cchip${on.includes(n) ? ' on' : ''}" data-addon="${n}" aria-pressed="${on.includes(n)}">${n} (+${p})</button>`).join('')
    + DIST_ADD.map(x => { const sel = ha.includes(x[0]) || (on.includes(x[1]) && HANG_OLD[x[1]] !== undefined), free = ha.length ? ha[0] === x[0] : !sel; return `<button type="button" class="cchip${sel ? ' on' : ''}" data-addon="${x[1]}" aria-pressed="${sel}">${x[1]} (${free ? 'مجاني' : '+' + DIST_EXTRA})</button>`; }).join('') + '</div>';
};
function toggleAddon(it, name) {
  const on = anList(it), k = on.indexOf(name), cur = Math.max(0, +it.acc || 0), h = DIST_ADD.find(x => x[1] === name);
  if (h) {
    const ha = haList(it), j = ha.indexOf(h[0]);
    if (j >= 0) { ha.splice(j, 1); if (k >= 0) on.splice(k, 1); }
    else if (k >= 0 && HANG_OLD[name] !== undefined) { on.splice(k, 1); it.acc = Math.max(0, Math.round((cur - HANG_OLD[name]) * 100) / 100); }   // إضافة قديمة (قبل v224) كان سعرها داخل acc
    else { ha.push(h[0]); if (k < 0) on.push(name); }
    it.ha = ha.join(','); if (!it.ha) delete it.ha;
  } else {
    const a = ADDONS.find(x => x[0] === name); if (!a) return;
    if (k >= 0) { on.splice(k, 1); it.acc = Math.max(0, Math.round((cur - a[1]) * 100) / 100); } else { on.push(name); it.acc = Math.round((cur + a[1]) * 100) / 100; }
  }
  it.an = on.join(' + '); if (!(+it.acc > 0)) it.acc = '';
}
const PAYS = ['bank', 'cod', 'cash', 'online', 'paid'];
// v223: طلب جملة من المتجر لقطعة 50 غرام وفوق: العميل يدفع عربون أونلاين (25% أو أكثر) والباقي عند الاستلام. الـ worker يكتب dep (النسبة) و depPaid (المدفوع) في الفاتورة.
// المتبقي يُحسب من إجمالي الفاتورة الحالي (بعد أي تعديل) ناقص العربون. تأكيد يدوي «مدفوعة» أو تغيير طريقة الدفع يلغي عرض العربون.
const onlineDep = r => { if (!r || !r.online || r.cod || !(+r.dep > 0) || !(+r.depPaid > 0) || (r.pay && r.pay !== 'online')) return null; const paid = R2(+r.depPaid); return { pct: +r.dep, paid, rest: Math.max(0, R2((+r.total || 0) + Math.max(0, +r.ship || 0) - paid)) }; };
// طريقة الدفع على الفاتورة: المحددة يدويًا، وإلا من نوع الطلب (طلب المتجر: دفع عند الاستلام أو إلكتروني)
function payInfo(r) {
  const k = r.pay || (r.cod ? 'cod' : r.online ? 'online' : ''); if (!k) return null; const total = Math.round(((+r.total || 0) + Math.max(0, +r.ship || 0)) * 100) / 100;
  const dp = k === 'online' && onlineDep(r); if (dp) return { t: 'طريقة الدفع: دفع إلكتروني ✓ عربون ' + dp.pct + '% مدفوع: ' + dp.paid + ' ر.س', s: 'المتبقي المطلوب دفعه عند الاستلام: ' + dp.rest + ' ر.س' };
  return { bank: { t: 'طريقة الدفع: تحويل بنكي', s: 'بعد التحويل أرسل صورة الإيصال لتأكيد الطلب' }, cod: { t: 'طريقة الدفع: الدفع عند الاستلام', s: 'المطلوب دفعه عند الاستلام: ' + total + ' ر.س' },
           cash: { t: 'طريقة الدفع: نقدًا ✓ مدفوعة', s: '' }, online: { t: 'طريقة الدفع: دفع إلكتروني ✓ مدفوعة', s: '' }, paid: { t: 'طريقة الدفع: ✓ مدفوعة', s: '' } }[k];
}
// v212: بيانات التسليم في الفاتورة (نظام التجارة الإلكترونية: تاريخ التسليم ومكانه، ورسوم التوصيل مستقلة)
const DLV_CITY = 'الدمام';
function dlvOf(d) {   // من نموذج الفاتورة
  const mode = d.mode === 'delivery' ? 'delivery' : 'pickup', fee = mode === 'delivery' ? Math.max(0, Math.round((+d.ship || 0) * 100) / 100) : 0;
  const o = { mode, place: String(d.place || '').trim().slice(0, 120) || (mode === 'pickup' ? 'استلام مباشر، ' + DLV_CITY : '') };
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(d.dlvDate || ''))) o.dlvDate = d.dlvDate;
  if (fee > 0) o.ship = fee;
  if (!o.place) delete o.place;
  return o;
}
function dlvInfo(r) {   // v213: بيانات التسليم من الفاتورة نفسها فقط، بلا قيم تقديرية. الناقص يبقى فاضيًا ويتعدّل من تبويب «الطلبات»
  const mode = r.mode || (r.online ? (r.cod ? 'pickup' : Number(r.ship) > 0 ? 'delivery' : '') : '');
  const place = String(r.place || (r.pickupAt === 'ريمدي' ? 'فرع ريمدي، ' + DLV_CITY : r.online && mode === 'pickup' ? 'استلام مباشر، ' + DLV_CITY : '')).trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(r.dlvDate || '')) ? r.dlvDate : '';
  const label = mode === 'delivery' ? 'توصيل' : mode === 'pickup' ? (r.pickupAt === 'ريمدي (جزئي)' ? 'استلام (قطع ريمدي من فرعه) + ' + (r.mode === 'delivery' ? 'توصيل' : 'استلام') : 'استلام') : '';
  return { mode, label, place, date };
}
const DEP_PCT = 25;
const depositFor = (items, total) => { const its = (items || []).filter(i => i && !i.gift && +i.q > 0); return its.some(isBulk) && total > 0 ? Math.ceil(total * DEP_PCT / 100 - 1e-9) : 0; };
const invDeposit = r => (!r || r.online || !isLive(r)) ? 0 : depositFor(r.items, +r.total || 0);
function goalFor(sales, start) { let g = start || 10000; while (sales >= g) g *= 2; return g; }

// تسعير التوزيعات (50 حبة فأكثر لقطعة واحدة): تسعير خاص غير الجملة العادية. يستعمله تبويب «التوزيعات» وأسطر الفاتورة بنفس الصيغة.
// الشرائح: [أقل كمية، هامش الربح الصافي المستهدف %]. الكلفة من إعدادات البرنامج (خامة + هدر + ماكينة) + بدل فشل + تغليف جملة.
// إضافات التوزيعات (قرار المالك 12-21): [المعرّف، الاسم، (غير مستخدم)، كلفة الحبة]. الإضافة الأولى مجانية والعميل يختار أي واحدة، وكل إضافة بعدها +DIST_EXTRA للحبة. كلفة الميدالية 1 والمغناطيس 3 والتعليقتان 2 و3 (من المالك). نفس القاعدة في المتجر (app.js)
const DIST_ADD = [['m3', 'لاصق 3M', 0, 0], ['key', 'ميدالية', 0, 1], ['mag', 'مغناطيس', 0, 3], ['hand', 'تعليقة يد 20 سم', 0, 2], ['car', 'تعليقة سيارة 40 سم', 0, 3]], DIST_EXTRA = 2;
const DIST_TIERS = [[50], [100], [500], [1000]], DIST_FAIL = 5, DIST_PACK = 0.5, DIST_ADDREF = 1, DIST_MINP = 0.5;   // 12-21: لا هوامش شرائح؛ السعر النهائي = أقل سعر: يترك ربحًا صافيًا DIST_MINP للحبة بعد الرسوم وبعد كلفة إضافة افتراضية DIST_ADDREF
function distUnit(cfg, w, hrs, q, acc, fail, pack) {
  fail = fail == null ? DIST_FAIL : fail; pack = pack == null ? DIST_PACK : pack;
  if (!DIST_TIERS.some(x => q >= x[0])) return null;
  const mat = w * cfg.spool / cfg.spoolW * (1 + cfg.waste), mach = hrs * cfg.run, cost = (mat + mach) * (1 + fail / 100) + pack + (acc || 0);
  const fee = (cfg.payFee || 0) / 100, fix = cfg.payFix || 0;
  const raw = R2(Math.ceil(((cost + DIST_ADDREF + DIST_MINP + fix / q) / (1 - fee)) / 0.05 - 1e-9) * 0.05);   // أقل سعر نهائي بلا تفاوض
  return { m: null, mat, mach, cost, price: raw, floored: false, raw };
}
// v120: ربط السعر المقترح بأسعار الموقع (rax3d.com): المصدر الوحيد = جدول PRICE في صفحة المتجر + أسماء القطع من catalog.json. نسخة محلية تتجدد كل ساعة؛ بدونها تبقى الحاسبة بصيغة الوزن كما هي.
const SITEP_KEY = 'rax3d_sitep';
let SITEP = null; try { SITEP = JSON.parse(localStorage.getItem(SITEP_KEY) || 'null'); } catch (e) {}
function siteLine(it) {
  if (!SITEP || !SITEP.p || it.type === 'مجموعة') return null;
  let id = it.pid && SITEP.p[it.pid] ? it.pid : '';
  if (!id) { const nm0 = String(it.desc || '').split(' — ')[0].replace(/^طلب خاص:\s*/, '').trim().replace(/\s+/g, ' ').toLowerCase(), nm = NAME_ALIAS[nm0] || nm0; id = (SITEP.n || {})[nm] || ''; }
  const p = id && SITEP.p[id]; return p && p[0] > 0 ? p : null;
}
async function loadSitePrices(force) {
  try {
    if (!force && SITEP && Date.now() - (SITEP.t || 0) < 3600e3) return;
    const [h, c] = await Promise.all([fetch('https://rax3d.com/', { cache: 'no-store' }).then(r => r.text()), fetch('https://rax3d.com/catalog.json', { cache: 'no-store' }).then(r => r.json())]);
    const m = h.match(/const PRICE=(\{[^;]*?\});/); if (!m) return; const P = JSON.parse(m[1]); if (!P || !Object.keys(P).length) return;
    const n = {}; Object.entries((c && c.items) || {}).forEach(([id, x]) => { if (x.n) n[String(x.n).trim().replace(/\s+/g, ' ').toLowerCase()] = id; if (x.en) n[String(x.en).trim().toLowerCase()] = id; });
    SITEP = { t: Date.now(), p: P, n }; localStorage.setItem(SITEP_KEY, JSON.stringify(SITEP));
  } catch (e) {}
}
setTimeout(loadSitePrices, 1500);
// 12-21: أُلغي عرض البطة الكول (2.50)؛ الأسعار النهائية هي أقل سعر في الموقع.
function distOffer(it, q, dh) { return dh; }
// v222: الحسبة «الوسطى» (قرار المالك 12-24): المفرد = تقريب((الكلفة + الرسوم الثابتة) ÷ (1 − نسبة الرسوم − صافي الربح المستهدف)) فيشمل رسوم الدفع، والجملة = سقف(المفرد × 7 ÷ 9). نفس جدول مراجعة أسعار الموقع. التوزيعات لا تتغير.
const MID_WS = 7 / 9;
function roundEven(x) { const f = Math.floor(x), d = x - f; return Math.abs(d - 0.5) < 1e-9 ? (f % 2 === 0 ? f : f + 1) : Math.round(x); }
function midPrice(S, base, bulk) {
  const fee = (+S.payFee || 0) / 100, fix = +S.payFix || 0, net = (S.netOne > 0 ? +S.netOne : 58) / 100;
  const one = roundEven(R2((base + fix) / Math.max(0.05, 1 - fee - net)));
  return bulk ? Math.ceil(R2(one * MID_WS) - 1e-9) : one;
}
function calcLocal(S, it) {
  const w = +it.w || 0, q = +it.q || 1, acc = Math.max(0, +it.acc || 0);   // acc: قطع إضافية للحبة (طقم LED، ميكانيزم ساعة...) تنضاف بسعرها بدون مضاعف
  const dh = distOffer(it, q, w > 0 && it.type !== 'مجموعة' && q >= DIST_TIERS[0][0] ? distUnit(S, w, (+it.h || 0) + (+it.m || 0) / 60 + (+it.sec || 0) / 3600, q, acc) : null);   // 50 حبة فأكثر ← صيغة التوزيعات
  const hg = hangOf(it);   // v224: إضافات التعليق: الأولى مجانية والباقي +DIST_EXTRA، وكلفتها كلها على الكلفة
  const base = w * S.spool / S.spoolW * (1 + S.waste) + ((+it.h || 0) + (+it.m || 0) / 60 + (+it.sec || 0) / 3600) * S.run + S.pack, cost = (dh ? dh.cost : base + acc) + hg.cost;
  const sl = dh ? null : siteLine(it);   // v120: سعر الموقع (مفرد، أو جملة عند بلوغ الكمية)
  const sugg = R2((dh ? dh.price : sl ? Math.ceil(R2((isBulk(it) && sl[1] > 0 ? sl[1] : sl[0]) + acc) - 1e-9) : midPrice(S, base, isBulk(it)) + acc) + hg.sell);   // v222: الحسبة «الوسطى»
  const pr = +it.price || 0, dm = Math.min(100, Math.max(0, +it.disc || 0));
  if (pr > 0 && pr < sugg && (!(dm > 0) || it.discAuto)) {   // v107: سعر مخصص أقل من المقترح ← الخصم يُحسب تلقائياً: الوحدة بالمقترح + خصم % يوصّل الإجمالي لسعرك بالضبط
    const dp = Math.round((sugg - pr) / sugg * 1e6) / 1e4, disc = R2((sugg - pr) * q), total = R2(pr * q);
    return { cost, sugg, unit: sugg, q, disc, dp, line: R2(sugg * q), total, profit: R2(total - cost * q) };
  }
  const unit = pr > 0 ? pr : sugg;
  const disc = R2(unit * q * dm / 100);
  return { cost, sugg, unit, q, disc, dp: dm, line: R2(unit * q), total: R2(unit * q - disc), profit: R2(unit * q - disc - cost * q) };
}
// استرداد سعر الطابعة: صافي ربح الفواتير مقابل سعرها، وساعات الطباعة المسجلة مقابل عمرها المفترض
function printerStats(db) {
  const S = db.settings, price = Math.max(0, +S.printer || 0); if (!(price > 0)) return null;
  const life = +S.printerLife > 0 ? +S.printerLife : DEF_SETTINGS.printerLife, live = db.log.filter(isLive);
  const hrs = i => (+i.h || 0) + (+i.m || 0) / 60 + (+i.sec || 0) / 3600;
  let hours = 0, noTime = 0;
  live.forEach(r => { const its = (r.items || []).filter(i => i && !i.gift); let miss = !its.length; its.forEach(i => { const t = hrs(i); if (t > 0) hours += t * (+i.q || 1); else miss = true; }); if (miss) noTime++; });
  return { price: price, life: life, profit: R2(live.reduce((a, r) => a + (Number(r.profit) || 0), 0)), hours: R2(hours), noTime: noTime, count: live.length };
}
// فاتورة جاية من المتجر (دفع إلكتروني): نحسب التكلفة من القطع المحفوظة عندك لو عندك وزنها ووقتها، وإلا من الوزن فقط
function fillOnlineCost(db, rec) {
  const S = db.settings; let cost = 0, est = false;
  (rec.items || []).forEach(it => {
    const k = (db.catalog || []).find(c => normN(c.desc) === normN(it.desc));
    const src = k && +k.w > 0 ? k : (+it.w > 0 ? it : null);
    if (!src) { est = true; return; }
    if (!k) est = true;
    const c = calcLocal(S, { w: +src.w || 0, h: +src.h || 0, m: +src.m || 0, sec: +src.sec || 0, acc: k ? +k.acc || 0 : 0, q: 1 });
    it.cost = R2(c.cost); it.w = +src.w || 0; it.h = +src.h || 0; it.m = +src.m || 0; it.sec = +src.sec || 0;
    cost += c.cost * (+it.q || 1);
  });
  rec.profit = R2((Number(rec.total) || 0) - cost); if (est) rec.costEst = true;
}
// ================= الترقيم المشترك (مستودع خاص في GitHub) =================
const SYNC_KEY = 'rax3d_sync';   // منفصل عن البيانات عشان ما يدخل في النسخة الاحتياطية
function getSync() { try { const v = JSON.parse(localStorage.getItem(SYNC_KEY) || 'null'); return v && v.repo && (v.sess || v.token) ? v : null; } catch (e) { return null; } }
function setSync(v) { if (v) localStorage.setItem(SYNC_KEY, JSON.stringify(v)); else localStorage.removeItem(SYNC_KEY); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
function b64e(str) { const b = new TextEncoder().encode(str); let o = ''; for (let i = 0; i < b.length; i += 0x8000) o += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(o); }
function b64d(str) { const bin = atob(String(str).replace(/\s/g, '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); }
// v47/v210: التوكن يُستخدم على المستودع الخاص (rax3dsa/rax3d-data) فقط. أي مستودع *.github.io أو rax3d-shop (الموقع العام) مرفوض بلا استثناء.
const PUBLIC_REPO_RE = /(\.github\.io|\/rax3d-shop)$/i;
function gh(sync, method, body, path, raw) {
  if (PUBLIC_REPO_RE.test(String(sync.repo))) return Promise.reject(new Error('ممنوع: رمز GitHub يُستخدم على المستودع الخاص فقط'));
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), raw ? 180000 : 12000);
  // v211: الجوال المربوط بالسيرفر ما عنده توكن: يقرأ ويكتب عبر بوابة السيرفر بجلسة الرقم السري (نفس ردود GitHub بالضبط)
  if (sync.sess) {
    const go = s => fetch(GW_API + '/app/gh?m=' + method + '&p=' + encodeURIComponent(path || 'counter.json') + (raw ? '&raw=1' : ''), {
      method: 'POST', cache: 'no-store', signal: ctrl.signal, headers: { 'Content-Type': 'application/json', 'X-Rax-S': s }, body: body ? JSON.stringify(body) : undefined });
    return go(sync.sess)
      .then(async r => { if (r.status !== 401) return r; const ns = await gwRelogin(); if (!ns) return r; sync.sess = ns; return go(ns); })
      .catch(e => { if (e && e.name === 'AbortError') throw new Error('الاتصال بطيء، جرّب مرة ثانية'); throw new Error('ما فيه اتصال بالإنترنت — هذي الخاصية تحتاج إنترنت'); })
      .finally(() => clearTimeout(t));
  }
  return fetch('https://api.github.com/repos/' + sync.repo + '/contents/' + (path || 'counter.json'), {
    method, cache: 'no-store', signal: ctrl.signal,
    headers: { Authorization: 'Bearer ' + sync.token, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    body: body ? JSON.stringify(body) : undefined
  }).catch(() => { throw new Error('ما فيه اتصال بالإنترنت — هذي الخاصية تحتاج إنترنت'); })
    .finally(() => clearTimeout(t));
}
// ---- v211: بوابة السيرفر (rax3d-pay). التوكن الوحيد في السيرفر؛ الجوال يحفظ «جلسة» موقّعة تخص بيانات البرنامج فقط ----
const GW_API = 'https://rax3d-pay.rax3d.workers.dev';
let GW_PIN = '', GW_TRY = '', GW_ROLE = '', GW_DONE = '', GW_RL = null;
async function gwPost(path, body, sess) {
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(GW_API + path, { method: 'POST', cache: 'no-store', signal: ctrl.signal, headers: Object.assign({ 'Content-Type': 'application/json' }, sess ? { 'X-Rax-S': sess } : {}), body: JSON.stringify(body || {}) });
    let j = null; try { j = await r.json(); } catch (e) {}
    return { status: r.status, j: j || {} };
  } catch (e) { return { status: 0, j: {} }; } finally { clearTimeout(t); }
}
function gwStore(sess) { const cur = JSON.parse(localStorage.getItem(SYNC_KEY) || 'null') || {}; setSync({ repo: cur.repo || 'rax3dsa/rax3d-data', sess: sess, at: Date.now() }); }   // التوكن القديم ينمسح هنا من الجوال
// بعد رقم سري صحيح (مرة بكل فتح): ينقل الجوال من التوكن للسيرفر، أو يجدد الجلسة، أو يزامن رقم سري تغيّر بالبرنامج
async function gwEnsure(role, pin) {
  let cur = null; try { cur = JSON.parse(localStorage.getItem(SYNC_KEY) || 'null'); } catch (e) {}
  if (!cur || !cur.repo || PUBLIC_REPO_RE.test(String(cur.repo))) return 'none';
  if (cur.sess) {
    let r = await gwPost('/app/login', { role: role, pin: pin });
    if (r.j.ok && r.j.sess) { gwStore(r.j.sess); return 'renewed'; }
    if (r.j.reason === 'pin' || r.j.reason === 'none') {   // الرقم تغيّر بالبرنامج (أو استرجاع): الجلسة الحالية تثبت الجوال، فنحدّث رقم السيرفر
      r = await gwPost('/app/setpin', { role: role, pin: pin }, cur.sess);
      if (r.j.ok && r.j.sess) { gwStore(r.j.sess); return 'pin-synced'; }
    }
    if (r.status === 401 && cur.token) { /* الجلسة ماتت والتوكن القديم موجود: نربط من جديد تحت */ } else return 'kept';
  }
  if (cur.token) {
    const r = await gwPost('/app/enroll', { role: role, pin: pin, token: cur.token });
    if (r.j.ok && r.j.sess) { gwStore(r.j.sess); return 'moved'; }
    return 'legacy';   // السيرفر ما رد (أو ما تحدّث بعد): يكمل بالتوكن مثل قبل، ويحاول مرة ثانية الفتح الجاي
  }
  return 'none';
}
function gwSoon(role, pin) {
  GW_PIN = pin; GW_ROLE = role;
  const k = role + '|' + pin; if (GW_DONE === k) return; GW_DONE = k;
  gwEnsure(role, pin).catch(() => { GW_DONE = ''; });
}
async function gwJoin(ticket, pin) {   // رابط من الدعم الفني (تذكرة السيرفر) + رقم مدخل البيانات الجديد → جلسة
  const r = await gwPost('/app/join', { ticket: ticket, pin: pin });
  if (r.j.ok && r.j.sess) return r.j.sess;
  if (r.j.reason === 'used') throw new Error('هذا الرابط مستخدم من قبل — اطلب رابط جديد من الدعم الفني');
  if (r.j.reason === 'expired') throw new Error('الرابط انتهت صلاحيته (48 ساعة) — اطلب رابط جديد من الدعم الفني');
  throw new Error(r.status ? 'الرابط غير صالح — اطلب رابط جديد من الدعم الفني' : 'ما فيه اتصال بالإنترنت');
}
// الجلسة انتهت أثناء العمل: دخول صامت بالرقم السري اللي بالذاكرة، أو الرقم اللي ينكتب الحين بشاشة القفل (لو الرقم تغيّر)
function gwRelogin() {
  let role = GW_ROLE; try { role = role || loadDb().role || ''; } catch (e) {}
  const pins = [GW_PIN, GW_TRY].filter((x, i, a) => x && a.indexOf(x) === i);
  if (!role || !pins.length) return Promise.resolve(null);
  if (!GW_RL) GW_RL = (async () => { for (const pin of pins) { const r = await gwPost('/app/login', { role: role, pin: pin }); if (r.j.ok && r.j.sess) { gwStore(r.j.sess); return r.j.sess; } if (r.j.reason !== 'pin') break; } return null; })().finally(() => setTimeout(() => { GW_RL = null; }, 3000));
  return GW_RL;
}
function ghErr(res) {
  if (res.status === 401 && getSync() && getSync().sess) return new Error('انتهى ربط هذا الجوال بالسيرفر — اقفل التطبيق وافتحه برقمك السري وأنت متصل بالإنترنت');
  if (res.status === 403 && getSync() && getSync().sess) return new Error('هذا الملف غير مسموح لهذا الجوال');
  if (res.status === 401) return new Error('رمز GitHub غير صالح أو انتهت صلاحيته — حدّثه من الإحصائيات ← الترقيم المشترك');
  if (res.status === 403) return new Error('رمز GitHub ما عنده صلاحية الكتابة على المستودع');
  if (res.status === 404) return new Error('المستودع غير موجود — تأكد من الاسم');
  return new Error('خطأ من GitHub (' + res.status + ')');
}
async function readJson(sync, path, def) {
  const res = await gh(sync, 'GET', null, path);
  if (res.status === 404) {   // الملف ما انشأ بعد، أو المستودع غلط
    if (sync.sess) return { data: def, sha: null };   // عبر السيرفر: المستودع ثابت عنده، فـ 404 = الملف ما انشأ بعد
    const chk = await fetch('https://api.github.com/repos/' + sync.repo, { cache: 'no-store', headers: { Authorization: 'Bearer ' + sync.token } }).catch(() => null);
    if (chk && chk.ok) return { data: def, sha: null };
    throw ghErr(chk || res);
  }
  if (!res.ok) throw ghErr(res);
  const j = await res.json(), txt = j.content ? b64d(j.content) : '';
  return { data: txt.trim() ? JSON.parse(txt) : def, sha: j.sha };
}
async function writeJson(sync, path, data, sha, msg) {
  const body = { message: msg || ('تحديث ' + path), content: b64e(JSON.stringify(data)) };
  if (sha) body.sha = sha;
  const res = await gh(sync, 'PUT', body, path);
  if (res.status === 409 || res.status === 422) return false;   // جهاز ثاني كتب بنفس اللحظة
  if (!res.ok) throw ghErr(res);
  return true;
}
// قراءة ← تعديل ← كتابة، مع إعادة المحاولة لو الجوال الثاني كتب بنفس الوقت
async function updateJson(sync, path, def, fn, msg) {
  for (let i = 0; i < 6; i++) {
    const c = await readJson(sync, path, def);
    const nd = fn(c.data);
    if (nd === undefined) return c.data;
    if (await writeJson(sync, path, nd, c.sha, msg)) return nd;
    await sleep(600 + Math.random() * 900);
  }
  throw new Error('الجوال الثاني يكتب الحين — جرّب مرة ثانية');
}
const ghFile = async (sync, path) => { const r = await gh(sync, 'GET', null, path); if (r.status === 404) return null; if (!r.ok) throw ghErr(r); const j = await r.json(); return { data: JSON.parse(b64d(j.content)), sha: j.sha }; };
async function ghPut(sync, path, data, msg) {
  for (let i = 0; i < 4; i++) { const cur = await ghFile(sync, path), body = { message: msg, content: b64e(JSON.stringify(data)) }; if (cur) body.sha = cur.sha; const res = await gh(sync, 'PUT', body, path); if (res.ok) return; if (res.status !== 409 && res.status !== 422) throw ghErr(res); await sleep(500); }
  throw new Error('تعذّرت الكتابة: ' + path);
}
async function ghDel(sync, path, msg) { const cur = await ghFile(sync, path); if (!cur) return; const res = await gh(sync, 'DELETE', { message: msg, sha: cur.sha }, path); if (!res.ok && res.status !== 404) throw ghErr(res); }
function renumberPlan(log) {   // الفواتير بالترتيب من أول رقم موجود: أي رقم ناقص ينسدّ بتحريك اللي بعده
  const xs = log.map(r => ({ r: r, n: Number(r.num) })).filter(x => Number.isInteger(x.n) && x.n > 0).sort((a, b) => a.n - b.n);
  let expect = xs.length ? xs[0].n : 1; const plan = [];
  xs.forEach(x => { if (x.n !== expect) plan.push({ r: x.r, from: x.n, to: expect }); expect++; });
  return { plan: plan, next: expect };
}
async function readCounter(sync) { const c = await readJson(sync, 'counter.json', null); return { next: c.data ? Number(c.data.next) || 1 : null, sha: c.sha }; }
function writeCounter(sync, next, sha) { return writeJson(sync, 'counter.json', { next: next }, sha, 'رقم الفاتورة القادم ' + next); }


// ================= الحسابين: الدعم الفني ومدخل البيانات =================
async function pullShared(db) {   // جوال مدخل البيانات يجيب الإعدادات ورمزه من الدعم الفني
  const sync = getSync(); if (!sync) return false;
  try { const c = await readJson(sync, 'shared.json', null); if (c.data && c.data.partnerHash) { db.shared = c.data; saveDb(db); } return true; }
  catch (e) { return false; }   // بدون إنترنت: يستخدم آخر نسخة محفوظة
}
async function auth(db, pin, refresh) {
  if (!db.role) throw new Error('NO_PINS');
  if (db.fails.until > Date.now()) throw new Error('LOCKED');
  const p = String(pin || '');
  let ok = false;
  if (db.role === 'admin') ok = await adminPinOk(db, p);
  else {
    if (refresh) { GW_TRY = p; await pullShared(db); }
    ok = !!p && !!(db.shared && db.shared.partnerHash) && await partnerOk(p, db.shared.partnerHash);
    if (ok && String(db.shared.partnerHash).indexOf('p2$') !== 0) upgradePartnerHash(p, db.shared.partnerHash);
  }
  if (ok) { if (db.fails.n) { db.fails = { n: 0, until: 0 }; saveDb(db); } gwSoon(db.role, p); return db.role; }
  db.fails.n = (db.fails.n || 0) + 1;
  if (db.fails.n >= 10) db.fails = { n: 0, until: Date.now() + 15 * 60 * 1000 };
  saveDb(db); throw new Error('BAD_PIN');
}
// ترقية هاش مدخل البيانات القديم إلى PBKDF2 بصمت (مرة وحدة، لو فيه ربط مزامنة)
async function upgradePartnerHash(p, oldHash) { try { const sync = getSync(); if (!sync) return; const nh = await pinHashNew(p); const shared = await updateJson(sync, 'shared.json', null, cur => (cur && cur.partnerHash === oldHash) ? Object.assign({}, cur, { partnerHash: nh }) : undefined, 'ترقية تشفير رمز مدخل البيانات'); const db = loadDb(); if (db.role === 'partner' && shared) { db.shared = shared; saveDb(db); } } catch (e) {} }
async function adminDb(pin) { const db = loadDb(); if (await auth(db, pin) !== 'admin') throw new Error('NOT_ADMIN'); return db; }
const partnerSettings = db => Object.assign({}, DEF_SETTINGS, (db.shared && db.shared.settings) || {});
async function pushShared(newPin) {   // الدعم الفني يرسل الإعدادات والقطع المحفوظة ورمز مدخل البيانات (مشفّر)
  const db = loadDb(), sync = getSync();
  if (db.role !== 'admin' || !sync) return false;
  const mine = newPin ? await pinHashNew(newPin) : (db.pins && db.pins.partnerSH ? db.pins.partnerSH : (db.pins && db.pins.partner ? await pinHashNew(db.pins.partner) : ''));
  const data = { v: 1, settings: db.settings, catalog: db.catalog, mail: db.recMail || DEF_MAIL, updated: new Date().toISOString() };
  // لو مدخل البيانات اختار رقمه بنفسه، ما نرجّع الرقم القديم
  await updateJson(sync, 'shared.json', null, cur => Object.assign({}, data, { partnerHash: newPin ? mine : ((cur && cur.partnerHash) || mine), pinChangedTs: newPin ? Date.now() : ((cur && cur.pinChangedTs) || 0) }), 'إعدادات مشتركة');
  return true;
}
const pushSharedSoon = () => { pushShared().catch(() => {}); };
// ===== نشر أرصدة نقاط الولاء للموقع (points.json في مستودع المتجر rax3d-shop) =====
// v47: المفتاح = PBKDF2-SHA256(الجوال، ملح ثابت للتطبيق، 300 ألف تكرار، 32 بايت hex) — نفس الحساب بالضبط في المتجر (shop/index.html ptsKey).
// الملف فيه مفتاح ← نقاط فقط (بدون أسماء أو جوالات أو مبالغ).
const PTS_SALT = 'RAX3D|loyalty-points|v2|7f3c9a1e', PTS_ITER = 300000, PTS_CACHE = 'rax3d_ptskeys';
async function ptsKey(ph) { return hex(await pbkdf2(normPhone(ph), PTS_SALT, PTS_ITER, 256)); }
// الاسم الأول من اسم الفاتورة (مع «عبد/أبو/أم…» يأخذ الكلمتين). أسماء عامة مثل «عميل» ما تُنشر.
function firstName(n) {
  const t = String(n || '').replace(/[^\p{L}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean); if (!t.length) return '';
  let f = t[0]; if (/^(عبد|ابو|أبو|ام|أم|بو|بنت|بن)$/.test(f) && t[1]) f += ' ' + t[1];
  return /^(عميل|العميل|زبون|بدون|customer|client)$/i.test(t[0]) ? '' : f.slice(0, 20);
}
async function publishPoints() {
  const sync = getSync(); if (!sync) throw new Error('اربط الترقيم المشترك أولاً (الإحصائيات ← الترقيم المشترك)');
  const bal = new Map();
  const db0 = loadDb(); (db0.log || []).forEach(r => { if (!isLive(r)) return; const ph = normPhone(r.phone); if (ph.length >= 9 && !bal.has(ph)) bal.set(ph, ptsBalanceFor(ph, db0)); });
  // 1) النسخة الخاصة (مستودع rax3d-data): جوال ← نقاط. الـ worker يقرأ منها لما العميل يفتح المتجر، فما عاد يحتاج الموقع ملف عام فيه الأرصدة.
  const priv = {}; for (const [ph, v] of bal) if (v > 0) priv[ph] = v;
  const tiers = {}; for (const [ph, v] of spendByPhone(db0.log)) tiers[ph] = [tierIdx(v), Math.round(v)];   // مستوى الولاء وإجمالي المشتريات (الـ worker يرجعهما للمتجر)
  // v219: الاسم الأول فقط لكل جوال (من آخر فاتورة)، عشان المتجر يعبّي اسم العميل لما يكتب جواله في «حسابي». ما ننشر الاسم الكامل.
  const names = {}; (db0.log || []).forEach(r => { if (!isLive(r)) return; const ph = normPhone(r.phone), fn = firstName(r.client || r.name); if (/^05\d{8}$/.test(ph) && fn) names[ph] = fn; });
  await updateJson(sync, 'points_private.json', null, cur => (cur && cur.v === 1 && JSON.stringify(cur.p) === JSON.stringify(priv) && JSON.stringify(cur.t) === JSON.stringify(tiers) && JSON.stringify(cur.n || {}) === JSON.stringify(names)) ? undefined : { v: 1, updated: Date.now(), p: priv, t: tiers, n: names }, 'تحديث أرصدة النقاط والمستويات (خاص)');
  // النسخة العامة (points.json في المتجر) أُلغيت نهائياً: الأرصدة تُقرأ من الـ worker فقط.
  try { localStorage.setItem('rax3d_pts_v', '4'); } catch (e) {}
  return Object.keys(priv).length;
}
// ===== مراحل الطلب للعميل (تتبّع الطلب في المتجر): tracking_private.json في المستودع الخاص: جوال ← طلباته (رقم، تاريخ، مرحلة، قطع). الـ worker يقرأ منه بعد تحقق المتجر من الجوال. =====
// المرحلة تتحدد من قائمة «مرحلة الطلب» في كل فاتورة (الدعم الفني). الفاتورة بلا مرحلة: أقدم من 10 أيام = «تم التسليم»، وإلا «تم اعتماد الطلب».
const STAGES = ['تم اعتماد الطلب', 'قيد الطباعة', 'التجميع والفحص', 'جاهز للتسليم', 'تم التسليم'];
async function publishTracking() {
  const sync = getSync(); if (!sync) return 0;
  const db0 = loadDb(), now = Date.now(), o = {};
  (db0.log || []).forEach(r => {
    if (!isLive(r)) return; const ph = normPhone(r.phone); if (ph.length < 9) return;
    const t = Date.parse(r.date) || now, age = (now - t) / 864e5; if (age > 180) return;
    const sh = (typeof ORD_ST !== 'undefined' && ORD_ST[String(r.num)]) || null, st = sh ? Math.max(0, Math.min(4, Number(sh.st) || 0)) : r.stage != null ? Math.max(0, Math.min(4, Number(r.stage) || 0)) : (age > 10 ? 4 : 0);
    (o[ph] = o[ph] || []).push({ n: Number(r.num) || r.num, d: String(r.date), st: st, it: (r.items || []).slice(0, 6).map(i => String(i.desc || '').slice(0, 60) + (i.q > 1 ? ' ×' + i.q : '')) });
  });
  for (const k in o) o[k] = o[k].sort((a, b) => b.n - a.n).slice(0, 15);
  await updateJson(sync, 'tracking_private.json', null, cur => (cur && cur.v === 1 && JSON.stringify(cur.o) === JSON.stringify(o)) ? undefined : { v: 1, updated: Date.now(), o: o }, 'تحديث مراحل الطلبات (خاص)');
  return Object.keys(o).length;
}
const publishPointsSoon = () => { publishPoints().catch(() => {}); publishTracking().catch(() => {}); };
let flushing = null;
function flushPending() {   // جوال مدخل البيانات يرسل فواتيره للدعم الفني
  if (flushing) return flushing;
  flushing = (async () => {
    const sync = getSync(); let db = loadDb();
    if (!sync || db.role !== 'partner' || !db.pending.length) return 0;
    const batch = db.pending.slice();
    const pk = r => (r.edit ? 'e' : 'n') + (r.key || '') + Number(r.num) + ':' + (r.ts || '');
    await updateJson(sync, 'partner_log.json', [], arr => {
      arr = Array.isArray(arr) ? arr : []; const have = new Set(arr.map(pk));
      batch.forEach(r => { if (!have.has(pk(r))) arr.push(r); }); return arr;
    }, 'فاتورة من مدخل البيانات');
    if (batch.some(r => !r.edit)) pushNotify('inv');
    db = loadDb(); const sent = new Set(batch.map(pk));
    db.pending = db.pending.filter(r => !sent.has(pk(r))); saveDb(db); return batch.length;
  })().finally(() => { flushing = null; });
  return flushing;
}
const RESET_MS = 48 * 3600 * 1000;   // مهلة الموافقة على تغيير الرقم السري
async function doReset(sync, d) {
  const p = String(d.pin || '').trim();
  if (!/^[0-9]{4,12}$/.test(p)) throw new Error('الرقم السري لازم يكون أرقام من 4 إلى 12 خانة');
  if (p !== String(d.pin2 || '').trim()) throw new Error('الرقمين مو متطابقين، اكتبه مرة ثانية');
  let ok = false;
  await updateJson(sync, 'requests.json', [], arr => {
    arr = Array.isArray(arr) ? arr : [];
    const x = arr.find(q => q.id === d.id && q.status === 'approved' && Date.now() - (q.approvedTs || 0) < RESET_MS);
    if (!x) return undefined;
    ok = true; x.status = 'done'; x.reply = 'تم تغيير الرقم السري ✔'; x.doneAt = nowStr(); x.doneTs = Date.now(); return arr;
  }, 'تم تغيير رقم مدخل البيانات');
  if (!ok) throw new Error('هذا الرابط مستخدم أو انتهت صلاحيته — اطلب رابط جديد من الدعم الفني');
  const h = await pinHashNew(p), ts = Date.now();
  const shared = await updateJson(sync, 'shared.json', null, cur => Object.assign({}, cur || {}, { partnerHash: h, pinChangedTs: ts }), 'رقم سري جديد لمدخل البيانات');
  const db = loadDb(); if (db.role === 'partner') { db.shared = shared; db.fails = { n: 0, until: 0 }; saveDb(db); }
  sendMail((shared && shared.mail) || DEF_MAIL, { _subject: '✅ مدخل البيانات غيّر الرقم السري', 'التفاصيل': 'تم تغيير الرقم السري لمدخل البيانات بعد موافقتك', 'الوقت': nowStr() }).catch(() => {});
  return ts;
}
const DEF_MAIL = 'rax3d.sa@hotmail.com';
const WA_NUM = '966555681402', WA_DISP = '+966 55 568 1402', WA_LOCAL = '055 568 1402';   // رقم واتساب RAX3D (قرار المالك 11-26)
const SIGN = 'فريق RAX3D للطباعة ثلاثية الأبعاد — واتساب ' + WA_DISP + ' | إنستقرام وتيك توك وسناب شات @rax3d.sa';
const maskMail = m => String(m).replace(/^(.{2})[^@]*(@.*)$/, '$1•••$2');
function mailTo() {   // إيميل الإشعارات: عند الدعم الفني من إعداداته، وعند مدخل البيانات من الإعدادات المشتركة
  const db = loadDb();
  return db.role === 'partner' ? ((db.shared && db.shared.mail) || DEF_MAIL) : (db.recMail || DEF_MAIL);
}
function postFileMail(to, all, file) {   // إرسال ملف (أو عدة ملفات) مرفقة: نموذج حقيقي داخل إطار مخفي
  const files = Array.isArray(file) ? file : [file];
  return new Promise((resolve, reject) => {
    if (navigator.onLine === false) { reject(new Error('ما فيه اتصال بالإنترنت')); return; }
    const id = 'mf' + Date.now(), fr = document.createElement('iframe'), fm = document.createElement('form');
    fr.name = id; fr.style.display = 'none';
    fm.method = 'POST'; fm.enctype = 'multipart/form-data'; fm.target = id; fm.acceptCharset = 'UTF-8'; fm.style.display = 'none';
    fm.action = 'https://formsubmit.co/' + encodeURIComponent(to);
    Object.keys(all).forEach(k => { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = String(all[k]); fm.appendChild(i); });
    try {
      files.forEach((f, k) => {
        const fi = document.createElement('input'); fi.type = 'file'; fi.name = k ? 'attachment' + (k + 1) : 'attachment';
        const dt = new DataTransfer(); dt.items.add(new File([f.blob], f.name, { type: f.blob.type || 'application/octet-stream' })); fi.files = dt.files;
        fm.appendChild(fi);
      });
    } catch (e) { reject(new Error('الجوال ما يدعم إرفاق الملفات')); return; }
    document.body.appendChild(fr); document.body.appendChild(fm);
    let done = false; const fin = () => { if (done) return; done = true; resolve('sent'); setTimeout(() => { fr.remove(); fm.remove(); }, 1500); };
    fr.onload = fin; setTimeout(fin, 90000);
    fm.submit();
  });
}
const PAY_API = 'https://rax3d-pay.rax3d.workers.dev';
async function mailCodeViaWorker(code) {   // v68: الـ Worker يرسل رمز الاسترجاع لإيميل المالك لما يفشل FormSubmit
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 15000);
  try { const res = await fetch(PAY_API + '/recovery', { method: 'POST', signal: ctrl.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code }) }); const j = await res.json().catch(() => ({})); return res.ok && j.ok ? 'sent' : null; }
  finally { clearTimeout(t); }
}
async function sendMail(to, fields, file) {   // إرسال إيميل عبر خدمة FormSubmit المجانية (مع مرفق اختياري)
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), file ? 45000 : 15000);
  const all = Object.assign({ _template: 'box', _captcha: 'false' }, fields, { 'مع تحيات': SIGN });
  let body, headers = { Accept: 'application/json' };
  if (file) return postFileMail(to, Object.assign({ _template: 'basic' }, all, { _template: 'basic' }), file);
  if (false) {}
  else { body = JSON.stringify(all); headers['Content-Type'] = 'application/json'; }
  let res;
  try { res = await fetch('https://formsubmit.co/ajax/' + encodeURIComponent(to), { method: 'POST', signal: ctrl.signal, headers: headers, body: body }); }
  catch (e) { throw new Error('ما فيه اتصال بالإنترنت — الإيميل يحتاج إنترنت'); } finally { clearTimeout(t); }
  let j = {}; try { j = await res.json(); } catch (e) {}
  const msg = String(j.message || '');
  if (/activat/i.test(msg)) return 'activate';
  if (!res.ok || String(j.success) !== 'true') throw new Error('تعذّر إرسال الإيميل' + (msg ? ': ' + msg : ''));
  return 'sent';
}
// صندوق صادر: الرسائل النصية اللي ما انرسلت (بدون نت) تنرسل لاحقاً تلقائياً
const OUTBOX = 'rax3d_outbox';
function outbox(v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(OUTBOX) || '[]'); localStorage.setItem(OUTBOX, JSON.stringify(v.slice(-30))); } catch (e) { return []; } }
async function notify(subject, fields, file) {
  const to = mailTo(), f = Object.assign({ _subject: subject }, fields || {}, file ? {} : { 'الوقت': nowStr() });
  try { const r = await sendMail(to, f, file); if (r === 'activate') return 'activate'; flushOutbox(); return 'sent'; }
  catch (e) { if (!file) { const o = outbox(); o.push({ to: to, f: f }); outbox(o); } return 'fail'; }
}
let flushingMail = false;
async function flushOutbox() {
  if (flushingMail) return; const o = outbox(); if (!o.length) return; flushingMail = true;
  const left = [];
  for (const m of o) { try { await sendMail(m.to, m.f); } catch (e) { left.push(m); } }
  outbox(left.concat(outbox().slice(o.length))); flushingMail = false;
}
addEventListener('online', () => flushOutbox());
function randCode() { const a = new Uint32Array(2); crypto.getRandomValues(a); return String(a[0] % 10000).padStart(4, '0') + String(a[1] % 10000).padStart(4, '0'); }
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const nowStr = () => { const n = new Date(); return todayStr() + ' ' + String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); };

// يحجز رقم فاتورة واحد بشكل آمن حتى لو الجوالين حفظوا بنفس الوقت
async function reserveNumber(sync, fallbackStart) {
  for (let i = 0; i < 6; i++) {
    const c = await readCounter(sync);
    const num = c.next || fallbackStart || 1;
    if (await writeCounter(sync, num + 1, c.sha)) return num;
    await sleep(600 + Math.random() * 900);
  }
  throw new Error('الجوال الثاني يحفظ فاتورة الحين — جرّب مرة ثانية');
}
async function setCounter(sync, next) {
  for (let i = 0; i < 5; i++) {
    const c = await readCounter(sync);
    if (await writeCounter(sync, next, c.sha)) return true;
    await sleep(700);
  }
  throw new Error('تعذّر تحديث الرقم، جرّب مرة ثانية');
}


// v118: تعديل الأسعار المخصصة فقط (لمدخل البيانات): نفس منطق الفاتورة الجديدة — السعر الأقل من المقترح ← خصم تلقائي، فاضي ← السعر التلقائي
function applyCustomPrices(S, r, prices) {
  if (!r || !Array.isArray(r.items)) return false;
  let changed = false;
  (prices || []).forEach(p => {
    const it = r.items[+p.oi]; if (!it || it.gift || (p.d && String(it.desc) !== String(p.d))) return;
    const price = Math.max(0, Math.min(100000, +p.price || 0));
    if (+it.w > 0) {
      const c = calcLocal(S, { desc: it.desc, pid: it.pid, w: it.w, h: it.h, m: it.m, sec: it.sec, acc: it.acc, ha: it.ha, type: it.type, q: it.q, price: price, disc: 0 });
      Object.assign(it, { unit: c.unit, line: c.line, dp: c.dp, cost: R2(c.cost), auto: !(price > 0) });
    } else if (price > 0) Object.assign(it, { unit: R2(price), line: R2(price * (+it.q || 1)), dp: 0, auto: false });
    else return;
    changed = true;
  });
  if (!changed) return false;
  const its = r.items, sub = R2(its.reduce((a, i) => a + (+i.line || 0), 0)), disc = R2(its.reduce((a, i) => a + R2((+i.line || 0) * (+i.dp || 0) / 100), 0)), total = R2(sub - disc);
  const sugg = R2(its.reduce((a, i) => a + (!i.gift && !i.auto && +i.w > 0 ? calcLocal(S, { desc: i.desc, pid: i.pid, w: i.w, h: i.h, m: i.m, sec: i.sec, acc: i.acc, ha: i.ha, type: i.type, q: i.q, price: 0, disc: 0 }).sugg * (+i.q || 1) : 0), 0));
  Object.assign(r, { sub: sub, disc: disc, total: total, sugg: sugg, profit: R2(total - its.reduce((a, i) => a + (+i.cost || 0) * (+i.q || 0), 0)),
    desc: its.map(i => withColor(i) + (i.gift ? ' (هدية)' : ' (' + i.q + ')')).join(' ، '), edited: todayStr() });
  return true;
}
// v122: مدخل البيانات شريك فيشوف طلبات المتجر (للاطلاع فقط) من النسخة السحابية لسجل الدعم الفني. لا تدخل قاعدته المحلية ولا تُحسب ضمن فواتيره، وآخر نسخة تنحفظ للعمل بدون نت.
function mergePv(own, ol) { const sh = {}; ol.forEach(r => { sh[rk(r)] = r; }); own = own.map(r => { const o = sh[rk(r)]; return o && !r.pay && o.pay ? Object.assign({}, r, { pay: o.pay }) : r; });   // طريقة الدفع التي يحددها الدعم الفني تظهر في فواتير أحمد (للعرض والـPDF فقط)
  const have = new Set(own.map(rk)); return own.concat(ol.filter(r => !have.has(rk(r)))).sort((a, b) => (Number(a.num) || 0) - (Number(b.num) || 0)); }
function pvOverlay(rows) {   // تعديلات أحمد التي لم يطبّقها الدعم الفني بعد: تبقى ظاهرة عنده حتى يطبّقها جوالك (يضع pedit)
  let ov = {}; try { ov = JSON.parse(localStorage.getItem('rax3d_pv_ov') || '{}') || {}; } catch (e) {}
  let ch = false; const out = rows.map(r => { const o = ov[rk(r)]; if (!o) return r; if (r.pedit && String(r.pedit) >= String(o.date)) { delete ov[rk(r)]; ch = true; return r; } return o.row; });
  if (ch) try { localStorage.setItem('rax3d_pv_ov', JSON.stringify(ov)); } catch (e) {}
  return out;
}
function pvCache() { try { const a = JSON.parse(localStorage.getItem('rax3d_pv') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
// v122: مدخل البيانات شريك فيشوف كل الفواتير (الموقع، البرنامج، الطلبات الخاصة) من النسخة السحابية لسجل الدعم الفني، ويعدّل أسعارها المخصصة فقط. لا تدخل قاعدته المحلية، وآخر نسخة تنحفظ للعمل بدون نت.
async function partnerOnlineRows() {
  let ol = null;
  try {
    const sync = getSync();
    if (sync) {
      const r = await Promise.race([readJson(sync, 'backups/admin/log.json', null), new Promise((_, no) => setTimeout(() => no(new Error('t')), 5000))]);
      const L = r && r.data && r.data.log;
      if (Array.isArray(L)) { ol = L.filter(x => x && x.num); try { localStorage.setItem('rax3d_pv', JSON.stringify(ol)); } catch (e) {} }
    }
  } catch (e) {}
  return pvOverlay(ol || pvCache());
}
const API = {
  async getAppData(pin) {
    const db = loadDb(), role = await auth(db, pin, true);
    if (role === 'partner') {
      flushPending().catch(() => {});
      const cat = ((db.shared && db.shared.catalog) || []).slice(); db.catalog.forEach(c => upsertCat(cat, c));
      const ts = Number((db.shared && db.shared.pinChangedTs) || 0), notice = ts > Number(db.seenPinTs || 0);
      if (notice) { db.seenPinTs = ts; saveDb(db); }   // رسالة «تم التعديل» مرة وحدة بس
      return { settings: partnerSettings(db), nextNum: db.nextNum, today: todayStr(), role: role, catalog: cat, log: mergePv((db.log || []).filter(r => r.by === 'partner'), await partnerOnlineRows()), goal: null, pinNotice: notice };   // مدخل البيانات يشوف فواتيره في السجل
    }
    const notice = !!db.pinNotice;
    if (notice) { delete db.pinNotice; saveDb(db); }
    const S = db.settings;
    const sales = db.log.filter(isLive).reduce((a, r) => a + (Number(r.total) || 0), 0);
    const goal = goalFor(sales, S.goalStart), prev = goal === S.goalStart ? 0 : goal / 2;
    return {
      settings: S, nextNum: db.nextNum, today: todayStr(), role: role, catalog: db.catalog, partnerSet: !!(db.pins && (db.pins.partner || db.pins.partnerSH)), pinNotice: notice, recMail: db.recMail || DEF_MAIL,
      log: db.log.map(r => Object.assign({}, r, { pdf: 'local' })),
      goal: { sales: R2(sales), goal: goal, prev: prev, remaining: R2(goal - sales), reached: prev,
              gap: R2(db.log.filter(isLive).reduce((a, r) => a + (r.sugg > 0 ? r.sugg - r.total : 0), 0)), gapCount: db.log.filter(r => isLive(r) && r.sugg > 0).length,
              printer: printerStats(db) }
    };
  },
  async saveFromApp(data, pin) {
    let db = loadDb(); const role = await auth(db, pin);
    const S = role === 'partner' ? partnerSettings(db) : db.settings;
    const its = (data.items || []).filter(it => +it.w > 0 && String(it.desc).trim()).slice(0, 10);
    if (!its.length) throw new Error('أضف قطعة واحدة على الأقل');
    const sync = getSync();
    if (role === 'partner' && !sync) throw new Error('جوال مدخل البيانات غير مربوط — اطلب رمز ربط جديد من الدعم الفني');
    let num;
    const pre = Number(data.num);   // رقم محجوز مسبقاً من طلب مدفوع بالموقع (ORD-n)
    if (Number.isInteger(pre) && pre > 0) {
      if (db.log.some(r => Number(r.num) === pre)) throw new Error('فاتورة ORD-' + pre + ' محفوظة من قبل');
      if (sync) { const c = await readCounter(sync); if (c.next !== null && pre >= c.next) throw new Error('رقم الطلب ORD-' + pre + ' غير صحيح'); }
      num = pre;
    }
    else if (sync) { num = await reserveNumber(sync, db.nextNum); db = loadDb(); }
    else { num = db.nextNum; while (db.log.some(r => Number(r.num) === num)) num++; }
    const lines = its.map(it => { const c = calcLocal(S, it); return { desc: String(it.desc).trim(), color: String(it.color || '').slice(0, 160), q: c.q, unit: c.unit, line: c.line, disc: c.disc, total: c.total, profit: c.profit, cost: R2(c.cost), sugg: (+it.price > 0) ? c.sugg * c.q : 0, acc: Math.max(0, +it.acc || 0), an: String(it.an || '').slice(0, 90), ha: haList(it).join(','), w: +it.w || 0, h: +it.h || 0, m: +it.m || 0, sec: +it.sec || 0, type: it.type === 'مجموعة' ? 'مجموعة' : 'واحدة', auto: !(+it.price > 0), dp: c.dp }; });
    const before = db.log.filter(isLive).reduce((a, r) => a + (Number(r.total) || 0), 0);
    const rec = {
      num: num, date: todayStr(), by: role, pay: PAYS.indexOf(data.pay) >= 0 ? data.pay : undefined, client: String(data.client || '').trim(), phone: String(data.phone || '').trim(), code: String(data.code || '').trim().slice(0, 20),
      desc: lines.map(l => withColor(l) + ' (' + l.q + ')').join(' ، '), qty: lines.reduce((a, l) => a + l.q, 0),
      disc: R2(lines.reduce((a, l) => a + l.disc, 0)), total: R2(lines.reduce((a, l) => a + l.total, 0)),
      profit: R2(lines.reduce((a, l) => a + l.profit, 0)), sugg: R2(lines.reduce((a, l) => a + l.sugg, 0)),
      ...dlvOf(data),
      sub: R2(lines.reduce((a, l) => a + l.line, 0)), items: lines.map(l => Object.assign({ desc: l.desc, color: l.color, q: l.q, unit: l.unit, line: l.line, cost: l.cost, w: l.w, h: l.h, m: l.m, sec: l.sec, type: l.type, auto: l.auto, dp: l.dp }, l.acc > 0 ? { acc: l.acc } : {}, l.an ? { an: l.an } : {}, l.ha ? { ha: l.ha } : {}))
    };
    try {   // هدية مفاجأة عند ترقية العميل لمستوى أعلى (تذكير للمالك؛ الهدية نفسها بقراره)
      const ph = normPhone(rec.phone);
      if (ph.length >= 9) { const b = spendByPhone(db.log).get(ph) || 0, ti = tierIdx(b + (Number(rec.total) || 0)); if (ti > tierIdx(b) && ti > 0) { rec.gift = TIERS[ti][0]; setTimeout(() => toast('🎁 ' + (rec.client || 'العميل') + ' وصل للمستوى ' + TIERS[ti][1] + ' ' + TIERS[ti][0] + ': جهّز هدية مفاجأة'), 700); } }
    } catch (e) {}
    if (role === 'admin') applyLoyalty(db, rec);   // v56: خصم/قطعة مجانية من نقاط الولاء تنضاف تلقائياً
    const cats = its.map(it => Object.assign({ desc: String(it.desc).trim(), w: +it.w || 0, h: +it.h || 0, m: +it.m || 0, sec: +it.sec || 0, price: +it.price > 0 ? +it.price : 0 }, +it.acc > 0 ? { acc: +it.acc } : {}));
    db.log.push(rec); db.nextNum = Math.max(db.nextNum, num + 1);
    cats.forEach(c => upsertCat(db.catalog, c));   // القطع المحفوظة للتعبئة التلقائية
    if (role === 'partner') {
      db.pending.push(Object.assign({}, rec, { cat: cats })); saveDb(db);
      flushPending().catch(() => {});   // لو ما فيه نت الحين، تنرسل لاحقاً تلقائياً
      return { num: num, total: rec.total, pdfUrl: 'local', milestone: null };
    }
    saveDb(db); pushSharedSoon(); publishPointsSoon();
    const after = before + rec.total, g0 = goalFor(before, S.goalStart), g1 = goalFor(after, S.goalStart);
    return { num: num, total: rec.total, pdfUrl: 'local', milestone: g1 > g0 ? { reached: g1 / 2, next: g1, sales: Math.round(after) } : null };
  },
  async changePins(d, pin) {
    const db = await adminDb(pin);
    const a = String((d && d.admin) || '').trim();
    if (!/^[0-9]{4,12}$/.test(a)) throw new Error('الرمز لازم يكون أرقام من 4 إلى 12 خانة');
    if ((db.pins.partner && a === db.pins.partner) || (db.pins.partnerSH && await partnerOk(a, db.pins.partnerSH))) throw new Error('رمز الدعم الفني لازم يختلف عن رمز مدخل البيانات');
    db.pins.adminH = await pinHashNew(a); delete db.pins.admin; PIN_MEMO = null; saveDb(db); return true;
  },
  async setPartnerPin(d, pin) {
    const db = await adminDb(pin);
    const p = String((d && d.pin) || '').trim();
    if (!/^[0-9]{4,12}$/.test(p)) throw new Error('الرمز لازم يكون أرقام من 4 إلى 12 خانة');
    if (await adminPinOk(db, p)) throw new Error('رمز مدخل البيانات لازم يختلف عن رمز الدعم الفني');
    db.pins.partnerSH = await pinHashNew(p); delete db.pins.partner; saveDb(db);
    if (!getSync()) return { synced: false };
    await pushShared(p); return { synced: true };
  },
  async saveSync(d, pin) {
    const db = await adminDb(pin);
    if (d.off) { setSync(null); return 'off'; }
    const repo = String(d.repo || '').trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/+$/, '');
    const old = getSync(), token = String(d.token || '').trim() || ((old || {}).token || '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('اكتب اسم المستودع بهالشكل: rax3dsa/rax3d-data');
    if (PUBLIC_REPO_RE.test(repo)) throw new Error('هذا مستودع الموقع العام — اكتب المستودع الخاص: rax3dsa/rax3d-data');
    if (!token && !(old && old.sess)) throw new Error('الصق رمز GitHub');
    const sync = token ? { repo, token } : old;   // v211: مربوط بالسيرفر من قبل → ما يحتاج توكن
    const c = await readCounter(sync);
    const start = Math.floor(+d.next) || 0;
    if (start > 0) await setCounter(sync, start);
    else if (!c.next) await setCounter(sync, db.nextNum);
    setSync(sync);
    if (sync.token) { GW_DONE = ''; try { await gwEnsure('admin', String(pin)); } catch (e) {} }   // v211: التوكن يُستخدم مرة لإثبات الجوال، بعدها ينمسح ويبقى في السيرفر فقط
    await pushShared();
    return (await readCounter(getSync() || sync)).next;
  },
  async peekNumber(pin) {
    const db = loadDb(); await auth(db, pin); const sync = getSync();
    if (!sync) return null;
    return (await readCounter(sync)).next || db.nextNum;
  },
  async saveSettings(d, pin) {
    const db = await adminDb(pin);
    Object.keys(DEF_SETTINGS).forEach(k => { if (STR_SET.indexOf(k) < 0 && d[k] !== undefined && d[k] !== '' && isFinite(+d[k])) db.settings[k] = +d[k]; });
    if (d.printer === '') db.settings.printer = 0;   // خانة فاضية = بدون طابعة (تختفي بطاقة الاسترداد)
    if (!(db.settings.printerLife > 0)) db.settings.printerLife = DEF_SETTINGS.printerLife;
    if (d.bankIban !== undefined) { const iv = String(d.bankIban).replace(/\s+/g, '').toUpperCase(); if (iv && !ibanOk(iv)) throw new Error('رقم الآيبان غير صحيح (SA + 22 رقم)'); db.settings.bankIban = iv; }
    ['bankName', 'bankHolder'].forEach(k => { if (d[k] !== undefined) db.settings[k] = String(d[k]).trim().slice(0, 80); });
    ['nfcLink', 'nfcApp', 'nfcRem'].forEach(k => { if (d[k] !== undefined) { const u = String(d[k]).trim().slice(0, 200); if (u && !/^https:\/\/[^\s]+$/i.test(u)) throw new Error('الرابط لازم يبدأ بـ https://'); db.settings[k] = u || DEF_SETTINGS[k] || ''; } });
    if (+d.nextNum > 0) db.nextNum = Math.floor(+d.nextNum);
    saveDb(db); pushSharedSoon(); return true;
  },
  async setRecMail(d, pin) {
    const db = await adminDb(pin), m = String(d.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) throw new Error('اكتب إيميل صحيح');
    db.recMail = m; saveDb(db); pushSharedSoon();
    const r = await sendMail(m, { _subject: '✅ تفعيل إيميل الإشعارات — RAX3D', 'الرسالة': 'تم ربط هذا الإيميل بتطبيق RAX3D: الفواتير والملفات والطلبات واسترجاع رمز الدخول ✔' });
    return r;
  },
  recInfo() { const db = loadDb(); return db.role === 'admin' ? maskMail(DEF_MAIL) : ''; },
  async sendRecovery() {   // يرسل رمز تحقق لإيميل الدعم الفني
    const db = loadDb(); if (db.role !== 'admin') throw new Error('هذي الخاصية لجوال الدعم الفني');
    const r0 = db.recMail0 || {};
    if (r0.sent && Date.now() - r0.sent < 60000) throw new Error('انتظر دقيقة قبل ما تطلب رمز ثاني');
    const code = String(randCode()).slice(0, 6), m = DEF_MAIL;   // v210: رمز الاسترجاع يمر عبر الـ Worker فقط لإيميل المتجر (ما يمر على FormSubmit أو أي طرف ثالث)
    let r = null; try { r = await mailCodeViaWorker(code); } catch (e) { r = null; }
    if (!r) throw new Error('تعذّر إرسال رمز التحقق الحين، تأكد من الإنترنت وجرّب بعد دقيقة');
    const db2 = loadDb(); db2.recMail0 = { hash: await hashPin('mail:' + code), exp: Date.now() + 15 * 60000, n: 0, sent: Date.now() }; saveDb(db2);
    return maskMail(m);
  },
  async adminRecover(d) {   // الدعم الفني نسي رمزه: رمز التحقق من الإيميل + رمز جديد
    const db = loadDb();
    if (db.role !== 'admin') throw new Error('هذي الخاصية لجوال الدعم الفني');
    const r0 = db.recMail0;
    if (!r0 || !r0.hash || Date.now() > r0.exp) throw new Error('الرمز انتهى أو ما انطلب — اضغط إرسال رمز التحقق');
    const code = String(d.code || '').replace(/\D/g, '');
    if ((await hashPin('mail:' + code)) !== r0.hash) {
      r0.n = (r0.n || 0) + 1; if (r0.n >= 5) { db.recMail0 = null; saveDb(db); throw new Error('محاولات كثيرة — اطلب رمز جديد'); }
      saveDb(db); throw new Error('رمز التحقق غير صحيح');
    }
    const p = String(d.pin || '').trim();
    if (!/^[0-9]{4,12}$/.test(p)) throw new Error('الرمز لازم يكون أرقام من 4 إلى 12 خانة');
    if (p !== String(d.pin2 || '').trim()) throw new Error('الرمزين مو متطابقين، اكتبه مرة ثانية');
    db.pins = Object.assign({}, db.pins || {}, { adminH: await pinHashNew(p) }); delete db.pins.admin; PIN_MEMO = null; db.fails = { n: 0, until: 0 }; db.recMail0 = null; db.pinNotice = true; delete db.recHash; saveDb(db);
    notify('✅ تم استرجاع دخول الدعم الفني وتغيير الرمز', { 'التفاصيل': 'تم تغيير رمز دخول الدعم الفني عن طريق رمز التحقق من الإيميل' });
    return true;
  },
  async makeJoinCode(pin, pass) {
    const db = await adminDb(pin), sync = getSync();
    if (!sync) throw new Error('فعّل الترقيم المشترك أولاً (فوق)');
    if (String(pass || '').trim().length < 6) throw new Error('رمز الرابط لازم يكون 6 خانات أو أكثر');
    await pushShared();
    const cur = getSync() || sync;
    if (cur.sess) {   // v211: الرابط يحمل تذكرة من السيرفر (48 ساعة، مرة وحدة) بدل التوكن
      let r = await gwPost('/app/ticket', {}, cur.sess);
      if (r.status === 401) { const ns = await gwRelogin(); if (ns) r = await gwPost('/app/ticket', {}, ns); }
      if (!r.j.ok || !r.j.ticket) throw new Error(r.status ? 'السيرفر ما جهّز الرابط (' + r.status + ')، جرّب بعد شوي' : 'ما فيه اتصال بالإنترنت');
      return sealJoin({ r: cur.repo, k: r.j.ticket }, pass);
    }
    return sealJoin({ r: cur.repo, t: cur.token }, pass);   // v47: التوكن مشفّر، ما ينفتح إلا برمز الرابط
  },
  async joinPartner(d) {
    if (loadDb().role) throw new Error('هذا الجوال مُعد من قبل');
    const p = String(d.pin || '').trim();
    if (!/^[0-9]{4,12}$/.test(p)) throw new Error('الرقم السري لازم يكون أرقام من 4 إلى 12 خانة');
    if (p !== String(d.pin2 || '').trim()) throw new Error('الرقمين مو متطابقين، اكتبه مرة ثانية');
    const j = await openJoin(d.code, d.pass);
    const sync = j.k ? { repo: j.r, sess: await gwJoin(j.k, p) } : { repo: j.r, token: j.t };
    const c = await readJson(sync, 'shared.json', null);
    if (!c.data) throw new Error('الدعم الفني ما فعّل الترقيم المشترك بعد');
    const h = await pinHashNew(p);
    const shared = await updateJson(sync, 'shared.json', null, cur => Object.assign({}, cur || {}, { partnerHash: h }), 'ربط جوال مدخل البيانات');
    setSync(sync);
    const db = loadDb(); db.role = 'partner'; db.shared = shared; db.pins = null; db.fails = { n: 0, until: 0 }; db.seenPinTs = Date.now(); saveDb(db);
    if (sync.token) gwSoon('partner', p);   // رابط قديم فيه توكن: ينتقل للسيرفر فورًا وينمسح التوكن
    return true;
  },
  // --- الدعم الفني: مدخل البيانات يرسل، الدعم الفني يستلم ---
  async sendRequest(d, pin) {
    const db = loadDb();
    if (db.role !== 'partner') throw new Error('هذي الخاصية لجوال مدخل البيانات');
    const type = d.type === 'pin' ? 'pin' : 'msg';
    if (type === 'msg') await auth(db, pin);   // طلب استعادة الرمز يشتغل حتى لو ناسي الرمز
    const sync = getSync(); if (!sync) throw new Error('الجوال غير مربوط بالدعم الفني');
    const text = String(d.text || '').trim().slice(0, 800);
    if (type === 'msg' && !text) throw new Error('اكتب طلبك');
    let res = 'sent';
    await updateJson(sync, 'requests.json', [], arr => {
      arr = Array.isArray(arr) ? arr : [];
      if (type === 'pin' && arr.some(x => x.type === 'pin' && (x.status === 'new' || (x.status === 'approved' && Date.now() - x.approvedTs < RESET_MS)))) { res = 'exists'; return undefined; }
      arr.push({ id: newId(), type: type, text: text, inv: Math.floor(+d.inv) || null, date: nowStr(), status: 'new' });
      return arr;
    }, type === 'pin' ? 'طلب رمز سري من مدخل البيانات' : 'طلب من مدخل البيانات');
    if (res === 'sent') {
      const inv = Math.floor(+d.inv) || null;
      notify(type === 'pin' ? '🔑 طلب تغيير الرقم السري — مدخل البيانات' : '✏️ طلب تعديل' + (inv ? ' — فاتورة رقم ' + inv : '') + ' — مدخل البيانات',
        type === 'pin' ? { 'الطلب': text || 'تغيير / استعادة الرقم السري', 'من': 'مدخل البيانات', 'الإجراء': 'افتح تطبيق RAX3D ← 🔔 ← موافقة أو رفض' }
                       : Object.assign({ 'من': 'مدخل البيانات' }, inv ? { 'رقم الفاتورة': inv } : {}, { 'الطلب': text, 'الإجراء': 'افتح تطبيق RAX3D ← 🔔' }));
    }
    return res;
  },
  async pendingReset() {   // هل الدعم الفني وافق على طلب تغيير الرقم السري؟ (يشتغل حتى من شاشة القفل)
    const db = loadDb(), sync = getSync();
    if (db.role !== 'partner' || !sync) return null;
    const c = await readJson(sync, 'requests.json', []);
    const x = (Array.isArray(c.data) ? c.data : []).filter(q => q.type === 'pin' && q.status === 'approved' && Date.now() - (q.approvedTs || 0) < RESET_MS).pop();
    return x ? { id: x.id } : null;
  },
  async completeReset(d) {   // من داخل التطبيق (جوال مدخل البيانات)
    const db = loadDb(), sync = getSync();
    if (db.role !== 'partner' || !sync) throw new Error('هذي الخاصية لجوال مدخل البيانات');
    const ts = await doReset(sync, d);
    const db2 = loadDb(); db2.seenPinTs = ts; saveDb(db2);   // دخل مباشرة، ما يحتاج رسالة ثانية
    return true;
  },
  async resetByLink(d) {   // من رابط الدعم الفني في Safari
    const j = await openJoin(d.code, d.pass);
    if (j.k) { const p = String(d.pin || '').trim(); if (!/^[0-9]{4,12}$/.test(p) || p !== String(d.pin2 || '').trim()) throw new Error('الرقمين مو متطابقين، اكتبه مرة ثانية'); await doReset({ repo: j.r, sess: await gwJoin(j.k, p) }, d); return true; }
    await doReset({ repo: j.r, token: j.t }, d);
    return true;
  },
  async myRequests(pin) {
    const db = loadDb(); await auth(db, pin); const sync = getSync();
    if (!sync) return [];
    const c = await readJson(sync, 'requests.json', []);
    return (Array.isArray(c.data) ? c.data : []).slice(-8).reverse();
  },
  async adminSync(pin) {   // يستلم فواتير مدخل البيانات ويقرأ طلباته
    await adminDb(pin); const sync = getSync();
    if (!sync) return { off: true, requests: [], imported: 0 };
    let imported = 0, importedOnline = 0, voided = 0, repriced = 0, catChanged = false;
    await updateJson(sync, 'partner_log.json', [], arr => {
      if (!Array.isArray(arr) || !arr.length) return undefined;
      const db = loadDb();
      arr.forEach(r => {
        if (!r) return;
        if (r.void) {   // استرداد من ميسر ← الفاتورة تتحول «ملغاة» (الرقم يبقى، وتطلع من المجاميع والنقاط)
          const x = db.log.find(y => Number(y.num) === Number(r.void) && y.online);
          if (x && isLive(x)) { x.status = 'ملغاة'; x.voidAt = r.voidAt || todayStr(); x.refunded = true; voided++; }
          return;
        }
        if (r.edit) {   // v118: مدخل البيانات عدّل السعر المخصص لفاتورته
          const x = db.log.find(y => r.key ? rk(y) === r.key && Number(y.num) === Number(r.num) : y.by === 'partner' && !y.online && Number(y.num) === Number(r.num));   // v122: التعديل يحمل مفتاح الفاتورة لو كانت من سجل الدعم الفني
          if (x && isLive(x) && applyCustomPrices(db.settings, x, r.prices)) { x.pedit = r.date || todayStr(); repriced++; }
          return;
        }
        if (!r.num) return;
        (r.cat || []).forEach(c => { upsertCat(db.catalog, c); catChanged = true; });
        const rec = Object.assign({}, r, { by: 'partner' }); delete rec.cat;
        if (rec.online) fillOnlineCost(db, rec);   // فاتورة من المتجر: التكلفة والربح تنحسب من إعداداتك
        if (!db.log.some(x => rk(x) === rk(rec))) { db.log.push(rec); imported++; if (rec.online) importedOnline++; db.nextNum = Math.max(db.nextNum, Number(rec.num) + 1); }
      });
      db.log.sort((a, b) => (Number(a.num) || 0) - (Number(b.num) || 0));
      saveDb(db);   // انحفظت عند الدعم الفني أولاً، بعدين ننظف الملف المشترك
      // طلبات المتجر (واستردادها) تبقى 30 يومًا في الملف المشترك عشان تبقى ظاهرة في قسم «الطلبات» عند المالك وأحمد؛ استلامها مكرر آمن (نفس المفتاح)، والباقي يُنظَّف
      const cut = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
      return arr.filter(r => r && (r.online || r.void != null) && String(r.date || r.voidAt || '9999') >= cut);
    }, 'استلام فواتير مدخل البيانات');
    if (catChanged) pushSharedSoon();
    if (imported || voided || repriced) publishPointsSoon();
    const rq = await readJson(sync, 'requests.json', []);
    return { requests: Array.isArray(rq.data) ? rq.data : [], imported: imported, importedOnline: importedOnline, voided: voided, repriced: repriced };
  },
  async resolveRequest(d, pin) {
    await adminDb(pin); const sync = getSync(); if (!sync) throw new Error('الترقيم المشترك غير مفعّل');
    const old = Date.now() - 30 * 864e5;
    return updateJson(sync, 'requests.json', [], arr => {
      arr = Array.isArray(arr) ? arr : [];
      const x = arr.find(q => q.id === d.id); if (!x) return arr;
      if (d.approve) { x.status = 'approved'; x.reply = 'تمت الموافقة ✔ افتح التطبيق واختر رقمك الجديد'; x.doneAt = nowStr(); x.approvedTs = Date.now(); return arr; }
      x.status = 'done'; x.reply = String(d.reply || '').trim().slice(0, 400); x.doneAt = nowStr(); x.doneTs = Date.now();
      return arr.filter(q => q.status !== 'done' || !q.doneTs || q.doneTs > old);   // ينظّف الطلبات المنتهية الأقدم من 30 يوم
    }, 'رد الدعم الفني');
  },
  async editInvoice(d, pin) {
    const db = await adminDb(pin), S = db.settings;
    const r = db.log.find(x => rk(x) === d.key); if (!r) throw new Error('الفاتورة غير موجودة');
    if (!isLive(r)) throw new Error('الفاتورة ملغاة — ما تنعدّل');
    const old = r.items || [], sub0 = Number(r.sub) || old.reduce((a, i) => a + (+i.line || 0), 0), cost0 = (Number(r.total) || 0) - (Number(r.profit) || 0);
    let allW = true;
    const its = (d.items || []).map((it, i) => {
      if (it.gift) { const g = String(it.desc || '').trim(); if (!g) throw new Error('اكتب اسم الهدية'); return { desc: g, q: 1, unit: 0, line: 0, cost: 0, w: 0, h: 0, m: 0, sec: 0, type: 'واحدة', auto: false, dp: 0, gift: true, _d: 0, _s: 0 } }
      const oi = Number.isInteger(+it.oi) && it.oi !== '' && it.oi !== null ? +it.oi : -1, o = (oi >= 0 && old[oi]) || {}, isNew = !o.desc && !o.q && oi < 0, q = Math.max(0, Math.floor(+it.q || 0)), w = Math.max(0, +it.w || 0);
      const type = it.type === 'مجموعة' ? 'مجموعة' : 'واحدة';
      let cost, sugg = 0;
      if (w > 0) {   // وزن ووقت معروفين ← نحسب التكلفة والسعر المقترح من جديد
        const c = calcLocal(S, { desc: String(it.desc || '').trim() || o.desc, pid: o.pid, w: w, h: +it.h || 0, m: +it.m || 0, sec: +it.sec || 0, acc: +it.acc || 0, ha: it.ha, type: type, q: 1 });   // v124: الاسم يُمرَّر ليُحسب المقترح من سعر الموقع
        cost = c.cost; sugg = c.sugg;
      } else { allW = false; cost = o.cost !== undefined ? +o.cost : (sub0 > 0 && +o.q ? cost0 * (+o.line || 0) / sub0 / +o.q : 0); }
      const auto = !!it.auto && w > 0; let unit = auto ? sugg : Math.max(0, +it.unit || 0);
      if (isNew && q > 0) { if (!String(it.desc || '').trim()) throw new Error('اكتب وصف القطعة المضافة'); if (!(unit > 0)) throw new Error('اكتب سعر القطعة المضافة «' + String(it.desc).trim() + '»'); }
      let dp = Math.min(100, Math.max(0, +it.dp || 0));   // v47: الخصم % لكل قطعة (نفس منطق إنشاء الفاتورة)
      if (w > 0 && !auto && !(dp > 0) && sugg > 0 && unit > 0 && unit < sugg) { dp = Math.round((sugg - unit) / sugg * 1e6) / 1e4; unit = sugg; }   // v124: سعر أقل من المقترح ← خصم تلقائي (الإجمالي = سعرك بالضبط)
      return Object.assign({ desc: String(it.desc || '').trim() || o.desc || 'قطعة', color: String(it.color || '').slice(0, 160), q: q, unit: R2(unit), line: R2(unit * q), cost: R2(cost),
        w: w, h: +it.h || 0, m: +it.m || 0, sec: +it.sec || 0, type: type, auto: auto, dp: dp, _d: R2(unit * q * dp / 100), _s: sugg }, w > 0 && +it.acc > 0 ? { acc: R2(+it.acc) } : {}, it.an ? { an: String(it.an).slice(0, 90) } : {}, w > 0 && haList(it).length ? { ha: haList(it).join(',') } : {}, o.rm ? { rm: 1 } : {});   // 201: القطعة تبقى من صفحة ريمدي بعد التعديل
    }).filter(it => it.q > 0);
    if (!its.length) throw new Error('لازم تبقى قطعة واحدة على الأقل');
    if (!its.some(i => !i.gift)) throw new Error('لازم تبقى قطعة مدفوعة واحدة على الأقل مع الهدية');
    const sub = R2(its.reduce((a, i) => a + i.line, 0)), disc = R2(its.reduce((a, i) => a + i._d, 0)), total = R2(sub - disc);
    const sugg = allW ? R2(its.reduce((a, i) => a + (i.auto ? 0 : i._s * i.q), 0)) : r.sugg;
    its.forEach(i => { delete i._s; delete i._d; });
    if (d.pay !== undefined) { if (PAYS.indexOf(d.pay) >= 0) r.pay = d.pay; else delete r.pay; }
    Object.assign(r, { client: String(d.client || '').trim(), phone: String(d.phone || '').trim(), items: its, sub: sub, disc: disc, total: total, sugg: sugg,
      qty: its.reduce((a, i) => a + (i.gift ? 0 : i.q), 0), desc: its.map(i => withColor(i) + (i.gift ? ' (هدية)' : ' (' + i.q + ')')).join(' ، '),
      profit: R2(total - its.reduce((a, i) => a + i.cost * i.q, 0)), edited: todayStr() });
    if (r.rmdTotal != null && !r.spc) {   // 201: مبلغ ريمدي يُعاد حسابه من قطع صفحة ريمدي بعد التعديل (مثل المتجر)
      r.rmdTotal = R2(its.reduce((a, i) => a + (i.rm ? i.line : 0), 0));
      if (!(r.rmdTotal > 0)) { delete r.rmdTotal; if (r.src === 'REMEDY') delete r.src; }
    }
    saveDb(db); publishPointsSoon(); return true;
  },
  async editPrice(d) {   // v118: مدخل البيانات يعدّل السعر المخصص فقط في فواتيره، ويوصل التعديل للدعم الفني
    const db = loadDb(); if (db.role !== 'partner') throw new Error('NOT_PARTNER');
    let r = db.log.find(x => rk(x) === d.key && x.by === 'partner' && !x.online), shared = false;
    if (!r) { const o = pvOverlay(pvCache()).find(x => rk(x) === d.key); if (o) { r = JSON.parse(JSON.stringify(o)); shared = true; } }   // v122: فاتورة من سجل الدعم الفني (موقع/طلب خاص/برنامج)
    if (!r) throw new Error('الفاتورة غير موجودة');
    if (!isLive(r)) throw new Error('الفاتورة ملغاة — ما تنعدّل');
    const prices = (d.prices || []).map(p => ({ oi: +p.oi, d: String(p.d || ''), price: p.price === '' || p.price === null || p.price === undefined ? 0 : +p.price })).filter(p => Number.isInteger(p.oi) && p.price >= 0 && p.price <= 100000);
    if (!prices.length) throw new Error('ما تغيّر أي سعر');
    if (!getSync()) throw new Error('جوال مدخل البيانات غير مربوط — اطلب رمز ربط جديد من الدعم الفني');
    if (!applyCustomPrices(partnerSettings(db), r, prices)) throw new Error('ما تغيّر أي سعر');
    if (shared) { let ov = {}; try { ov = JSON.parse(localStorage.getItem('rax3d_pv_ov') || '{}') || {}; } catch (e) {} ov[d.key] = { row: r, date: todayStr() }; localStorage.setItem('rax3d_pv_ov', JSON.stringify(ov)); }
    db.pending.push(Object.assign({ num: r.num, by: 'partner', edit: true, prices: prices, ts: Date.now(), date: todayStr() }, shared ? { key: d.key } : {})); saveDb(db);
    flushPending().catch(() => {});
    return { num: r.num, total: r.total };
  },
  async setPrinter(d) {   // الطابعة التي طبعت الفاتورة (للتقارير): الدعم الفني فقط
    const db = loadDb(); if (db.role !== 'admin') throw new Error('NOT_ADMIN');
    const r = db.log.find(x => rk(x) === d.key); if (!r) throw new Error('الفاتورة غير موجودة');
    if (PRINTERS.includes(d.printer)) r.printer = d.printer; else delete r.printer;
    saveDb(db); return { ok: true };
  },
  async setStage(d) {   // مرحلة الطلب (0..4) للتتبّع في المتجر: الدعم الفني فقط
    const db = loadDb(); if (db.role !== 'admin') throw new Error('NOT_ADMIN');
    const r = db.log.find(x => rk(x) === d.key); if (!r) throw new Error('الفاتورة غير موجودة');
    r.stage = Math.max(0, Math.min(4, Math.floor(+d.stage) || 0));
    saveDb(db); publishPointsSoon(); if (r.online) ordSetStage(Number(r.num), r.stage).catch(() => {}); return { ok: true, stage: r.stage };
  },
  async setDelivery(d) {   // v213: تعديل بيانات التسليم (الطريقة، المكان، التاريخ المتوقع) من تبويب الطلبات: الدعم الفني فقط. ما يغيّر أي مبلغ
    const db = loadDb(); if (db.role !== 'admin') throw new Error('NOT_ADMIN');
    const mode = d.mode === 'delivery' || d.mode === 'pickup' ? d.mode : '', place = String(d.place || '').trim().slice(0, 120), date = /^\d{4}-\d{2}-\d{2}$/.test(String(d.dlvDate || '')) ? d.dlvDate : '';
    const put = x => { if (mode) x.mode = mode; else if (!x.online) delete x.mode; if (place) x.place = place; else delete x.place; if (date) x.dlvDate = date; else delete x.dlvDate; };
    const r = d.key ? db.log.find(x => rk(x) === d.key) : null, num = Number(d.num) || (r ? Number(r.num) : 0);
    if (r) { put(r); saveDb(db); }
    const online = r ? !!r.online : !!d.pend, sync = getSync();
    if (online && sync && num) {   // طلب المتجر: نفس التعديل في الملف المشترك عشان يوصل لجوال مدخل البيانات وللفاتورة لو ما انستلمت بعد
      try { await updateJson(sync, 'partner_log.json', [], arr => { if (!Array.isArray(arr)) return undefined; const x = arr.find(y => y && y.online && Number(y.num) === num); if (!x) return undefined; put(x); return arr; }, 'تعديل التسليم ORD-' + num); }
      catch (e) { if (!r) throw e; }
    } else if (!r) throw new Error(online ? 'المزامنة غير مفعّلة على هذا الجوال' : 'الفاتورة غير موجودة');
    if (!r) { const o = ORD.find(x => ordNum(x) === num); if (o) put(o); }
    else if (typeof DATA !== 'undefined' && DATA && DATA.log) { const m = DATA.log.find(x => rk(x) === d.key); if (m && m !== r) put(m); }   // نسخة الشاشة الحالية
    return { ok: true };
  },
  async markInvoice(d) {   // v99: علامتا الدعم الفني (دفع العميل / أُدخل للحساب) — للتتبع فقط، لا تدخل في أي حساب أو توزيع
    const db = loadDb(); if (db.role !== 'admin') throw new Error('NOT_ADMIN');
    const r = db.log.find(x => rk(x) === d.key); if (!r) throw new Error('الفاتورة غير موجودة');
    if (d.field === 'remsp') {   // بند 2.5 من اتفاقية ريمدي: طلب خاص جاء عن طريق ريمدي (رابطه أو كوده أو رفّه) يُحسب من مبيعات ريمدي وعليه العمولة
      if (d.on) { r.src = 'REMEDY'; r.spc = 1; } else if (r.spc) { delete r.src; delete r.spc; }
      saveDb(db); return { ok: true };
    }
    const f = ({ acct: 'acct', giftdone: 'giftdone' })[d.field] || 'paid';
    if (d.on) r[f] = todayStr(); else delete r[f];
    saveDb(db); return { ok: true };
  },
  async deleteInvoice(d, pin) {   // v69: حذف نهائي من السجل. لو كانت آخر فاتورة يرجع رقمها للعداد، وإلا يبقى الرقم فجوة (ما نغيّر أرقام فواتير صدرت للعملاء)
    const db = await adminDb(pin);
    const r = db.log.find(x => rk(x) === d.key); if (!r) throw new Error('الفاتورة غير موجودة');
    const n = Number(r.num), last = !db.log.some(x => x !== r && Number(x.num) >= n) && db.nextNum === n + 1;
    db.log = db.log.filter(x => x !== r);
    if (last) db.nextNum = n;
    saveDb(db);
    const sync = getSync();
    if (sync) {
      try { await updateJson(sync, 'partner_log.json', [], arr => { if (!Array.isArray(arr)) return undefined; const k = arr.filter(x => !(x && Number(x.num) === n)); return k.length === arr.length ? undefined : k }, 'حذف الفاتورة ' + n); } catch (e) {}
      if (last) { try { const c = await readCounter(sync); if (c.next === n + 1) await setCounter(sync, n); } catch (e) {} }
    }
    publishPointsSoon();
    return { num: n, freed: last };
  },
  async renumberGaps(d, pin) {   // v82: سد فجوات الترقيم (مثل ما بقي رقم 5 ناقص بعد حذف فاتورة تجريبية). الأرقام اللي أُرسلت للعملاء قبل تبقى على رسائلهم القديمة.
    const db = await adminDb(pin), sync = getSync(), pl = renumberPlan(db.log), plan = pl.plan;
    if (!plan.length) return { moved: 0, next: db.nextNum, map: [] };
    if (plan.some(x => x.r.by === 'partner' && !x.r.online)) throw new Error('فيه فواتير كتبها مدخل البيانات بعد الفجوة، ما تنتقل تلقائيًا');   // طلبات المتجر تنحفظ بعلامة «مدخل البيانات» لكنها من الـWorker وتنتقل عادي
    if (sync) {
      const inbox = await readJson(sync, 'partner_log.json', []);
      if (Array.isArray(inbox.data) && inbox.data.some(x => x && !x.online && x.void == null)) throw new Error('فيه فواتير ما انستلمت من مدخل البيانات: افتح الإحصائيات ثم أعد المحاولة');
      const targets = new Set(plan.map(x => x.to));
      for (const x of plan) {   // 1) ملفات الطلبات (المتجر) تنكتب برقمها الجديد، وعلامة الطلب تتحدث
        if (!x.r.online) continue;
        const o = await ghFile(sync, 'online/ORD-' + x.from + '.json'); if (o) { o.data.num = x.to; await ghPut(sync, 'online/ORD-' + x.to + '.json', o.data, 'ترقيم الطلب ORD-' + x.to); }
        const pid = String(x.r.payId || ''), mk = pid ? 'online/' + (pid.startsWith('cod_') ? pid : 'pay_' + pid) + '.json' : '';
        if (mk) { const m = await ghFile(sync, mk); if (m) { m.data.num = x.to; await ghPut(sync, mk, m.data, 'تحديث رقم الطلب ' + x.to); } }
      }
      for (const x of plan) if (x.r.online && !targets.has(x.from)) await ghDel(sync, 'online/ORD-' + x.from + '.json', 'حذف الرقم القديم ORD-' + x.from);   // 2) الأرقام القديمة اللي ما أحد ينتقل لها
    }
    plan.forEach(x => { x.r.was = x.from; x.r.num = x.to; });
    db.log.sort((a, b) => (Number(a.num) || 0) - (Number(b.num) || 0)); db.nextNum = pl.next; saveDb(db);
    if (sync) await setCounter(sync, pl.next);
    publishPointsSoon(); return { moved: plan.length, next: pl.next, map: plan.map(x => [x.from, x.to]) };
  },
  async voidInvoice(d, pin) {   // v47: «إلغاء» بدل الحذف — الرقم يبقى، الحالة ملغاة، وتطلع من المجاميع والنقاط
    const db = await adminDb(pin);
    const r = db.log.find(x => rk(x) === d.key); if (!r) throw new Error('الفاتورة غير موجودة');
    if (!isLive(r)) return { num: r.num };
    r.status = 'ملغاة'; r.voidAt = todayStr();
    saveDb(db); publishPointsSoon();
    return { num: r.num };
  }
};
function callApi_(name, args, ctx) {
  setTimeout(() => {
    Promise.resolve().then(() => API[name](...args))
      .then(r => ctx.ok && ctx.ok(r), e => ctx.fail && ctx.fail(e));
  }, 0);
}
function makeRunner_() {
  const ctx = { ok: null, fail: null };
  const p = new Proxy({}, { get(_, name) {
    if (name === 'withSuccessHandler') return f => { ctx.ok = f; return p; };
    if (name === 'withFailureHandler') return f => { ctx.fail = f; return p; };
    return (...args) => callApi_(name, args, ctx);
  }});
  return p;
}
window.google = { script: {} };
Object.defineProperty(window.google.script, 'run', { get: makeRunner_ });

// ================= صنع فاتورة PDF داخل الجوال =================
const LOGO_SRC = 'data:image/png;base64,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';
let logoImg = null;
function getLogo() {
  if (logoImg) return Promise.resolve(logoImg);
  return new Promise(res => { const im = new Image(); im.onload = () => { logoImg = im; res(im); }; im.onerror = () => res(null); im.src = LOGO_SRC; });
}
// ===== نقاط الولاء: كل ريال = نقطة، تنحسب من سجل الفواتير حسب رقم جوال العميل =====
function normPhone(v) { let d = String(v || '').replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g, ''); if (d.startsWith('00966')) d = d.slice(5); else if (d.startsWith('966')) d = d.slice(3); if (d.length === 9 && d[0] === '5') d = '0' + d; return d; }
function loyalty(phone, r) {   // يرجع { earned: نقاط هذي الفاتورة, balance: الرصيد حتى هذي الفاتورة (أو الحين لو ما فيه فاتورة) }
  const ph = normPhone(phone); if (ph.length < 9) return null;
  const log = (loadDb().log || []); let bal = r ? 0 : ptsBalanceFor(ph);
  for (const x of (r ? log : [])) { if (isLive(x) && normPhone(x.phone) === ph) bal += Math.floor(+x.total || 0); if (r && x === r) break; if (r && rk(x) === rk(r)) break; }
  return { earned: r && isLive(r) ? Math.floor(+r.total || 0) : 0, balance: bal };
}
// ===== مستويات الولاء (فكرة المالك 6، 11-16): برونزي / ذهبي / أسطوري حسب إجمالي مشتريات العميل (الفواتير غير الملغاة). نفس الحدود في المتجر (TIERS في app.js): غيّرها في المكانين =====
const TIERS = [['برونزي', '🥉', 0], ['ذهبي', '🥇', 1000], ['أسطوري', '👑', 3000]];   // [الاسم، الشارة، الحد الأدنى بالريال]
const tierIdx = spend => TIERS.reduce((a, t, i) => spend >= t[2] ? i : a, 0);
function spendByPhone(log) { const m = new Map(); (log || []).forEach(r => { if (!isLive(r)) return; const ph = normPhone(r.phone); if (ph.length < 9) return; m.set(ph, (m.get(ph) || 0) + (Number(r.total) || 0)); }); return m; }
let SPM = new Map();   // إجمالي المشتريات لكل جوال، يُحدَّث في ordRender
const tierTag = r => { const ph = normPhone(r.phone); if (ph.length < 9 || !SPM.has(ph)) return ''; const t = TIERS[tierIdx(SPM.get(ph))]; return ` <span class="tag p" title="مستوى الولاء">${t[1]} ${t[0]}</span>`; };
// ===== ربحية الطابعات والألوان (فكرة المالك 7، 11-16) =====
const PRINTERS = ['P2S'];   // قرار المالك (11-16): عنده طابعة واحدة فقط P2S دائمًا؛ كل الفواتير تُنسب لها، وقائمة «الطابعة» تظهر فقط لو أُضيفت طابعة ثانية هنا
const colorKey = c => { const k = String(c || '').trim(); return STK_BYN[CN(k)] || k || 'بدون لون'; };
function itemEcon(r) {   // ربح كل سطر = قيمته − كلفته − حصته من الخصم؛ وقت الطباعة والوزن من بيانات السطر (للوحدة × العدد)
  const its = r.items || [], sub = its.reduce((a, i) => a + (Number(i.line) || 0), 0) || 1, disc = Number(r.disc) || 0;
  return its.map(i => { const q = Number(i.q) || 1, line = Number(i.line) || 0; return { color: colorKey(i.color), p: line - (Number(i.cost) || 0) * q - disc * line / sub, hrs: ((+i.h || 0) + (+i.m || 0) / 60 + (+i.sec || 0) / 3600) * q, g: (+i.w || 0) * q }; });
}
function econHtml(rs) {
  const pr = new Map(), cl = new Map(); let noTime = 0;
  rs.forEach(r => {
    const e = itemEcon(r), hrs = e.reduce((a, x) => a + x.hrs, 0), key = PRINTERS.includes(r.printer) ? r.printer : (PRINTERS.length === 1 ? PRINTERS[0] : 'غير محدد');
    if (!hrs) noTime++;
    const o = pr.get(key) || { n: 0, h: 0, p: 0 }; o.n++; o.h += hrs; o.p += Number(r.profit) || 0; pr.set(key, o);
    e.forEach(x => { const c = cl.get(x.color) || { g: 0, p: 0, n: 0 }; c.g += x.g; c.p += x.p; c.n++; cl.set(x.color, c); });
  });
  const prRows = [...pr].sort((a, b) => b[1].p - a[1].p).map(([k, o]) => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;border-top:1px solid var(--line);padding:7px 0"><span>${esc(k)} <span style="color:var(--mute)">· ${o.n} فاتورة${o.h ? ' · ' + fmt(R2(o.h)) + ' ساعة' : ''}</span></span><b style="direction:ltr">${fmt(R2(o.p))}${o.h ? ' <small style="color:var(--mute)">(' + fmt(R2(o.p / o.h)) + '/س)</small>' : ''}</b></div>`).join('');
  const clRows = [...cl].sort((a, b) => b[1].p - a[1].p).slice(0, 8).map(([k, o]) => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;border-top:1px solid var(--line);padding:7px 0"><span>${esc(k)} <span style="color:var(--mute)">· ${o.n} سطر${o.g ? ' · ' + fmt(Math.round(o.g)) + ' غ' : ''}</span></span><b style="direction:ltr">${fmt(R2(o.p))}${o.g ? ' <small style="color:var(--mute)">(' + fmt(R2(o.p / o.g * 100)) + '/100غ)</small>' : ''}</b></div>`).join('');
  const none = PRINTERS.length > 1 && !PRINTERS.some(p => pr.has(p)) ? '<p class="hint" style="margin:8px 0 0">اختر الطابعة في كل فاتورة (قائمة «🖨 الطابعة» في السجل) لتظهر ربحية كل جهاز.</p>' : '';
  return `<div class="period"><h3>🖨 ربحية الطابعات (آخر 30 يومًا)</h3>${prRows || '<p class="hint" style="margin:0">لا فواتير.</p>'}${none}${noTime ? `<p class="hint" style="margin:8px 0 0">${noTime} فاتورة بلا وقت طباعة مسجّل، فلا تدخل في الربح/ساعة.</p>` : ''}</div>
  <div class="period"><h3>🎨 ربحية الألوان (آخر 30 يومًا)</h3>${clRows || '<p class="hint" style="margin:0">لا فواتير.</p>'}<p class="hint" style="margin:8px 0 0">ربح السطر = قيمته − كلفته − حصته من الخصم. الأقواس: الربح لكل 100 غرام.</p></div>`;
}
// ===== تصويت الأسبوع (فكرة المالك 8، 11-16): الخيارات من أقسام المتجر الحالية فقط (لا قسم جديد). poll.json في المستودع الخاص، والنتائج من الـ worker =====
const SHOP_CATS = ['الإضاءات', 'الديكور', 'إكسسوارات المكتب', 'إكسسوارات القهوة', 'سناك وضيافة', 'ميداليات', 'إكسسوارات السيارة', 'ألعاب وقيمرز', 'التوزيعات'];   // نفس أسماء أقسام المتجر (CAT_ORDER في app.js) بدون «التخفيضات»؛ عدّلها لو تغيّرت الأقسام
async function renderPoll() {
  const box = document.getElementById('pollBox'); if (!box) return;
  const end0 = dayOff(DATA.today, -7);
  box.innerHTML = `<div class="period"><h3>🗳️ تصويت الأسبوع على القسم القادم</h3><div id="pollNow" class="hint" style="margin:0 0 10px">جاري جلب التصويت الحالي…</div>
    <label for="pollT">السؤال</label><input id="pollT" maxlength="80" value="من أي قسم تبي القطعة الجاية؟">
    <label>الأقسام المشاركة (من أقسام المتجر فقط)</label><div id="pollOpts" style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${SHOP_CATS.map(c => `<label style="display:flex;gap:6px;align-items:center;margin:0;font-size:13px"><input type="checkbox" value="${esc(c)}" style="width:auto"> ${esc(c)}</label>`).join('')}</div>
    <label for="pollE">آخر يوم للتصويت</label><input type="date" id="pollE" value="${end0}">
    <div class="tools"><button class="save" id="pollGo" style="flex:1">📣 نشر التصويت</button><button class="ghost" id="pollStop" style="flex:1">⏹ إيقاف</button></div><div class="hint" id="pollMsg"></div></div>`;
  const msg = t => { document.getElementById('pollMsg').textContent = t; };
  document.getElementById('pollGo').onclick = async () => {
    const opts = [...box.querySelectorAll('#pollOpts input:checked')].map(x => x.value), title = document.getElementById('pollT').value.trim().slice(0, 80), end = document.getElementById('pollE').value;
    if (opts.length < 2 || opts.length > 6) return msg('اختر من 2 إلى 6 أقسام.'); if (!title) return msg('اكتب السؤال.'); if (!/^\d{4}-\d{2}-\d{2}$/.test(end) || end < DATA.today) return msg('اختر تاريخ نهاية اليوم أو بعده.');
    const sync = getSync(); if (!sync) return msg('اربط الترقيم المشترك أولاً (الإحصائيات ← الترقيم المشترك).');
    try { await updateJson(sync, 'poll.json', null, () => ({ id: 'P' + Date.now(), title, opts, end, at: new Date().toISOString() }), 'تصويت جديد'); msg('✔ نُشر التصويت، يظهر في المتجر خلال دقيقة.'); } catch (e) { msg('تعذّر النشر: ' + ((e && e.message) || e)); }
  };
  document.getElementById('pollStop').onclick = async () => {
    const sync = getSync(); if (!sync) return msg('اربط الترقيم المشترك أولاً.');
    try { await updateJson(sync, 'poll.json', null, () => ({ id: '', title: '', opts: [], end: '', at: new Date().toISOString() }), 'إيقاف التصويت'); msg('✔ أُوقف التصويت.'); } catch (e) { msg('تعذّر الإيقاف: ' + ((e && e.message) || e)); }
  };
  try {
    const j = await (await fetch(PAY_API + '/poll', { cache: 'no-store' })).json(), now = document.getElementById('pollNow');
    if (j && j.ok && j.poll) { const rows = j.poll.opts.map(o => [o, (j.c && j.c[o]) | 0]).sort((a, b) => b[1] - a[1]), tot = rows.reduce((a, x) => a + x[1], 0); now.innerHTML = `<b>${esc(j.poll.title)}</b> (يغلق ${esc(j.poll.end)}) · ${tot} صوت<br>` + rows.map(x => esc(x[0]) + ' <b>' + x[1] + '</b>').join(' · '); }
    else now.textContent = 'لا يوجد تصويت نشط الآن.';
  } catch (e) { document.getElementById('pollNow').textContent = 'تعذّر جلب التصويت الحالي (تأكد من الاتصال).'; }
}
// ===== بطاقات الولاء في المتجر (المالك 12-04): نصوص البطاقات الثلاث وفقاعاتها تُحرَّر هنا، وتُحفظ في loyalty.json (المستودع الخاص) ويقرؤها الـ worker (/loyalty) فيعرضها المتجر. حدود النقاط (1000/3000/5000) ثابتة ومن PTS_RULES، لا تُعدَّل من هنا =====
const LOY_DEF = { cards: [
  { id: 'disc', on: true, t: 'خصم 10 ريال', s: 'كل 1000 نقطة', l: ['كل 1000 نقطة = خصم 10 ريال على طلبك.', 'تكسب نقطة على كل ريال تدفعه.', 'إذا بلغ رصيدك 1000 نقطة أو أكثر يظهر لك خيار الاستبدال عند إرسال طلبك.'], te: 'SAR 10 off', se: 'Every 1000 points', le: ['Every 1000 points = SAR 10 off your order.', 'You earn 1 point for every riyal you pay.', 'With 1000+ points the redeem option appears when you send your order.'] },
  { id: 'ship', on: true, t: 'توصيل مجاني', s: 'عند اختيار التوصيل', l: ['3000 نقطة = توصيل مجاني (تُلغى رسوم التوصيل).', 'يظهر الخيار عند اختيارك التوصيل.'], te: 'Free delivery', se: 'When you choose delivery', le: ['3000 points = free delivery (the delivery fee is waived).', 'The option shows when you choose delivery.'] },
  { id: 'free', on: true, t: 'قطعة مجانية', s: 'بقيمة حتى 250 ريال', l: ['5000 نقطة = قطعة مجانية بقيمة حتى 250 ريال.'], te: 'Free piece', se: 'Worth up to SAR 250', le: ['5000 points = a free piece worth up to SAR 250.'] }],
  notes: ['تنتهي كل نقطة بعد 12 شهراً من تاريخ كسبها.', 'النقاط لا تُستبدل بمبالغ مالية.'], ne: ['Each point expires 12 months after it is earned.', 'Points cannot be exchanged for money.'] };
async function renderLoy() {
  const box = document.getElementById('loyBox'); if (!box) return;
  const sync = getSync(); let cfg = LOY_DEF;
  if (sync) { try { const r = await readJson(sync, 'loyalty.json', null); if (r.data && Array.isArray(r.data.cards)) cfg = r.data; } catch (e) {} }
  const cd = id => (cfg.cards || []).find(x => x && x.id === id) || LOY_DEF.cards.find(x => x.id === id), nm = { disc: 'البطاقة الأولى: ' + PTS_RULES.discPts + ' نقطة', ship: 'البطاقة الثانية: ' + PTS_RULES.shipPts + ' نقطة', free: 'البطاقة الثالثة: ' + PTS_RULES.freePts + ' نقطة' }, ta = (id, v, r) => `<textarea id="${id}" rows="${r}" style="width:100%">${esc((v || []).join('\n'))}</textarea>`;
  box.innerHTML = `<div class="period"><h3>💳 بطاقات الولاء في المتجر</h3><p class="hint" style="margin:0 0 8px">عدّل نص كل بطاقة وفقاعتها (سطر لكل نقطة). عدد النقاط للاستبدال ثابت ولا يتغير من هنا. يظهر التعديل في المتجر خلال دقيقة.</p>
    ${LOY_DEF.cards.map(d => { const c = cd(d.id); return `<div style="border:1px solid var(--line);border-radius:12px;padding:10px;margin-bottom:10px" data-lc="${d.id}"><label style="display:flex;gap:6px;align-items:center;margin:0 0 6px"><input type="checkbox" class="lcOn" ${c.on === false ? '' : 'checked'} style="width:auto"> <b>${nm[d.id]}</b> (إظهار)</label>
      <label>العنوان</label><input class="lcT" maxlength="60" value="${esc(c.t)}"><label>السطر الصغير</label><input class="lcS" maxlength="80" value="${esc(c.s)}"><label>تفاصيل الفقاعة (سطر لكل نقطة)</label>${ta('lcL' + d.id, c.l, 4).replace('<textarea', '<textarea class="lcL"')}
      <label>English title</label><input class="lcTe" maxlength="60" dir="ltr" value="${esc(c.te || '')}"><label>English sub</label><input class="lcSe" maxlength="80" dir="ltr" value="${esc(c.se || '')}"><label>English details (one per line)</label>${ta('lcLe' + d.id, c.le, 3).replace('<textarea', '<textarea dir="ltr" class="lcLe"')}</div>`; }).join('')}
    <label>ملاحظات عامة (تظهر أسفل البطاقات وفي كل فقاعة، سطر لكل ملاحظة)</label>${ta('lyN', cfg.notes, 3)}<label>English notes</label>${ta('lyNe', cfg.ne, 3).replace('<textarea', '<textarea dir="ltr"')}
    <div class="tools"><button class="save" id="lyGo" style="flex:1">💾 نشر في المتجر</button><button class="ghost" id="lyReset" style="flex:1">↩️ الافتراضي</button></div><div class="hint" id="lyMsg"></div></div>`;
  const msg = t => { document.getElementById('lyMsg').textContent = t; }, lines = el => el.value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 8);
  const save = async data => { const sy = getSync(); if (!sy) return msg('اربط الترقيم المشترك أولاً (الإحصائيات ← الترقيم المشترك).'); try { await updateJson(sy, 'loyalty.json', null, () => data, 'بطاقات الولاء'); msg('✔ نُشر، يظهر في المتجر خلال دقيقة.'); return true; } catch (e) { msg('تعذّر النشر: ' + ((e && e.message) || e)); } };
  document.getElementById('lyGo').onclick = () => {
    const cards = [...box.querySelectorAll('[data-lc]')].map(el => ({ id: el.dataset.lc, on: el.querySelector('.lcOn').checked, t: el.querySelector('.lcT').value.trim().slice(0, 60), s: el.querySelector('.lcS').value.trim().slice(0, 80), l: lines(el.querySelector('.lcL')), te: el.querySelector('.lcTe').value.trim().slice(0, 60), se: el.querySelector('.lcSe').value.trim().slice(0, 80), le: lines(el.querySelector('.lcLe')) }));
    if (cards.some(c => !c.t)) return msg('اكتب عنوانًا لكل بطاقة.'); if (!cards.some(c => c.on)) return msg('أبقِ بطاقة واحدة على الأقل ظاهرة.');
    save({ v: 1, cards, notes: lines(document.getElementById('lyN')), ne: lines(document.getElementById('lyNe')), at: new Date().toISOString() });
  };
  document.getElementById('lyReset').onclick = async () => { if (!confirm('ترجيع نصوص البطاقات للافتراضي؟')) return; if (await save(Object.assign({ v: 1, at: new Date().toISOString() }, JSON.parse(JSON.stringify(LOY_DEF))))) renderLoy(); };
}
// ===== طلبات الموقع (طلب المالك 11-17): قسم «الطلبات» للدعم الفني ومدخل البيانات معًا. المصدر partner_log.json (الـ worker يضيف كل طلب من الموقع)، والمرحلة في order_stages.json المشترك (يقرأها الـ worker فيراها العميل في المتجر) =====
let ORD = [], ORD_ST = {}, ORD_FS = new Set(), ORD_OK = false, ORD_REM = false;   // ORD_FS: مرشّحات متعددة (0-4 مراحل، 9 ملغاة، 10 دفع العميل، 11 لم يدفع، 12 لم يدخل الحساب)
const ordNum = r => Number(r.num);
async function ordLoad() {
  const sync = getSync(); if (!sync) { document.getElementById('ordSync').textContent = 'اربط الترقيم المشترك أولاً (الإحصائيات ← الترقيم المشترك) لتظهر الطلبات.'; return false; }
  try {
    const [pl, sg] = await Promise.all([readJson(sync, 'partner_log.json', []), readJson(sync, 'order_stages.json', { v: 1, o: {} })]);
    const arr = Array.isArray(pl.data) ? pl.data : [], voided = new Set(arr.filter(x => x && x.void != null).map(x => Number(x.void)));
    ORD = arr.filter(x => x && x.online && !voided.has(ordNum(x))).sort((a, b) => ordNum(b) - ordNum(a)); ORD_ST = (sg.data && sg.data.o) || {}; ORD_OK = true;
    document.getElementById('ordSync').textContent = 'آخر تحديث ' + nowStr(); return true;
  } catch (e) { document.getElementById('ordSync').textContent = 'تعذّر جلب الطلبات: ' + ((e && e.message) || e); return false; }
}
const ordPay = r => { const dp = onlineDep(r); return dp ? '💳 عربون ' + dp.pct + '% مدفوع ' + fmt(dp.paid) + ' ريال · ⏳ المتبقي عند الاستلام ' + fmt(dp.rest) + ' ريال' : ordPay0(r); };
const ordPay0 = r => r.cod ? '💵 دفع عند الاستلام' : r.pay === 'paid' ? '✅ مدفوع (تأكيد يدوي)' : '💳 دفع إلكتروني';
const ordMode = r => r.pickupAt === 'ريمدي' ? '🏪 استلام من فرع ريمدي (بدون توصيل)' : r.pickupAt === 'ريمدي (جزئي)' ? '🏪 قطع ريمدي من فرعه + ' + (r.mode === 'delivery' ? '🚚 توصيل لبقية القطع' : '🤝 استلام بقية القطع') : r.mode === 'delivery' || (r.mode == null && !r.cod && Number(r.ship) > 0) ? '🚚 توصيل' : '🤝 استلام مباشر';
const clampSt = v => Math.max(0, Math.min(4, Math.floor(+v) || 0));
const ORD_LOC = {};   // مرحلة غيّرتها الآن: تبقى دقيقتين حتى لا تعيدها قراءة الملف المشترك القديمة قبل ما تنكتب
const ordSt = r => {   // المرحلة: تغيير حديث ← الملف المشترك (طلبات المتجر) ← الفاتورة نفسها ← بلا مرحلة: أقدم من 10 أيام = «تم التسليم» (نفس ما يراه العميل في المتجر)
  const n = String(ordNum(r)), l = ORD_LOC[n]; if (l && Date.now() - l.t < 120000) return l.st;
  const o = ORD_ST[n]; if (o) return clampSt(o.st);
  if (r.stage != null) return clampSt(r.stage);
  return (Date.now() - (Date.parse(r.date) || Date.now())) / 864e5 > 10 ? 4 : 0;
};
function ordCounts() { const c = [0, 0, 0, 0, 0]; ORD.forEach(r => { c[ordSt(r)]++; }); return c; }
// ===== قائمة الطلبات الموحّدة (طلب المالك 11-21): كل الفواتير القديمة والجديدة هنا بدل «السجل»، مع مرشّح المراحل وبطاقة «بانتظار الإدخال للحساب» =====
let ORD_LIM = 40;   // عدد البطاقات المعروضة؛ «عرض المزيد» يزيده
function ordAll() {   // كل الفواتير (الأحدث أولًا) + طلبات المتجر التي لم تُستلم كفاتورة بعد
  const have = new Set(DATA.log.filter(x => x.online).map(x => Number(x.num)));
  const pend = ORD.filter(r => !have.has(ordNum(r))).map(r => Object.assign({}, r, { _pending: true }));
  return DATA.log.concat(pend).sort((a, b) => (Number(b.num) || 0) - (Number(a.num) || 0));
}
function ordFilterOk(r) {   // مرشّحات متعددة: داخل المجموعة الواحدة «أو»، وبين المجموعات «و» (مراحل/ملغاة، دفع، إدخال الحساب)
  const F = ORD_FS; if (!F.size) return true; const lv = isLive(r);
  if ([0, 1, 2, 3, 4, 9].some(k => F.has(k)) && !((F.has(9) && !lv) || (lv && F.has(ordSt(r))))) return false;
  if ((F.has(10) || F.has(11)) && !(lv && !r._pending && ((F.has(10) && r.paid) || (F.has(11) && !r.paid)))) return false;
  if (F.has(12) && !(lv && !r._pending && !r.acct)) return false;
  return true;
}
const ordMonth = r => /^\d{4}-\d{2}/.test(String(r.date || '')) ? String(r.date).slice(0, 7) : '';
function ordCard(r, bal) {
  const live = isLive(r), pend = !!r._pending, K = esc(rk(r)), N = esc(String(r.num)), st = ordSt(r), ph = normPhone(r.phone);
  const loss = live && !pend && Number(r.profit) < -0.005, gp = pend ? 0 : gapOf(r), pp = pend ? 0 : pts(r);
  const bad = 'style="color:var(--bad);border-color:var(--bad)"';
  const tags = tierTag(r)
    + (r.online ? '<span class="tag p">' + (r.cod ? '🚚 المتجر · عند الاستلام' : onlineDep(r) ? '🛒 المتجر · عربون' : '🛒 المتجر') + '</span>' : r.by === 'partner' ? '<span class="tag p">📝 مدخل البيانات</span>' : '')
    + (r.src === 'REMEDY' ? '<span class="tag p">'+'<span class="rlg"><img src="remedy-logo.png" alt="ريمدي"></span>'+'</span>' : '')
    + (pend ? '<span class="tag">⏳ لم تُستلم كفاتورة بعد</span>' : '')
    + (r.edited ? '<span class="tag">معدّلة</span>' : '')
    + (loss ? `<span class="tag" ${bad}>⚠️ بيعت بأقل من التكلفة ${fmt(-r.profit)} ريال</span>` : '')
    + (gp > 0.005 ? `<span class="tag" ${bad}>📉 خصم عن المقترح ${fmt(gp)} ريال</span>` : '')
    + (!live ? `<span class="tag" ${bad}>🚫 ملغاة</span>` : '')
    + (pp ? '<span class="tag" style="color:var(--gold-t)">⭐ +' + pp + '</span>' : '')
    + (bal != null && ph.length >= 9 ? '<span class="tag p adm">رصيد ⭐ ' + bal + '</span>' : '');
  const pay = r.online || pend ? ordPay(r) + ' · ' + ordMode(r) : (r.pay && PAY_LBL[r.pay] ? '💳 ' + PAY_LBL[r.pay] : '');
  const wa = live && (r.online || ordWaPhone(r.phone));
  const prn = PRINTERS.length > 1 && !pend ? `<label>🖨 الطابعة <select data-prn data-key="${K}"><option value="">غير محدد</option>${PRINTERS.map(p => `<option${r.printer === p ? ' selected' : ''}>${p}</option>`).join('')}</select></label>` : '';
  const marks = pend ? '' : `<label><input type="checkbox" data-mk="paid" data-key="${K}"${r.paid ? ' checked' : ''}> 💰 دفع العميل</label><label><input type="checkbox" data-mk="acct" data-key="${K}"${r.acct ? ' checked' : ''}> 🏦 أُدخل للحساب</label>` + (live ? `<label><input type="checkbox" data-mk="remsp" data-key="${K}"${r.src === 'REMEDY' ? ' checked' : ''}${r.src === 'REMEDY' && !r.spc ? ' disabled' : ''}> 🤝 طلب خاص من ريمدي (بند 2.5)</label>` : '');
  const dv = dlvInfo(r);   // v213: بيانات التسليم قابلة للتعديل (الدعم الفني)
  const dlvEd = live ? `<div class="dlvEd" data-dlvw="${K}" data-num="${N}"${pend ? ' data-pend="1"' : ''}><b>🚚 التسليم</b> <select data-dlvf="mode"><option value=""${dv.mode ? '' : ' selected'}>غير محدد</option><option value="pickup"${dv.mode === 'pickup' ? ' selected' : ''}>استلام</option><option value="delivery"${dv.mode === 'delivery' ? ' selected' : ''}>توصيل</option></select> <label>📅 التاريخ المتوقع <input type="date" data-dlvf="date" value="${esc(dv.date)}"></label> <label>📍 المكان <input type="text" data-dlvf="place" maxlength="120" value="${esc(dv.place)}" placeholder="المدينة والحي"></label> <button type="button" class="pdf" data-dlvsave>حفظ التسليم</button></div>` : '';
  const gift = live && r.gift ? `<label><input type="checkbox" data-mk="giftdone" data-key="${K}"${r.giftdone ? ' checked' : ''}> 🎁 هدية مفاجأة (وصل العميل للمستوى ${esc(r.gift)}) تم تسليمها</label>` : '';
  return `<div class="row"${loss ? ' style="border-color:var(--bad)"' : ''}>
    <div class="row-h"><b>${esc(r.client || 'بدون اسم')}</b><span class="amt"${!live ? ' style="text-decoration:line-through;opacity:.55"' : ''}>${fmt(Number(r.total) || 0)} ريال</span></div>
    <div class="otags">${tags}</div>
    <p>${remDescHtml(r)}</p>
    <div class="meta"><span><b dir="ltr" style="color:var(--gold-t)">ORD-${N}</b> &nbsp; ${esc(r.date || '')}${r.phone ? ' &nbsp; <a href="tel:' + esc(r.phone) + '" dir="ltr">' + esc(r.phone) + '</a>' : ''}${r.code ? ' &nbsp; <span dir="ltr">' + esc(r.code) + '</span>' : ''}</span></div>
    ${pay ? `<div class="hint" style="margin:6px 0 0">${pay}</div>` : ''}
    ${live ? `<div class="ostp${st === 4 ? ' done' : ''}"><span class="bar5">${[0, 1, 2, 3, 4].map(i => `<i${i <= st ? ' class="on"' : ''}></i>`).join('')}</span><span>${esc(STAGES[st])}</span></div>` : ''}
    <div class="acts">${wa ? `<button type="button" class="pdf" data-owa="${N}">💬 أرسل الفاتورة + رابط المتابعة</button>` : ''}${wa && !pend && rvItems(r).length ? `<button type="button" class="pdf" data-orv="${N}">⭐ اطلب تقييم المنتج</button>` : ''}${live && !pend ? `<button class="pdf dl adm" data-ed="${K}">✏️ تعديل</button><button class="pdf dl pt" data-ed="${K}">✏️ تعديل السعر</button>` : ''}${pend ? '' : `<button class="pdf" data-qr="${K}">🏷️ ملصق QR</button>`}${r.online || pend || (r.items || []).some(i => i.pid) ? `<button type="button" class="pdf" data-o3mf="${N}" hidden>⬇️ تحميل ملف 3MF</button>` : ''}<button class="pdf" data-dl="1" data-num="${pend ? N : K}"${pend ? ' data-pend="1"' : ''}>📄 PDF</button>${isRem(r) && !pend ? `<button class="pdf adm" data-dli="${K}">🧾 الفاتورة الداخلية</button>` : ''}</div>
    ${live ? `<div class="mk"><label class="ostg">📦 مرحلة الطلب (للعميل في المتجر) <select data-stg data-key="${K}" data-num="${N}">${STAGES.map((n, i) => `<option value="${i}"${st === i ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div><div class="adm mk">${prn}${marks}${gift}</div><div class="adm mk">${dlvEd}</div>` : ''}
  </div>`;
}
// ===== كشف ريمدي (المالك 12-01): طلبات المتجر القادمة من رابط/QR ريمدي (src = REMEDY) =====
// عقد ريمدي: عمولته 25% من سعر البيع الفعلي بعد الخصم (دون التوصيل)، شاملة الضريبة؛ الطلبات الملغاة أو المستردة تُستبعد.
// ما لنا = المدفوع − عمولته. «تم السداد» لكل شهر يُحفظ على هذا الجهاز فقط (localStorage) لحساب «ما علينا لريمدي».
const REMEDY_RATE = 0.25, REM_PAID_KEY = 'rax3d_remedy_paid';
// ===== نطاق ريمدي (المالك 12-02): عمولة ريمدي تُخصم من ربح طلباتها في الإحصائيات =====
const REM_LOGO = '<span class="rlg"><img src="remedy-logo.png" alt="ريمدي"></span>';   // شعار ريمدي في الإحصائيات (200)
let SC = 'all';   // all | rax (طلبات راكس فقط) | rem (طلبات ريمدي فقط)
const isRem = r => r.src === 'REMEDY';
const remComm = r => isRem(r) ? r2(r2(remBase(r)) * REMEDY_RATE) : 0;
// ===== الطلب المختلط (المالك 12-12، النسخة 201): قطع صفحة ريمدي في قسم ريمدي، وباقي قطع الطلب نفسه في قسم راكس =====
// العرض فقط: الفاتورة تبقى واحدة كاملة للعميل (PDF) وفي «الكل»؛ القسمان يعرضان جزء كل واحد منهما.
const remMixed = r => isRem(r) && !r.spc && (r.items || []).some(i => i.rm) && (r.items || []).some(i => !i.rm);
const remItemsProfit = r => { const e = itemEcon(r); return (r.items || []).reduce((a, i, k) => a + (i.rm ? e[k].p : 0), 0); };
const remProfit = r => remMixed(r) ? remItemsProfit(r) : Number(r.profit) || 0;   // ربحنا من قطع ريمدي قبل العمولة
function remPart(r, rem) {   // جزء ريمدي (rem=true) أو جزء راكس من فاتورة مختلطة
  const its = (r.items || []).filter(i => !!i.rm === rem), rt = r2(remBase(r)), rp = remItemsProfit(r), c = remComm(r);
  const o = Object.assign({}, r, { items: its, qty: its.reduce((a, i) => a + (i.gift ? 0 : Number(i.q) || 0), 0),
    desc: its.map(i => withColor(i) + (i.gift ? ' (هدية)' : ' (' + i.q + ')')).join(' ، '), _part: rem ? 'rem' : 'rax' });
  if (rem) Object.assign(o, { total: rt, profit: r2(rp - c), comm: c });
  else { Object.assign(o, { total: r2((Number(r.total) || 0) - rt), profit: r2((Number(r.profit) || 0) - rp), comm: 0 }); delete o.src; delete o.rmdTotal; }
  return o;
}
function remDescHtml(r) {   // وصف الفاتورة: شعار ريمدي أمام قطع صفحة ريمدي (داخلي، لا يظهر في PDF العميل)
  const its = r.items || [];
  if (!isRem(r) || r.spc || !its.some(i => i.rm)) return esc(r.desc || '');
  return its.map(i => esc(withColor(i) + (i.gift ? ' (هدية)' : ' (' + i.q + ')')) + (i.rm ? ' ' + REM_LOGO : '')).join(' ، ');
}
function scLog() {   // سجل بحسب النطاق؛ ربح طلبات ريمدي بعد خصم عمولتها؛ الطلب المختلط يُقسم بين القسمين
  return DATA.log.flatMap(r => {
    if (SC !== 'all' && remMixed(r)) return [remPart(r, SC === 'rem')];
    if (SC !== 'all' && (SC === 'rem') !== isRem(r)) return [];
    return [isRem(r) ? Object.assign({}, r, { profit: (Number(r.profit) || 0) - remComm(r), comm: remComm(r) }) : r];
  });
}
function scBar(id) {
  const b = [['all', '🔀 الكل'], ['rax', 'RAX3D فقط'], ['rem', REM_LOGO + ' فقط']];
  return b.map(([k, n]) => `<button type="button" data-sc="${k}" class="${SC === k ? 'save' : 'ghost'}">${n}</button>`).join('');
}
let REM_M = '';
const remPaid = () => { try { return JSON.parse(localStorage.getItem(REM_PAID_KEY) || '{}') || {}; } catch (e) { return {}; } };
const remBase = r => {   // مبلغ ريمدي بعد الخصم فعلًا (البند 3.4): طلب فيه خصم ولاء/خصم يُوزَّع الخصم على القطع بالنسبة
  const t = Number(r.total) || 0, rt = r.rmdTotal != null ? Number(r.rmdTotal) || 0 : t, d = Math.max(0, Number(r.disc) || 0);
  return r.rmdTotal != null && d > 0 && t + d > 0 ? Math.min(rt, rt * t / (t + d)) : rt;
};
function remLines(rows) {   // كل طلب سليم: العمولة تُقرَّب لكل طلب فيجمع الكشف مع بعضه
  return rows.filter(isLive).map(r => { const paid = r2(remBase(r)), com = r2(paid * REMEDY_RATE); return { r, paid, com, ours: r2(paid - com), desc: remMixed(r) ? remPart(r, true).desc : (r.desc || '') }; });   // 201: الطلب المختلط: قطع ريمدي فقط في الكشف
}
const remSum = ls => ls.reduce((a, x) => ({ n: a.n + 1, paid: r2(a.paid + x.paid), com: r2(a.com + x.com), ours: r2(a.ours + x.ours) }), { n: 0, paid: 0, com: 0, ours: 0 });
const remSplit = ls => ({ c: remSum(ls.filter(x => x.r.cod)), g: remSum(ls.filter(x => !x.r.cod)) });   // كاش (دفع عند الاستلام) مقابل بوابة
function remedyData() {
  const rows = ordAll().filter(r => r.src === 'REMEDY' && !r._pending), ls = remLines(rows), by = {};
  ls.forEach(x => { const m = ordMonth(x.r) || '0000-00'; (by[m] = by[m] || []).push(x); });
  const months = Object.keys(by).sort().reverse();
  return { rows, ls, by, months, voided: rows.length - ls.length };
}
function remedyText(d, m) {
  const ls = (d.by[m] || []).slice().sort((a, b) => (Number(a.r.num) || 0) - (Number(b.r.num) || 0)), t = remSum(ls);
  return '🤝 كشف ريمدي — ' + (m === '0000-00' ? 'بدون تاريخ' : monthName(m)) + '\nRAX3D × ريمدي (العمولة 25% من سعر البيع بعد الخصم، شاملة الضريبة)\n\n'
    + ls.map(x => 'ORD-' + x.r.num + (x.r.cod ? ' · كاش' : ' · بوابة') + ' · ' + (x.r.date || '') + ' · ' + fmt(x.paid) + ' ← ريمدي ' + fmt(x.com) + ' · RAX3D ' + fmt(x.ours)).join('\n')
    + '\n\nمنها: بوابة ' + remSplit(ls).g.n + ' طلب (عمولة ' + fmt(remSplit(ls).g.com) + ') · كاش ' + remSplit(ls).c.n + ' طلب (عمولة ' + fmt(remSplit(ls).c.com) + ')\n\nالمجموع (' + t.n + ' طلب): المبيعات ' + fmt(t.paid) + ' ريال\nعمولة ريمدي 25%: ' + fmt(t.com) + ' ريال\nلـ RAX3D: ' + fmt(t.ours) + ' ريال';
}
function remedyCsv(d) {
  const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', out = [['الشهر', 'رقم الطلب', 'التاريخ', 'الوصف', 'المبلغ المدفوع', 'عمولة ريمدي 25%', 'لـ RAX3D'].map(q).join(',')];
  d.months.slice().reverse().forEach(m => d.by[m].slice().sort((a, b) => (Number(a.r.num) || 0) - (Number(b.r.num) || 0)).forEach(x => out.push([m, 'ORD-' + x.r.num, x.r.date || '', x.desc || '', x.paid, x.com, x.ours].map(q).join(','))));
  const t = remSum(d.ls); out.push(['المجموع', '', '', '', t.paid, t.com, t.ours].map(q).join(','));
  return '﻿' + out.join('\r\n');
}
// كشف ريمدي PDF (المالك 12-02): يُسلَّم لريمدي، وعليه شعار ريمدي وشعار RAX3D. شعار ريمدي ملف `remedy-logo.png` (مقصوص من عقده؛ استبدله بالأصلي إن توفر)، وإن تعذّر يُكتب اسمه نصًا.
let remLogoImg = null;
function getRemLogo() {
  if (remLogoImg) return Promise.resolve(remLogoImg);
  return new Promise(res => { const im = new Image(); im.onload = () => { remLogoImg = im; res(im); }; im.onerror = () => res(null); im.src = 'remedy-logo.png'; });
}
function remedyPdf(d, m) {
  const fontReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('700 30px "IBM Plex Sans Arabic"'), document.fonts.load('400 24px "IBM Plex Sans Arabic"')]).catch(() => {}) : Promise.resolve();
  return Promise.all([getLogo(), getRemLogo(), fontReady]).then(([logo, rlogo]) => {
    const W = 1240, H = 1754, M = 80, R = W - M, rh = 54, PER = 15, F = '"IBM Plex Sans Arabic","Geeza Pro",Tahoma,Arial,sans-serif';
    const GOLD = '#B8902A', GOLDL = '#E0B64A', CREAM = '#FBF5E6', LINE = '#D9D2C0', INK = '#1a1a1a', money = v => fmt(v) + ' ر.س';
    const ls = (d.by[m] || []).slice().sort((a, b) => (Number(a.r.num) || 0) - (Number(b.r.num) || 0)), t = remSum(ls), pages = Math.max(1, Math.ceil(ls.length / PER)), jp = [];
    const mname = m === '0000-00' ? 'بدون تاريخ' : monthName(m);
    for (let pg = 0; pg < pages; pg++) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
      const txt = (v, x, y, o = {}) => { c.font = (o.w || 400) + ' ' + (o.s || 24) + 'px ' + F; c.fillStyle = o.c || INK; c.textAlign = o.a || 'right'; c.direction = o.ltr ? 'ltr' : 'rtl'; c.textBaseline = 'middle'; let q = String(v); if (o.max) { while (c.measureText(q).width > o.max && q.length > 1) q = q.slice(0, -1); } c.fillText(q, x, y); };
      const box = (x, y, w, hh, fill) => { if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, hh); } c.strokeStyle = LINE; c.lineWidth = 1.5; c.strokeRect(x, y, w, hh); };
      // الشعاران: RAX3D على اليمين وريمدي على اليسار، بينهما ×
      const lh = 110;
      if (logo) { const lw = lh * logo.width / logo.height; c.drawImage(logo, R - lw, 60, lw, lh); } else txt('RAX3D', R, 115, { s: 70, w: 700, c: GOLD, ltr: true });
      if (rlogo) { const rw = Math.min(380, lh * rlogo.width / rlogo.height); c.drawImage(rlogo, M, 60 + (lh - rw * rlogo.height / rlogo.width) / 2, rw, rw * rlogo.height / rlogo.width); } else txt('ريمدي · Remedy', M, 115, { a: 'left', s: 50, w: 700, c: '#2f4a2f' });
      txt('×', W / 2, 115, { a: 'center', s: 60, w: 700, c: GOLD });
      c.fillStyle = GOLD; c.fillRect(M, 205, W - 2 * M, 5);
      txt('كشف مبيعات ريمدي (نسخة مطابقة، ليست فاتورة العمولة)', W / 2, 262, { s: 38, w: 700, c: GOLD, a: 'center' });
      txt(mname, W / 2, 312, { s: 32, w: 700, a: 'center' });
      c.fillStyle = '#FFF6DC'; c.fillRect(M, 345, W - 2 * M, 50); c.strokeStyle = GOLD; c.lineWidth = 2; c.strokeRect(M, 345, W - 2 * M, 50);
      txt('عمولة ريمدي ' + (REMEDY_RATE * 100) + '% من سعر القطعة دون التوصيل، شاملة الضريبة، على المبلغ المدفوع فعلًا بعد الخصم', W / 2, 370, { a: 'center', s: 22, w: 700, c: GOLD });
      let y = 430;
      const cols = [60, 140, 180, 300, 160, 170, 190], heads = ['#', 'الطلب', 'التاريخ', 'القطع', 'المدفوع', 'عمولة ريمدي', 'حصة RAX3D'], xs = []; let x = R; cols.forEach(w => { xs.push([x - w, w]); x -= w; });
      const tot = cols.reduce((a, b) => a + b, 0), sc = (W - 2 * M) / tot; xs.length = 0; x = R; cols.forEach(w => { const cw = w * sc; xs.push([x - cw, cw]); x -= cw; });
      c.fillStyle = '#111'; c.fillRect(M, y, W - 2 * M, rh); heads.forEach((hd, k) => txt(hd, xs[k][0] + xs[k][1] / 2, y + rh / 2, { a: 'center', c: GOLDL, w: 700, s: 22 })); y += rh;
      ls.slice(pg * PER, pg * PER + PER).forEach((l, k) => {
        const fill = k % 2 ? CREAM : '#fff'; xs.forEach(([cx, cw]) => box(cx, y, cw, rh, fill));
        txt(pg * PER + k + 1, xs[0][0] + xs[0][1] / 2, y + rh / 2, { a: 'center', c: '#888', ltr: true, s: 20 });
        txt('ORD-' + l.r.num, xs[1][0] + xs[1][1] / 2, y + rh / 2, { a: 'center', ltr: true, s: 22 });
        txt(l.r.date || '', xs[2][0] + xs[2][1] / 2, y + rh / 2, { a: 'center', ltr: true, s: 22 });
        txt((l.r.spc ? '(خاص) ' : '') + (l.desc || ''), xs[3][0] + xs[3][1] - 10, y + rh / 2, { max: xs[3][1] - 20, s: 20, c: '#555' });
        txt(fmt(l.paid), xs[4][0] + xs[4][1] / 2, y + rh / 2, { a: 'center', ltr: true, s: 22 });
        txt(fmt(l.com), xs[5][0] + xs[5][1] / 2, y + rh / 2, { a: 'center', ltr: true, s: 22, w: 700 });
        txt(fmt(l.ours), xs[6][0] + xs[6][1] / 2, y + rh / 2, { a: 'center', ltr: true, s: 22 });
        y += rh;
      });
      if (pg === pages - 1) {
        y += 36; const tw = 620, tl = 300;
        [['عدد الطلبات', t.n, false], ['إجمالي المبيعات', money(t.paid), false], ['المستحق لريمدي (العمولة)', money(t.com), true], ['حصة RAX3D', money(t.ours), false]].forEach(([lab, v, hi]) => {
          box(M + tw - tl, y, tl, rh, hi ? '#111' : '#F1ECE0'); txt(lab, M + tw - tl / 2, y + rh / 2, { a: 'center', w: 700, c: hi ? GOLDL : INK, s: 22 });
          box(M, y, tw - tl, rh, hi ? '#111' : '#fff'); txt(v, M + (tw - tl) / 2, y + rh / 2, { a: 'center', w: 700, c: hi ? GOLDL : INK, ltr: true }); y += rh;
        });
        y += 70; c.strokeStyle = LINE; c.lineWidth = 2;
        [[R - 340, 'اعتماد RAX3D'], [M + 20, 'اعتماد ريمدي']].forEach(([sx, lab]) => { c.beginPath(); c.moveTo(sx, y); c.lineTo(sx + 320, y); c.stroke(); txt(lab, sx + 160, y + 30, { a: 'center', s: 22, c: '#777' }); });
      }
      c.fillStyle = GOLD; c.fillRect(M, H - 110, W - 2 * M, 5);
      txt('RAX3D × ريمدي — rax3d.com — وثيقة العمل الحر \u2066' + FL_NO + '\u2069', W / 2, H - 75, { a: 'center', s: 24, w: 700, c: GOLD });
      txt('صفحة ' + (pg + 1) + ' من ' + pages, W / 2, H - 40, { a: 'center', s: 20, c: '#777' });
      const url = cv.toDataURL('image/jpeg', 0.9), bin = atob(url.split(',')[1]), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      jp.push({ bytes, w: cv.width, h: cv.height, url });
    }
    return { blob: imagesToPdf(jp, 595.28, 841.89), preview: jp[0].url, previews: jp.map(x => x.url) };
  });
}
function remedyShowPdf(d, m) {
  const t = remSum(d.by[m] || []);
  openFileSheet('كشف ريمدي ' + (m === '0000-00' ? '' : monthName(m)), 'عمولة ريمدي ' + fmt(t.com) + ' ريال'); fileCaption = '';
  remedyPdf(d, m).then(o => fileReady(o.blob, 'RAX3D-Remedy-Statement-' + m + '.pdf', o.preview)).catch(e => { $('fileMsg').textContent = 'تعذّر تجهيز الـ PDF: ' + ((e && e.message) || e); });
}
function remedyRender() {
  const box = document.getElementById('remedyBox'); if (!box) return;
  const d = remedyData();
  if (!d.rows.length) { box.innerHTML = '<div class="acctsum">🤝 <b>كشف ريمدي</b><br>ما فيه طلبات من ريمدي بعد (تظهر هنا الطلبات القادمة من رمز QR على رفّه، وتُحسب عمولته 25%).</div>'; return; }
  if (!d.by[REM_M]) REM_M = d.months[0];
  const paidM = remPaid(), all = remSum(d.ls);
  const owe = remSum(d.months.filter(m => !paidM[m]).reduce((a, m) => a.concat(d.by[m]), [])), done = r2(all.com - owe.com);
  const sel = d.by[REM_M], t = remSum(sel);
  const mrows = d.months.map(m => { const x = remSum(d.by[m]); return `<tr><td>${m === '0000-00' ? 'بدون تاريخ' : esc(monthName(m))}</td><td>${x.n}</td><td>${fmt(x.paid)}</td><td>${fmt(x.com)}</td><td>${fmt(x.ours)}</td><td><label><input type="checkbox" data-rpd="${m}"${paidM[m] ? ' checked' : ''}> سُدّد</label></td></tr>`; }).join('');
  const orows = sel.slice().sort((a, b) => (Number(a.r.num) || 0) - (Number(b.r.num) || 0)).map(x => `<tr><td dir="ltr">ORD-${esc(String(x.r.num))}</td><td>${esc(x.r.date || '')}</td><td style="text-align:right">${x.r.cod ? '💵 ' : '💳 '}${(x.r.spc ? '⭐ خاص · ' : '') + esc(String(x.desc || '').slice(0, 60))}</td><td>${fmt(x.paid)}</td><td>${fmt(x.com)}</td><td>${fmt(x.ours)}</td></tr>`).join('');
  const th = 'style="text-align:center;padding:4px 6px;border-bottom:1px solid var(--line);color:var(--mute);font-weight:600"';
  const tbl = 'style="width:100%;border-collapse:collapse;font-size:12.5px;text-align:center;margin:6px 0"';
  box.innerHTML = `<div class="acctsum">🤝 <b>كشف ريمدي</b> (عمولته 25% من سعر البيع بعد الخصم، شاملة الضريبة)
    <div style="margin:6px 0">المجموع الكلي منذ البداية (${all.n} طلب): المبيعات <b>${fmt(all.paid)}</b> ريال · عمولة ريمدي <b>${fmt(all.com)}</b> · لـ RAX3D <b>${fmt(all.ours)}</b></div>
    <div style="margin:6px 0">${owe.com > 0.005 ? '🔴 عليك لريمدي (غير مسدَّد): <b>' + fmt(owe.com) + '</b> ريال' : '✅ لا شيء مستحق لريمدي'}${done > 0.005 ? ' · سُدّد له: ' + fmt(done) + ' ريال' : ''}</div>
    <table ${tbl}><thead><tr><th ${th}>الشهر</th><th ${th}>الطلبات</th><th ${th}>المبيعات</th><th ${th}>ريمدي</th><th ${th}>لنا</th><th ${th}></th></tr></thead><tbody>${mrows}</tbody></table>
    <label style="display:block;margin-top:8px">تفاصيل شهر: <select id="remM">${d.months.map(m => `<option value="${m}"${m === REM_M ? ' selected' : ''}>${m === '0000-00' ? 'بدون تاريخ' : esc(monthName(m))}</option>`).join('')}</select></label>
    <table ${tbl}><thead><tr><th ${th}>الطلب</th><th ${th}>التاريخ</th><th ${th}>القطع</th><th ${th}>المدفوع</th><th ${th}>ريمدي</th><th ${th}>لنا</th></tr></thead><tbody>${orows}
    <tr style="font-weight:700"><td colspan="3">المجموع (${t.n})</td><td>${fmt(t.paid)}</td><td>${fmt(t.com)}</td><td>${fmt(t.ours)}</td></tr></tbody></table>
    ${(() => { const q = remSplit(sel); return `<div style="font-size:12.5px;margin:4px 0">💳 بوابة: ${q.g.n} طلب، مبيعات ${fmt(q.g.paid)}، عمولة ريمدي <b>${fmt(q.g.com)}</b> · 💵 كاش: ${q.c.n} طلب، مبيعات ${fmt(q.c.paid)}، عمولة ريمدي <b>${fmt(q.c.com)}</b></div>`; })()}
    ${d.voided ? `<div style="font-size:12px">🚫 مستبعد: ${d.voided} طلب ملغى أو مسترد.</div>` : ''}
    <div class="acts" style="margin-top:8px"><button type="button" class="pdf" data-remcopy="1">📋 نسخ كشف الشهر</button><button type="button" class="pdf" data-rempdf="1">📄 كشف PDF لريمدي (الشهر المحدد)</button><button type="button" class="pdf" data-remcsv="1">⬇️ تنزيل Excel (كل الأشهر)</button></div>
    <div style="font-size:11.5px;margin-top:6px">علامة «سُدّد» تُحفظ على هذا الجهاز فقط. العمولة على سعر القطعة دون التوصيل.</div></div>`;
}
document.getElementById('remedyBox').addEventListener('change', e => {
  if (e.target.id === 'remM') { REM_M = e.target.value; remedyRender(); return; }
  const c = e.target.closest('[data-rpd]'); if (!c) return;
  const p = remPaid(); if (c.checked) p[c.dataset.rpd] = 1; else delete p[c.dataset.rpd];
  try { localStorage.setItem(REM_PAID_KEY, JSON.stringify(p)); } catch (_) {} remedyRender();
});
document.getElementById('remedyBox').addEventListener('click', e => {
  const d = remedyData();
  if (e.target.closest('[data-remcopy]')) { const tx = remedyText(d, REM_M); try { navigator.clipboard.writeText(tx).then(() => toast('نُسخ كشف ريمدي ✔'), () => toast('تعذّر النسخ')); } catch (_) { toast('تعذّر النسخ'); } }
  if (e.target.closest('[data-rempdf]')) { remedyShowPdf(d, REM_M); }
  if (e.target.closest('[data-remcsv]')) { const blob = new Blob([remedyCsv(d)], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'RAX3D-Remedy-' + todayStr() + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
});
// ===== تبويب ريمدي: كل ما يخص ريمدي في مكان واحد (12-06). الكشف والعمولة للدعم الفني فقط؛ مدخل البيانات يرى الطلبات والمبالغ بلا عمولة =====
// ===== ملحق قائمة المنتجات (اتفاقية Remedy بند 1.3): كل قطعة تدخل المحل تُكتب باسمها وعددها وسعرها ويوقّع الطرفان عند التسليم =====
const REM_AN_KEY = 'rax3d_remannex'; let REM_AN = null, REM_AN_EDIT = null;
function remAnLocal() { try { const v = JSON.parse(localStorage.getItem(REM_AN_KEY) || 'null'); return v && Array.isArray(v.rows) ? Object.assign({ inv: {} }, v) : { v: 1, rows: [], inv: {} }; } catch (e) { return { v: 1, rows: [], inv: {} }; } }
async function remAnLoad() {
  REM_AN = remAnLocal(); const sync = getSync();
  if (sync) { try { const c = await readJson(sync, 'remedy_annex.json', { v: 1, rows: [], inv: {} }); if (c.data && Array.isArray(c.data.rows)) { REM_AN = Object.assign({ inv: {} }, c.data); try { localStorage.setItem(REM_AN_KEY, JSON.stringify(REM_AN)); } catch (e) {} } } catch (e) {} }
  remAnRender(); remInvRender(); try { remMoreRender(); } catch (e) {}
}
async function remAnSave(fn) {
  REM_AN = remAnLocal(); if (!REM_AN.inv) REM_AN.inv = {}; fn(REM_AN); try { localStorage.setItem(REM_AN_KEY, JSON.stringify(REM_AN)); } catch (e) {} remAnRender();
  const sync = getSync(); if (!sync) return toast('حُفظ على هذا الجهاز فقط (اربط الترقيم المشترك للحفظ السحابي)');
  try { REM_AN = await updateJson(sync, 'remedy_annex.json', { v: 1, rows: [], inv: {} }, d => { d = d && Array.isArray(d.rows) ? d : { v: 1, rows: [], inv: {} }; if (!d.inv) d.inv = {}; fn(d); return d; }, 'ملحق ريمدي'); try { localStorage.setItem(REM_AN_KEY, JSON.stringify(REM_AN)); } catch (e) {} remAnRender(); }
  catch (e) { toast('تعذّر الحفظ السحابي: ' + ((e && e.message) || e)); }
}
function remAnRender() {
  const box = document.getElementById('remAnnex'); if (!box) return;
  const rows = (REM_AN || remAnLocal()).rows.slice().sort((a, b) => String(a.d).localeCompare(String(b.d)) || a.id - b.id), tot = r2(rows.reduce((a, r) => a + r.q * r.p, 0)), e0 = REM_AN_EDIT || {};
  const th = 'style="text-align:center;padding:4px 6px;border-bottom:1px solid var(--line);color:var(--mute);font-weight:600"';
  box.innerHTML = `<div class="acctsum">📋 <b>ملحق قائمة المنتجات (اتفاقية Remedy)</b>
    <div style="font-size:12.5px;margin:4px 0 8px">كل قطعة تدخل المحل تُسجَّل هنا (المنتج، اللون أو المقاس، العدد، سعر البيع، تاريخ التسليم)، ويؤكد عبدالرحمن استلامها، ويوقّع الطرفان عند التسليم.</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <input id="raName" list="catList" placeholder="المنتج (مثل: حامل فلتر xBloom)" autocomplete="off" value="${esc(e0.n || '')}">
      <input id="raVar" placeholder="اللون أو المقاس" autocomplete="off" value="${esc(e0.v || '')}">
      <input id="raQty" inputmode="numeric" placeholder="العدد" value="${e0.q || ''}">
      <input id="raPrice" inputmode="decimal" placeholder="سعر البيع (ريال)" value="${e0.p || ''}">
      <label style="grid-column:1/3;font-size:12px;color:var(--mute)">تاريخ التسليم <input id="raDate" type="date" value="${esc(e0.d || todayStr())}" style="width:100%"></label>
    </div>
    <div class="acts" style="margin-top:8px"><button type="button" class="pdf" data-raadd="1">${REM_AN_EDIT ? '💾 حفظ التعديل' : '➕ سجّل التسليم'}</button>${REM_AN_EDIT ? '<button type="button" class="pdf" data-racancel="1">إلغاء</button>' : ''}</div>
    ${rows.length ? `<table style="width:100%;border-collapse:collapse;font-size:12.5px;text-align:center;margin:8px 0"><thead><tr><th ${th}>التاريخ</th><th ${th}>المنتج</th><th ${th}>اللون أو المقاس</th><th ${th}>العدد</th><th ${th}>السعر</th><th ${th}>الحالة</th><th ${th}></th></tr></thead><tbody>${rows.map(r => `<tr><td dir="ltr"><small>${esc(r.d)}</small></td><td style="text-align:right">${esc(r.n)}</td><td>${esc(r.v || '')}</td><td>${r.q}</td><td>${fmt(r.p)}</td><td><button type="button" class="ghost" style="padding:2px 6px;font-size:11px" data-rast="${r.id}">${r.s ? '✔ أكّد عبدالرحمن' : '⏳ بانتظار التأكيد'}</button></td><td><button type="button" class="ghost" style="padding:2px 8px" data-raed="${r.id}">✏️</button><button type="button" class="ghost" style="padding:2px 8px" data-radel="${r.id}">✕</button></td></tr>`).join('')}<tr style="font-weight:700"><td colspan="3">المجموع</td><td>${rows.reduce((a, r) => a + r.q, 0)}</td><td>${fmt(tot)}</td><td colspan="2"></td></tr></tbody></table>
    <div class="acts"><button type="button" class="pdf" data-rapdf="1">📄 ملحق PDF للتوقيع</button></div>` : '<div class="hint" style="margin-top:8px">ما أُضيف شيء بعد.</div>'}</div>`;
  try { remInvRender(); } catch (e) {}
}
document.getElementById('remAnnex').addEventListener('input', e => {
  if (e.target.id !== 'raName') return; const c = findCat(e.target.value); if (c && c.price && !document.getElementById('raPrice').value) document.getElementById('raPrice').value = c.price;
});
document.getElementById('remAnnex').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.raadd) {
    const vv = document.getElementById('raVar').value.trim(), n = document.getElementById('raName').value.trim(), q = Math.round(Number(document.getElementById('raQty').value)), p = Number(document.getElementById('raPrice').value), d = document.getElementById('raDate').value || todayStr();
    if (!n) return toast('اكتب المنتج'); if (!(q > 0)) return toast('اكتب العدد'); if (!(p >= 0) || document.getElementById('raPrice').value === '') return toast('اكتب السعر');
    const ed = REM_AN_EDIT; REM_AN_EDIT = null;
    remAnSave(d0 => { if (ed) d0.rows = d0.rows.filter(r => r.id !== ed.id); d0.rows.push({ id: ed ? ed.id : Date.now(), n: n.slice(0, 80), v: vv.slice(0, 40), q: q, p: r2(p), d: d, s: ed ? ed.s || 0 : 0 }); });
  } else if (t.dataset.racancel) { REM_AN_EDIT = null; remAnRender(); }
  else if (t.dataset.raed) { REM_AN_EDIT = (REM_AN || remAnLocal()).rows.find(r => String(r.id) === t.dataset.raed) || null; remAnRender(); }
  else if (t.dataset.radel) { if (confirm('حذف هذا السطر من الملحق؟')) remAnSave(d0 => { d0.rows = d0.rows.filter(r => String(r.id) !== t.dataset.radel); }); }
  else if (t.dataset.rast) { remAnSave(d0 => { const r = d0.rows.find(x => String(x.id) === t.dataset.rast); if (r) r.s = r.s ? 0 : 1; }); }
  else if (t.dataset.rapdf) { remAnShowPdf(); }
});
function remAnPdf(rows) {
  const fontReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('700 30px "IBM Plex Sans Arabic"'), document.fonts.load('400 24px "IBM Plex Sans Arabic"')]).catch(() => {}) : Promise.resolve();
  return Promise.all([getLogo(), getRemLogo(), fontReady]).then(([logo, rlogo]) => {
    const W = 1240, H = 1754, M = 80, R = W - M, rh = 54, PER = 15, F = '"IBM Plex Sans Arabic","Geeza Pro",Tahoma,Arial,sans-serif';
    const GOLD = '#B8902A', GOLDL = '#E0B64A', CREAM = '#FBF5E6', LINE = '#D9D2C0', INK = '#1a1a1a', money = v => fmt(v) + ' ر.س';
    const pages = Math.max(1, Math.ceil(rows.length / PER)), jp = [], tq = rows.reduce((a, r) => a + r.q, 0), tt = r2(rows.reduce((a, r) => a + r.q * r.p, 0));
    for (let pg = 0; pg < pages; pg++) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
      const txt = (v, x, y, o = {}) => { c.font = (o.w || 400) + ' ' + (o.s || 24) + 'px ' + F; c.fillStyle = o.c || INK; c.textAlign = o.a || 'right'; c.direction = o.ltr ? 'ltr' : 'rtl'; c.textBaseline = 'middle'; let q = String(v); if (o.max) { while (c.measureText(q).width > o.max && q.length > 1) q = q.slice(0, -1); } c.fillText(q, x, y); };
      const box = (x, y, w, hh, fill) => { if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, hh); } c.strokeStyle = LINE; c.lineWidth = 1.5; c.strokeRect(x, y, w, hh); };
      const lh = 110;
      if (logo) { const lw = lh * logo.width / logo.height; c.drawImage(logo, R - lw, 60, lw, lh); } else txt('RAX3D', R, 115, { s: 70, w: 700, c: GOLD, ltr: true });
      if (rlogo) { const rw = Math.min(380, lh * rlogo.width / rlogo.height); c.drawImage(rlogo, M, 60 + (lh - rw * rlogo.height / rlogo.width) / 2, rw, rw * rlogo.height / rlogo.width); } else txt('ريمدي · Remedy', M, 115, { a: 'left', s: 50, w: 700, c: '#2f4a2f' });
      txt('×', W / 2, 115, { a: 'center', s: 60, w: 700, c: GOLD });
      c.fillStyle = GOLD; c.fillRect(M, 205, W - 2 * M, 5);
      txt('ملحق قائمة المنتجات', W / 2, 262, { s: 44, w: 700, c: GOLD, a: 'center' });
      txt('ملحق اتفاقية RAX3D × ريمدي — التاريخ: ' + todayStr(), W / 2, 312, { s: 26, a: 'center', c: '#555' });
      let y = 360;
      const cols = [60, 300, 180, 100, 150, 150], heads = ['#', 'المنتج', 'اللون أو المقاس', 'العدد', 'سعر البيع', 'الإجمالي'], xs = []; const tot = cols.reduce((a, b) => a + b, 0), sc = (W - 2 * M) / tot; let x = R; cols.forEach(w => { const cw = w * sc; xs.push([x - cw, cw]); x -= cw; });
      c.fillStyle = '#111'; c.fillRect(M, y, W - 2 * M, rh); heads.forEach((hd, k) => txt(hd, xs[k][0] + xs[k][1] / 2, y + rh / 2, { a: 'center', c: GOLDL, w: 700, s: 22 })); y += rh;
      rows.slice(pg * PER, pg * PER + PER).forEach((l, k) => {
        const fill = k % 2 ? CREAM : '#fff'; xs.forEach(([cx, cw]) => box(cx, y, cw, rh, fill));
        txt(pg * PER + k + 1, xs[0][0] + xs[0][1] / 2, y + rh / 2, { a: 'center', c: '#888', ltr: true, s: 20 });
        txt(l.n + ' · ' + l.d, xs[1][0] + xs[1][1] - 10, y + rh / 2, { max: xs[1][1] - 20, s: 20 });
        txt(l.v || '', xs[2][0] + xs[2][1] - 10, y + rh / 2, { max: xs[2][1] - 20, s: 20, c: '#555' });
        txt(l.q, xs[3][0] + xs[3][1] / 2, y + rh / 2, { a: 'center', ltr: true, s: 22 });
        txt(fmt(l.p), xs[4][0] + xs[4][1] / 2, y + rh / 2, { a: 'center', ltr: true, s: 22 });
        txt(fmt(l.q * l.p), xs[5][0] + xs[5][1] / 2, y + rh / 2, { a: 'center', ltr: true, s: 22, w: 700 });
        y += rh;
      });
      if (pg === pages - 1) {
        y += 30; const tw = 620, tl = 300;
        [['إجمالي القطع', tq, false], ['إجمالي القيمة', money(tt), true]].forEach(([lab, v, hi]) => {
          box(M + tw - tl, y, tl, rh, hi ? '#111' : '#F1ECE0'); txt(lab, M + tw - tl / 2, y + rh / 2, { a: 'center', w: 700, c: hi ? GOLDL : INK, s: 22 });
          box(M, y, tw - tl, rh, hi ? '#111' : '#fff'); txt(v, M + (tw - tl) / 2, y + rh / 2, { a: 'center', w: 700, c: hi ? GOLDL : INK, ltr: true }); y += rh;
        });
        txt('يوقّع الطرفان على هذا الملحق عند تسليم القطع.', R, y + 50, { s: 22, c: '#555' });
        y += 130; c.strokeStyle = LINE; c.lineWidth = 2;
        [[R - 340, 'توقيع RAX3D'], [M + 20, 'توقيع ريمدي']].forEach(([sx, lab]) => { c.beginPath(); c.moveTo(sx, y); c.lineTo(sx + 320, y); c.stroke(); txt(lab, sx + 160, y + 30, { a: 'center', s: 22, c: '#777' }); });
      }
      c.fillStyle = GOLD; c.fillRect(M, H - 110, W - 2 * M, 5);
      txt('RAX3D × ريمدي — rax3d.com — وثيقة العمل الحر \u2066' + FL_NO + '\u2069', W / 2, H - 75, { a: 'center', s: 24, w: 700, c: GOLD });
      txt('صفحة ' + (pg + 1) + ' من ' + pages, W / 2, H - 40, { a: 'center', s: 20, c: '#777' });
      const url = cv.toDataURL('image/jpeg', 0.9), bin = atob(url.split(',')[1]), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      jp.push({ bytes, w: cv.width, h: cv.height, url });
    }
    return { blob: imagesToPdf(jp, 595.28, 841.89), preview: jp[0].url };
  });
}
function remAnShowPdf() {
  const rows = (REM_AN || remAnLocal()).rows.slice().sort((a, b) => String(a.d).localeCompare(String(b.d)) || a.id - b.id); if (!rows.length) return toast('أضف قطعًا أولًا');
  openFileSheet('ملحق قائمة المنتجات', rows.length + ' قطعة'); fileCaption = '';
  remAnPdf(rows).then(o => fileReady(o.blob, 'RAX3D-Remedy-Annex-' + todayStr() + '.pdf', o.preview)).catch(e => { $('fileMsg').textContent = 'تعذّر تجهيز الـ PDF: ' + ((e && e.message) || e); });
}
// ===== جرد آخر الشهر (مطابق لنموذج ريمدي): أول الشهر + دخل − انباع = آخر الشهر، ومقارنة مبيعات وعدد طلبات ريمدي بكشف نظام الدفع عندنا =====
let REM_INV_M = '';
function remInvRender() {
  const box = document.getElementById('remInv'); if (!box) return;
  const an = REM_AN || remAnLocal(), m = REM_INV_M || todayStr().slice(0, 7), sv = (an.inv && an.inv[m]) || { rows: {}, rep: {}, note: '' };
  const names = [...new Set(an.rows.map(r => r.n).concat(Object.keys(sv.rows || {})))];
  const t = remSum(remedyData().by[m] || []), th = 'style="text-align:center;padding:4px 6px;border-bottom:1px solid var(--line);color:var(--mute);font-weight:600"';
  const ls = remedyData().by[m] || [];   // «انباع» تلقائي: قطع طلبات ريمدي (باركود أو NFC أو بند 2.5) تُجمع من الفواتير نفسها، تقدّر على الاسم
  const soldAuto = n => { const k = normName(n); let q = 0; ls.forEach(x => { const r = x.r, its = r.items || [], flagged = its.some(i => i.rm), all = r.spc || (!flagged && r.pickupAt !== 'ريمدي (جزئي)'); its.forEach(i => { if (!(i.rm || all)) return; const d = normName(i.desc); if (d && k && (d.includes(k) || k.includes(d))) q += Number(i.q) || 0; }); }); return q; };
  const ent = n => an.rows.filter(r => r.n === n && String(r.d).slice(0, 7) === m).reduce((a, r) => a + r.q, 0);
  const prevEnd = n => { const pm = (() => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 2, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })(); const p = an.inv && an.inv[pm] && an.inv[pm].rows && an.inv[pm].rows[n]; return p && p.e !== undefined && p.e !== '' ? p.e : ''; };
  const rr = sv.rep || {}, okS = rr.sales === undefined || rr.sales === '' ? '' : (Math.abs(Number(rr.sales) - t.paid) < 0.01 ? '✅' : '⚠️ عندنا ' + fmt(t.paid)), okN = rr.orders === undefined || rr.orders === '' ? '' : (Number(rr.orders) === t.n ? '✅' : '⚠️ عندنا ' + t.n);
  box.innerHTML = `<div class="acctsum">🗓️ <b>جرد آخر الشهر</b>
    <div style="font-size:12.5px;margin:4px 0 8px">آخر يوم في الشهر: عدّ القطع اللي على الرف، وقارن مبيعات ريمدي بكشف نظام الدفع (رابط ريمدي وكود REMEDY).</div>
    <label style="font-size:12px;color:var(--mute)">الشهر <input id="riMonth" type="month" value="${esc(m)}" style="width:100%"></label>
    <table style="width:100%;border-collapse:collapse;font-size:12.5px;text-align:center;margin:8px 0"><thead><tr><th ${th}>المنتج</th><th ${th}>أول الشهر</th><th ${th}>دخل</th><th ${th}>انباع</th><th ${th}>آخر الشهر</th></tr></thead><tbody>${names.length ? names.map((n, i) => { const x = (sv.rows || {})[n] || {}, sd = x.sold !== undefined && x.sold !== '' ? x.sold : soldAuto(n), s0 = x.s !== undefined && x.s !== '' ? x.s : prevEnd(n), e = ent(n), bad = s0 !== '' && sd !== '' && x.e !== undefined && x.e !== '' && Number(s0) + e - Number(sd) !== Number(x.e); return `<tr><td style="text-align:right">${esc(n)}${bad ? ' ⚠️' : ''}</td><td><input class="riS" data-i="${i}" inputmode="numeric" value="${esc(String(s0))}" style="width:56px"></td><td>${e}</td><td><input class="riSold" data-i="${i}" inputmode="numeric" value="${esc(String(x.sold !== undefined && x.sold !== '' ? x.sold : (soldAuto(n) || '')))}" style="width:56px">${soldAuto(n) ? '<br><small style="color:var(--mute)">تلقائي ' + soldAuto(n) + '</small>' : ''}</td><td><input class="riE" data-i="${i}" inputmode="numeric" value="${esc(String(x.e !== undefined ? x.e : ''))}" style="width:56px"></td></tr>`; }).join('') : '<tr><td colspan="5">سجّل تسليمًا أولًا لتظهر القطع.</td></tr>'}</tbody></table>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <label style="font-size:12px;color:var(--mute)">مبيعات ريمدي في الشهر (ريال) كما أرسلها<input id="riSales" inputmode="decimal" value="${esc(String(rr.sales !== undefined ? rr.sales : ''))}" style="width:100%"></label>
      <label style="font-size:12px;color:var(--mute)">عدد الطلبات كما أرسلها<input id="riOrders" inputmode="numeric" value="${esc(String(rr.orders !== undefined ? rr.orders : ''))}" style="width:100%"></label>
    </div>
    <div style="font-size:12.5px;margin:6px 0">عندنا في نظام الدفع: <b>${t.n}</b> طلب، مبيعات <b>${fmt(t.paid)}</b> ريال · عمولة ريمدي 25% <b>${fmt(t.com)}</b> · لـ RAX3D <b>${fmt(t.ours)}</b> ${okS ? '<br>المبيعات: ' + okS : ''} ${okN ? ' · الطلبات: ' + okN : ''}</div>
    <input id="riNote" placeholder="ملاحظة" value="${esc(sv.note || '')}" style="width:100%">
    <div class="acts" style="margin-top:8px"><button type="button" class="pdf" data-risave="1">💾 احفظ الجرد</button></div></div>`;
  box.dataset.names = JSON.stringify(names);
}
document.getElementById('remInv').addEventListener('change', e => { if (e.target.id === 'riMonth') { REM_INV_M = e.target.value; remInvRender(); } });
document.getElementById('remInv').addEventListener('click', e => {
  if (!e.target.closest('[data-risave]')) return;
  const box = document.getElementById('remInv'), names = JSON.parse(box.dataset.names || '[]'), m = REM_INV_M || todayStr().slice(0, 7), g = c => [...box.querySelectorAll('.' + c)];
  const rows = {}; names.forEach((n, i) => { const f = c => (g(c).find(x => +x.dataset.i === i) || {}).value || ''; rows[n] = { s: f('riS').trim(), sold: f('riSold').trim(), e: f('riE').trim() }; });
  const sv = { rows, rep: { sales: document.getElementById('riSales').value.trim(), orders: document.getElementById('riOrders').value.trim() }, note: document.getElementById('riNote').value.trim().slice(0, 200), at: todayStr() };
  remAnSave(d0 => { d0.inv[m] = sv; }).then(() => { remInvRender(); toast('حُفظ جرد ' + m); });
});

// ===== بنود 6.4 و5.1 و8.2 من اتفاقية ريمدي: مطابقة فاتورة عمولتهم، تنبيه تغيير السعر قبل أسبوع، مراقبة حد 375,000 =====
const VAT_LIMIT = 375000;
function remMoreRender() {
  const box = document.getElementById('remMore'); if (!box || typeof DATA === 'undefined' || !DATA) return;
  const an = REM_AN || remAnLocal(), ci = an.ci || {}, pc = an.pc || [], d = remedyData(), m = REM_CI_M || (d.months[0] || todayStr().slice(0, 7)), t = remSum(d.by[m] || []), sv = ci[m] || {};
  const cmp = sv.amt === undefined || sv.amt === '' ? '' : (Math.abs(Number(sv.amt) - t.com) < 0.01 ? '✅ مطابقة لما سجّلناه' : '⚠️ فرق ' + fmt(r2(Number(sv.amt) - t.com)) + ' ريال (فاتورتهم ' + fmt(Number(sv.amt)) + ' مقابل ' + fmt(t.com) + ' عندنا)');
  const from = addDays(todayStr(), -365), tot12 = r2(DATA.log.filter(r => isLive(r) && String(r.date || '') > from).reduce((a, r) => a + (Number(r.total) || 0), 0)), pct = Math.min(100, tot12 / VAT_LIMIT * 100);
  const lvl = tot12 >= VAT_LIMIT ? ['#c0392b', '🚨 تجاوزت الحد: سجّل في الضريبة وأبلغ ريمدي خلال 7 أيام (بند 8.2)'] : pct >= 90 ? ['#c0392b', '⚠️ قريب جدًا من الحد: جهّز التسجيل وأبلغ ريمدي'] : pct >= 70 ? ['#e08a2e', '⚠️ اقتربت من الحد'] : ['var(--good)', 'بعيد عن الحد'];
  const mn = x => x === '0000-00' ? 'بدون تاريخ' : monthName(x), ms = d.months.length ? d.months : [m];
  box.innerHTML = `<div class="acctsum">🧾 <b>فاتورة عمولة ريمدي (بند 6.4)</b>
    <div style="font-size:12.5px;margin:4px 0 8px">ريمدي هو من يصدر المطابقة وفاتورة العمولة. اكتب بيانات فاتورتهم هنا فنقارنها بما سجّلناه (أو صوّرها وأرسلها لي في المحادثة وأطابقها لك).</div>
    <label style="font-size:12px;color:var(--mute)">الشهر <select id="ciMonth" style="width:100%">${ms.map(x => `<option value="${esc(x)}"${x === m ? ' selected' : ''}>${esc(mn(x))}</option>`).join('')}</select></label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px"><label style="font-size:12px;color:var(--mute)">رقم فاتورتهم<input id="ciNo" value="${esc(sv.no || '')}" style="width:100%"></label><label style="font-size:12px;color:var(--mute)">مبلغ العمولة (شامل الضريبة)<input id="ciAmt" inputmode="decimal" value="${esc(String(sv.amt !== undefined ? sv.amt : ''))}" style="width:100%"></label></div>
    <div style="font-size:12.5px;margin:8px 0">عندنا لهذا الشهر: <b>${t.n}</b> طلب · مبيعات <b>${fmt(t.paid)}</b> · عمولة 25% = <b>${fmt(t.com)}</b> ريال ${cmp ? '<br><b>' + cmp + '</b>' : ''}</div>
    <div class="acts"><button type="button" class="pdf" data-cisave="1">💾 احفظ</button></div></div>
  <div class="acctsum" style="margin-top:10px">💲 <b>تنبيه تغيير سعر (بند 5.1)</b>
    <div style="font-size:12.5px;margin:4px 0 8px">أي تغيير سعر لقطعة في المحل يُبلَّغ لريمدي قبل أسبوع، وبنفس سعر الموقع.</div>
    <input id="pcName" placeholder="القطعة" style="width:100%"><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:6px"><label style="font-size:12px;color:var(--mute)">السعر الحالي<input id="pcOld" inputmode="decimal" style="width:100%"></label><label style="font-size:12px;color:var(--mute)">السعر الجديد<input id="pcNew" inputmode="decimal" style="width:100%"></label><label style="font-size:12px;color:var(--mute)">يبدأ في<input id="pcDate" type="date" value="${addDays(todayStr(), 7)}" style="width:100%"></label></div>
    <div class="acts" style="margin-top:8px"><button type="button" class="pdf" data-pcmk="1">📋 انسخ رسالة التنبيه وسجّلها</button></div>
    ${pc.length ? '<div style="font-size:12.5px;margin-top:8px">' + pc.slice(-6).reverse().map(x => '• ' + esc(x.n) + ': ' + esc(String(x.o)) + ' ← ' + esc(String(x.w)) + ' من ' + esc(x.d) + ' (أُبلغ ' + esc(x.at) + ')').join('<br>') + '</div>' : ''}</div>
  <div class="acctsum" style="margin-top:10px">📈 <b>مراقبة حد التسجيل بالضريبة (بند 8.2)</b>
    <div style="font-size:12.5px;margin:4px 0 6px">مبيعات آخر 12 شهرًا (كل الفواتير غير الملغاة): <b>${fmt(tot12)}</b> من ${fmt(VAT_LIMIT)} ريال (${pct.toFixed(0)}%)</div>
    <div class="goal-bar" style="height:10px"><i style="width:${pct}%;background:${lvl[0]}"></i></div>
    <div style="font-size:12.5px;margin-top:6px;color:${lvl[0]}">${lvl[1]}</div></div>`;
}
let REM_CI_M = '';
document.getElementById('remMore').addEventListener('change', e => { if (e.target.id === 'ciMonth') { REM_CI_M = e.target.value; remMoreRender(); } });
document.getElementById('remMore').addEventListener('click', e => {
  const box = document.getElementById('remMore');
  if (e.target.closest('[data-cisave]')) {
    const m = (document.getElementById('ciMonth') || {}).value; if (!m) return;
    const v = { no: document.getElementById('ciNo').value.trim().slice(0, 40), amt: document.getElementById('ciAmt').value.trim(), at: todayStr() };
    remAnSave(d0 => { d0.ci = d0.ci || {}; d0.ci[m] = v; }).then(() => { remMoreRender(); toast('حُفظت بيانات فاتورة ريمدي'); });
  } else if (e.target.closest('[data-pcmk]')) {
    const n = document.getElementById('pcName').value.trim(), o = document.getElementById('pcOld').value.trim(), w = document.getElementById('pcNew').value.trim(), dt = document.getElementById('pcDate').value;
    if (!n || !w || !dt) return toast('اكتب القطعة والسعر الجديد والتاريخ');
    if (dt < addDays(todayStr(), 7) && !confirm('التاريخ أقل من أسبوع من اليوم، والعقد يشترط الإبلاغ قبل أسبوع. تكمل؟')) return;
    const txt = 'السلام عليكم، تنبيه بتعديل سعر قطعة في الرف: ' + n + (o ? ' من ' + o + ' ريال' : '') + ' إلى ' + w + ' ريال اعتبارًا من ' + dt + ' (إبلاغ قبل أسبوع حسب بند 5.1). السعر نفسه في موقع RAX3D.';
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('نُسخت الرسالة'), () => toast('تعذّر النسخ'));
    remAnSave(d0 => { d0.pc = d0.pc || []; d0.pc.push({ n, o, w, d: dt, at: todayStr() }); d0.pc = d0.pc.slice(-40); }).then(() => remMoreRender());
  }
});
function remTabRender() {
  if (typeof DATA === 'undefined' || !DATA || !$('remList')) return;
  try { remedyRender(); } catch (e) {}
  try { renderNfc(); } catch (e) {}
  try { if (REM_AN === null) remAnLoad(); else remAnRender(); remInvRender(); remMoreRender(); } catch (e) {}
  const ls = ordAll().filter(isRem), live = ls.filter(isLive);
  $('remCount').innerHTML = ls.length ? `${ls.length} طلب من ريمدي<span class="adm"> · المبيعات ${fmt(live.reduce((a, r) => a + (Number(r.total) || 0), 0))} ريال</span>` : '';
  $('remList').innerHTML = ls.length ? ls.slice(0, 60).map(r => `<div class="acctsum" style="margin:6px 0"><b dir="ltr">ORD-${esc(String(r.num))}</b> · ${esc(r.date || '')} · ${esc(r.client || '')}<br>${esc(r.desc || '')}<br>${isLive(r) ? fmt(r.total) + ' ريال' : '🚫 ملغاة'} · ${r.cod ? '💵 كاش' : '💳 بوابة'}</div>`).join('') : '<div class="empty">ما فيه طلبات من ريمدي بعد.</div>';
}
document.querySelector('nav button[data-tab="rem"]').addEventListener('click', () => { ordLoad().then(() => { ordRender(); remTabRender(); }); });
document.getElementById('remToOrders').onclick = () => { ORD_REM = true; ORD_LIM = 40; document.querySelector('nav button[data-tab="orders"]').click(); };
document.getElementById('remQrBtn').onclick = () => { const u = nfcUrls().rem, c = $('remQr'); if (!u) return toast('ضع رابط ريمدي في الإعدادات أولًا'); c.hidden = false; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 360, 360); if (!drawQr(g, u, 0, 0, 360)) { c.hidden = true; toast('تعذّر رسم الباركود'); } };
// ===== v217 (المالك 12-19): ملف 3MF للقطعة المشتراة من المتجر — تحميل مباشر، مو طباعة =====
// القطع: من ملف الطلب online/ORD-n.json (أكواد السلة) + كود القطعة في الفاتورة + اسم القطعة في كتالوج المتجر.
// الزر يبقى مخفي إلا إذا فيه ملف 3MF مسجّل للقطعة في المستودع الخاص (files/<كود>.json). الملف يمر عبر السيرفر بجلسة الرقم السري.
const O3MF = {}, O3R = {}, O3ADD = /^(dgift|dflowers|dflowersa|dletters)$/;
async function piece3mf(id, cat) {   // v218: أي ملف جديد files/<رمز القطعة>.3mf في المستودع الخاص يظهر تلقائيًا، ولو بدون بطاقة json
  const i = await pieceInfo(id);
  if (i && /\.3mf$/i.test(String(i.file || ''))) return Object.assign({}, i, { has3mf: true });
  const sync = getSync(); if (!sync || !/^[a-z0-9_-]+$/i.test(id)) return i;
  try {
    const res = await gh(sync, 'GET', null, 'files/' + id + '.3mf'); if (!res.ok) return i;
    const nm = (i && i.name) || (cat && cat[id] && cat[id].n) || id;
    const p = Object.assign({}, i || {}, { id: id, name: nm, file: 'files/' + id + '.3mf', fileName: nm + '.3mf', has3mf: true });
    pieceCache[id] = p; return p;   // التحميل يأخذ ملف 3MF حتى لو البطاقة القديمة تشير لـ STL
  } catch (e) { return i; }
}
async function ordPieceFiles(r) {   // {f: قطع لها ملف 3MF, x: أسماء قطع الطلب اللي ما لها ملف}
  const n = String(r.num); if (O3MF[n]) return O3MF[n];
  const sync = getSync(); if (!sync) return { f: [], x: [] };
  const ids = new Set((r.items || []).map(i => i.pid).filter(Boolean)); let ok = true, cart = false, cat = {};
  if (r.online || r._pending) try { const o = (await readJson(sync, 'online/ORD-' + n + '.json', null)).data; (o && Array.isArray(o.cart) ? o.cart : []).forEach(c => { if (c && c.id) { ids.add(String(c.id)); cart = true; } }); } catch (e) { ok = false; }
  if (typeof catalog === 'function') try { cat = (await catalog()).items || {}; } catch (e) {}
  const x = [];
  (r.items || []).forEach(i => {   // قطع أُضيفت للفاتورة يدويًا بعد الطلب: بالاسم المطابق لاسمها في المتجر
    if (i.pid) return; const d = pcNorm(i.desc); if (!d) return; let hit = false;
    for (const k in cat) { const c = pcNorm(cat[k] && cat[k].n); if (c && (d === c || d.startsWith(c + ' '))) { ids.add(k); hit = true; } }
    if (!hit && (/^طلب خاص/.test(d) || !cart)) x.push(String(i.desc).trim());   // قطعة خاصة أو اسم غير موجود بالمتجر
  });
  const f = [];
  (await Promise.all([...ids].filter(id => !O3ADD.test(id)).map(id => piece3mf(id, cat).then(i => ({ id, i }))))).forEach(({ id, i }) => {
    if (i && i.has3mf) f.push(Object.assign({}, i, { id: id }));
    else x.push((cat[id] && cat[id].n) || (i && i.name) || id);
  });
  const res = { f, x: [...new Set(x)] }; if (ok) O3MF[n] = res; return res;
}
function ordFilesScan() {
  if (!getSync()) return;
  document.querySelectorAll('#ordList [data-o3mf][hidden]').forEach(b => {
    const r = O3R[b.dataset.o3mf]; if (!r) return;
    ordPieceFiles(r).then(({ f, x }) => {
      if ((!f.length && !x.length) || !b.isConnected) return; b.hidden = false;
      if (!f.length) { b.disabled = true; b.textContent = '⬇️ تحميل ملف 3MF: لا يوجد ملف لها'; }
      else if (f.length > 1) b.textContent = '⬇️ تحميل ملفات 3MF (' + f.length + ')';
      if (x.length) { const s = document.createElement('small'); s.className = 'o3n'; s.style.cssText = 'display:block;width:100%;color:var(--mute)'; s.textContent = '🚫 لا يوجد ملف 3MF لها: ' + x.join('، '); b.after(s); }
    }).catch(() => {});
  });
}
function ordFilesOpen(n) {
  const { f = [], x = [] } = O3MF[n] || {}; if (!f.length) return;
  if (f.length === 1 && !x.length) { downloadPiece(f[0].id); return; }
  document.getElementById('pcSheet').classList.add('on'); document.getElementById('pcSearch').hidden = true; document.getElementById('pcAll').hidden = true; pcRender(f);
  const box = document.getElementById('pcList');
  x.forEach(t => { const d = document.createElement('button'); d.type = 'button'; d.className = 'add'; d.disabled = true; d.style.cssText = 'text-align:right;opacity:.6'; d.textContent = '🚫 ' + t + ': لا يوجد ملف لها'; box.appendChild(d); });
}
function ordRender() {
  if (typeof DATA === 'undefined' || !DATA) return;
  try { renderAcctSum(); } catch (e) {}
  try { remTabRender(); } catch (e) {}
  SPM = spendByPhone(DATA.log);
  const all = ordAll(), live = all.filter(isLive), c = [0, 0, 0, 0, 0]; live.forEach(r => { c[ordSt(r)]++; });
  const canc = all.length - live.length; if (!canc) ORD_FS.delete(9);
  const lv = live.filter(r => !r._pending), npaid = lv.filter(r => r.paid).length, nunp = lv.length - npaid, nacct = lv.filter(r => !r.acct).length;   // فلتر «دفع العميل» (علامة 💰 على الفاتورة)
  document.getElementById('ordFilter').innerHTML = [['الكل', all.length, -1]].concat(STAGES.map((n, i) => [n, c[i], i]), canc ? [['🚫 ملغاة', canc, 9]] : [], [['💰 دفع العميل', npaid, 10], ['⏳ لم يدفع', nunp, 11], ['🏦 لم يدخل الحساب', nacct, 12]]).map(([n, k, i]) => `<button type="button" data-of="${i}" class="${(i < 0 ? !ORD_FS.size : ORD_FS.has(i)) ? 'save' : 'ghost'}${i >= 10 ? ' adm' : ''}">${esc(n)}<b>${k}</b></button>`).join('')
    + `<button type="button" data-orem="1" class="${ORD_REM ? 'save' : 'ghost'}"><span class="rlg"><img src="remedy-logo.png" alt="ريمدي"></span><b>${all.filter(isRem).length}</b></button>`;
  const q = document.getElementById('q').value.trim().toLowerCase(), oq = document.getElementById('oq').value.replace(/[^0-9]/g, '');
  const rows = all.filter(r => {
    if (ORD_REM && !isRem(r)) return false;
    if (oq) return String(r.num) === oq;
    if (q && !((r.client || '') + ' ' + (r.phone || '') + ' ' + r.num + ' ' + (r.desc || '') + ' ' + (r.code || '')).toLowerCase().includes(q)) return false;
    return ordFilterOk(r);
  });
  const adminRole = DATA.role === 'admin', db = adminRole ? loadDb() : null, bals = {}, cnt = {}, sale = rows.filter(isLive).reduce((a, r) => a + (Number(r.total) || 0), 0);
  rows.forEach(r => { const m = ordMonth(r); cnt[m] = (cnt[m] || 0) + 1; });
  const shown = rows.slice(0, ORD_LIM); let html = '', cur = null;
  shown.forEach(r => {
    const m = ordMonth(r);
    if (m !== cur) { cur = m; html += `<div class="ogrp"><b>${m ? esc(monthName(m)) : 'بدون تاريخ'}</b><span>${cnt[m]} طلب</span></div>`; }
    const ph = normPhone(r.phone); let bal = null;
    if (adminRole && ph.length >= 9) { if (!(ph in bals)) bals[ph] = ptsBalanceFor(ph, db); bal = bals[ph]; }
    O3R[String(r.num)] = r;
    html += ordCard(r, bal);
  });
  document.getElementById('ordCount').innerHTML = rows.length ? `يعرض ${shown.length} من ${rows.length} طلب<span class="adm"> · المبيعات ${fmt(sale)} ريال</span>` : '';
  document.getElementById('ordList').innerHTML = rows.length ? html + (rows.length > shown.length ? `<button type="button" class="ghost" data-omore="1" style="margin-bottom:12px">عرض المزيد (${rows.length - shown.length})</button>` : '')
    : `<div class="empty">${oq ? 'ما فيه طلب برقم ORD-' + esc(oq) : q ? 'لا توجد فاتورة تطابق البحث' : ORD_FS.size ? 'لا طلبات تطابق هذه المرشّحات.' : 'لا توجد فواتير بعد. احفظ أول فاتورة من تبويب «فاتورة جديدة».'}</div>`;
  ordFilesScan();
  const n0 = ordCounts()[0]; document.getElementById('ordersDot').hidden = !n0; document.getElementById('ordersDot').textContent = n0 || '';
}
async function ordSetStage(num, st) {   // يكتب المرحلة في الملف المشترك (كل من المالك ومدخل البيانات)، ولو في سجل المالك الفاتورة نفسها تتحدّث وتنعكس للعميل
  const sync = getSync(); if (!sync) throw new Error('اربط الترقيم المشترك أولاً');
  await updateJson(sync, 'order_stages.json', { v: 1, o: {} }, d => { d = d && d.o ? d : { v: 1, o: {} }; d.o[String(num)] = { st: st, at: new Date().toISOString(), by: (DATA && DATA.role) || '' }; return d; }, 'مرحلة الطلب ORD-' + num + ': ' + STAGES[st]);
  ORD_ST[String(num)] = { st: st };
  try { const db = loadDb(); if (db.role === 'admin') { const r = db.log.find(x => Number(x.num) === Number(num)); if (r) { r.stage = st; saveDb(db); publishPointsSoon(); } } } catch (e) {}
}
document.getElementById('ordFilter').addEventListener('click', e => { const o = e.target.closest('[data-orem]'); if (o) { ORD_REM = !ORD_REM; ORD_LIM = 40; ordRender(); return; } const b = e.target.closest('[data-of]'); if (!b) return; const k = +b.dataset.of; if (k < 0) ORD_FS.clear(); else if (ORD_FS.has(k)) ORD_FS.delete(k); else ORD_FS.add(k); ORD_LIM = 40; ordRender(); });
document.getElementById('q').oninput = () => { ORD_LIM = 40; ordRender(); };
document.getElementById('oq').oninput = () => { const o = document.getElementById('oq'); o.value = o.value.replace(/[^0-9]/g, ''); ORD_LIM = 40; ordRender(); };
// أزرار بطاقة الطلب: إرسال للعميل بواتساب برابط المتابعة (للطلبات التي لها جوال صالح)، تعديل، ملصق QR، PDF، وعلامات الدعم الفني
const waPts = (phone, num, total) => {   // سطر نقاط الولاء في رسالة واتساب: نقاط هذا الطلب (ريال = نقطة) + الرصيد الحالي إن كان محسوبًا بدقة (حساب الدعم الفني وفاتورة محفوظة عنده)
  const ph = normPhone(phone), earned = Math.floor(Number(total) || 0); if (ph.length < 9 || earned <= 0) return '';
  let bal = null; try { const db = loadDb(); if (db.role === 'admin' && (db.log || []).some(x => String(x.num) === String(num) && isLive(x))) bal = ptsBalanceFor(ph, db); } catch (e) {}
  return '⭐ نقاط الولاء: +' + earned + ' نقطة من هذا الطلب' + (bal != null ? ' (رصيدك الحين ' + bal + ' نقطة)' : '') + '\n';
};
const waInvoiceMsg = (client, num, desc, total, phone, ship, dp) => 'أهلاً ' + (client || '') + '، تم اعتماد طلبك ORD-' + num + ' من RAX3D.\n' + (desc ? 'الطلب: ' + desc + '\n' : '') + 'الإجمالي: ' + fmt(R2((Number(total) || 0) + Math.max(0, Number(ship) || 0))) + ' ريال' + (Number(ship) > 0 ? ' (شامل التوصيل ' + fmt(Number(ship)) + ')' : '') + '.\n' + (dp ? 'العربون المدفوع (' + dp.pct + '%): ' + fmt(dp.paid) + ' ريال، والمتبقي عند الاستلام: ' + fmt(dp.rest) + ' ريال.\n' : '') + waPts(phone, num, total) + 'تابع مرحلة طلبك من هنا:\n' + TRACK_URL(num) + '\n(اكتب رقم جوالك فقط ليفتح طلبك)';   // نص واتساب للعميل (11-26)
const ordWaPhone = p => { const d = normPhone(p); return /^05\d{8}$/.test(d) ? '966' + d.slice(1) : ''; };
document.getElementById('ordList').addEventListener('click', e => {
  if (e.target.closest('[data-omore]')) { ORD_LIM += 40; ordRender(); return; }
  const ed = e.target.closest('[data-ed]'); if (ed) { if (DATA && DATA.role === 'partner') openPriceEdit(ed.dataset.ed); else openEdit(ed.dataset.ed); return; }
  const mk = e.target.closest('[data-mk]'); if (mk) {
    const key = mk.dataset.key, field = mk.dataset.mk, on = mk.checked;
    google.script.run.withSuccessHandler(() => { const r = DATA.log.find(x => rk(x) === key); if (r) { if (field === 'remsp') { if (on) { r.src = 'REMEDY'; r.spc = 1; } else if (r.spc) { delete r.src; delete r.spc; } } else if (on) r[field] = todayStr(); else delete r[field]; } try { renderAcctSum(); } catch (x) {} if (field === 'remsp') { try { ordRender(); } catch (x) {} toast(on ? 'اعتُبر طلب ريمدي: تُحسب عليه العمولة' : 'أُزيل من مبيعات ريمدي'); } })
      .withFailureHandler(er => { mk.checked = !on; toast('تعذّر الحفظ: ' + ((er && er.message) || er)); }).markInvoice({ key: key, field: field, on: on });
    return;
  }
  const dsv = e.target.closest('[data-dlvsave]'); if (dsv) {
    const w = dsv.closest('[data-dlvw]'), g = f => (w.querySelector('[data-dlvf="' + f + '"]') || {}).value || '';
    const arg = { key: w.dataset.pend ? '' : w.dataset.dlvw, num: +w.dataset.num, pend: !!w.dataset.pend, mode: g('mode'), dlvDate: g('date'), place: g('place') };
    dsv.disabled = true;
    google.script.run.withSuccessHandler(() => { dsv.disabled = false; toast('تم حفظ التسليم ORD-' + arg.num); try { ordRender(); } catch (x) {} })
      .withFailureHandler(er => { dsv.disabled = false; toast('تعذّر الحفظ: ' + ((er && er.message) || er)); }).setDelivery(arg);
    return;
  }
  const f3 = e.target.closest('[data-o3mf]'); if (f3) { ordFilesOpen(f3.dataset.o3mf); return; }
  const qb = e.target.closest('[data-qr]'); if (qb) {
    const r = DATA.log.find(x => rk(x) === qb.dataset.qr); if (!r) return;
    drawLabel(r).then(cv => cv.toBlob(bl => { if (!bl) { toast('تعذّر إنشاء الملصق'); return; } shareBlob(bl, 'ملصق-ORD-' + r.num + '.png').catch(er => toast('تعذّر الحفظ: ' + ((er && er.message) || er))); }, 'image/png'));
    return;
  }
  const di = e.target.closest('[data-dli]'); if (di) { savePdf(di.dataset.dli, '', true); return; }
  const d = e.target.closest('[data-dl]'); if (d) { if (d.dataset.pend) { toast('الفاتورة لم تُستلم بعد: اضغط تحديث ثم أعد المحاولة'); return; } savePdf(d.dataset.num); return; }
  const rv = e.target.closest('[data-orv]'); if (rv) {
    const r = ordAll().find(x => String(x.num) === String(rv.dataset.orv)); if (!r) return;
    const ph = ordWaPhone(r.phone), pl = rvItems(r); if (!ph) { toast('رقم جوال العميل غير صالح لواتساب'); return; } if (!pl.length) { toast('لا توجد قطع في الفاتورة لتقييمها'); return; }
    window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(rvMsg(r, pl)), '_blank'); toast('فتحنا محادثة العميل ورسالة التقييم جاهزة: اضغط إرسال'); return;
  }
  const b = e.target.closest('[data-owa]'); if (!b) return;
  const num = b.dataset.owa, r = ordAll().find(x => String(x.num) === String(num)); if (!r) return;
  const url = TRACK_URL(num), ph = ordWaPhone(r.phone); if (!ph) { toast('رقم جوال العميل غير صالح لواتساب'); return; }
  const txt = waInvoiceMsg(r.client, num, r.desc, r.total, r.phone, r.ship, onlineDep(r));
  window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(txt), '_blank'); toast('فتحنا محادثة العميل والرسالة جاهزة: اضغط إرسال. لإرفاق الفاتورة استخدم زر PDF');
});
document.getElementById('ordList').addEventListener('change', e => {
  const pe = e.target.closest('[data-prn]'); if (pe) {
    google.script.run.withSuccessHandler(() => { const r = DATA.log.find(x => rk(x) === pe.dataset.key); if (r) { if (pe.value) r.printer = pe.value; else delete r.printer; } toast('تم تحديث الطابعة' + (pe.value ? ': ' + pe.value : '')); })
      .withFailureHandler(er => toast('تعذّر الحفظ: ' + ((er && er.message) || er))).setPrinter({ key: pe.dataset.key, printer: pe.value });
    return;
  }
  const s = e.target.closest('[data-stg]'); if (!s) return;
  const key = s.dataset.key, num = +s.dataset.num, st = +s.value, r = DATA.log.find(x => rk(x) === key);
  const ok = () => { ORD_LOC[String(num)] = { st: st, t: Date.now() }; ordRender(); toast('تم تحديث ORD-' + num + ': ' + STAGES[st]); stageWaSheet(num, st); };
  if (!r || (DATA && DATA.role === 'partner')) { ordSetStage(num, st).then(ok).catch(er => { toast('تعذّر الحفظ: ' + ((er && er.message) || er)); ordLoad().then(ordRender); }); return; }   // طلب متجر لم يُستلم كفاتورة: تُكتب في الملف المشترك مباشرة
  google.script.run.withSuccessHandler(() => { r.stage = st; ok(); })   // setStage يكتب الفاتورة، ولو من المتجر يكتب الملف المشترك أيضًا
    .withFailureHandler(er => { toast('تعذّر الحفظ: ' + ((er && er.message) || er)); ordRender(); }).setStage({ key: key, stage: st });
});
// 11-26: عند تغيير مرحلة الطلب تظهر شاشة «أبلغ العميل» برسالة واتساب جاهزة (الإرسال بضغطة لأن واتساب لا يسمح بإرسال تلقائي)
const STAGE_WA = [
  n => 'تم اعتماد طلبك ORD-' + n + ' ✅ وبدأنا نجهّزه.',
  n => 'طلبك ORD-' + n + ' الحين قيد الطباعة 🖨️',
  n => 'طباعة طلبك ORD-' + n + ' خلصت 👌 وعلى وشك التجميع والفحص قبل التسليم.',
  n => 'طلبك ORD-' + n + ' جاهز للتسليم 🎉 نتواصل معك لتحديد الاستلام.',
  n => 'تم تسليم طلبك ORD-' + n + ' 💛 شكراً لتعاملك مع RAX3D، ويسعدنا تقييمك لتجربتك معنا ⭐ رأيك يهمنا ويساعدنا نتطور.'
];
const rvName = d => String(d || '').split(' — ')[0].replace(/^طلب خاص:\s*/, '').trim();
const rvItems = r => (r.items || []).slice(0, 6).map((it, i) => ({ n: rvName(it.desc) || ((r.items || []).length === 1 ? rvName(r.desc) : '') || 'القطعة ' + (i + 1), u: 'https://rax3d.com/?rv=' + encodeURIComponent(r.num) + '&i=' + i, g: it.gift })).filter(x => !x.g);   // روابط تقييم القطع (نفس صيغة رسالة التسليم)
const rvMsg = (r, pl) => 'أهلاً ' + (r.client || '') + '، يسعدنا تقييمك لتجربتك مع طلبك ORD-' + r.num + ' من RAX3D ⭐ رأيك يهمنا ويساعدنا نتطور.\n' + (pl.length > 1 ? 'قيّم كل قطعة من هنا:\n' + pl.map(x => x.n + '\n' + x.u).join('\n') : 'قيّم «' + pl[0].n + '» (طلب ORD-' + r.num + ') من هنا:\n' + pl[0].u) + '\n(اكتب رقم جوالك فقط ليفتح تقييمك)';
function stageWaSheet(num, st) {
  const r = ordAll().find(x => String(x.num) === String(num)); if (!r) return;
  const ph = ordWaPhone(r.phone); if (!ph || !STAGE_WA[st]) return;
  // 11-30: عند التسليم لكل قطعة في الطلب رابط تقييم خاص بها (?rv=<الطلب>&i=<ترتيب القطعة>)؛ التقييم يصلك بالإيميل للموافقة قبل أي نشر. الترتيب = ترتيب أسطر الفاتورة (نفس tracking_private)
  const pl = st === 4 ? (r.items || []).slice(0, 6).map((it, i) => ({ n: String(it.desc || '').split(' — ')[0].replace(/^طلب خاص:\s*/, '').trim(), u: 'https://rax3d.com/?rv=' + encodeURIComponent(num) + '&i=' + i, g: it.gift })).filter(x => !x.g) : [];
  const txt = 'أهلاً ' + (r.client || '') + '، ' + STAGE_WA[st](num) + (pl.length ? '\n' + (pl.length > 1 ? 'قيّم كل قطعة من هنا:\n' + pl.map(x => x.n + '\n' + x.u).join('\n') : 'قيّم قطعتك من هنا:\n' + pl[0].u) + '\n(اكتب رقم جوالك فقط ليفتح تقييمك)' : '\nتابع طلبك من هنا:\n' + TRACK_URL(num));
  let el = document.getElementById('stgSheet');
  if (!el) { el = document.createElement('div'); el.className = 'sheet'; el.id = 'stgSheet'; document.body.appendChild(el); el.addEventListener('click', e => { if (e.target === el) el.classList.remove('on'); }); }
  el.innerHTML = '<div class="box"><h2>أبلغ العميل بالمرحلة؟</h2><p style="margin:0 0 8px"><b>' + esc(r.client || '') + '</b> · ORD-' + esc(String(num)) + ' → ' + esc(STAGES[st]) + '</p><p style="white-space:pre-wrap;font-size:14px;color:var(--mute);border:1px solid var(--line,#333);border-radius:12px;padding:10px">' + esc(txt) + '</p><button type="button" class="save" id="stgGo">💬 أرسل للعميل على واتساب</button><button type="button" class="ghost" id="stgPush">🔔 إشعار على جوال العميل (إن فعّله)</button><button type="button" class="ghost" id="stgX">لاحقاً</button></div>';
  el.querySelector('#stgGo').onclick = () => { window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(txt), '_blank'); el.classList.remove('on'); };
  el.querySelector('#stgPush').onclick = async function () {   // إشعار تطبيق المتجر للعميل (نص ثابت من الـ worker؛ يصل فقط لمن فعّله من صفحة متابعة الطلب)
    const btn = this; btn.disabled = true;
    try {
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null, sub = reg && await reg.pushManager.getSubscription();
      if (!sub || Notification.permission !== 'granted') return toast('فعّل إشعارات جوالك أولًا من قسم الطلبات (زر تفعيل الإشعارات)');
      const j = await fetch(PUSH_API + '/push/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint, n: Number(num), st: st, phone: r.phone }) }).then(x => x.json()).catch(() => null);
      if (j && j.ok) { toast(j.sent ? '✔ وصل الإشعار لجوال العميل' : 'العميل ما فعّل إشعارات المتجر، أرسل له واتساب'); if (j.sent) el.classList.remove('on'); }
      else toast('تعذّر إرسال الإشعار' + (j && j.reason === 'order' ? ': الطلب غير مرتبط بهذا الجوال' : j && j.reason === 'limit' ? ': تجاوزت الحد في الساعة' : ''));
    } catch (e) { toast('تعذّر إرسال الإشعار'); } finally { btn.disabled = false; }
  };
  el.querySelector('#stgX').onclick = () => el.classList.remove('on');
  el.classList.add('on');
}
document.getElementById('ordRefresh').onclick = () => { ordLoad().then(ordRender); };
const PUSH_API = 'https://rax3d-pay.rax3d.workers.dev';
const pushB64 = k => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - k.length % 4) % 4)), c => c.charCodeAt(0));
async function pushEnable() {   // إشعار الجوال الفوري (Web Push): الـ worker يرسله لكل جوال مسجّل عند وصول طلب من المتجر
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return toast('هذا المتصفح لا يدعم إشعارات الجوال. على آيفون: افتح الموقع في Safari ← مشاركة ← «إضافة إلى الشاشة الرئيسية» ثم افتح التطبيق من الأيقونة (يحتاج iOS 16.4 أو أحدث).');
  const sync = getSync(); if (!sync) return toast('اربط الترقيم المشترك أولاً (الإحصائيات ← الترقيم المشترك)');
  const perm = await Notification.requestPermission(); if (perm !== 'granted') return toast('لم تُفعَّل الإشعارات: اسمح بها من إعدادات الجوال للتطبيق');
  const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
  const k = await (await fetch(PUSH_API + '/push/key', { cache: 'no-store' })).json(); if (!k || !k.ok) throw new Error('تعذّر جلب مفتاح الإشعارات من الـ worker (تأكد من نشره)');
  const key = pushB64(k.key); let sub = await reg.pushManager.getSubscription();
  if (sub && sub.options && sub.options.applicationServerKey && String(new Uint8Array(sub.options.applicationServerKey)) !== String(key)) { await sub.unsubscribe(); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const j = sub.toJSON();
  await updateJson(sync, 'push_subs.json', [], arr => { arr = Array.isArray(arr) ? arr : []; const rec = { endpoint: j.endpoint, keys: j.keys, who: (DATA && DATA.role) || '', t: todayStr() }; const i = arr.findIndex(x => x && x.endpoint === rec.endpoint); if (i >= 0) arr[i] = rec; else arr.push(rec); return arr.slice(-10); }, 'تفعيل إشعارات الطلبات');
  const r = await fetch(PUSH_API + '/push/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: j.endpoint }) }).then(x => x.json()).catch(() => null);
  toast(r && r.ok ? '✔ فُعّلت إشعارات الطلبات: أرسلنا لك إشعار تجربة' : '✔ سُجّل جوالك، لكن إشعار التجربة تعذّر: ' + ((r && (r.reason || r.status)) || 'الـ worker غير منشور بعد'));
}
document.getElementById('ordNotif').onclick = () => { pushEnable().catch(e => toast('تعذّر تفعيل الإشعارات: ' + ((e && e.message) || e))); };
let STK_ALERT_T = 0;
function stkAlert() {   // مدخل البيانات فقط: صنف صار «مطلوب شراؤه» ← إشعار للمالك (مرة كل 90 ثانية كحد أقصى حتى لا يتكرر مع كل ضغطة)
  if (slAdm() || Date.now() - STK_ALERT_T < 90000) return; STK_ALERT_T = Date.now(); pushNotify('stk');
}
async function pushNotify(kind) {   // إشعار بين الجوالين (نصوص ثابتة من الـ worker): inv/sl من مدخل البيانات للمالك، bought من المالك لمدخل البيانات. صامت لو الإشعارات غير مفعّلة على هذا الجوال
  try {
    if (!('serviceWorker' in navigator && 'PushManager' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription(); if (!sub) return;
    await fetch(PUSH_API + '/push/notify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: kind, endpoint: sub.endpoint }) });
  } catch (e) {}
}
let ORD_SEEN_KEY = 'rax3d_ord_seen';
async function ordPoll() {   // تنبيه فوري داخل التطبيق لما يجي طلب جديد من الموقع (لكل من المالك وأحمد؛ ويصل الاثنين إيميل من الـ worker)
  if (!getSync() || !DATA) return; const ok = await ordLoad(); if (!ok) return;
  const mx = ORD.reduce((a, r) => Math.max(a, ordNum(r)), 0); let seen = null; try { seen = localStorage.getItem(ORD_SEEN_KEY); } catch (e) {}
  if (seen === null) { try { localStorage.setItem(ORD_SEEN_KEY, String(mx)); } catch (e) {} }
  else if (mx > +seen) {
    const fresh = ORD.filter(r => ordNum(r) > +seen); try { localStorage.setItem(ORD_SEEN_KEY, String(mx)); } catch (e) {}
    const r = fresh[0], t = '🛒 طلب جديد ' + (fresh.length > 1 ? '(' + fresh.length + ') ' : '') + 'ORD-' + r.num + ' · ' + (r.client || '') + ' · ' + fmt(Number(r.total) || 0) + ' ر.س';
    toast(t); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
    try { if ('Notification' in window && Notification.permission === 'granted') new Notification('RAX3D', { body: t }); } catch (e) {}
  }
  ordRender(); try { if (document.getElementById('stats').classList.contains('on')) renderStats(); } catch (e) {}
}
setInterval(() => { if (!document.hidden) ordPoll(); }, 45000);
setTimeout(() => { ordPoll().catch(() => {}); }, 4000);
document.querySelector('nav button[data-tab="orders"]').addEventListener('click', () => { ordLoad().then(ordRender); });
// ===== QR (فكرة المالك 2، 11-16): رابط متابعة الطلب على الفاتورة وملصق للعبوة. المكتبة qr.min.js؛ لو ما تحمّلت تظهر الفاتورة بدون QR =====
const TRACK_URL = n => 'https://rax3d.com/?track=1&o=' + encodeURIComponent(n);
function drawQr(c, text, x, y, size) {   // يرسم QR (هامش 4 وحدات) على canvas؛ false لو تعذّر
  try {
    const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(), m = size / (n + 8);
    c.fillStyle = '#fff'; c.fillRect(x, y, size, size); c.fillStyle = '#111';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect(Math.round(x + (k + 4) * m), Math.round(y + (r + 4) * m), Math.ceil(m), Math.ceil(m));
    return true;
  } catch (e) { return false; }
}
function drawIg(c, x, y, z) {   // شعار انستقرام: مربع بتدرّج + كاميرا
  const g = c.createLinearGradient(x, y + z, x + z, y); g.addColorStop(0, '#FEDA75'); g.addColorStop(.35, '#FA7E1E'); g.addColorStop(.65, '#D62976'); g.addColorStop(1, '#4F5BD5');
  c.fillStyle = g; c.beginPath(); c.roundRect(x, y, z, z, z * .28); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = z * .075; c.beginPath(); c.roundRect(x + z * .19, y + z * .19, z * .62, z * .62, z * .18); c.stroke();
  c.beginPath(); c.arc(x + z / 2, y + z / 2, z * .15, 0, 7); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + z * .68, y + z * .32, z * .045, 0, 7); c.fill();
}
function drawWa(c, x, y, z) {   // شعار واتساب: مربع أخضر + فقاعة محادثة بيضاء + سماعة
  c.fillStyle = '#25D366'; c.beginPath(); c.roundRect(x, y, z, z, z * .22); c.fill();
  c.strokeStyle = '#fff'; c.fillStyle = '#fff'; c.lineWidth = z * .075; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.arc(x + z * .5, y + z * .47, z * .3, 0, 7); c.stroke();
  c.beginPath(); c.moveTo(x + z * .27, y + z * .66); c.lineTo(x + z * .2, y + z * .82); c.lineTo(x + z * .38, y + z * .74); c.fill();
  c.lineWidth = z * .12; c.beginPath(); c.moveTo(x + z * .4, y + z * .39); c.lineTo(x + z * .6, y + z * .59); c.stroke();
}
function drawTt(c, x, y, z) {   // شعار تيك توك: مربع أسود + نوتة بظل سماوي وأحمر
  c.fillStyle = '#000'; c.beginPath(); c.roundRect(x, y, z, z, z * .22); c.fill();
  const note = (dx, col) => { c.fillStyle = col; c.strokeStyle = col; c.lineWidth = z * .085; c.lineCap = 'round';
    c.beginPath(); c.arc(x + z * .42 + dx, y + z * .68, z * .13, 0, 7); c.fill();
    c.beginPath(); c.moveTo(x + z * .53 + dx, y + z * .66); c.lineTo(x + z * .53 + dx, y + z * .24); c.bezierCurveTo(x + z * .55 + dx, y + z * .34, x + z * .66 + dx, y + z * .4, x + z * .78 + dx, y + z * .4); c.stroke(); };
  note(-z * .03, '#25F4EE'); note(z * .03, '#FE2C55'); note(0, '#fff');
}
async function drawLabel(r) {   // ملصق عبوة 600×400: QR لمتابعة الطلب + رقم الطلب + شعار الموقع وواتساب وانستقرام وتيك توك مع الحسابات
  const cv = document.createElement('canvas'); cv.width = 600; cv.height = 400; const c = cv.getContext('2d'), logo = await getLogo();
  const F = '"IBM Plex Sans Arabic","Geeza Pro",Tahoma,Arial,sans-serif';
  c.fillStyle = '#FBF5E6'; c.fillRect(0, 0, 600, 400); c.strokeStyle = '#B8902A'; c.lineWidth = 6; c.strokeRect(8, 8, 584, 384);
  drawQr(c, TRACK_URL(r.num), 28, 56, 290);
  c.textBaseline = 'middle'; c.textAlign = 'center'; c.direction = 'rtl';
  c.fillStyle = '#B8902A'; c.font = '800 44px ' + F; c.fillText('RAX3D', 455, 78);
  c.fillStyle = '#1a1a1a'; c.font = '700 38px ' + F; c.direction = 'ltr'; c.fillText('ORD-' + r.num, 455, 135); c.direction = 'rtl';
  c.fillStyle = '#444'; c.font = '600 25px ' + F; c.fillText('امسح لمتابعة طلبك', 455, 183);
  // الشعارات والحسابات (كل سطر: شعار ثم النص)
  const rows = [['rax3d.com', y => { if (logo) { const h = 34, w = logo.width / logo.height * h; c.drawImage(logo, 352, y - h / 2, Math.min(w, 70), h); } else { c.fillStyle = '#B8902A'; c.beginPath(); c.arc(369, y, 17, 0, 7); c.fill(); } }], [WA_LOCAL, y => drawWa(c, 352, y - 17, 34)], ['@rax3d.sa', y => drawIg(c, 352, y - 17, 34)], ['@rax3d.sa', y => drawTt(c, 352, y - 17, 34)]];
  c.direction = 'ltr'; c.textAlign = 'left'; c.fillStyle = '#222'; c.font = '600 24px ' + F;
  rows.forEach(([t, ic], k) => { const y = 224 + k * 46; ic(y); c.fillStyle = '#222'; let fs = 24; c.font = '600 ' + fs + 'px ' + F; while (fs > 16 && c.measureText(t).width > 160) { fs--; c.font = '600 ' + fs + 'px ' + F; } c.fillText(t, 428, y); });
  return cv;
}
function shareBlob(blob, name) {   // مشاركة/تنزيل بدون إرسال نسخة للإيميل (deliverFile يرسل نسخة)
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).catch(e => { if (!(e && e.name === 'AbortError')) throw e; });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  return Promise.resolve();
}
function drawInvoice(r, logo) {
  const W = 1240, H = 1754, M = 80, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), F = '"IBM Plex Sans Arabic","Geeza Pro",Tahoma,Arial,sans-serif';
  const GOLD = '#B8902A', GOLDL = '#E0B64A', CREAM = '#FBF5E6', LINE = '#D9D2C0', INK = '#1a1a1a';
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  const txt = (t, x, y, o = {}) => {
    c.font = (o.w || 400) + ' ' + (o.s || 24) + 'px ' + F; c.fillStyle = o.c || INK;
    c.textAlign = o.a || 'right'; c.direction = o.ltr ? 'ltr' : 'rtl'; c.textBaseline = 'middle';
    let s = String(t);
    if (o.max) while (s.length > 1 && c.measureText(s).width > o.max) s = s.slice(0, -2) + '…';
    c.fillText(s, x, y);
  };
  const box = (x, y, w, h, fill) => { if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); } c.strokeStyle = LINE; c.lineWidth = 1.5; c.strokeRect(x, y, w, h); };
  const money = v => fmt(v) + ' ر.س';
  // الشعار
  if (logo) { const lh = 150, lw = lh * logo.width / logo.height; c.drawImage(logo, (W - lw) / 2, 75, lw, lh); }
  else txt('RAX3D', W / 2, 140, { s: 90, w: 700, c: GOLD, a: 'center', ltr: true });
  c.fillStyle = GOLD; c.fillRect(M, 250, W - 2 * M, 5);
  txt('فاتورة', W / 2, 300, { s: 40, w: 700, c: GOLD, a: 'center' });
  txt('رقم الطلب: \u2066ORD-' + r.num + '\u2069', W - M, 300, { a: 'right', s: 24, w: 700, c: GOLD });
  // بيانات الفاتورة
  let y = 350; const R = W - M, rh = 50, lab = 190;
  box(R - lab, y, lab, rh, '#F1ECE0'); txt('رقم الفاتورة', R - 14, y + rh / 2, { w: 700 });
  box(W / 2, y, R - lab - W / 2, rh); txt(r.num, R - lab - 14, y + rh / 2, { w: 700, s: 26, c: GOLD });
  box(W / 2 - lab, y, lab, rh, '#F1ECE0'); txt('التاريخ', W / 2 - 14, y + rh / 2, { w: 700 });
  box(M, y, W / 2 - lab - M, rh); txt(r.date, M + (W / 2 - lab - M) / 2, y + rh / 2, { a: 'center', ltr: true, s: 26 });
  y += rh; box(R - lab, y, lab, rh, '#F1ECE0'); txt('اسم العميل', R - 14, y + rh / 2, { w: 700 });
  box(M, y, R - lab - M, rh, CREAM); txt(r.client || '', R - lab - 14, y + rh / 2, { max: R - lab - M - 30 });
  y += rh; box(R - lab, y, lab, rh, '#F1ECE0'); txt('رقم الجوال', R - 14, y + rh / 2, { w: 700 });
  box(M, y, R - lab - M, rh, CREAM); txt(r.phone || '', R - lab - 14, y + rh / 2, { ltr: true, a: 'right' });
  { const dv = dlvInfo(r);   // v212: التسليم (نظام التجارة الإلكترونية). v213: فاتورة قديمة بلا أي بيانات تسليم تطلع بدون الصفين
    if (dv.mode || dv.place || dv.date) {
    y += rh; box(R - lab, y, lab, rh, '#F1ECE0'); txt('طريقة التسليم', R - 14, y + rh / 2, { w: 700 });
    box(W / 2, y, R - lab - W / 2, rh); txt(dv.label, R - lab - 14, y + rh / 2, { max: R - lab - W / 2 - 28 });
    box(W / 2 - lab, y, lab, rh, '#F1ECE0'); txt('التسليم المتوقع', W / 2 - 14, y + rh / 2, { w: 700, s: 22 });
    box(M, y, W / 2 - lab - M, rh); txt(dv.date, M + (W / 2 - lab - M) / 2, y + rh / 2, { a: 'center', ltr: true, s: 26 });
    y += rh; box(R - lab, y, lab, rh, '#F1ECE0'); txt('مكان التسليم', R - 14, y + rh / 2, { w: 700 });
    box(M, y, R - lab - M, rh); txt(dv.place, R - lab - 14, y + rh / 2, { max: R - lab - M - 30 }); } }
  // جدول القطع: # | الوصف | العدد | سعر الوحدة | الإجمالي (من اليمين)
  y += rh + 50;
  const cols = [80, 520, 130, 175, 175], heads = ['#', 'وصف القطعة', 'العدد', 'سعر الوحدة', 'الإجمالي'];
  const xs = []; let x = R; cols.forEach(w => { xs.push([x - w, w]); x -= w; });
  c.fillStyle = '#111'; c.fillRect(M, y, W - 2 * M, rh);
  heads.forEach((h, k) => txt(h, xs[k][0] + xs[k][1] / 2, y + rh / 2, { a: 'center', c: GOLDL, w: 700 }));
  y += rh;
  const items = r.items && r.items.length ? r.items : [{ desc: r.desc, q: r.qty, unit: '', line: r.sub || r.total }];
  const n = Math.max(items.length, 3);
  for (let k = 0; k < n; k++) {
    const it = items[k], fill = k % 2 ? CREAM : '#fff';
    xs.forEach(([cx, cw]) => box(cx, y, cw, rh, fill));
    txt(k + 1, xs[0][0] + xs[0][1] / 2, y + rh / 2, { a: 'center', c: '#888', ltr: true });
    if (it) {
      txt(withColor(it), xs[1][0] + xs[1][1] - 14, y + rh / 2, { max: xs[1][1] - 28 });
      txt(it.q, xs[2][0] + xs[2][1] / 2, y + rh / 2, { a: 'center', ltr: true });
      if (it.gift) { txt('هدية', xs[3][0] + xs[3][1] / 2, y + rh / 2, { a: 'center', c: GOLD }); txt('هدية', xs[4][0] + xs[4][1] / 2, y + rh / 2, { a: 'center', c: GOLD }); }
      else {
      if (it.unit !== '') txt(money(it.unit), xs[3][0] + xs[3][1] / 2, y + rh / 2, { a: 'center' });
      txt(money(it.line), xs[4][0] + xs[4][1] / 2, y + rh / 2, { a: 'center' }); }
    }
    y += rh;
  }
  // المجاميع (يسار) + ملاحظات (يمين)
  y += 40; const tw = 420, tl = 210;
  const shp = Math.max(0, Number(r.ship) || 0);   // 201: رسوم التوصيل التي دفعها العميل في المتجر (لا تدخل في المبيعات والأرباح)
  const rows = [['المجموع', money(r.sub || (r.total + r.disc)), '#F1ECE0'], ['الخصومات', money(r.disc), '#F1ECE0']].concat(shp > 0 || dlvInfo(r).mode === 'delivery' ? [['رسوم التوصيل', shp > 0 ? money(shp) : 'مجاني', '#F1ECE0']] : [], [['المجموع النهائي', money(R2((Number(r.total) || 0) + shp)), '#111']]);
  box(M + tw + 20, y, R - M - tw - 20, rh * rows.length); txt('ملاحظات:', R - 14, y + 26, { c: '#999', s: 21 });
  const lp = r.phone ? loyalty(r.phone, r) : null;
  if (lp) { txt('⭐ نقاط الولاء من هذي الفاتورة: \u2066+' + lp.earned + '\u2069', R - 14, y + 72, { w: 700, s: 24, c: GOLD }); txt('رصيدك الحالي: ' + lp.balance + ' نقطة', R - 14, y + 112, { s: 23 }); }
  rows.forEach(([l, v, f], k) => {
    const last = k === rows.length - 1;
    box(M + tw - tl, y, tl, rh, f); txt(l, M + tw - tl / 2, y + rh / 2, { a: 'center', w: 700, c: last ? GOLDL : INK });
    box(M, y, tw - tl, rh, last ? '#111' : null); txt(v, M + (tw - tl) / 2, y + rh / 2, { a: 'center', w: last ? 700 : 400, s: last ? 30 : 24, c: last ? GOLDL : INK });
    y += rh;
  });
  { const pi = payInfo(r); if (pi) {   // طريقة الدفع (دفع عند الاستلام / تحويل / مدفوعة)
    y += 22; const bh = pi.s ? 92 : 62, bx = M, bw = W - 2 * M; c.fillStyle = '#F4F7EE'; c.fillRect(bx, y, bw, bh); c.strokeStyle = GOLD; c.lineWidth = 2; c.strokeRect(bx, y, bw, bh);
    txt(pi.t, R - 20, y + 31, { w: 700, s: 26, c: INK }); if (pi.s) txt(pi.s, R - 20, y + 68, { s: 23, c: '#555' });
    y += bh; } }
  { const dep = invDeposit(r); if (dep > 0) {   // طلب جملة: عربون 25% يُدفع قبل بدء التجهيز
    y += 26; const bh = 112, bx = M, bw = W - 2 * M; c.fillStyle = '#FFF6DC'; c.fillRect(bx, y, bw, bh); c.strokeStyle = GOLD; c.lineWidth = 3; c.strokeRect(bx, y, bw, bh);
    txt('طلب جملة: عربون ' + DEP_PCT + '% من قيمة الطلب', R - 20, y + 32, { w: 700, s: 26, c: GOLD });
    txt('العربون المطلوب الحين: ' + money(dep) + '  ·  المتبقي عند التسليم: ' + money(Math.max(0, r.total - dep)), R - 20, y + 78, { w: 700, s: 27 });
    y += bh; } }
  // بيانات التحويل البنكي (من الإعدادات؛ تظهر فقط إذا الآيبان مُدخل)
  const BS = (typeof DATA !== 'undefined' && DATA && DATA.settings) || S || {};
  if (BS.bankIban && ibanOk(BS.bankIban)) {
    y += 34; const bh = 228, bx = M, bw = W - 2 * M, ib = String(BS.bankIban).replace(/\s+/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim();
    c.fillStyle = '#FFFDF6'; c.fillRect(bx, y, bw, bh); c.fillStyle = GOLD; c.fillRect(bx, y, bw, 46);
    c.strokeStyle = GOLD; c.lineWidth = 3; c.strokeRect(bx, y, bw, bh);
    txt('بيانات التحويل البنكي', R - 20, y + 24, { w: 700, s: 26, c: '#fff' });
    txt('Bank Transfer Details', bx + 20, y + 24, { w: 700, s: 22, c: '#fff', a: 'left', ltr: true });
    const rowsB = [['البنك', BS.bankName || 'مصرف الراجحي', 0], ['اسم المستفيد', BS.bankHolder || '', 0], ['رقم الآيبان (IBAN)', ib, 1]];
    rowsB.forEach(([l, v, isIban], k) => { const yy = y + 46 + 36 + k * 46; txt(l, R - 20, yy, { s: 22, c: '#666' }); txt(v, R - 260, yy, { w: 700, s: isIban ? 33 : 26, ltr: !!isIban, max: R - 260 - bx - 30 }); });
    txt('بعد التحويل أرسل صورة الإيصال مع رقم الطلب \u2066ORD-' + r.num + '\u2069 عبر واتساب لتأكيد الطلب.', R - 20, y + bh - 22, { s: 20, c: '#777' });
    y += bh;
  }
  // سياسة الاستبدال والاسترجاع (تنطبع على كل فاتورة)
  const POLICY = [
    'إذا وصلتك القطعة مكسورة، أو فيها عيب طباعة، أو تختلف عن طلبك في اللون أو المقاس، راسلنا خلال 7 أيام من الاستلام مع صورة، ونعيد طباعتها أو نستبدلها مجاناً ونتحمل الشحن.',
    'القطع الجاهزة من المتجر تقدر ترجعها خلال 7 أيام من الاستلام إذا ما استُخدمت وبحالتها الأصلية، ونرد المبلغ لنفس وسيلة الدفع، وشحن الإرجاع عليك.',
    'القطع المخصّصة (اسم أو عبارة أو مقاس معدّل أو طلب خاص أو ملف ترسله) ما تُرجع إلا إذا فيها عيب.',
    'تقدر تلغي طلبك مجاناً قبل ما نبدأ الطباعة.',
    'الفرق البسيط في درجة اللون أو ظهور خطوط الطبقات طبيعي في الطباعة ثلاثية الأبعاد، وما يُعتبر عيب.'
  ];
  {
    const pfy = H - 230, pw = W - 2 * M - 40, free = pfy - 20 - (y + 30);
    const wrap = (t, size, maxW) => {
      c.font = '400 ' + size + 'px ' + F; c.direction = 'rtl';
      const words = t.split(' '), lines = []; let cur = '';
      for (const w of words) { const tr = cur ? cur + ' ' + w : w; if (c.measureText(tr).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tr; }
      if (cur) lines.push(cur); return lines;
    };
    const build = sz => { const lh = Math.round(sz * 1.5), blocks = POLICY.map(t => wrap(t, sz, pw - 40)); return { sz, lh, blocks, h: 66 + blocks.reduce((a, b) => a + b.length * lh + 6, 0) + 14 }; };
    let lay = build(22); while (lay.h > free && lay.sz > 16) lay = build(lay.sz - 1);
    if (lay.h <= free) {
      const top = pfy - 20 - lay.h;
      box(M, top, W - 2 * M, lay.h, CREAM);
      txt('سياسة الاستبدال والاسترجاع', R - 20, top + 30, { w: 700, s: 26, c: GOLD });
      let ly = top + 70;
      lay.blocks.forEach(b => { b.forEach((ln, k) => { if (k === 0) txt('•', R - 20, ly, { s: lay.sz, c: GOLD, w: 700 }); txt(ln, R - 44, ly, { s: lay.sz, c: '#333' }); ly += lay.lh; }); ly += 6; });
    } else {
      txt('الاستبدال والاسترجاع: العيوب خلال 7 أيام من الاستلام، والقطع الجاهزة غير المستخدمة تُرجع خلال 7 أيام (عدا المخصّصة)', W / 2, y + 34, { a: 'center', s: 20, c: '#444', max: W - 2 * M });
      if (pfy - 20 - (y + 34) > 50) txt('التفاصيل كاملة في سياسة الاستبدال والاسترجاع بالموقع rax3d.com', W / 2, y + 64, { a: 'center', s: 19, c: '#666', max: W - 2 * M });
    }
  }
  // الفوتر
  const fy = H - 230;
  c.fillStyle = GOLD; c.fillRect(M, fy, W - 2 * M, 5);
  const qrOk = drawQr(c, TRACK_URL(r.num), M, fy + 36, 130), fx = qrOk ? W / 2 + 70 : W / 2;   // QR لمتابعة الطلب يسار الفوتر
  if (qrOk) txt('امسح لمتابعة طلبك', M + 75, fy + 22, { a: 'center', s: 19, w: 600, c: '#444' });
  txt('شكراً لتعاملكم مع RAX3D', fx, fy + 50, { a: 'center', s: 30, w: 700, c: GOLD });
  txt('WhatsApp: ' + WA_DISP + '   |   Email: rax3d.sa@hotmail.com', fx, fy + 93, { a: 'center', ltr: true, s: 24, w: 700, c: '#222' });
  txt('Instagram: @rax3d.sa   |   TikTok: @rax3d.sa   |   Snapchat: @rax3d.sa', fx, fy + 125, { a: 'center', ltr: true, s: 20, c: '#444' });
  txt('رقم وثيقة العمل الحر: \u2066' + FL_NO + '\u2069' + '  ·  الدمام، المملكة العربية السعودية', fx, fy + 160, { a: 'center', s: 22, c: '#444' });
  c.fillStyle = '#111'; c.fillRect(M, fy + 185, W - 2 * M, 14);
  return cv;
}
// ===== الفاتورة الداخلية لطلب ريمدي (المالك 12-12، النسخة 201): لا تُرسل للعميل =====
// عمولة ريمدي 25% من سعر قطع صفحة ريمدي بعد الخصم، ولا يتحمل عمولة ميسر. عمولة ميسر (من الإعدادات) على كامل المدفوع وتتحملها راكس.
function remSplitOf(r) {
  const BS = Object.assign({}, DEF_SETTINGS, (typeof DATA !== 'undefined' && DATA && DATA.settings) || {}), shp = Math.max(0, Number(r.ship) || 0);
  const rem = r2(remBase(r)), rax = r2((Number(r.total) || 0) - rem), paid = r2((Number(r.total) || 0) + shp), gw = !!r.online && !r.cod && r.pay !== 'paid';
  const dp = onlineDep(r), gwAmt = dp ? dp.paid : paid, fee = gw ? r2(gwAmt * (Number(BS.payFee) || 0) / 100 + (Number(BS.payFix) || 0)) : 0, com = remComm(r);   // v223: طلب بعربون: عمولة ميسر على العربون فقط
  return { rem, rax, shp, paid, gw, fee, com, dep: !!dp, ours: r2(paid - fee - com), pct: Number(BS.payFee) || 0, fix: Number(BS.payFix) || 0 };
}
function drawInternal(r, logo) {
  const W = 1240, H = 1754, M = 80, R = W - M, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), F = '"IBM Plex Sans Arabic","Geeza Pro",Tahoma,Arial,sans-serif';
  const GOLD = '#B8902A', GOLDL = '#E0B64A', CREAM = '#FBF5E6', LINE = '#D9D2C0', INK = '#1a1a1a', REMC = '#2e6b4f';
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  const txt = (t, x, y, o = {}) => { c.font = (o.w || 400) + ' ' + (o.s || 24) + 'px ' + F; c.fillStyle = o.c || INK; c.textAlign = o.a || 'right'; c.direction = o.ltr ? 'ltr' : 'rtl'; c.textBaseline = 'middle'; let s = String(t); if (o.max) while (s.length > 1 && c.measureText(s).width > o.max) s = s.slice(0, -2) + '…'; c.fillText(s, x, y); };
  const box = (x, y, w, h, fill) => { if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); } c.strokeStyle = LINE; c.lineWidth = 1.5; c.strokeRect(x, y, w, h); };
  const money = v => fmt(v) + ' ر.س', d = remSplitOf(r);
  if (logo) { const lh = 110, lw = lh * logo.width / logo.height; c.drawImage(logo, M, 60, lw, lh); }
  txt('فاتورة داخلية: ريمدي × راكس', R, 92, { s: 40, w: 700, c: GOLD });
  txt('للاستخدام الداخلي فقط، لا تُرسل للعميل', R, 142, { s: 22, c: '#b23b3b', w: 600 });
  c.fillStyle = GOLD; c.fillRect(M, 190, W - 2 * M, 5);
  let y = 220; const rh = 50, lab = 210;
  [['رقم الطلب', '⁦ORD-' + r.num + '⁩', 'التاريخ', r.date || ''], ['اسم العميل', r.client || '', 'طريقة الدفع', d.gw ? 'دفع إلكتروني (ميسر)' : (r.cod ? 'الدفع عند الاستلام' : (PAY_LBL[r.pay] || 'غير إلكتروني'))]].forEach(([a, av, b, bv]) => {
    box(R - lab, y, lab, rh, '#F1ECE0'); txt(a, R - 14, y + rh / 2, { w: 700 }); box(W / 2, y, R - lab - W / 2, rh); txt(av, R - lab - 14, y + rh / 2, { max: R - lab - W / 2 - 24 });
    box(W / 2 - lab, y, lab, rh, '#F1ECE0'); txt(b, W / 2 - 14, y + rh / 2, { w: 700 }); box(M, y, W / 2 - lab - M, rh); txt(bv, W / 2 - lab - 14, y + rh / 2, { max: W / 2 - lab - M - 24 }); y += rh; });
  // القطع
  y += 30; const xs = [[R - 70, 70], [R - 650, 580], [R - 760, 110], [R - 930, 170], [M, R - 930 - M]];
  box(M, y, W - 2 * M, rh, '#111'); ['#', 'القطعة', 'العدد', 'السعر', 'القسم'].forEach((h, k) => txt(h, xs[k][0] + xs[k][1] / 2, y + rh / 2, { a: 'center', c: GOLDL, w: 700 })); y += rh;
  const its = r.items && r.items.length ? r.items : [{ desc: r.desc, q: r.qty, line: r.total }], all = !!r.spc || !its.some(i => i.rm);
  its.forEach((it, k) => { const isR = all || !!it.rm, f = k % 2 ? CREAM : '#fff';
    xs.forEach(([x, w]) => box(x, y, w, rh, f));
    txt(k + 1, xs[0][0] + xs[0][1] / 2, y + rh / 2, { a: 'center', c: '#888', ltr: true });
    txt(withColor(it), xs[1][0] + xs[1][1] - 14, y + rh / 2, { max: xs[1][1] - 28 });
    txt(it.q || 1, xs[2][0] + xs[2][1] / 2, y + rh / 2, { a: 'center', ltr: true });
    txt(it.gift ? 'هدية' : money(+it.line || 0), xs[3][0] + xs[3][1] / 2, y + rh / 2, { a: 'center' });
    txt(isR ? 'ريمدي' : 'راكس', xs[4][0] + xs[4][1] / 2, y + rh / 2, { a: 'center', w: 700, c: isR ? REMC : GOLD });
    y += rh; });
  // التوزيع
  y += 40; txt('توزيع المبلغ', R, y, { s: 30, w: 700, c: GOLD }); y += 34;
  const rows = [['سعر منتجات ريمدي' + (Number(r.disc) > 0 ? ' (بعد الخصم)' : ''), money(d.rem), '']]
    .concat(d.rax > 0.004 ? [['سعر منتجات راكس', money(d.rax), '']] : [], d.shp > 0 ? [['التوصيل', money(d.shp), '']] : [],
      [['إجمالي المدفوع من العميل', money(d.paid), 'b'],
       ['عمولة ميسر' + (d.gw ? ' (' + fmt(d.pct) + '% + ' + fmt(d.fix) + ' ريال على ' + (d.dep ? 'العربون المدفوع أونلاين' : 'كامل المدفوع') + ')' : ''), d.gw ? '− ' + money(d.fee) : 'لا يوجد', ''],
       ['عمولة ريمدي 25% من سعر منتجات ريمدي', '− ' + money(d.com), ''],
       ['لصالح ريمدي', money(d.com), 'rem'],
       ['لصالح راكس (بعد خصم ميسر وعمولة ريمدي)', money(d.ours), 'rax']]);
  const vw = 300;
  rows.forEach(([l, v, k]) => { const hl = k === 'rem' || k === 'rax', fill = k === 'rem' ? '#E6F2EC' : k === 'rax' ? '#111' : k === 'b' ? '#F1ECE0' : '#fff';
    box(M + vw, y, W - 2 * M - vw, rh + (hl ? 10 : 0), fill); box(M, y, vw, rh + (hl ? 10 : 0), fill);
    const col = k === 'rax' ? GOLDL : k === 'rem' ? REMC : INK, yy = y + (rh + (hl ? 10 : 0)) / 2;
    txt(l, R - 16, yy, { w: hl || k === 'b' ? 700 : 400, c: col, s: hl ? 27 : 24, max: W - 2 * M - vw - 32 });
    txt(v, M + vw / 2, yy, { a: 'center', w: hl || k === 'b' ? 700 : 400, c: col, s: hl ? 30 : 24 });
    y += rh + (hl ? 10 : 0); });
  y += 30;
  const notes = ['عمولة ريمدي تُحسب على سعر قطع صفحة ريمدي بعد الخصم، بدون التوصيل (البندان 3.1 و3.4).', 'ريمدي لا يتحمل عمولة ميسر؛ تتحملها راكس كاملة وتُخصم من حصتها.', 'عمولة ميسر محسوبة من نسبة الإعدادات في البرنامج، وقد تختلف قليلًا عن كشف ميسر الفعلي.'];
  notes.forEach(n => { txt('• ' + n, R, y, { s: 21, c: '#555', max: W - 2 * M }); y += 36; });
  c.fillStyle = GOLD; c.fillRect(M, H - 110, W - 2 * M, 5);
  txt('RAX3D: نسخة داخلية لحساب ريمدي، ليست فاتورة عميل', W / 2, H - 70, { a: 'center', s: 22, w: 700, c: GOLD });
  txt('رقم وثيقة العمل الحر: \u2066' + FL_NO + '\u2069', W / 2, H - 38, { a: 'center', s: 20, c: '#444' });
  return cv;
}
function internalPdf(r) {
  const fontReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('700 30px "IBM Plex Sans Arabic"'), document.fonts.load('400 24px "IBM Plex Sans Arabic"')]).catch(() => {}) : Promise.resolve();
  return Promise.all([getLogo(), fontReady]).then(([logo]) => {
    const cv = drawInternal(r, logo), url = cv.toDataURL('image/jpeg', 0.9), bin = atob(url.split(',')[1]);
    const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { blob: jpegToPdf({ bytes, w: cv.width, h: cv.height }, 595.28, 841.89), preview: url };
  });
}
function imagesToPdf(jpegs, wPt, hPt) {   // PDF من صفحة أو أكثر (كل صفحة صورة JPEG)
  const enc = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
  const parts = [], offs = []; let len = 0;
  const push = u => { parts.push(u); len += u.length; };
  push(enc('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
  const n = jpegs.length, content = 'q ' + wPt + ' 0 0 ' + hPt + ' 0 0 cm /Im0 Do Q';
  const obj = (id, body) => { offs[id] = len; push(enc(id + ' 0 obj\n' + body + '\nendobj\n')); };
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [' + jpegs.map((_, k) => (3 + k * 3) + ' 0 R').join(' ') + '] /Count ' + n + ' >>');
  jpegs.forEach((jp, k) => {
    const pg = 3 + k * 3, im = pg + 1, ct = pg + 2;
    obj(pg, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + wPt + ' ' + hPt + '] /Resources << /XObject << /Im0 ' + im + ' 0 R >> >> /Contents ' + ct + ' 0 R >>');
    offs[im] = len;
    push(enc(im + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + jp.w + ' /Height ' + jp.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jp.bytes.length + ' >>\nstream\n'));
    push(jp.bytes); push(enc('\nendstream\nendobj\n'));
    obj(ct, '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');
  });
  const total = 3 + n * 3, xref = len;
  let x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
  for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  push(enc(x + 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF'));
  return new Blob(parts, { type: 'application/pdf' });
}
function jpegToPdf(jpeg, wPt, hPt) { return imagesToPdf([jpeg], wPt, hPt); }
function drawStamp(cv, label, sub) {   // ختم أحمر قطري من زاوية لزاوية
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, F = '"IBM Plex Sans Arabic","Geeza Pro",Tahoma,Arial,sans-serif';
  const diag = Math.hypot(W, H), ang = -Math.atan2(H, W), RED = 'rgba(205,28,28,0.78)';
  c.save(); c.translate(W / 2, H / 2); c.rotate(ang);
  c.strokeStyle = RED; c.lineWidth = 7;   // خط الختم من الزاوية للزاوية
  c.beginPath(); c.moveTo(-diag / 2 + 40, -165); c.lineTo(diag / 2 - 40, -165); c.moveTo(-diag / 2 + 40, 165); c.lineTo(diag / 2 - 40, 165); c.stroke();
  c.lineWidth = 3; c.beginPath(); c.moveTo(-diag / 2 + 40, -148); c.lineTo(diag / 2 - 40, -148); c.moveTo(-diag / 2 + 40, 148); c.lineTo(diag / 2 - 40, 148); c.stroke();
  c.fillStyle = RED; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl';
  let size = 170; c.font = '700 ' + size + 'px ' + F;
  while (c.measureText(label).width > diag * 0.58 && size > 60) { size -= 10; c.font = '700 ' + size + 'px ' + F; }
  c.fillText(label, 0, -30);
  if (sub) { c.font = '700 40px ' + F; c.fillText(sub, 0, 98); }
  c.restore();
}
function invoiceJpeg(r, stamp, q) {
  const fontReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('700 30px "IBM Plex Sans Arabic"'), document.fonts.load('400 24px "IBM Plex Sans Arabic"')]).catch(() => {}) : Promise.resolve();
  return Promise.all([getLogo(), fontReady]).then(([logo]) => {
    const cv = drawInvoice(r, logo); if (stamp) drawStamp(cv, stamp.label, stamp.sub);
    const url = cv.toDataURL('image/jpeg', q || 0.9), bin = atob(url.split(',')[1]);
    const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes, w: cv.width, h: cv.height };
  });
}
function invoicePdf(r, stamp) {
  const fontReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('700 30px "IBM Plex Sans Arabic"'), document.fonts.load('400 24px "IBM Plex Sans Arabic"')]).catch(() => {}) : Promise.resolve();
  return Promise.all([getLogo(), fontReady]).then(([logo]) => {
    const cv = drawInvoice(r, logo); if (stamp) drawStamp(cv, stamp.label, stamp.sub);
    const url = cv.toDataURL('image/jpeg', 0.9), bin = atob(url.split(',')[1]);
    const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { blob: jpegToPdf({ bytes, w: cv.width, h: cv.height }, 595.28, 841.89), preview: url };
  });
}
// ===== v47: نسخة سحابية تلقائية للسجل في المستودع الخاص: backups/<الحساب>/log.json (بعد كل حفظ، بتأخير بسيط) =====
// بدون أي أسرار (لا رموز ولا توكن). تفشل بهدوء وتطلع علامة صغيرة ☁️⚠ وتنعاد مع الحفظ الجاي أو لما يرجع النت.
var bkTimer = null, bkLast = '', bkBusy = false;
function cloudBackupSoon() { clearTimeout(bkTimer); bkTimer = setTimeout(cloudBackup, 5000); }
function cloudInd(ok) { const el = document.getElementById('cloudInd'); if (!el) return; el.hidden = false; el.textContent = ok ? '☁️✔' : '☁️⚠'; el.title = ok ? 'آخر نسخة سحابية ' + nowStr() : 'ما انحفظت النسخة السحابية — بنحاول بعدين'; }
// ===== v208: نسخة سحابية كاملة لكل بيانات البرنامج: backups/<الحساب>/full.json =====
// السجل + الجرد + المشتريات + قائمة الشراء + الطلبات الخاصة + ريمدي (الملحق وعلامات السداد) + باقي الإعدادات المحلية. بدون أي أسرار.
// حماية: جوال فاضي (أو فيه أقل من نص الفواتير) ما يكتب فوق النسخة السحابية، ويعرض الاسترجاع بدالها. كل نسخة قديمة تبقى في سجل المستودع.
const BK_SKIP = /^(rax3d_db|rax3d_sync|rax3d_pin|rax3d_pin_mem|rax3d_outbox|rax3d_pv)$/;
const bkKeyOk = k => !!k && (/^rax3d_/.test(k) || k === 'rax_theme') && !BK_SKIP.test(k);
function bkKeys() { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (bkKeyOk(k)) o[k] = localStorage.getItem(k); } } catch (e) {} return o; }
const bkShrunk = (cloudN, localN) => cloudN > 0 && (localN === 0 || (cloudN >= 6 && localN < cloudN / 2));
const bkCount = d => (d && Array.isArray(d.log)) ? d.log.length : (d && d.db && Array.isArray(d.db.log) ? d.db.log.length : 0);
async function cloudBackup() {
  const sync = getSync(), db = loadDb(); if (!sync || !db.role) return;
  if (bkBusy) { cloudBackupSoon(); return; }
  const data = { v: 1, app: APP_VERSION, role: db.role, nextNum: db.nextNum, settings: db.settings, catalog: db.catalog, log: db.log, pending: db.pending, redeems: db.redeems };
  const full = { v: 2, app: APP_VERSION, role: db.role, db: backupCopy(db), keys: bkKeys() };
  const body = JSON.stringify(full); if (body === bkLast) return;
  bkBusy = true; let blocked = false;
  const guard = (d, put) => { if (bkShrunk(bkCount(d), db.log.length)) { blocked = true; return undefined; } return Object.assign({ savedAt: new Date().toISOString() }, put); };
  try {
    await updateJson(sync, 'backups/' + db.role + '/full.json', null, d => guard(d, full), 'نسخة تلقائية كاملة');
    if (!blocked) await updateJson(sync, 'backups/' + db.role + '/log.json', null, d => guard(d, data), 'نسخة تلقائية للسجل');
    if (blocked) { cloudInd(false); offerCloudRestore(); } else { bkLast = body; cloudInd(true); }
  }
  catch (e) { cloudInd(false); } finally { bkBusy = false; }
}
// أي تغيير محلي (جرد، مشتريات، ريمدي، طلبات خاصة...) يطلق النسخة السحابية بعد 5 ثواني من آخر تعديل
(function () {
  try {
    const set0 = Storage.prototype.setItem, del0 = Storage.prototype.removeItem;
    Storage.prototype.setItem = function (k, v) { set0.call(this, k, v); try { if (this === localStorage && bkKeyOk(k) && !BK_RESTORING) cloudBackupSoon(); } catch (e) {} };
    Storage.prototype.removeItem = function (k) { del0.call(this, k); try { if (this === localStorage && bkKeyOk(k) && !BK_RESTORING) cloudBackupSoon(); } catch (e) {} };
  } catch (e) {}
})();
var BK_RESTORING = false, bkOffered = false, bkAsking = false;
// استرجاع تلقائي: لو هذا الجوال فاضي (أو ناقص كثير) والنسخة السحابية فيها فواتير، يعرض إرجاعها كاملة
async function offerCloudRestore() {
  const sync = getSync(), db = loadDb(); if (!sync || !db.role || bkOffered || bkAsking) return; bkAsking = true;
  try {
  let full = null, lg = null;
  try { full = (await readJson(sync, 'backups/' + db.role + '/full.json', null)).data; } catch (e) {}
  if (!full || !full.db) { full = null; try { lg = (await readJson(sync, 'backups/' + db.role + '/log.json', null)).data; } catch (e) {} }
  const src = full ? full.db : lg, n = bkCount(src);
  if (!src || !bkShrunk(n, db.log.length)) return;
  bkOffered = true;   // نسأل مرة وحدة بكل فتحة للبرنامج
  const when = (full || lg).savedAt ? new Date((full || lg).savedAt).toLocaleString('ar-SA-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  if (!confirm('لقيت نسخة سحابية لبياناتك فيها ' + n + ' فاتورة' + (full ? ' مع الجرد والمشتريات وريمدي وباقي البيانات' : '') + (when ? '\nآخر حفظ: ' + when : '') + '\n\nهذا الجوال فيه ' + db.log.length + ' فاتورة بس. أرجّع النسخة السحابية على هذا الجوال؟')) return;
  bkRestore(src, full ? full.keys : null);
  alert('رجعت ' + n + ' فاتورة ✔'); location.reload();
  } finally { bkAsking = false; }
}
function bkRestore(src, keys) {
  const cur = loadDb(), d = Object.assign({}, src);
  ['pins', 'role', 'shared', 'fails', 'recMail', 'recMail0', 'pinNotice', 'recHash'].forEach(k => { if (d[k] === undefined || d[k] === null) d[k] = cur[k]; });
  delete d.savedAt; delete d.v; delete d.app; delete d._keys;
  BK_RESTORING = true;
  try {
    if (keys) Object.keys(keys).forEach(k => { if (bkKeyOk(k) && typeof keys[k] === 'string') { try { localStorage.setItem(k, keys[k]); } catch (e) {} } });
    localStorage.setItem(DB_KEY, JSON.stringify(d));
  } finally { BK_RESTORING = false; }
  bkLast = '';
  return d;
}
addEventListener('online', () => cloudBackupSoon());
