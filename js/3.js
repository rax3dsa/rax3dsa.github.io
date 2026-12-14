const APP_VERSION = '205';   // v205: شعار RAX3D الجديد (مثل المتجر) في الفواتير وأيقونة البرنامج
const FL_NO = 'FL-672379757';   // v202: رقم وثيقة العمل الحر (يظهر في كل الفواتير والمستندات)
// ================= RAX3D — v25: حسابين + الدعم الفني + تحديث تلقائي =================
// كل البيانات محفوظة داخل الجوال. لا Google ولا إيميل.
const DB_KEY = 'rax3d_db';
const DEF_SETTINGS = { spool: 115, spoolW: 1000, run: 1.15, waste: 0.1, pack: 2.3, multSet: 3.5, multOne: 4.5, payFee: 3.2, payFix: 1.2, printer: 5521.74, printerLife: 4000, watt: 150, kwh: 0.18, goalStart: 10000, bankName: 'مصرف الراجحي', bankHolder: '', bankIban: '', nfcLink: 'https://rax3d.com/links', nfcApp: 'https://apps.apple.com/sa/app/nfc-tools/id1252962749' };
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
function loadDb() {
  let d = null; try { d = JSON.parse(localStorage.getItem(DB_KEY) || 'null'); } catch (e) {}
  if (!d || typeof d !== 'object') d = {};
  d.settings = Object.assign({}, DEF_SETTINGS, d.settings || {});
  d.log = Array.isArray(d.log) ? d.log : []; d.catalog = Array.isArray(d.catalog) ? d.catalog : [];
  d.nextNum = Number(d.nextNum) || 1; d.pins = d.pins || null; d.fails = d.fails || { n: 0, until: 0 };
  d.role = d.role || (d.pins && (d.pins.admin || d.pins.adminH) ? 'admin' : null);   // جوال الدعم الفني أو جوال مدخل البيانات
  d.shared = d.shared || null; d.pending = Array.isArray(d.pending) ? d.pending : []; d.redeems = Array.isArray(d.redeems) ? d.redeems : [];
  if (d.recMail === 'rax3d.sa@gmail.com' || d.recMail === 'rashid.aw@hotmail.com') d.recMail = null;   // الإيميل المعتمد الجديد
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
    const j = JSON.parse(new TextDecoder().decode(pt)); if (j && j.r && j.t) return j;
  } catch (e) {}
  throw new Error('رمز الرابط غلط — تأكد منه من الدعم الفني');
}
function askLinkPass() {
  const v = prompt('اختر «رمز الرابط» (6 خانات أو أكثر، أرقام أو حروف).\nقوله لمدخل البيانات بالصوت أو برسالة منفصلة — لا ترسله مع الرابط:');
  if (v === null) return null; const t = String(v).trim();
  if (t.length < 6) { alert('رمز الرابط لازم يكون 6 خانات أو أكثر'); return null; }
  return t;
}
// سعر الجملة = سعر المجموعة: من 12 حبة لو القطعة أقل من 100 غرام، ومن 6 حبات لو 100 غرام أو أكثر
const bulkQ = w => (+w || 0) >= 100 ? 6 : 12;
const isBulk = it => it.type === 'مجموعة' || (+it.q || 1) >= bulkQ(it.w);
// عربون الجملة: طلب جملة (أي قطعة بسعر الجملة/المجموعة) ← 25% من قيمة الطلب تنحسب تلقائيًا (تقريب لأعلى ريال). فواتير المتجر الأونلاين مدفوعة أصلًا فما لها عربون
// ألوان المتجر (نفس قائمة الموقع). اللون يطلع في الفاتورة بجانب اسم القطعة
const SHOP_COLORS = [['كما بالصورة', ''], ['أبيض', '#f3f1ec'], ['أسود', '#242424'], ['رمادي', '#8f969a'], ['أحمر', '#cc2f2f'], ['برتقالي', '#ee7a1f'], ['أصفر', '#f2c22c'], ['أخضر', '#2f9a57'], ['أزرق', '#2a5cc8'], ['وردي', '#ee6f9e'], ['ذهبي', '#c79a32'], ['بني', '#6e4a2e']];
// ألوان الجرد الجديدة (Blue Sky، Dark green، Beige...) تظهر مع الأساسية الاثنتي عشرة: من سجل الجرد المحلي المزامَن
function allColors() {
  const out = SHOP_COLORS.slice(), have = new Set(out.map(c => CN(c[0])));
  try {
    const d = JSON.parse(localStorage.getItem('rax3d_stock') || 'null'); if (!d) return out;
    const add = (n, h) => { n = String(n || '').trim(); if (n && !have.has(CN(n))) { have.add(CN(n)); out.push([n, h || '#8a8a8a']); } };
    (d.sc || []).forEach(x => x && add(x.ar, x.h));
    (d.rows || []).forEach(r => { if (!r || !r.c) return; const ty = (d.types || []).find(t => t.name === r.t); if (ty && ty.acc) return; const k = STK_BYN[CN(r.c)] || (typeof stkSiteKey === 'function' ? stkSiteKey(r.c) : ''); if (k && !String(k).startsWith('x:')) return; add(typeof stkArName === 'function' ? stkArName(r.c) : r.c, typeof stkHexR === 'function' ? stkHexR(r) : ''); });
  } catch (e) {}
  return out;
}
const colorChips = sel => '<div class="cchips" role="group" aria-label="اللون">' + SHOP_COLORS.map(([n, h]) => `<button type="button" class="cchip${sel === n ? ' on' : ''}" data-color="${n}" aria-pressed="${sel === n}"><i style="${h ? 'background:' + h : ''}"></i>${n}</button>`).join('') + '</div>';
const EN_COL = { white: 'أبيض', black: 'أسود', grey: 'رمادي', gray: 'رمادي', red: 'أحمر', orange: 'برتقالي', yellow: 'أصفر', green: 'أخضر', blue: 'أزرق', purple: 'بنفسجي', pink: 'وردي', gold: 'ذهبي', brown: 'بني' };
const colSet = v => String(v || '').split('،').map(x => x.trim()).filter(Boolean);
const colorBtn = sel => `<button type="button" class="cpick" data-cpick="1">🎨 ${sel ? '<b>' + String(sel).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) + '</b>' : 'اختر اللون (اختياري)'} <span>▾</span></button>`;
const withColor = i => i.desc + (i.an ? ' + ' + i.an : '') + (i.color ? ' — ' + i.color : '');
// إضافات جاهزة (أسعار الموقع: الزهور في المزهريات، الحروف في الدريبر، وإضافات التوزيعات). الضغط يضيف سعرها لـ«القطع الإضافية للحبة» ويكتب اسمها بجانب القطعة في الفاتورة
const ADDONS = [['زهور طبيعية', 50], ['زهور اصطناعية', 30], ['كتابة حروف', 10], ['ميدالية', 3], ['مغناطيس', 5.5], ['تعليقة يد 20 سم', 4], ['تعليقة سيارة 40 سم', 6]];
const anList = it => String(it.an || '').split(' + ').map(x => x.trim()).filter(Boolean);
const addonChips = it => { const on = anList(it); return '<div class="cchips" role="group" aria-label="الإضافات">' + ADDONS.map(([n, p]) => `<button type="button" class="cchip${on.includes(n) ? ' on' : ''}" data-addon="${n}" aria-pressed="${on.includes(n)}">${n} (+${p})</button>`).join('') + '</div>'; };
function toggleAddon(it, name) {
  const a = ADDONS.find(x => x[0] === name); if (!a) return; const on = anList(it), k = on.indexOf(name), cur = Math.max(0, +it.acc || 0);
  if (k >= 0) { on.splice(k, 1); it.acc = Math.max(0, Math.round((cur - a[1]) * 100) / 100); } else { on.push(name); it.acc = Math.round((cur + a[1]) * 100) / 100; }
  it.an = on.join(' + '); if (!(+it.acc > 0)) it.acc = '';
}
const PAYS = ['bank', 'cod', 'cash', 'online', 'paid'];
// طريقة الدفع على الفاتورة: المحددة يدويًا، وإلا من نوع الطلب (طلب المتجر: دفع عند الاستلام أو إلكتروني)
function payInfo(r) {
  const k = r.pay || (r.cod ? 'cod' : r.online ? 'online' : ''); if (!k) return null; const total = Math.round((+r.total || 0) * 100) / 100;
  return { bank: { t: 'طريقة الدفع: تحويل بنكي', s: 'بعد التحويل أرسل صورة الإيصال لتأكيد الطلب' }, cod: { t: 'طريقة الدفع: الدفع عند الاستلام', s: 'المطلوب دفعه عند الاستلام: ' + total + ' ر.س' },
           cash: { t: 'طريقة الدفع: نقدًا ✓ مدفوعة', s: '' }, online: { t: 'طريقة الدفع: دفع إلكتروني ✓ مدفوعة', s: '' }, paid: { t: 'طريقة الدفع: ✓ مدفوعة', s: '' } }[k];
}
const DEP_PCT = 25;
const depositFor = (items, total) => { const its = (items || []).filter(i => i && !i.gift && +i.q > 0); return its.some(isBulk) && total > 0 ? Math.ceil(total * DEP_PCT / 100 - 1e-9) : 0; };
const invDeposit = r => (!r || r.online || !isLive(r)) ? 0 : depositFor(r.items, +r.total || 0);
function goalFor(sales, start) { let g = start || 10000; while (sales >= g) g *= 2; return g; }

