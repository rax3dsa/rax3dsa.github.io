const APP_VERSION = '204';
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
const LOGO_SRC = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAL0AAABeCAYAAAB2BxUcAABXC0lEQVR42u19d3xUZfb+c26ZkpnJtBRCyKQSQkfBrqhY1wKCsuBioSi2n4iirmuv6669gcJKs6woKsIqlgVE7IJIr+mQTEgyfSYzc9v7+2NyJxNAV113vyvyfj7zCZlcZu5973PP+5xznnNe4Fc0qnJtBVW5tgL99ztmWA04PP7Pxtix4BljlHl/Ds/KLzzG54k9Jw7NWnj9OZ7Jme8fBv//LdiXXOs2Tx+VP3tcf+MU/e+HZ+kXtvY3nN1Pfv+pCxNvvzr+hv0fisMz9N8D+7j+xinvPvmH5xfcfG5y4tCshVW5toLDBug/YOkBgCeMvGiYQ3r/qQsT7z91YeKw5f/PjjtmWA2ZYO/vFi9598k/PL9t0cTY1JFV/qpCx7bDs/RfGEaBn9bHQtKCm89NBr+cJm9bNDG2P/jZ4nE8A+jwbP28cRcOtOyzp5bN3rZoYuz9py5MnH3sIKmPhSSeaNDh2fovjQKH8GIfC0lnHztI2rZoYiy582rlYJb/MPh/jmW/jstcYWdPLZu99ZVRitR0o7Tg5nOTfSwkDco3Jfu7xUsOz9h/0QoBgFmgb88qTN2ABTefm5SabpR08D8/wT3jMPh/ObAHv5wmTx1Z5e9jIWlMpSAZBX7a4Vn7Pxg80SCTwCfHVApSHwtJN5zdTw5+OU3Wwb/1lVHK7KllszPDaWx5Ac/YYfCn54OBGHuD3x/s+uopNd0obX1llDIo35TUAW/isfjXer10aAAfI3Nz3W+OLwliVYPIKuwKPXj/JXL5af1Ekrxg0ThX810i2dGw5e9L/7ju6gcANXWzr+OAmYwI7LcKduANjuj3KgDMH2hwDrxk0CNZxQP+UHGSUwQAFo1zr/1tj/rw88vJaDWyCrtC79eqm+MKG3oY9P8D/D7XKFx61kCiTdsTAICLLz6HXfzHk9PXmPA5GAD4dyy6909TP124qFVu/i2CnwEEdh0RzdSAVJy99KhzHis97qQrTO4gAQBJXnQ0qnTPfSvwwafbmQ745bWMJRTVeHh9/B+xWiYeiwflm5LTj+alMZWCdFYhSY+P7yeFdsxJJjuWSMmOJVIysV5OdiyRQjvmJOvWXXlzZniTseu4Q5n2MIDY8oI0jVlyrdvc9M30Z0M75iT1eZGabpSSbY9I2xZNjI2pFKRB+abkmEpBumiYQzIJfJInjDyMtv+hUZVrKzAL9O3g8lzpiTNFafrRvDT9aF564kwxFd3pvLHJxHo5mWyXksn2NPgzE1uMXccdag7vkmvd5swgQN07I/4U2jEnqc9DsmOJJEWekZNtj0gLbj43OSjflByUb0qeVdjJ4QU+edhx/RU4tn89HsnpR/PSX49H8q/HI7lh1kg5E/DpV2K9HNoxJ7lh/qUz5w80ODPBr0eJfrVRruEQMo3Ctsd6TI3V/7+Obg9/Yr2sz8ENZ/eTdeuur5qD8k3JAofw4iGDkUNwCd/Hc1y4OoAzrLl2GuBUoEkaRKtIieodUJvXUHYPBxOcfVOWnDUSAAjZMvL6WodVHFN2y/gTK3sEv9y+YeytX4XXAIyx6zglul389EtJ/TVZ9tfXxpU1DdAA4PkJ7hl/nH7BkopzjzqfM/fiIPsBkQeICORh9SuW0aPTb8DHO8Kswq5QLKbi6CJGqxpEttuX3PJEuXDp0lY1cRj0/6ND1djXudl8yabG5KB+xSLZjURyVGa5uUZyJ/0IfrWcbFWlncAPEbQGRuqeTvBnsbwSbejZJzhuvGig3RPe1Pbt2Fu/Cn/6paT+GsB/13AIaxqgvb42ruhgf/SOcSuOP/Oos/LKSEBHC0OsCSRyIANHIMZqlj4rT7/+ES6ucXCZNIrFVPQt5PCxz4Xd3siWYqf1vLl18bZDBR+HdKzaLNC3DNyAP4/gqEBQ4FUEFDs5lDsZEiD0veB0Mg2/IhWxie2GHt6E0q7pn1H9ncx9tmbz3I/f2XNfV7SH0TvX5ZhGz/LF/5fA/sAaKPrv4/obp0z8w4BZxeUDlbLiNnH/4zlPJZihAO/evRBzlm2DxZKyf7GYikF9TahplLG8ljFZ1Y5SGdt0KOHikAY9TzRI5Lm1AKADHwAMtlTAptAJFB1ZSTmjL2VkMhFr3kZQ2jUWjiMZSs2N0Z4KY9bUCAeA/39hjB0LfvFiqJlgP+XYwof/MLav01RkZiwchxJoh8rlpK+HXEVczXeJ5AfzXhV3NikMANpkngDA42DYq9nw7oYIk1V1rMqw7FDDxSGfleQJI0WeXwwAiye7SAqFIUUkGGwGFDoBE1JWv+ryqyjLwzOtcRcApEEPALzWzgRnDshVxCXq9rBPNgRfrV765YqbvtRe0aMhesLrv2rdM753XH/jlN/97vRZF1xYzmV5eMaicY7596RXrMyHeMd3PN3/1HKm05h4TGNtMk+eVBoDL6wHY8AtSUV95lDExG8iFW8U+GkEPFrpFnHPKeyg1yxFJPQ973wqOaIEJtSwTNBnDlNpEcFVpiV8Drboib8suGpO7VWMMQIRCP+95JZOZ9KW/Zbb7KaSYRy0BkaBNWmaxsJdDCwZAr24oI599On2NJ3Rx4klBK8m4NnVEgNTlyVUjD1kDeFvAfSqxr4WiA32xVmfLa08JhwByjMzBBIEKSKBN/LY20HYtW47C+2LorjEQUY7GOLtYJSVBr/RDkZmO8HsZEL+iVxV37LBpdLWomEjp/9j8NuX8a+/vvG/AvrhwyG8vAZKf7d4yY2/7/23sY9/YUo75SwEaBKITzAoBo5EmZFRRO0up/zYC1v5d76sZT1sqQc6V1RZh8aRx8FgNxEe/lhhBG1Lict2aXuHFD0M+l/5UBgWixxG++IszwSNqgp4+NpSNEeKSIhqHJo6iHZWt7LPPq9Brx59KK/UDB34OrfncnuwRLCICY6eJDiPRVVf95BSaWvRpbeuXsaWF/D3vRpl/2nAr+kE/FUX9ps77tGFHMje+dcQgRxEXDMxZgbxCUYmO2rWavKdd78ieve2Qgc8AFh4hpxsIo+Dw+2rNEbQtsQVNvRQBvxvCvSpqAt9xXM0dZ0XMEGjk6pE+NokeBUBjcEU/RUNRI1BwrZvd7A+g49X3D3Aq0mQYALIVcTB6mFCbhGBS9VNCA4LZ0u29B9g3JM86rbWz/X4+H8D8Fc/PoUD70Ea9GTvBD5jxHcQjE5a+combeGTi/gOjSODgev2eTnZRKcNceG21QYk4gnIqnYdA3Ye8n7ebwr0nYkrAs5c5wUGFJvJYQLa2yUW1TgCgHhMYxaewWzhaMn7m3lTREDpMUNJzE4AXBbB7GQwHUlpoGmb4OpTxdsU/5m+nfVNdy2PfKPHyn/Jc6/KtRV8u10K80SD7rhkwLtX3zOCYHQSiDFwxRlemr0z4cTYa/cuZiteX0ZmC0d2E2BQU9dm4Rk6NI7GHOvCHUsjrMnfAQbcImvspd8CDn5zVet64iohYfBHO2QcX2UmMI1CCZa29KKBCADsJqDR2w5153fgXUNl99BBPIylADlSoGeNlGioZqL2LblyTZQViZ6rhcLNs9ap3/6SwK/KtRXsaIt4eaJBU87vs/rO60uM4LM4YlGWaMtigsOSQXGAZJsfH9w1DZ+s/AJ9CoUDrk2RGcYNd9P81QF81azCaaWXgx3qHb8VDPwmWzVEE9oykcNogPLq24Cxx9qprqV7nqlAUJmNY3Blp0AT2/wdb8jKl119zxJAHqZzaNFSS0gGwVrqWK+eDsoWuHO/25148e3tUnjsWPDbtv17EZ2xY8GvWZuy8FPO77P6mT+VWwGAzHYig8iEHv3SVAsAkq11ePXecUHvll3GvByRACBLUZiNY7BxDFGNo/NOz6P5X0p4b3uSganLgnHt0t/S/f/NVg9lJq7OKSOadIoTKzf4USCoDABEq5iem2JnFxeOFJ3OPtljoJOLJJbfy8SKe9hUACh0tKUlyl+s+JbduDBWvKMt4t0/efRTxvg8seeiVrmZJxr05JWD1l4+phfXEWLwy13n1tguKPv2JuiTPQbKDu2k3ra9LNYUZpnnrw85KrPTTnTT6+s78OxqKe24/tbu/W8G9GPHgq9aDGQmkTITV1cfCTpreC42fdHCvg/wAFBcbMWEmX40JDlWbNTS1UTVIYEBAFltdEx/d/SIXEm5Zm5tHvDzkleZ/2fqyCr/EbmS8sLqiINFI+mVIxlNEgA0JDkGAK9eKBCAdPItc0gRCZ4hvfHd7hbcvCTGAOBQlBj8KNAzgLB4HIeLLtwfJj/ARxdzP/4rPslY3k/+wYfs97//PX6uVfwXDix9X+JIT1wBwGOjLTTMncQXtdoBYDfYswEA5R5CdSgXv39yx0E/z+FyUNAfZJ/d5KC1Pnvwmrm1eYwxupuI+7HA3x/wZomz/bM+JRfw+30AgKA/2O37zykjmjXFgs/Xdwkhy52pQ2oChB7lxWgJiLj9pVSLmuoOdpHKsOyOGVbDg49drvyY+/OD4823cOdX7/EPPR6V9Gu4f/G4A4+7KIf9W99zkLFkybsYM+alH42b/zlL/0un9HWKMK6/ccrGVsPyg1EOE4/FIH4kACyZnkvOaABNgS6gA0AuF4aQbU3x/YqedM5fW9i+SMouuFzu9HH2bBtC4Qj6WVux4P4+ePWdtvlXzam9ii0v4Okc70+6rglDs6tz+ZjnawxJeRDhSLe/C4FGpjg95Pf7cM/59uDoSp+jvq67+tcEhsLje2lthuHqjTMWil7FyFRFnbLVJ7/ya7h/P9qwMdCPLfekcf2NUy694sJhvRz8QS17bn+3xtl7pR8OLbQ3JVDa6vtR1n5vUOVkv5+JLtcPPmCy388Wvf3xt69vTc7dXzH4c4ce1+YJI5fc3P/N+pDAbvzbpqNUxjbpD0MaHAKfBIBio0Z/v7OK5Iba9ATqYM/KTvn9OeW9sOhjld06bwuOOHIIZYLRnm1LA/TESi764MVZ1j8vapr/1NJ9V723tI/x3FE7kz/m5k0cmrXQwScv3uU6DZGkCiUWPAD0+vfFGray+dNLORZo7XbTlXAURUdWkmXgqZg94xnt1RoTdvlkjB9sXHTc0B7pp6OgrMDIGYv/bcXoKw8vfmBRq9x8xwyrofoD+dIRJxQevf8xefmVamlZLvux2DnY+/tj9csVy2uvedX3OLvnHo7uu+9fRsxofJ7Y8+TzizaMGH29s+T0kzP+4ul+Yp3FFinkN6T4a6cGPX1IIsHS8lwAzL9HS4ZAHaHuH6U7YnKYpf9gcLmk7Z+sFe94s/HfdgB1Dr94MdSqXFvBtaPL6q+acRyfqNvDbplVE5mzbIfrQMe2i9+fU0b0wn2D0PhdQzew93BpiAsFJNpEBgCnT9/GJMFU4ywsrwiFI2nAA8DAHrHoZ7s064mVXHRqVZv10fei1/yrBzoxNZs3zQmr00flz/bE/ZNWcKemAa+PTOCfWMlFX1q+23L1kaDbbxwMrbGmCzA+Ab3cChzDT8Ssez7Ch1sV1AdT/H/9K5cqFSc5RRbcA11RqjvImfcEAPLdCgIsT+pZnG0wu6RU0bjVrDFDAchkIsYXpY7niqnmnWek+6e92ntRq9xs4rH4qjP6XXD/9NLuMLKXw+ySiKxmDdmlBACseRtlYiXA8iTJ7zfku1PTlGWn9P9LLa1lGiy9u/D0j7/R9PtXXv1jDSa/JaZFbE3RV7/74v0bgnv2ssqBJ0Owlhzk0BDpgCd1DyHeCurYAySD6RepUbDgHlB7NZNbmll0XwhqIoqgP4RkPIJkPAJ/i4+iTa0s0dbOWnwhdASqwcUiQEezMOyUUuqDfdO/a+RfXLP254f8xueJPd9Yq4V5okG3nV++/drbT+SZf48mmIARg1zGlu1NFRu88jts8Tj+vsVbWSfv36nH73cHACUQoNETTqKscD3sDg5WM+sGeEcvE7RkNhZ/ttfVr39/cjgcSMS7jGVr1GA4qliJbgoUWh02gZ3skc7bVC/XvblD2zB8OISG/WL4jIHEkeO46aNanq8wxCd9KJ8EAOgIB7rTFaMRJqMRBQU9sXpttSERT+DFPw0gs5mDqEXBG3mokobsLA2s5ASa/8Q/8eFWBV7FyFRJpQV/Hc2GjTtOZPs2g4XjCNd7kWgLkLfZj8aNO1m4ZS8yX2bVCw5R3pDcC76jlXFQGFgHSOTAmBkwuAGumEAeZnH35sPejyZecRz33JvrpZxva31nbPuqBgN6cGQxJZiaiMLIvNACLYwzAUQa2L7NkOt2skB1O7Xt3sX89XvQuL2aD7fsRXNdM1p9+5AMJcgKL9O/n6BxpDUzmItBgTUwZ8eRFdPOY9XBubO2aaF/hRvuruEQFrXKzUEYrt33xXt476qjUf/Pl+l7rXynRT9gWY7GORbck3ouBGe3v7mtkW432GRLabfdoow8t5P03721e9nwMUfT/zuFGgBg8WKoP6cT8Wv7JC8ATDm/z+rrbiiFLrFNhkBGO9jTD536h4lDsxbS2NfVzIJpb1C5AkxdVukWsezLBFYsrWfWgVUpquD0QLSJLMsuIssuQhOcuHxML67SLWL9+m+Rb7fA2cnt7ZwMp8uNvZLH6rLwWLw7h5g9D/efzs2ryrUVrFkDJbOdNVs8jicCmz7qw5knmYKTNiV7RvPtFgCA0+XGwB6xbloYp8uNvd+tYUF/kF11eh+u9OTeyLKLMJSUQ3F6wHnKYR58Ij3xt4/Z7M9TgN/lk/HUQ2O0EVffwbPmben7mWUXEVFS0R9XjhPMnpd+9SzNIc5VAJeTR5ZdTGvyIeRwAEAmE2Wu/ADwz08bHdf+PfRsUlGfAVOXLa9l7PbndrDG7xrgD6hQuRwSnDlduAnH0RGSAQBx3k1tWvd6F5ncsNgNB+LNUABS95DWuAtywx6MONWKk88v2gAAb/S7h/1QYT/3wBooS651m1/fmpzrGFC2wKsIeOfPN2o1S26Wk611XVQng+6QyURkMpEsy4r+IqtZUyw90suKwZaaqCy7CCY6OJezex7MJ3ddnMVuYPqF8Vo7u+Kmk/D8lLJWAFjUKjf/lOLst9++jCciNnFo1sL7JpTZkiFQpkw4GQKZiszslhvPmDCuv3HK6Fm+eCbwEyrG7vYltxitRjZn2Tbs3Bgm68DK9LUYbDwEZw4o2wzzwEp2+allFPQH2fsfr0kD35PXJdjqZWiMKrEgHv7EBLgqcMPI3I2ZDzRjIBr7ujp9VP7s0/K1SR/GS6N7JY8VAHTg75U8VqfLDafLjapSD+rr69HKLAQAZ59k1shRBMGZA8GZA0cvE4zOApr7xEfs2dUSa0hybJdPxgvTz8aIqZdwiKxguuRYCbSnAaffEwq1QmQ+UKgViYjKYiGJ/AEVHSEZvNbOMkHXhaLi9PxWhwQWiCj2qlxbARGVOVwO+mQfxyYvjLHl72zDJyvruz4juAecklrJIgrHWKCVKeEUo5VC4fTH6+dwAPCbt5H+/ztCMi483eGYPbVsNt13n5acms39YEa2YjjPffqlpFr3RNcX9sB03sBTbPN3fMPmz2HgBQrWbup8NSBYFyTf1g2Sf7dXDe2VoL/8jQkttFeCvzkmbtxtUBM+E+cPWmlrq1PzxpzMG3OyoOpiW3fsDTX51US2WTS5HEQ62N3WiGa2ZJFo4sGZs9D3yGPNLRs2V2zwyu98wq6j++5by34M4MeMeUmdODRr4fQpp//BbmpmaiIKwWwjwQToLyQV5AypYFXZrvMD9fXN++tlGKOv8izCVBunUs2udnbqqYM4o8cNQYuBuXqCjKkHVuGzlFxrrjr77U2cyWyiiG8PepdVQBNzDbGkjF6GxujmFovVzslIMh5feAWc27PNxEG4fLM3+czm6DUxorVs+qj82Zce65q8ZJOF1od7GswGDrGkDKvJkH7FkjLy7RZ8vXErRDkAo9WFEzwK3XzXWTzlVIJMPMBncfFkEeY9/Dq7fZWWnq/Lzukdu3XmrUZwxUTRz4FEGGQUIWgxJMIKBEWlaFyDQVHQIWaDRxyqKRf6/dEtveDMAeephEKQ+ex8Ps3nO2UZSuvH7NMl/6B2hftmTyC5heO4O++/uAJGFqcv6+JYWceQFWhFQaCBnD09JNhFUDyCRFhBPMEgBcOIJlLPD29K9ZPqaY6AzBbqUWCAaOLB57tB2W4G3gbWtInJoRg6QjL8ARXxBENJD+MRZf62upOWJjZ+n/iPDhbaO6ZQe16PU0sRKX1wY7DLyantpPhtMk+x2IFPoVcxHhSku3wyHC4Hrb63V/q9zOVTl/CqBaWKkhjEZxZqENH3Al93YPq7xUseu2nQ3FKnQrGQRBa7gRWU9Up/LmWbASGH0x2plc8s1BY+val0UavcvORat1mvezUK/LQ+bvHRCrtCE47gcf4T10KWZUWItQjkKEKmI/fHUy7ConoH8m0cZNGJYwb3x75QDIHOmLpOeUKaCDsn47yieqyrVV5b8G3H5f3d4iVvPH3Ogqff2Bne3GKx6lRmr+Sx6pZeH19v3Aq/3weXyw0h0Mj+Oq0/Tpt2eSpowBcxxHZj3m0vBG9c2GDPBPyTz5xuEiwe4dP3ZSb71zPE6rst/XIwQSLzQbeyKYczD6LDlJ7vUqdCdVJFmqYef/ZZZPLkUqalT9Sv0yaNvJaW1yhLS1y2afWBjvqHLupDv7vgaPmhR9/2vrUxVqQHCo7JUdjp5/flPIVJtbHJyLf6Al1Wns9DkyqwEruSPk+xsKobRT71mASnr1T6KmATNLJ6PKj+rhaPPlldrEeS9NzBQeP0+k2fPbVsdk6oaVJDQIMclZnHQd2Oawwy5lX49HvxWJdV0WstM0cspqYfgmQ0SUarka18tCdjooPTeaUOeB2UcJVpn74vs43LX6XNu+tfm7+uYyIAHCwWmym5fXhy5bzKUgG+vXGYbHzaUhmdBWQqMjMd8MxQAD0CsOrJB5kO/MxJMvFYXJljGnlcThLnnZBDZz50S9eXZkQPti+YT8dOe08rqygnHZTHDO6PHXWNBzycgaaa6gEFqOjFRTB7vbb57fuOHLDk61jspeW7LWUV5bR/ONLpcqctvP7Zfr8PeRRjHz4zgnMN8ZB+PQcD/HPP/866cnGj9vSi3Vzd5s0wWo2sQEhlci0WHh4HQ4GgMo+DyGAzQL/nXoWnxiBBN2hexciS0STpmehlrz9BJaefnOLznaBPtqls4mnH4f1adXOx03pefaCj/rHRFjruyELqWVaKvy+pZ3e8uZPpoeFTSsCuPNdFQjiC7Y0yvIqQlktkfn+mAd3lS9GxRyYPwOVjenHe2r3MJmik+1s6jua/uL0zMXgdB5rJMpOTQuYkXzDLl2AM1Dev7d4bRhaORmCPQ7SK5FW6p+MrbCAxkPHgOVKyXDkqszIorMva8xSPaQwWniqQ6qXi7UzbM9FBWfYUTRCcORCQAnynFdVg6Y29m15EZ2nbxX3zbLftaIt4vyc0qVTl2goenuiZd9SwYmqurYPJ1t0NMNrBdAcsbaUBBv4kjJjxN66+9qING5a1DX7wsXDLrkbiFy+GmlAxVhJM275sR3n9e+3oWTqfBtzw5y7fpjNk23fsiey8eWvos8YUGHdVBwGAMoGvhxqNJrHi3Q1+BgBLHhvTHwDzN6+0XnV6n5S02aBFBvQwWra0JGMDeiiWLS2Nsa9W11v8nRxelFMc9qyBRFl26nTSi7jn7lmg3fFmd8Df8Ps+2bdM+ZB9/F0tAWD9C3kCFPI4OHhS9gYFgoq+HgMlOu1fuZOwvZFIVDgAGuIiWJvMU0EsSXAADfuAyYMZ61FhYdAaDjBwep3t7vZorsinvqOHW0DI18SumFhKJU7ChL/tYA1Jjq2u16jPhjBGlBFKPQb0BUNNgCAJRAiqDA6e4iKYRU5Z/FhMBdyph3b16q3oXSxoQ8t4Anim0y8dR5Ou6OvgeMwmmnnVkmvdZmR0rhD2M/ts7O/B72iLeJ97J3ETL/BzdT3JQRMpGTqQDBdhPwUAsMsndx7HAZABiMzoLOCEDMpBjqKu85C8kGONSn4vE1fiANpk0O72yFFA98r8TKt8w8jcjWeOKUG43sssdkPaAYqFJFKzK2n5W4p6wYUGluXhGQPAxBP1lY6BPOwPt9xm5/i/3EtEVzF2Heub91LBjraIF5J6GjjUexUje2j+btyB22nADX9mpO4hPS9B2aU05ZLT1HdvfofgcpDDBdRW1zB7to2cLjfq6+uhA1bP4i65bwhOG+vh4pt30fEPngA9lyEkd2QpxjLuTF+TNYFiWjNvjXWXT2aO/TILZcUFwWhjoxMeD7349BpNt6C6FMLe0WAdc9VODQBSYE+BxmLh0RgkABrEbAOgAD6fqbtOR2Hpohp95dYt/dVHgk4eZEzf2wNBz6E432aGpLbVBzqgOUuZaOPhAhBtbMRJw41Yf/Klyp13vyIur+XY7as0PGa3ULHTiIZAsvP7NXgVjQDAbOHIA9Z5zkCBkKQSBxig4sOlG2jIjLPI3TPINMHZjbqSp5TGTSqfPIjNXHPcLN+rmdRVOEBV05kQSqWpO1PV+365xlad7eEuTVOZDE8+c4iOIgGAVmZn8ElWAKH6zHlmAOGxiPzQ44Tnp5S1Tr71TBfz79GMzgJywctIDmqxkJEHgKff2Bl+afluy3db+uCRtx86aALOVDqGxt+EicBfQDTzqsTU7NYhS1I6dqPA31Ji1B6rhpFNeqqOvWSfz/W79HRQKjIK1ryNTj0mwVW6RabnRB0uB9V1gl3Pmu5jFgr6g2zJYxewEROO4bTqT2C0gymBdvBaipumzrkO5tJj5PvvfkVcXsuYw+VIG519EQ35Ng5HuUOO+nqBfbWqDpmAZ8AtDiYtfm514l0GbgAAdCWXuf2wqlPd2A8rl1KkAwDHGoNEgarzNJMnl+uWrOSKyZjLE3P1ZkD3DilGZwElA16m5zjKitvEK68dpW29422uIcGWzlgS+xSIQVHVeoHnS77/PFJfOdGhPWq2cFQgqGzfxytgvvxqMmc3s07DmaKufBEzH3EilZxevWCJ+PXbepRu9CxfXMh0BAHgyAHudCzxl2xmxNh1nN4aeuJglfQYLQAogfb0cTonY+FdKDDwfEeRkXnrIgfRvI3jiEidPbVs9vibbrOTdbsGxQwj4gwooGQAXFEJ2PJvC9hLyz+wAMDsFTu1I+5+ERc/tJAOsFSskUwlw+ikEcMvGfd50zemOeG58wcaEpPagKSiPtPAcBKS8kgA+OND/2BPulxyRlZTA4ArRvXBrfO2dAPpd+s3sCOOHEKK00PB6hr25OXFoRFTL3EgtjtVfqi0awJyYORALniZy2lmbWoRd9NT68XVteyg1vRUtx/eoAsrN9TghfVd1+G00sveoPLMjrYIqnJt5zUEomng/xLj6iNBU2/q7PvfSe3SEZxOR5b8uwmwpOlNIZ+iJjqV1Vf2Dz7YxjckOc1po5A3qKRbjajKv07Cf9Yi+s8o1+ZVFBkJYGhuCEvlpx0tQvIi01cDANeoB3Fi8qLA/E8jBRfMbA+ymURp0KdTt2t8/5H6Th3wADB8SDaSIVAy4D3ITfUyXkvxM4PLJRU6IYo+A4B4CYBN6WTO2Nd1wE80eXKJxYIgBwDsgRFxZrQXYMd3PD3x8kfdvuPh55fTcae8TCVnXMq6Jd86EyzlI0eJf/L7X8DMDzFpc1dau8Rlm9YQiJYxcAM+2cexG2csFN+Yew6ZisxMf2gvHKZxLy4VtUwFjG7xg/4ge/Ly4tDkmW+mMncWMAAaSeZu51zbkCvPeG69uHpdKlOsP0B5lJID6/H5lRv8BwP8FfrvnZVWk3r3tC0KynzF/rO8v0rzX40/j+Do7MkT5PIjTEaSvBokMF1GAK6Y9MhNdUhgmfxBtKb8qWSoKzIHIYeLG7QwAIvdYj3eLqoFB/PXfkBA+MqAHkZjoRPPK9k2YPXfxRr8QS4fOUrcP28A8jDD0bfRoNNunEdEo9k993CCzo2rP5AvLahwHN033/KLAX37vgOXzQ7mHPNVXTPM7QIl9sQPmm2TIzKJIS9zcswgQbd2VA8wjB0Lnsa+rj5xHHfJSSOGX6L3eoGlNxiQBn483JMWLJjJklGNKt2pjGRlahFjz99/M+6rsDBT6RjKBLze2q/fqHI2oa7i+Te3bVv7wBq2KRUdSoFI5LEWAD7Zx7FJ0z7E/GfOIh5gob0dBADXnNczdOPCBnumtU8DftY3DgAMrJHAFRMsnRcnxDnKbtfi4Z5001OrDwB8vo0DYKNkQq7ON3EV8ZjGVteD9OUeTF3mDeKK/edRZWzTjqZgv6pCxzYd+Pk2DvsiGvoUu6i3MxUJcfXs8YPdD6oSNdaLp5xBriEmo+44k9WssUSCkWkPxRvbtLunP8VVhwStlVkotM8f751jbasPdEB0mBhlm8mU3fWAktX8s8soM0LLc0ecUHb0UIQm1QQI0ksLxcIhxzNTyTBuf/pqKh1D5eO2nPd826sz6L77HhcAILzddYm9POvRF97bbbnqdDd31cSjpYqTnKIuHOvGAjJS+k3BXKnQ0WZoCuZKQFf1UOrJ7gqH7m0Xuoc82/srOz7fgWJbK3wRN0w2nhIRlelyhBgAi8IBaGKeQdlAdQwAK2EMm4mgjutvnDLi0rNeKB85iqVDZhnAR14BVj63kK1qEJnRmgqTMnA3S4LpaoOSKF/VILKKu26mK18e1nVeei/LThHWmWNK8Jw/vuKaubV5a9akokM72iKboKpjdWHa8lrGptz5OWbNKENE4VgsJNHJpVFHJrffz8Kz9M3QgY/djHr2Y/EmExt/43Oo27wZDpeL9rfEyYRcbTSJFWeWRvHhZiMakp3BgR/TmElSTwsFQu8ycAOC/lRk59FHbrIYA0up8z5221mkcMjxAgCwwBbO7JKo5rtjk1n2NkO6Y5rSrgFFaUnK3dNf4Dp3K0HQH2Ql+Xbz7uZQbkUWqMBZSOQo6m7Yskvp+Mpyy0vLd/8s4I+e5YunxHm1Vz0/pWx0LzvnqN7Txv7+6F9S85wplmSNhMgKZs5uZoU9ezwM+FKgX/W1V3r1gd/ZZHNfNvutZRr5d4p/Pe1hKMZGSRRFQQeCzr87EwKso/4rcXfqRoreIIcwF2YlpSaoNhFSJHVT9voEKOEoa9OyM9PLHAB41WwAAQgSnzrJSHYqO9vLjI82gP35nb20ahqfQZFSoJlwTsXzfceemOrk5RzePRVuAfP/42/00ZptWoU99RAtb2dLk6r6DCR1MWXbGgDg2eXt0KZN0q566l7aH/D6df5hbF8nx2P2VXNqr9o+65xWGvs6VIZleVZ6ORBllwLAuxsirHTudpoyphLNdak0/VkDiZ5dnQLtk5cXh6Y8Nd0J+TMw8URK3xAd+LbTKV6/Tvv7o38J1W2uc/Qv5DFisIw5a0Ts8gVZpVvEvoiFHCKQAjxjeqz6x3Yi29EW8Q4fjmPWfqF9XVmcM/DRR26ymGg9LwfatejeDgTqd4v+9i5hW8f6f4CceQQARSVmzWMXRWhgQE43rRX1NLEXZszVPvh0O0IWF4K+IPoUuyiZSJ2f0WpkYjZxyC5NKXBNJmKJBEOnH1Bs1H52PcdDc1IyhaeXtQ2+YWTuRtEadPzz00aH+c67tE6fDQjPg7z2LSbVp9SnTf7sYBp8AOANNGnPT5dwyrD+9MJ6sHm3vRAUksoP7rxNzjwiZx4lBTeEbD6tO09pb8S0LFfItqLAkTISBnt2+tWl+1ahhFXoE//RBrBb521B0B9kF89nqAsaO+kN8PyUstYzx5QArd+kLXSm4Al7PuRWL3yfmS2pzl3bYtbqhIqxdw2HsKMt4lWCwcn6DZn56iZ67e4XmR49YuE4OCWQfrCTAS8bfapj0vRR+bMzxWneoHIFQduif+WzqyW24uOUTml3fZcM+MnLi0NT7h/lYI1rGMJ1qVUpU7xHHpZsU9nfH/1L6MaFDfb+hTxOLEn9+aFRNnK4HNTKLJRHMXZ2YaQiE/AEbcuPbb3H2HXcmjVQivPt5jXvPcRM7iBR6yYNAESbyNy9zOhZmkOuHCd6luYQOfPIYjewohJzV/y7U29EriJODwu+MGOuNvPVTWS0GlnQH2QOl4Oy3J6uSJ2QJBKcScYXpVbhzp/dOPfPHA8A6tixqfD6J//YM0QPsT7x8krU//Nlkleei9jiRxDdvAMt/u6EpVvIMlzvxev3FtGkadtw48IGe0dsjXb942chU6yVDMksFVqTutrdKT4oYQ5wAH7ZiB77db7IyubRkZHilkJhGOzZ6WokbzB1Uq4cJ1oCIm6dl8YTdjb42c6UrB3TR+XPvuDMKqcSaGdqKIdM2MPIAcBkIsYVI1G/Ttv+1HxqDDLmcXD0WT3D7ubQeN1RTyWy5FcK1MApeW7nZUaAPfz8csrvZdJGnEGc7pDqIix/QIXm9+LSY92TvdXBb0bP8s3V5RqSijS/B4Cbl8TYn0fEqTGo4YX1UorS3HqmS9r4hSYWF3U9oBYwcCCQhyVb6/DilOMx+3PFAaSUjr1LHJBCYfQsLaT5N2Rpo+/ZgDy3iFUNYjfA/9iC7pQAb6Za4BBe/PbzS0qEvFxiG5dCjqgI7e2gFp+C5rp2JoXCDAC8Wlf2s9hp7CyiaUCe20mZMUxz6TFyTaNsMFqNmu4vkbU7uEocYD2Lsw3girsbJh03ViOT/g3gL14MdfhwCIvWyM3jco3XAOrz95zCyNo8DzuqmzMgrqIlI4fEZeov5IhM0cZGPHj/JXKlW8Qdb+5kL9y3KpW6zzbDaAczOgvI5eTTykgWaGU6aNOgjshpa9/DpWXE6DUUODQUF6csv5BtRS+3giIuBFeOEz5ZxIS/7eiWZNFjzxf1Mxw18axjJmuhPQjt7SBea2csHE9Z6ESCQWtg1Uue5OoaJVQUGakxqOG9WnazytgmfQ/ZxYuhjh07lvcGlSuSCbmarDZqSHJs9M3v0PZPJDLYeHSEZMgRmXTAd4RVsEArm3BOxfP93eIli1rl5qpcW4HK2CZZVbtZ2ttXaeyF9WCPTB6ASVf0dYTWf6PpoVkW3JOK68dSPDbZWod/3nwibl+lsZDFhbKKcqoOCawhkETJkDICgKFljBZPdtEun4yfA/j3lvYxjhnzklrgEF7c9IwntbN33avpBzvUuo+1+gJMVzQ2BDRIoXjGKwwpFEbHngDqN9Sy+g21rLmunTXXtbPw6tfEO/+QUBc9PV5548aqVEZedMLOpc6zd461LTOO363gSGtg+b1Sup6hPTTDv2Px16yBchfAv741OfeYHIWdcKQJnL0IDQ1ReIMclHDqZ6bRTVt6CrWixZcDFmhl5FQMM688GVc8+RG7dd4WJodlzd2rlAFAPLA9KPO2dLq7xN6DCK0QsnkAGjrCKlxuoBWFeG+NDKO6tytfm50TLHSZHaLDxPK4Dg4A/MXHSIZiwNsS4e98+D3SwZ5HMbbLF2ROK73cGlLqf/e7sxfH9u5gsU7OL4ZkZKEdAnLAObyoXfwqVvxju+ZxEDUENLzwrbo0qeIZPfLSZR0Wq7pzB5PYUOkWscsn47L7PtI+fGYEx6OFRRSO6YBP0RkOsAP3/75y3h1vNq7c0Rbxdjq23fh9piakduVallPeCx0Z5wnsATmAeP06bcU919N9q4k5XA7Kt3EocJjQCA+t2liL0WcIiCgc8wdUDB9zND0W+BQ3L4n9pJYdd8ywGs4dtTM5rr9xynN/LLykzTBc/ea5OiEe2B4EgBJnhwPgoIRVGOzZnauvGVKoKzXzlY9DAafAqwkodooodhpR4NA6+X4O+Ggb5ynZzlVMPxNiYSO77dk1BHRJjttknuKN1cjy8ADACHVpR1Zu2sHhF+jy3Fn0rwLAyYOMxBe4tSafwKeEkmG0dV4bHNbuoB/QgzMC6HTEOCDYzlw5Kl688Uy67m+fdIqE0i0O7Zlfet4QG/50YQE117UzLzgUODT4ZSPsgkbuXqXa1U9ltkaM2TMutHMJ2NWNYlW6RShON1r9IDDf0tYQlj155eDFvQ27yd8eALPnwRSSCEiFOo0cyLt0FXty5iZmtvAkKhzmbLVUJ9Tg2M56U+Xgep2It7+WmCw4HPMcTMMuX5Dd/MhnDY/demKx5l/XpR/qXMWqN+5CxeBK3DAyd+M1cyN5F17GfA89DthF810BFrGD+JFPXl4cuuC0Queat79hPUtzyB9QmcvJdwN+PKzSvTdcgxfWg1W6RbhcbsgAQpoIjwP4otaOt9Zx2vhTU054MuBll045iRoCq/DEyvh9PwYIdwH8A49HpXH9jVNOOKFq1h1vJmNffb3I0in2s+up/D6FAuk7s9SAIIXiaAxq6BJ68SwZVaghqbFKN8NDo4yUlc0Dqo/1cGkwlJTDYOPBgntw2pST+dd62KQbZywUh/awGb5tTGnrheQOjQWzuP3lLvWdLVN8YokH+sPwb47y4ws1AGisq2FeRYBBM6KgcxXzBjmo4XZHN3qzv3C/paYB7gEFUs/Syh90Ot7dEGGLVtYzV073aik+0MjOGeqlF6af/aNPuk+xixSnh4RAIwv5/ZtljR6Ycn7VghNKJa6lpiG9ImUWN0QbG3H7U1vxZXuKf2by+O+rjtdrZ7f65FeUYHCynvh5a2Os6C/z62HPy6eOsAolHE3PS7GTQ/XGXShxdjhmTy2b/dDjUemOGVbDjraIlxH/6SOTB+CCM6uc61auZQUOrds5ZvpEV1z/EtOTSq3MQh6HCR5Hl/altKQEc1c2k8r1IKOzgPTCmgceGIEp51ct+LFOHgCYTfzwP7+zl15avtuyyyfDaE3xda9iZG0yT5/VM3xap2DBehWf1ilpwGdKw41WI+vMb+C591I+T67HqilOT7cqOdm3S64490jDk49fnq5KSUaT5IvaOPI3g/zNYOF46meG5CSkif8W0O/uxHBVrq3g9X+0c+s2dXTDdENAQ0Ogu4/JZeqnvZoxzeMAoKElwnvbuifKMpMumdGLN9YLtD/w22v24ozKRu5gwHe4HORwOajSLaLSLXb73F0+GZKKSVPO77P62rMrbc117Swz2uNvD6DVF2Ca6wj50Re3sa1NKirsCq1qEJnO439MGE8HfltSeVn//tkrdmpvreM0cuZRm5bdzRAUOzl07AnAk90xaVx/45SHHo9KRoGf9ujkAY8OH1LMffH2ylSniIwbGQtJJEdkavD34CZN+5C9uyHCMilcYzABztGjWymgLDrxl/n1MNrBMtP3j15bbpswNLtaz0r/q2tc8G3H5W1tvosy51V/La9lbHktYy+sR7eX/n7msbt8MirsClksPOYs84GPhjm9ikzXTwmxFoE1rmFMCRg375WKgFQReiwkkRRRIUVUKIF2SBE1HRZuZRYKNNVU/1uoHw4CLhOO9ah/qW6IYR+GsuqNuzqNVbxTCq+hIZAEn50TPMDSF3DJdDjRqxmxb2/ioFZeB2wmUGev2Kl9225m5MyjjrAKv5yyvN7qZnYw4Af9QRb0B1krs1BrpxBrZ4Of1VbXMFnVjrr0SPOMa8+utCn1nzMhm087wfrIcztp/ouviy+sBzNajaxGdWJXe2LZyNFjZjLG/mVIjDFGeurbLprvcohqtX49t87bgs/rDOkvywyzGuzZ2L7Jh+3tNKvAIbyoA37VO++zzBCsUfEhEUm1CAxlD5Xuuv89bXmnlkbn8YrTQwAQ8PvgdLnBOXqgl6Ex6nGY8Pr6fezjr02aXk+qlznOeuikYr2+NzE1+weBP3YseJVhWYkzqyQzxPpzxvJaxnJFla1qENkVTwU7AxYqQptqEf52vaa/Ent2sWQ0SbyWOA0AWn0BFm9v06T6GsTb27R4e5uml/j9VCnE/mPJtW7zA2ugzJ762cxhZcLFQ4afzXx766gxqMGrpdqve7Uu9nxQerP/A5Dfy8R6O2UUGzXSEwn7n2gm8DPB0hFW047g+nUtrLdhNz10UR8iaFtkVR2rv9rafBe1tfku6npPO6rKJQyaPuX0P5jQwLKyeeS5naTnBAocGnoP6YnP6wzas6sllpmxTKgYu3jxYvWHKqy6El1dx6QlxBnXo4dN9dBqgUNDLhfG7vogbl+lsV0+GX/6ff9Lhw8p5j58ZZnWGe5Lrwy6L9Bq7qfe2amWzAS8LDrTCkwgVUubb7dAr491udz448PvUTIEEpw5SInw4jAPrEzX95rmhLsVtn+fYnZHW8Rb7LSeV5Jvq/l3QLZwJ4fjcpI4sYSwc2OYdqyuRvMnW6B6fRwfDXN8NMzplEjlTCt1A8BHw5wUkaEfI0VUyGH534rV3zUcwuhZvvj153gm54SaJo24cIxsi9UT+XfD40g54PpP3eo3BOQuRzavOJ+JDhOjUDYxe17qZgMoMMh8Ly7CIg6gPpjqfWjgMT/oDw7Qq4T0G6k/DLfO24JHJg9gp3u8VNPYhb2v19Wh9+BKPHhR34G3v7mz5Ps28eKJjbxl0plzS8tUeGsBe14+cZ3V+gBgc/ekTW2Cduu8DenvbmVAW7PvNgC457qxU8edZHnyX03ap6vWvJIqQ7yO65v3Uv6Otoi3v1uc7OOz56UjIEsjbN7lFgJSnv8XtRr02tMXpp+No4flKnOeeFn0OLo3S9XzED5ZxF3PruF2NnSpJXXHNRPwdk5Gqpa2BgXF5djhF2HPFlHnt9DCt/dqV98zgnQezIJ70PvUMu1unD0bD3+A0bN8c+cPNDgnbZYCuvXb/1rXmZPqQ49HvHfMsA6ZN5dmMYP9ssy/51GMZdZMZNZJ6AI3/f72KRRo4gV21IWAhoYoCp2EvT4B8DFkZfPokSccUESSSg4ZAX+qd1BHSIaYLTKHy0GczV2h+bw/CfBjx4J/YDGU8Xlizz6W4At9R1/cmVipPiACBQAVxRZUN8TwQZOxuipXKEjb/jyug0vkOJnJ1inetxNj2UTM1QeW4C5mVASmxhKb4gqGmgXtW7/fN7C0pAS6Znx/4L9xYxV6OlrgDXLdHMHfTZ4g7+zQ7p37jx31KsMyPYau919/8spBi8dfCArXe1mqgwLPMusn2ukI6Y93LRIyeXFbUnlZZVg2rr9xyriTLE9mNjLSqUEqNt31EJ43zDJ54rdZJqKZl98xw+p76PFUDUGBI3SKw+W4LOgPsl0+GX9+JwS9R6QO+IsvHElHD7PLc554WewO9ji8djMKuCSYPQ93vd2KnQ3+bqtObXUNO+LIId0eEr12tjGYQGNwK0pKShDw+1BaUoIXl27F8CHF1G9UOWPBPXr7Da33qNPYn8LsBbr3/fcnbZbS9b0/JAfvLLi5giffskzdegAAfP7v+V/BTudPu5yBG9AY1FIg7iRWTQGgECmHPxzGAcUlDYEkChxd09QCHj3QCKAw5QhHWn8Sp9cLh/QmZYPyBUh+v6Hmkw+ZzlC8dnM3Tg8AqxpEtrs1NF5lzCsAQGvDPrKcV8Us9q6Ttgn5xIkp/UyuqLJqCOCJBqmMbZJUTAr6g2vrUE96zeb+wL/zpRr24GXlJIeq4dWMKOCSKHZy2L7kNfHas88yxJqan1i0PowdbZFlne3YMOX8PqunTupFSqC9m/46U2t/57RXxF2+lOXMoxiTBFPN5EuUa996iQomXnnmzIpzj+RZ8zZi4biWDIF4rZ0lQ6nr4DNUnJy9CNdfpPzBlh/75KHHG+fpk2kXzXdBVI+Hy1ER9AfZ8lrG/vJWlFY1iGkLn9+L055+YKFgtnBpR0kvv5NCcaC88gDAZ86NrrHXi8W7ohgJiHIA9fVIA7+VWeiy+z7SFrnGKxUnFYmZRRJ9J07CbUAD7n2/ePQsX/P4PLHnyWdkX5x/dBH2fbPngPnjLPZKLRbapf+ef3Rnpjin6vvl5O07BAD4YGWi1N7RQMPLrPgmeBSz7VmRPqQpox+VkK1Hq1iJPh9KOIk2LUUTO2CFJCppTu+qKK/QfF68t7RPWvSWVI9RAMDIf502ytKH7dzvFFkyPhaWH3r8MuHUCz67Z0CO4HAOOl7uWP8PMTPQkQ5TdoJ/zhqJbW1Npjs0pz9UzS7hcvmufUez7CamckRVhYnATj/nQHvqYUjFvtkmqNpRQX9wLYCDAn+XT8Zdb7fi7jMrUOCvTvNjANiz4Ut2y5RTiuOR5W8u3a0Oo/vu2zRxaNbCR68ttymB9oPyccGZgzvuq4POjSvdIlqZhRySdNpDj0el56eUbRwx4RgO4ToGgCg7VVCSDOVQlr2dZfZ3sffKYoqzggYM8dA1pYln/7n2rfcfejydcPJW5dpOA/EN+vGpEKOcpjR33v2KqIM8ndGOyky0ilRcXon7PzoQ8D8E/MZgV2WaLDohBBpZPUAehwn5Ng47G2R88s81sfLTrnYA6Krv5Yqp7+R7cbfLtbv3+AXZi5mJHd0WfvgYs0riecVs/+KN1MhNGxAA0BWy3SimdbABANToRgn5Q9DQEuGvPVvmgUpsqFU1254V9H3twFPSYRuhteuadLFhm5YNBIGsbCNENRICYBcCjWxTW8J77qjMfE763wdWlMwBZk/9bOZgrmlS9qCLZc7/nUjOPHIJKtO1WzrOCvg8vLpyJ7a2KmNVhk0HZGRdosyybN0niNnLAWyHx8GhIqjQ1tau2LfK2Cao6tigP7jY5XIfFPg7G/zs1ZUBmjiqDyjUConPg9iZGFNDu3H39HNo20NrFtW3BLcO7F0ySm8mZLDx6fgvpwTAXD3x2vw4m71iZ9oZJCsHdzA4eatP9s6eWjZ74g1HOmDpDZhMRKjTWDBVoWNWmpkU6br5unDK4OAZM5Sx8pG9xce80t3n3fj3a7a3zm3tmzelQOf3cDnm6SB9YfrZOO6U07k/3XTLQQPLXoWnspJ+7P6PmulggM9MvunhQx34QAogohxI82m/3wchEGOW4v5UGY3gqUV1jpPP2CaXjxwl6oDXRWvlox8TL5yvPoNJL0/7ZoNYIkc31512opsGjD4WlG1GZmMnvd9lS12cJUBoCkDUwaq3eKkNkW78BL1GNldUNbOFIwB0TI52AOABwNorB6+vj2Jng/SDgYSaRoaOmMlR6U7pia4/xzP51LNczoOuOp0rDQDs+2YPOIu9cjDXNCn7lIvlHLZJ9AOdNRkSueBkLQERBrUVrhwnnvyoqVOK0r22Wuiy7ATBntPt+xQAR4hNjiYnh8/qD3zoVIZlAnBLbXXNo2UV5QcF/vJaxriPm+hPFxZQIiKnNfMA0NO5l739+AXFo6csrLjjzZ3MqFpo6rTu1W3M1RM1m63y1U8tETIdr1af8rI3qLwyfVT+7Msn9Z2U4M9kaGwDYGKCSVZh6YGGr6Ks0OE0gOuyaD2d2QbiB2gmQ5D0srIzzsm+cvb2Mo7o91e9t7SP/9xRO9P8HsCll53TO3bcKafbnvjjTVpuJ+TjsVTRsn5ORWV9MHflwQGfRzGmO4RktVGipR26wOy79RuY3vpDB7x+bCuzEOrrUVrSn1rr63Hn3a+I8zMLJTJ0430vvnHqqNbthmF/XHdl+aVW2yurg9Hx4RUYcvnpXRErOagZbCInRWQYejmQ2BtCoRNoQgrAYmcxdh8r0oXhnjRF50jMNiCnI84MNiMVZqRkmgJAoRP4ojaIZ1drGUU/B4kKOjS8sjqIF9Z3zdOU84bMrjoiFd7lPAVIV2SF6xiLOjgo7VpiT5w6eqQ6PAbYcKmsuE0M16d6JukJQJONJ1EG6+nKoUUr69k/Nkg3Hyxg0r0bQqdV0BMOZkGi7F52ZkLwe5/apKI+YxR4HAz4mVlbAHhwcjFiIQl6LxogVST8+qPn07HT3mM3L4mxgpwQnff/+gKd5xEP96TxN8wRMoEkCWq1d1/wiuvP8Uy+75qBkxe9Be2Jl6ehoqs5kKD7ImYLxzqpiFggKNhuM7BCJ8gEhhrqjdNvuIGZ1HbtvGGWydfv9Xx97qid83QlZWtIfWbK+X3GzJh6le2dP9+omS2dLU32G0VlffDS2raDUhqXyw0FbnIBqNJqUR0SWFjkX5Y71GcMPOYzcANqq2tYZzixXAd8Zj4jRlsxpKySlq8LshVPP03nPfXJgZaUPKz3qKmXbeP3ru13c8uc68/xXL1ofdMLTYEVOHf66d0ONdhE4CB+a7GTOyB72T2MrQCdu7ToMnIlHEWhM0Vdbl/lP6iFz+XCaYrzVZ2M97dq6Wj5ylvLKbZ3B5u5Rr/FdWm/UswW2dCcuGay8dSzrBRZdoKptIhcgJFaA1qWXURHSEYKSwYWC0lUWSrgvTUye2Wd/FJSUZ/ZvyV72rcbkCccef5ZZecJdhFIKiCjCMXSQ6lb16F01O/gpaSML30W7PAm5zBg3wEWv3PHPm+Lf1BJSTEFg6mHxGQ2USKeWrp3tUjoIHts9ElZBkFRyZZnApeVT4i3I39oJVdiyGPvflWNt9e3Y6AKqurPAFspd8dtH+Ojra3dyufqWwI9xvU3Tplx7UlzVn6haU+8vBIFQrLbPqkeB4NoICoQVMYbeCoQlPSSHEkA+9pk1DW0sn+8tZy0INB3sAWVQvt5L3zcsXRzTK0GgCtHVm2fMfUq23vP3Mo0SUNU4yhzhz5FZhB6VHFLNx8c8ABgNmelSu602hRbDWsve4PKFQzYp2iYI3IYXek25PWxJdz+JIcYDN1AbzKbqMnfAUMyCHcWj127W+i4fgXkKB+8X7atkQRHT8rK6/O7UcnldVNfD750+Smujs83RU+r+7aO+vbNAWkJxklJkiIy4poAFSK0pIRIoitlr/sn+haj3STiisJ4A08OM8HhMEAIR4BsG1oMHvz++T3pe5SIJ6Ax9jeeo6mnlRKVFttgMzH490Xw8Hvx9HZBK28tJ40rpc8//oZpoTY0+fwUDvigv2yJdsoyAFZEwYwEh10CB4WRKDMmC9ASHZCTqXOOJxh6FBiw9CvG/vTKlmXBuHbpwQB/AOh5StEp1VWkNHwVZeNvWCQMcUqUZ2aobUngm2Z2UNADwO/Ov/C9Xdu3DGxpae3Ts7CQ4p1tqzOBv3G335DDO+jYk0uIYx0wOLLAmbNAoswGjTqNc7Y1sX9+14q317fjCJeNatY3stv+3tXewpOlYq+/45bbbrR8d0zvEZ+/t6KGFrz1Japy0Q3wuaLK9G0xbRxDryxGBpsB5U6GQILSDlcoAbRFgH+ubaPN673o16+IBhfbfv/BhuCHV46s2v7oIzdZvnp6BkIJBt7AU5aipMEgGojKqqro+wCfRzFmdKW0Mzrgv2zFS96gcsUdM6yGT7+UVABQNMwJJ9XRp5VSfqVHoE37DnQZPFld1DKqCegXXoHiE8ZAsDg7O0qHUuWSLATR6uecVrogr6ambtryjtkDPVm9d7eqA99dvQ9nHd2TI7sLohaFQZGQnaUhqpngcBhg5SQUOQkmux12o0rFTg7moqJgv6ICU3HPHBT3zIGrRx5VlWfD6nKgqMxJPY/yoMN1gnztXz/lfKmGEOn7rYP+d0OyqLLYgMZ9hLs/lFhtZwrg1SurKMtSTF+s+lATrSLxBp46DCJ4Iw/eyKOXmcFgN8NhFpBdkEsGE49sh5DCi1EEGUVooTBEEw85qcHdw4hPv4xj6qzNy0pctmlXXWOQnl+ROChFSYP+iKGV57tcGqNsMzSDVbth+huiL6zAZOPozKEmfLZd+kHQb9u2jVXk2D4LxhNlgUDwe4G/apsPJxw5QKs40k5IKiBXEUfZbsaYGcNGXkj5zV+HPtwYMm3cHcKqjQHok+lwOahDir8ciF19155/OmLfbanjPv6uVqvKTcXgPQ4Guym192t5Hk92E2FQAY+BJQLlFtmRw6UaCbnMgM0uwGnnIRoEEkSiijwOWYrCPt8WQDgRN/UbUP6HRx+5ybJ73p8oFJLgMFMa+PqerEVlffD5+l34qj5+AODzbRwUS4804HNFla1s4V7WAb9/b0XG6KsN+9hx04Zy+UKPwujXm5pFk9nUtZ09yd3metdeiYblt1DukaOQBjw6O66F65iY70Z5T+cFA3Y2PHffhsRrx5SYKvwBaeCKdT5sr/Xj5S85bNoRxWfbJWz3a9jqlbHdT/gqURLd19pmqJXLaAdzRO0Qs2MGkUUYhzXBCtoVd2N9IA/rA3lYVedCh9/IZv/9n/yXdfH09btcbgT8gTToL+/PyGIWccPr0XQRzKtXVlHEUsJq1q8Ab+jy8QIhBb3MDDbSYOjMd/AmI6yIwuDIhkAMRoct3UCX4wzQEh2w5Bqwc1ceXTVrS3VLKHFKe4cU1Y3KQSOBALClRUvqnL5ms1V+6NGXvFqkw1NhB9U0AgabJdUNC4kfI+Ka1hCIlvn9voEHc2yvP8VA25cvI2CkdtrYSi4dd+4cf7jlNvtnG27e89bGWJEe6dDB1BpSn+npnD3nuDxQLKYyvQYWAPZqNvTiUv1xvJqAUFZx1KA1W1vlnKActNkzm4E2+ePBFC1rdwDxTqeNp1UNIqssMtKLD5xpU1fdzpRwNK011/lugaAywdOPPl+/Kx0+3R/wusRAt/DLmvgUpWEgoqh0YECAbYorGHrHZ+Ztb1/jrwB6R19avttS6e5u9fU+oF7FyFa98z5KR7zNTCWp4nYd8HrmNvuYMvm8W3p5cVmtKbFH/lNOke2E9paI59nVjHU1eQK6/3u3JcWndzIAlu6Jpi0H8PXXOp/Zg4kQ01EtzYjXVqnpIpg3bqyiiqFHyR/Me/WAJS2FsQNTBknBDev3AdiZg901AnfZfR+qu1uT439MgqubIxsP96TZC1YY4pEOj8fB0rrqrwPFLJQVi2XET38Q+ACGwu//FkAa+DrgJ1SoqAlwqPn8n9zxZz/G9u98ayopplmvPlbkm/gcrV63NT2hbjU8uYWxTYGIYl8ewdKu+FL3zGHnlQDYoRdBdjs/p00IZf4eiCh2p00IBSKKvTJHHPnis5dRbPPH8NYzCNlW5IbDaMpw9FDen15b23RQwOtxdi3SWt3PEq3IFVX2SdBe4w0Gr2D41xuB7W4OjR//rHHtRzclrTrw005mRhF1gZCkz+p5DJ/3J+o9+WHNXJjgMgFP/maI/mbBXtoDs6emCtvHA8MtDr6+0i2kAfhLjaA/VcBOVlu3NcnhclB1QxDvbkhddybgDyYX0HUy+4/OiB8DUgX7AjrrdbPNSOyJ0133v6dtbVV/9PagadDLYcbmPr2CJfZsZx4HR/GYxnJFABaelnwdi/3UidCztujsjHzZOb1jfzq73VoXyqWsqn6qp2kH9/dH/xLqiJkc7l6l7OhhuTJvHWzoUWHRTJ5cen3B/2PXTrh5z1sbg0VOK728Nai8AqQ2Tfh3bpA3qBz0vSeO4y45+4bx52Qp60RN8aKXW0lpSjKHqwKvrtzZDfD7D7/fh3ybWAEAnwTtNTuagv30wol/dW4qY5u2tiaPunausm7WFK8V6B396ut6C1ltVM7raU+FAB7VIYFNmOmnFw1vccdc049lFrZLkdTKHm9v0yZckDsJAK6aU3tVf1Wc3MetzANEpitbD5ZL+KH3v8+qtzLAJTphz7bB4XJQW5sfQX+QvdAZJVry2AWsuIdN2fjSQhEQIIXiB9XJZEo6sN+2pnqRerrRbzTO3XP337Slu7VhP2U/3HTl1Kp33md7ghr6FApkSKVvCQCqG2JAy27rxz7XTwJXKnmVytr2KXbRgB5Gy33L8mj17jZWzi/lOsOJjsYgAet30YY1TAReZgBIzDYglFUcO+PUk4o2712JXe0J+4/dOe7HVBXphRa6XuX5Ce4ZF/+/CX/J8vAstLJFgzUbBoS5LJlDB6wwaBxcOU68sZ5RjepkV52ey502kJjoMLHi8oEKbx1sqK3+TAWA3duqafXqrbQtZq3WAf9T523pbnUY5sbW3X5Bm/X4ytPYUUMEjgRnUt/sjPn3aPXf7SXf3jg2eXcHBjb2cdrtLYgFUnKLeHubBgB8NMzFAW30qY5Jqz43fvP61uRcvyqckmvEpd9XG3Gw910ud2e35K73M2ncwSx/5u+PTB6AfXsT9OHf3xE9DqEbsDuxhmKnsbPkNLXljugwMTmYIIH50OoLMGiFTPPXUQN1dsW2MPbBB9vpubXqRSrDJj2b/mPmmPSqk5Acf+D7DgpEFPvPtbI8YaSBp3v+nZ6KsqqO3T+r9u8OfSe/L6/kJ/SdfN0Cc0UvhtZvQP5mBPcmIAQa0wrBOO+mzb4y7bstdZzHAVbi7I4Vb/seNARkyOEUP/6gyfazAL//vI0e6njz4vKUJSx0Il1Ib0j1FQJf4NaavtjL1VBvVJ1QwfUubtNCdS3dDIPq9XEGm4i6UC498krt1a9vTc7N3Df3PzVkVTtK5Lm1/9nv+Hm4+K9unvxTnsafcuxPHfpGxtse6zG18Lz7nzWVDOPI93KaImTuxdQc6EWPzl3dEI90eDJzAAVCKoMoWkVqDGqIxzRmtnD0SwB+f+DfPCyeznqawNCj1Iz6ugSaAim9i75JxsSJ51KhdYuq69pTehgZe30CigfYtXWbOrjzHt837MTLPLs+e6nhzP/kvVYZlvGE/9iD1TvHtvbn4oMyJZsPPh6VM5nnnTdbxQcfi8qgH8dJfw1Db/763tI+xhP7zAibSscQ1E+7RT/I3wxNcOLjr03a32Yt5fS+7jrgUz85FAhKp+4mVaXzQZOtendzaPxP4Zc/Bvijegtv3jqCT1v6ls4Qob57hy4ZiMc0du45/ei4gXFN9XZtbu2XjegIqygrIbz+bXbwmrm1efgNj/TEPPR4VCKAEXW9Hno8KhGBHSqAf29pH6PeqeyUwWcETKVj0pEjxhcxZiiAYumhsLxB3KK3wP42aykHIA14HVh61tKrCOks738C8LrFXLpbueiRVSp6dW4mnAChJkDp7GlazSjzNPPv2/DVZxHOYBOx1yekyzazsnnU1jOMPMbinD21bLZu6H6LoOd/Kxd6xwyr4eppXmn+QINz5MyJ+4SCe7s8KrIDrBEwuCH5bPTSowuD61avNVl4ho790vEdGkd2ExDVOKqyqtjbQViwkWc7WmJn/dKAT69OwM7aEIV218tnDi7OgpaU4GvryipHtVS0rUPjyGDg8PnWGKJ+GSf05xHXBHSEVcjJ1LMR9UdQWGA/Ugp2VDz7Vuyt79uB7zDoDwHAP/hYRN75/J97Tnh4Qn3OsKsNQIhAGS18uGIkGr5ldU/9P9q2td2YEHgSDUShg9TG200perPNDyzZKXQrUPiPcWSNfV0botC+fckzTx6cjWhcRV1rKpKha4L0czUYOKxqEFhrVKOq8p6ERCwjPMvBiihKS7IGKiG5+a7lkW9+a8A/5EHPABrxRVIjIrbg7iOfqLrsyiPBQgALpdJFncBP1L3Ntj91Pe1ulNEhiGm5gd0EZAJfT9qtahDYN63s5RqfdPT3STP+E8Df5dc2RhPisYNLLXa7USV/WIWuB8o8T5dJo73NMpqb/Bh8hCcN/GiCEE0QHDYH+pZx5327m16c+Ukw8K+2lj8M+l/RGPz2ZXy/fmO02VPLZp81+aTJZDUC8VYQ30HgPQBC5F96PdUvXwgtKSEYUhHVUlocHUy6psduStVaftUkLWuJqpeEE9rf/g8e4p2bvcln3t6YDBXmC2cee1QO9eQk7GxSmIVnyKRkBgOHZp+Gr7YGUN6nBAbRiHhHSkoS70igR083FeUaJ773XeDRbdvA7gL4NTj0gU+H8sVlbtNz+aS+kzhPZaqvutWsMedwJBrb2JaXHiOLvx4AUts5RiR4FSHtIIpWkeSozFY1EH3SwpbKGj3wn6YyP2UUOIQXzx9eMWZ0ZdDasSeAj7akqpbMFo70bmVAamfBC84uDR5dYXQ217UzZs+DHAVKPBp9U50M6Huu3k0z6YGDlekdBv3//tDbYkwcmrXw4VtP+YNrQFaXBcs7GjUrt8mplDi6lb7psmN9I+HP6hmW1yhLZQ0v/9IJsl8urEmD8uz8tLsv9IwscXY4tm/yYWeTcsCG1rGYivOPt+G4IwspEVGZTxbhFmWYbDw9+2bD3xd823G5bigO05tf2bhrOISb1qod4/obp9x1VZ/bCis0yK1B8A47IORwrz2zSXtz7puc0SpQVOPgMFMa8AabAbyRx6d1CuZswkvrm5UHZA0PMmDn/+LyP3Ys+C1b0RJNaMs+2BD8cMW2hOn0Yz3Fxw40mlk8Sb6I1o3ubKlNoC0SxZAqFxkUBT5ZhEFRcMIRzkGhlkjz2Jkbv71rOIQ1DdAOg/5XBPgH1kDp7xYvuXXqwDkD+xoo0ibBXJCP2l1O+S9/+YJf+9U3yMkmCiUYshSFRTSOHGaCOc+Jz5tlPL/eVP3+zvjUcEJ7tFNnS/cB+F/ku7rz2R38gZ3uXEusR0FO6bBiwewPxpEZ2dEd3KGDcynbzGhfTEBBDxGFuY7zNu0M1r25Q9swfDiEhkMU+IcUvdGlC/3d4iV/udAx79QLyhDa20FWjwd1tTzuf2o5i8VU9C1M5eR06cBJpQIaAho2+cTXXl7f8ZZOYzp7n/+qHLvO9uSpPj+EkVPOr1owujJorWnowOZtEdYm86RHoDwOhktHV5LFnqovtdgNbPeGZtyyJFG8oy3iTbU0P/T4/SED+tTmCykLf80I87zRZxRTi09Bz7JSfLiWtGXLPux2rR4HQ0VxSq7+ZS0aF60P3/S/ytn/3WEU+GmXn9P73kHGZqsUiqf5vs71J47qg2OPNMIfUOFy8nhrRTAtVbgL4A81x/aQAL1u4XmiQU9fZFs3+oxiiigcS6CYZn2wK/LV1/WWjE4JKPeIKHaK2JTsGV24fPe9epuITCt5KI7+bvGSc44Q5hU7RUihOD6rZ8gVVdYm83TGSZ7ghac7HDrw73ytIzpn2Q5X5k7vh0H/PzL0incd8L8fUwE5ItOmjkr1gw+28zs2b2cWC6+3AyEx24DmgHhIW/bvMwqZkZ5LhomXFXBKWqzWGCSMGJyFcefnaEx0cCQHtVuebnl9wbcdl2c2iD3syP5fO60APyumhQFg1pSyzWPP7WkCgA+39GKvvfIeFw74YDBw8DgYsnKMtK/D1Dj/68QD3zUlJrAfU/t4iIz2Dim6v7P7dZ26dKOPTEeUGgb3MjMUCArbuVdCW0DlBlRwmq13X25AgTiwrT7Y/NAW6YtDKaLzqwa9Hk2ZOrLKP2NipV2SrPTqO+1Ysfob0mmMy85jX4ep8dMd0o0ra+JXqBr7Gr/RcbBIz9d1ysYeDpPa04GBQ4sF2re3g23ZEeVyHUaUHNELDmvWuRs2ttcfShGdXy29YYwREbGpI6v8D16cZW1Ti7g5r+xme2p3sRNLCF5NQHNAbNxQH793q09+BYfHv4z0jD8y+4mh7rinQFDQGGTs9PP7cgNG9mcfLtiOWxc0HtIRnV/BzbqOA4CJQ7MWhj44V962aGJs+tG8NP1oXnriTFGaMDS7ur9bvGR/Xnt45n6cszv9aF56a5xReu0ckj6/vVJKfHmu9PyUstb0/B/i8pX/PcB3bjA2cWjWwq2vjFKW3dJf0gF/GOy/3Jg4NGvhE2eK0mvnkLTuVreU+PJcaerIKn+m0Tk8/ouAH9ffOGXDrJHyW9f0Pwz2X3iMzxN7ph0+okE6+P8xNVfatmhiTK+6YuwN/vBs/ZduxvXneCZvmDVSfnx8P2nC0Ozqcf2NUw6D/ZcfmXtX9XeLl0wcmrXwrXFGaduiibHnJ7hnAMDbb192GPj/qaHXcl5/jmfygpvPTU4dWeXf37JnWqjD45d1drssP0ZOGJpd/f5TFyZ04L8xduxh4P8nHaypI6v8+1v24cMhHJ6d//wqmwn+cf2NU6aOrPLrhuau31Ct9X917E9bDtOY/1u+n/n7ry2a8/8BcMd5EiIYOpUAAAAASUVORK5CYII=';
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