// تسعير التوزيعات (50 حبة فأكثر لقطعة واحدة): تسعير خاص غير الجملة العادية. يستعمله تبويب «التوزيعات» وأسطر الفاتورة بنفس الصيغة.
// الشرائح: [أقل كمية، هامش الربح الصافي المستهدف %]. الكلفة من إعدادات البرنامج (خامة + هدر + ماكينة) + بدل فشل + تغليف جملة.
// إضافات التوزيعات (قرار المالك 11-19): [المعرّف، الاسم، السعر للحبة، الكلفة للحبة]. كلفة الميدالية 1 والمغناطيس 3؛ كلفة التعليقتين من المالك (2 و3). نفس الأسعار في المتجر (DIST_ADD في app.js)
const DIST_ADD = [['m3', 'لاصق 3M (مجاني)', 0, 0], ['key', 'ميدالية', 3, 1], ['mag', 'مغناطيس', 5.5, 3], ['hand', 'تعليقة يد 20 سم', 4, 2], ['car', 'تعليقة سيارة 40 سم', 6, 3]];
const DIST_TIERS = [[50, 25], [100, 20], [500, 15], [1000, 10]], DIST_FAIL = 5, DIST_PACK = 0.5;
const DIST_FLOOR = [[50, 3.00], [100, 2.75], [500, 2.40], [1000, 2.10]];   // حد أدنى لسعر الحبة لكل شريحة (المالك 11-14): السعر = الأعلى بين سعر الهامش والحد الأدنى
function distUnit(cfg, w, hrs, q, acc, fail, pack) {
  fail = fail == null ? DIST_FAIL : fail; pack = pack == null ? DIST_PACK : pack;
  let m = null; DIST_TIERS.forEach(x => { if (q >= x[0]) m = x[1]; }); if (m === null) return null;
  const mat = w * cfg.spool / cfg.spoolW * (1 + cfg.waste), mach = hrs * cfg.run, cost = (mat + mach) * (1 + fail / 100) + pack + (acc || 0);
  const fee = (cfg.payFee || 0) / 100, fix = cfg.payFix || 0;
  const raw = R2(Math.ceil(((cost + fix / q) / (1 - fee - m / 100)) / 0.05 - 1e-9) * 0.05); let flr = 0; DIST_FLOOR.forEach(x => { if (q >= x[0]) flr = x[1]; });
  return { m, mat, mach, cost, price: Math.max(raw, flr), floored: flr > raw, raw };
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
// عرض خاص (المالك 11-21): البطة الكول من 100 حتى 499 حبة = 2.50 للحبة (250 للمئة) — مثل الموقع (كان 2.99 وأُلغي 11-20 لأن العادي صار 2.75). أي قطعة غيرها لا تتأثر.
function distOffer(it, q, dh) {
  if (!dh || q < 100 || q >= 500 || !/البطة الكول/.test(String(it.desc || ''))) return dh;
  return dh.price > 2.50 ? Object.assign({}, dh, { price: 2.50, floored: false, offer: true }) : dh;
}
function calcLocal(S, it) {
  const w = +it.w || 0, q = +it.q || 1, acc = Math.max(0, +it.acc || 0);   // acc: قطع إضافية للحبة (طقم LED، ميكانيزم ساعة...) تنضاف بسعرها بدون مضاعف
  const dh = distOffer(it, q, w > 0 && it.type !== 'مجموعة' && q >= DIST_TIERS[0][0] ? distUnit(S, w, (+it.h || 0) + (+it.m || 0) / 60 + (+it.sec || 0) / 3600, q, acc) : null);   // 50 حبة فأكثر ← صيغة التوزيعات
  const base = w * S.spool / S.spoolW * (1 + S.waste) + ((+it.h || 0) + (+it.m || 0) / 60 + (+it.sec || 0) / 3600) * S.run + S.pack, cost = dh ? dh.cost : base + acc;
  const sl = dh ? null : siteLine(it);   // v120: سعر الموقع (مفرد، أو جملة عند بلوغ الكمية)
  const sugg = dh ? dh.price : sl ? Math.ceil(R2((isBulk(it) && sl[1] > 0 ? sl[1] : sl[0]) + acc) - 1e-9) : Math.ceil(R2(base * (isBulk(it) ? S.multSet : S.multOne) + acc) - 1e-9);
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
function getSync() { try { const v = JSON.parse(localStorage.getItem(SYNC_KEY) || 'null'); return v && v.token && v.repo ? v : null; } catch (e) { return null; } }
function setSync(v) { if (v) localStorage.setItem(SYNC_KEY, JSON.stringify(v)); else localStorage.removeItem(SYNC_KEY); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
function b64e(str) { const b = new TextEncoder().encode(str); let o = ''; for (let i = 0; i < b.length; i += 0x8000) o += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(o); }
function b64d(str) { const bin = atob(String(str).replace(/\s/g, '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); }
// v47: التوكن يُستخدم على المستودع الخاص (rax3dsa/rax3d-data) فقط. أي مستودع *.github.io (الموقع العام) مرفوض،
// إلا الكتابة الوحيدة المعزولة publicWritePoints() على points.json في مستودع المتجر rax3d-shop (انظر تحت).
const PUBLIC_REPO_RE = /(\.github\.io|\/rax3d-shop)$/i;
function gh(sync, method, body, path) {
  if (PUBLIC_REPO_RE.test(String(sync.repo)) && !(sync._public && sync._public === path)) return Promise.reject(new Error('ممنوع: رمز GitHub يُستخدم على المستودع الخاص فقط'));
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 12000);
  return fetch('https://api.github.com/repos/' + sync.repo + '/contents/' + (path || 'counter.json'), {
    method, cache: 'no-store', signal: ctrl.signal,
    headers: { Authorization: 'Bearer ' + sync.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    body: body ? JSON.stringify(body) : undefined
  }).catch(() => { throw new Error('ما فيه اتصال بالإنترنت — هذي الخاصية تحتاج إنترنت'); })
    .finally(() => clearTimeout(t));
}
function ghErr(res) {
  if (res.status === 401) return new Error('رمز GitHub غير صالح أو انتهت صلاحيته — حدّثه من الإحصائيات ← الترقيم المشترك');
  if (res.status === 403) return new Error('رمز GitHub ما عنده صلاحية الكتابة على المستودع');
  if (res.status === 404) return new Error('المستودع غير موجود — تأكد من الاسم');
  return new Error('خطأ من GitHub (' + res.status + ')');
}
async function readJson(sync, path, def) {
  const res = await gh(sync, 'GET', null, path);
  if (res.status === 404) {   // الملف ما انشأ بعد، أو المستودع غلط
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
    if (refresh) await pullShared(db);
    ok = !!p && !!(db.shared && db.shared.partnerHash) && await partnerOk(p, db.shared.partnerHash);
    if (ok && String(db.shared.partnerHash).indexOf('p2$') !== 0) upgradePartnerHash(p, db.shared.partnerHash);
  }
  if (ok) { if (db.fails.n) { db.fails = { n: 0, until: 0 }; saveDb(db); } return db.role; }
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
const PTS_REPO = 'rax3dsa/rax3d-shop', PTS_PATH = 'points.json';
const PTS_SALT = 'RAX3D|loyalty-points|v2|7f3c9a1e', PTS_ITER = 300000, PTS_CACHE = 'rax3d_ptskeys';
async function ptsKey(ph) { return hex(await pbkdf2(normPhone(ph), PTS_SALT, PTS_ITER, 256)); }
async function publishPoints() {
  const sync = getSync(); if (!sync) throw new Error('اربط الترقيم المشترك أولاً (الإحصائيات ← الترقيم المشترك)');
  const bal = new Map();
  const db0 = loadDb(); (db0.log || []).forEach(r => { if (!isLive(r)) return; const ph = normPhone(r.phone); if (ph.length >= 9 && !bal.has(ph)) bal.set(ph, ptsBalanceFor(ph, db0)); });
  // 1) النسخة الخاصة (مستودع rax3d-data): جوال ← نقاط. الـ worker يقرأ منها لما العميل يفتح المتجر، فما عاد يحتاج الموقع ملف عام فيه الأرصدة.
  const priv = {}; for (const [ph, v] of bal) if (v > 0) priv[ph] = v;
  const tiers = {}; for (const [ph, v] of spendByPhone(db0.log)) tiers[ph] = [tierIdx(v), Math.round(v)];   // مستوى الولاء وإجمالي المشتريات (الـ worker يرجعهما للمتجر)
  await updateJson(sync, 'points_private.json', null, cur => (cur && cur.v === 1 && JSON.stringify(cur.p) === JSON.stringify(priv) && JSON.stringify(cur.t) === JSON.stringify(tiers)) ? undefined : { v: 1, updated: Date.now(), p: priv, t: tiers }, 'تحديث أرصدة النقاط والمستويات (خاص)');
  // النسخة العامة (points.json في المتجر) أُلغيت نهائياً: الأرصدة تُقرأ من الـ worker فقط.
  try { localStorage.setItem('rax3d_pts_v', '3'); } catch (e) {}
  return Object.keys(priv).length;
}
// ⚠️ هذي الكتابة الوحيدة على المستودع العام (المتجر rax3d.com) ومحصورة في ملف واحد: points.json.
// كل القراءة والكتابة الثانية تروح للمستودع الخاص فقط (gh() يرفض غيره). لو التوكن Fine-grained على rax3d-data بس،
// هذي الخطوة بتفشل بهدوء (403) والأرصدة ما تتحدث بالموقع — وكل شي ثاني يشتغل عادي.
async function publicWritePoints(token, p) {
  const tgt = { repo: PTS_REPO, token: token, _public: PTS_PATH };
  await updateJson(tgt, PTS_PATH, null, cur => (cur && cur.v === 2 && JSON.stringify(cur.p) === JSON.stringify(p)) ? undefined : { v: 2, updated: Date.now(), p: p }, 'تحديث أرصدة نقاط الولاء');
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
      const c = calcLocal(S, { desc: it.desc, pid: it.pid, w: it.w, h: it.h, m: it.m, sec: it.sec, acc: it.acc, type: it.type, q: it.q, price: price, disc: 0 });
      Object.assign(it, { unit: c.unit, line: c.line, dp: c.dp, cost: R2(c.cost), auto: !(price > 0) });
    } else if (price > 0) Object.assign(it, { unit: R2(price), line: R2(price * (+it.q || 1)), dp: 0, auto: false });
    else return;
    changed = true;
  });
  if (!changed) return false;
  const its = r.items, sub = R2(its.reduce((a, i) => a + (+i.line || 0), 0)), disc = R2(its.reduce((a, i) => a + R2((+i.line || 0) * (+i.dp || 0) / 100), 0)), total = R2(sub - disc);
  const sugg = R2(its.reduce((a, i) => a + (!i.gift && !i.auto && +i.w > 0 ? calcLocal(S, { desc: i.desc, pid: i.pid, w: i.w, h: i.h, m: i.m, sec: i.sec, acc: i.acc, type: i.type, q: i.q, price: 0, disc: 0 }).sugg * (+i.q || 1) : 0), 0));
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
    const lines = its.map(it => { const c = calcLocal(S, it); return { desc: String(it.desc).trim(), color: String(it.color || '').slice(0, 60), q: c.q, unit: c.unit, line: c.line, disc: c.disc, total: c.total, profit: c.profit, cost: R2(c.cost), sugg: (+it.price > 0) ? c.sugg * c.q : 0, acc: Math.max(0, +it.acc || 0), an: String(it.an || '').slice(0, 90), w: +it.w || 0, h: +it.h || 0, m: +it.m || 0, sec: +it.sec || 0, type: it.type === 'مجموعة' ? 'مجموعة' : 'واحدة', auto: !(+it.price > 0), dp: c.dp }; });
    const before = db.log.filter(isLive).reduce((a, r) => a + (Number(r.total) || 0), 0);
    const rec = {
      num: num, date: todayStr(), by: role, pay: PAYS.indexOf(data.pay) >= 0 ? data.pay : undefined, client: String(data.client || '').trim(), phone: String(data.phone || '').trim(), code: String(data.code || '').trim().slice(0, 20),
      desc: lines.map(l => withColor(l) + ' (' + l.q + ')').join(' ، '), qty: lines.reduce((a, l) => a + l.q, 0),
      disc: R2(lines.reduce((a, l) => a + l.disc, 0)), total: R2(lines.reduce((a, l) => a + l.total, 0)),
      profit: R2(lines.reduce((a, l) => a + l.profit, 0)), sugg: R2(lines.reduce((a, l) => a + l.sugg, 0)),
      sub: R2(lines.reduce((a, l) => a + l.line, 0)), items: lines.map(l => Object.assign({ desc: l.desc, color: l.color, q: l.q, unit: l.unit, line: l.line, cost: l.cost, w: l.w, h: l.h, m: l.m, sec: l.sec, type: l.type, auto: l.auto, dp: l.dp }, l.acc > 0 ? { acc: l.acc } : {}, l.an ? { an: l.an } : {}))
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
    const token = String(d.token || '').trim() || ((getSync() || {}).token || '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('اكتب اسم المستودع بهالشكل: rax3dsa/rax3d-data');
    if (PUBLIC_REPO_RE.test(repo)) throw new Error('هذا مستودع الموقع العام — اكتب المستودع الخاص: rax3dsa/rax3d-data');
    if (!token) throw new Error('الصق رمز GitHub');
    const sync = { repo, token };
    const c = await readCounter(sync);
    const start = Math.floor(+d.next) || 0;
    if (start > 0) await setCounter(sync, start);
    else if (!c.next) await setCounter(sync, db.nextNum);
    setSync(sync);
    await pushShared();
    return (await readCounter(sync)).next;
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
  recInfo() { const db = loadDb(); return db.role === 'admin' ? maskMail(db.recMail || DEF_MAIL) : ''; },
  async sendRecovery() {   // يرسل رمز تحقق لإيميل الدعم الفني
    const db = loadDb(); if (db.role !== 'admin') throw new Error('هذي الخاصية لجوال الدعم الفني');
    const r0 = db.recMail0 || {};
    if (r0.sent && Date.now() - r0.sent < 60000) throw new Error('انتظر دقيقة قبل ما تطلب رمز ثاني');
    const code = String(randCode()).slice(0, 6), m = db.recMail || DEF_MAIL;
    let r = null;
    if (m === DEF_MAIL) { try { r = await mailCodeViaWorker(code); } catch (e) { r = null; } }   // v68: مسار لا يعتمد على FormSubmit، وإن فشل نرجع له
    if (!r) r = await sendMail(m, { _subject: '🔑 رمز استرجاع دخول الدعم الفني: ' + code, 'رمز التحقق': code, 'الوقت': nowStr(), 'ملاحظة': 'صالح لمدة 15 دقيقة. إذا ما طلبته تجاهل هذي الرسالة.' });
    if (r === 'activate') throw new Error('الإيميل يحتاج تفعيل أول مرة — افتح رسالة FormSubmit في ' + maskMail(m) + ' واضغط Activate Form، وبعدها اطلب الرمز مرة ثانية');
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
    return sealJoin({ r: sync.repo, t: sync.token }, pass);   // v47: التوكن مشفّر، ما ينفتح إلا برمز الرابط
  },
  async joinPartner(d) {
    if (loadDb().role) throw new Error('هذا الجوال مُعد من قبل');
    const p = String(d.pin || '').trim();
    if (!/^[0-9]{4,12}$/.test(p)) throw new Error('الرقم السري لازم يكون أرقام من 4 إلى 12 خانة');
    if (p !== String(d.pin2 || '').trim()) throw new Error('الرقمين مو متطابقين، اكتبه مرة ثانية');
    const j = await openJoin(d.code, d.pass);
    const sync = { repo: j.r, token: j.t };
    const c = await readJson(sync, 'shared.json', null);
    if (!c.data) throw new Error('الدعم الفني ما فعّل الترقيم المشترك بعد');
    const h = await pinHashNew(p);
    const shared = await updateJson(sync, 'shared.json', null, cur => Object.assign({}, cur || {}, { partnerHash: h }), 'ربط جوال مدخل البيانات');
    setSync(sync);
    const db = loadDb(); db.role = 'partner'; db.shared = shared; db.pins = null; db.fails = { n: 0, until: 0 }; db.seenPinTs = Date.now(); saveDb(db);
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
        const c = calcLocal(S, { desc: String(it.desc || '').trim() || o.desc, pid: o.pid, w: w, h: +it.h || 0, m: +it.m || 0, sec: +it.sec || 0, acc: +it.acc || 0, type: type, q: 1 });   // v124: الاسم يُمرَّر ليُحسب المقترح من سعر الموقع
        cost = c.cost; sugg = c.sugg;
      } else { allW = false; cost = o.cost !== undefined ? +o.cost : (sub0 > 0 && +o.q ? cost0 * (+o.line || 0) / sub0 / +o.q : 0); }
      const auto = !!it.auto && w > 0; let unit = auto ? sugg : Math.max(0, +it.unit || 0);
      if (isNew && q > 0) { if (!String(it.desc || '').trim()) throw new Error('اكتب وصف القطعة المضافة'); if (!(unit > 0)) throw new Error('اكتب سعر القطعة المضافة «' + String(it.desc).trim() + '»'); }
      let dp = Math.min(100, Math.max(0, +it.dp || 0));   // v47: الخصم % لكل قطعة (نفس منطق إنشاء الفاتورة)
      if (w > 0 && !auto && !(dp > 0) && sugg > 0 && unit > 0 && unit < sugg) { dp = Math.round((sugg - unit) / sugg * 1e6) / 1e4; unit = sugg; }   // v124: سعر أقل من المقترح ← خصم تلقائي (الإجمالي = سعرك بالضبط)
      return Object.assign({ desc: String(it.desc || '').trim() || o.desc || 'قطعة', color: String(it.color || '').slice(0, 60), q: q, unit: R2(unit), line: R2(unit * q), cost: R2(cost),
        w: w, h: +it.h || 0, m: +it.m || 0, sec: +it.sec || 0, type: type, auto: auto, dp: dp, _d: R2(unit * q * dp / 100), _s: sugg }, w > 0 && +it.acc > 0 ? { acc: R2(+it.acc) } : {}, it.an ? { an: String(it.an).slice(0, 90) } : {}, o.rm ? { rm: 1 } : {});   // 201: القطعة تبقى من صفحة ريمدي بعد التعديل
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
const ordPay = r => r.cod ? '💵 دفع عند الاستلام' : r.pay === 'paid' ? '✅ مدفوع (تأكيد يدوي)' : '💳 دفع إلكتروني';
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
    + (r.online ? '<span class="tag p">' + (r.cod ? '🚚 المتجر · عند الاستلام' : '🛒 المتجر') + '</span>' : r.by === 'partner' ? '<span class="tag p">📝 مدخل البيانات</span>' : '')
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
  const gift = live && r.gift ? `<label><input type="checkbox" data-mk="giftdone" data-key="${K}"${r.giftdone ? ' checked' : ''}> 🎁 هدية مفاجأة (وصل العميل للمستوى ${esc(r.gift)}) تم تسليمها</label>` : '';
  return `<div class="row"${loss ? ' style="border-color:var(--bad)"' : ''}>
    <div class="row-h"><b>${esc(r.client || 'بدون اسم')}</b><span class="amt"${!live ? ' style="text-decoration:line-through;opacity:.55"' : ''}>${fmt(Number(r.total) || 0)} ريال</span></div>
    <div class="otags">${tags}</div>
    <p>${remDescHtml(r)}</p>
    <div class="meta"><span><b dir="ltr" style="color:var(--gold-t)">ORD-${N}</b> &nbsp; ${esc(r.date || '')}${r.phone ? ' &nbsp; <a href="tel:' + esc(r.phone) + '" dir="ltr">' + esc(r.phone) + '</a>' : ''}${r.code ? ' &nbsp; <span dir="ltr">' + esc(r.code) + '</span>' : ''}</span></div>
    ${pay ? `<div class="hint" style="margin:6px 0 0">${pay}</div>` : ''}
    ${live ? `<div class="ostp${st === 4 ? ' done' : ''}"><span class="bar5">${[0, 1, 2, 3, 4].map(i => `<i${i <= st ? ' class="on"' : ''}></i>`).join('')}</span><span>${esc(STAGES[st])}</span></div>` : ''}
    <div class="acts">${wa ? `<button type="button" class="pdf" data-owa="${N}">💬 أرسل الفاتورة + رابط المتابعة</button>` : ''}${wa && !pend && rvItems(r).length ? `<button type="button" class="pdf" data-orv="${N}">⭐ اطلب تقييم المنتج</button>` : ''}${live && !pend ? `<button class="pdf dl adm" data-ed="${K}">✏️ تعديل</button><button class="pdf dl pt" data-ed="${K}">✏️ تعديل السعر</button>` : ''}${pend ? '' : `<button class="pdf" data-qr="${K}">🏷️ ملصق QR</button>`}<button class="pdf" data-dl="1" data-num="${pend ? N : K}"${pend ? ' data-pend="1"' : ''}>📄 PDF</button>${isRem(r) && !pend ? `<button class="pdf adm" data-dli="${K}">🧾 الفاتورة الداخلية</button>` : ''}</div>
    ${live ? `<div class="mk"><label class="ostg">📦 مرحلة الطلب (للعميل في المتجر) <select data-stg data-key="${K}" data-num="${N}">${STAGES.map((n, i) => `<option value="${i}"${st === i ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div><div class="adm mk">${prn}${marks}${gift}</div>` : ''}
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
    html += ordCard(r, bal);
  });
  document.getElementById('ordCount').innerHTML = rows.length ? `يعرض ${shown.length} من ${rows.length} طلب<span class="adm"> · المبيعات ${fmt(sale)} ريال</span>` : '';
  document.getElementById('ordList').innerHTML = rows.length ? html + (rows.length > shown.length ? `<button type="button" class="ghost" data-omore="1" style="margin-bottom:12px">عرض المزيد (${rows.length - shown.length})</button>` : '')
    : `<div class="empty">${oq ? 'ما فيه طلب برقم ORD-' + esc(oq) : q ? 'لا توجد فاتورة تطابق البحث' : ORD_FS.size ? 'لا طلبات تطابق هذه المرشّحات.' : 'لا توجد فواتير بعد. احفظ أول فاتورة من تبويب «فاتورة جديدة».'}</div>`;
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
const waInvoiceMsg = (client, num, desc, total, phone, ship) => 'أهلاً ' + (client || '') + '، تم اعتماد طلبك ORD-' + num + ' من RAX3D.\n' + (desc ? 'الطلب: ' + desc + '\n' : '') + 'الإجمالي: ' + fmt(R2((Number(total) || 0) + Math.max(0, Number(ship) || 0))) + ' ريال' + (Number(ship) > 0 ? ' (شامل التوصيل ' + fmt(Number(ship)) + ')' : '') + '.\n' + waPts(phone, num, total) + 'تابع مرحلة طلبك من هنا:\n' + TRACK_URL(num) + '\n(اكتب رقم جوالك فقط ليفتح طلبك)';   // نص واتساب للعميل (11-26)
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
  const txt = waInvoiceMsg(r.client, num, r.desc, r.total, r.phone, r.ship);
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
  const rows = [['المجموع', money(r.sub || (r.total + r.disc)), '#F1ECE0'], ['الخصومات', money(r.disc), '#F1ECE0']].concat(shp > 0 ? [['التوصيل', money(shp), '#F1ECE0']] : [], [['المجموع النهائي', money(R2((Number(r.total) || 0) + shp)), '#111']]);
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
    'إذا وصلتك القطعة مكسورة، أو فيها عيب طباعة، أو تختلف عن طلبك في اللون أو المقاس، راسلنا خلال 3 أيام من الاستلام مع صورة، ونعيد طباعتها أو نستبدلها مجاناً.',
    'لأن القطع تنصنع لك خصيصاً، ما نقبل الإرجاع بسبب تغيير الرأي بعد بدء الطباعة.',
    'تقدر تلغي طلبك مجاناً قبل ما نبدأ الطباعة.',
    'القطع المخصصة (اسم أو عبارة أو مقاس معدّل) تُستبدل فقط إذا فيها عيب.',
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
      txt('الاستبدال والاسترجاع: للعيوب خلال 3 أيام من الاستلام وتطبق سياسة الاستبدال والاسترجاع، راجع التفاصيل بالموقع rax3d.com', W / 2, y + 45, { a: 'center', s: 20, c: '#444', max: W - 2 * M });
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
  txt('رقم وثيقة العمل الحر: \u2066' + FL_NO + '\u2069', fx, fy + 160, { a: 'center', s: 23, c: '#444' });
  c.fillStyle = '#111'; c.fillRect(M, fy + 185, W - 2 * M, 14);
  return cv;
}
// ===== الفاتورة الداخلية لطلب ريمدي (المالك 12-12، النسخة 201): لا تُرسل للعميل =====
// عمولة ريمدي 25% من سعر قطع صفحة ريمدي بعد الخصم، ولا يتحمل عمولة ميسر. عمولة ميسر (من الإعدادات) على كامل المدفوع وتتحملها راكس.
function remSplitOf(r) {
  const BS = Object.assign({}, DEF_SETTINGS, (typeof DATA !== 'undefined' && DATA && DATA.settings) || {}), shp = Math.max(0, Number(r.ship) || 0);
  const rem = r2(remBase(r)), rax = r2((Number(r.total) || 0) - rem), paid = r2((Number(r.total) || 0) + shp), gw = !!r.online && !r.cod && r.pay !== 'paid';
  const fee = gw ? r2(paid * (Number(BS.payFee) || 0) / 100 + (Number(BS.payFix) || 0)) : 0, com = remComm(r);
  return { rem, rax, shp, paid, gw, fee, com, ours: r2(paid - fee - com), pct: Number(BS.payFee) || 0, fix: Number(BS.payFix) || 0 };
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
       ['عمولة ميسر' + (d.gw ? ' (' + fmt(d.pct) + '% + ' + fmt(d.fix) + ' ريال على كامل المدفوع)' : ''), d.gw ? '− ' + money(d.fee) : 'لا يوجد', ''],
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
async function cloudBackup() {
  const sync = getSync(), db = loadDb(); if (!sync || !db.role) return;
  if (bkBusy) { cloudBackupSoon(); return; }
  const data = { v: 1, app: APP_VERSION, role: db.role, nextNum: db.nextNum, settings: db.settings, catalog: db.catalog, log: db.log, pending: db.pending, redeems: db.redeems };
  const body = JSON.stringify(data); if (body === bkLast) return;
  bkBusy = true;
  try { await updateJson(sync, 'backups/' + db.role + '/log.json', null, () => Object.assign({ savedAt: new Date().toISOString() }, data), 'نسخة تلقائية للسجل'); bkLast = body; cloudInd(true); }
  catch (e) { cloudInd(false); } finally { bkBusy = false; }
}
addEventListener('online', () => cloudBackupSoon());
