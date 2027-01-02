let S = null, DATA = null, items = [];
let PIN = '';
// «تذكرني على هذا الجهاز»: بدونها الرمز يُطلب كل مرة يفتح التطبيق. معها يُحفظ الرمز على هذا الجهاز 30 يومًا، ويُمسح بزر «قفل التطبيق» أو عند أي رمز خاطئ
const REM_KEY = 'rax3d_pin_mem', REM_DAYS = 30;
function remGet() { try { const j = JSON.parse(localStorage.getItem(REM_KEY) || 'null'); if (j && /^[0-9]{4,12}$/.test(j.p) && j.exp > Date.now()) return j.p; localStorage.removeItem(REM_KEY); } catch (e) {} return ''; }
function remSet(p) { try { localStorage.setItem(REM_KEY, JSON.stringify({ p: p, exp: Date.now() + REM_DAYS * 864e5 })); } catch (e) {} }
function remClear() { try { localStorage.removeItem(REM_KEY); } catch (e) {} }
try { localStorage.removeItem('rax3d_pin'); PIN = sessionStorage.getItem('rax3d_pin') || remGet(); } catch (e) {}
function savePin(v) { PIN = v; if (!v) remClear(); try { v ? sessionStorage.setItem('rax3d_pin', v) : sessionStorage.removeItem('rax3d_pin'); } catch (e) {} }
function showLock(msg) {
  $('lock').classList.add('on'); $('pinErr').style.color = ''; $('pinErr').textContent = msg || ''; try { updateForgot(); } catch (e) {} $('pinIn').value = '';
  setTimeout(() => $('pinIn').focus(), 50);
}
function pinError(err) {
  const m = String((err && err.message) || err);
  if (m.indexOf('NOT_ADMIN') >= 0) { toast('هذا الإجراء للدعم الفني فقط'); return true; }
  if (m.indexOf('LOCKED') >= 0) { savePin(''); showLock('محاولات كثيرة خاطئة، جرّب بعد 15 دقيقة'); return true; }
  if (m.indexOf('BAD_PIN') >= 0) { savePin(''); showLock(PIN ? '' : 'الرمز غير صحيح'); return true; }
  return false;
}
const $ = id => document.getElementById(id);
const r2 = v => Math.round(v * 100) / 100;
const fmt = v => { const n = r2(v); return Number.isInteger(n) ? String(n) : n.toFixed(2); };
const esc = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function calcItem(it) {
  const w = +it.w || 0; if (!w) return null;
  const q = +it.q || 1, acc = Math.max(0, +it.acc || 0);
  const dh = distOffer(it, q, it.type !== 'مجموعة' && q >= DIST_TIERS[0][0] ? distUnit(S, w, (+it.h || 0) + (+it.m || 0) / 60 + (+it.sec || 0) / 3600, q, acc) : null);   // 50 حبة فأكثر ← صيغة التوزيعات
  const hg = hangOf(it);   // v224: إضافات التعليق مثل الموقع
  const base = w * S.spool / S.spoolW * (1 + S.waste) + ((+it.h || 0) + (+it.m || 0) / 60 + (+it.sec || 0) / 3600) * S.run + S.pack, cost = (dh ? dh.cost : base + acc) + hg.cost;
  const sl = dh ? null : siteLine(it);   // v120: سعر الموقع
  const sugg = r2((dh ? dh.price : sl ? Math.ceil(r2((isBulk(it) && sl[1] > 0 ? sl[1] : sl[0]) + acc) - 1e-9) : midPrice(S, base, isBulk(it)) + acc) + hg.sell);   // v222: الحسبة «الوسطى»
  const pr = +it.price || 0, custom = pr > 0;
  const unit = custom ? pr : sugg, autoD = custom && pr < sugg && (!(+it.disc > 0) || !!it.discAuto);   // v107: خصم تلقائي عند السعر المخصص الأقل من المقترح
  const disc = autoD ? r2((sugg - pr) * q) : r2(unit * q * (+it.disc || 0) / 100);
  const total = autoD ? r2(pr * q) : unit * q - disc;
  return { cost, sugg, shop: sugg, unit, custom, autoD, disc, total, profit: total - cost * q, gap: sugg * q - total };
}

function newItem() { return { acc: '', color: '', desc: '', w: '', h: '', m: '', sec: '', type: 'واحدة', q: 1, disc: 0, price: '' }; }

function renderItems() {
  $('items').innerHTML = items.map((it, i) => `
    <div class="item" data-i="${i}">
      <div class="item-top">
        <input data-k="desc" value="${esc(it.desc)}" placeholder="وصف القطعة" list="catList" autocomplete="off">
        ${items.length > 1 ? `<button class="x" data-del="${i}" aria-label="حذف القطعة">×</button>` : ''}
      </div>
      <div class="grid g4">
        <div><label>الوزن (جم)</label><input type="number" inputmode="decimal" data-k="w" value="${it.w}"></div>
        <div><label>ساعات</label><input type="number" inputmode="numeric" data-k="h" value="${it.h}"></div>
        <div><label>دقائق</label><input type="number" inputmode="numeric" data-k="m" value="${it.m}"></div>
        <div><label>ثواني</label><input type="number" inputmode="numeric" data-k="sec" value="${it.sec}"></div>
      </div>
      <div class="grid g3" style="margin-top:10px;grid-template-columns:1.4fr 1fr 1fr">
        <div><label>النوع</label><div class="seg">
          <button data-type="واحدة" class="${it.type === 'واحدة' ? 'on' : ''}">واحدة</button>
          <button data-type="مجموعة" class="${it.type === 'مجموعة' ? 'on' : ''}">مجموعة / جملة</button></div></div>
        <div><label>العدد</label><input type="number" inputmode="numeric" data-k="q" value="${it.q}"></div>
        <div><label>خصم %</label><input type="number" inputmode="decimal" data-k="disc" value="${it.disc}"></div>
      </div>
      <div style="margin-top:10px"><label>اللون (اختياري — يطلع في الفاتورة)</label>${colorBtn(it.color)}</div>
      <div style="margin-top:10px"><label>سعر مخصص للوحدة (اختياري — اتركه فاضي للسعر التلقائي)</label>
        <input type="number" inputmode="decimal" data-k="price" value="${it.price || ''}" placeholder="تلقائي"></div>
      <div style="margin-top:10px"><label>قطع إضافية للحبة (ريال، اختياري — مثل طقم LED أو ميكانيزم ساعة)</label>
        <input type="number" inputmode="decimal" data-k="acc" value="${it.acc || ''}" placeholder="0">
        <div style="margin-top:6px">${addonChips(it)}</div></div>
      <div class="calc" id="c${i}"></div>
      <div class="warn" id="w${i}"></div>
    </div>`).join('');
  $('addBtn').disabled = items.length >= 10;
  updateTotals();
}

function updateTotals() {
  let t = 0, d = 0, p = 0;
  items.forEach((it, i) => {
    const c = calcItem(it), el = $('c' + i);
    if (!c) { el.innerHTML = '<span>اكتب الوزن لحساب السعر</span>'; const w0 = $('w' + i); if (w0) w0.textContent = ''; return; }
    el.innerHTML = `<span>سعر الوحدة <b>${fmt(c.unit)}</b>${c.custom ? ` <small style="color:var(--mute)">(المقترح ${fmt(c.sugg)})</small>` : ''}${c.autoD ? ` <small style="color:var(--gold-t)">· خصم تلقائي ${fmt(c.disc)} ريال</small>` : ''} <small style="color:var(--mute)">· سعر المتجر أونلاين ${fmt(c.shop)}</small></span><span>الإجمالي <b>${fmt(c.total)}</b></span><span class="adm">الربح <b style="color:${c.profit < 0 ? 'var(--bad)' : 'inherit'}">${fmt(c.profit)}</b></span>`;
    const w = $('w' + i);
    if (w) w.textContent = c.unit < c.cost ? (DATA && DATA.role === 'partner' ? '⚠️ السعر أقل من التكلفة — راجع السعر' : `⚠️ السعر أقل من التكلفة (${fmt(c.cost)} ريال) — بتخسر في هذي القطعة`) : '';
    t += c.total; d += c.disc; p += c.profit;
  });
  $('tTotal').firstChild.nodeValue = fmt(t);
  $('tDisc').textContent = fmt(d);
  $('tProfit').textContent = fmt(p);
  const dep = depositFor(items.map(i => ({ q: i.q, w: i.w, type: i.type })), t - 0), de = $('tDep');   // t هو المجموع بعد الخصم
  if (de) { de.hidden = !(dep > 0); de.textContent = dep > 0 ? '🤝 طلب جملة — عربون ' + DEP_PCT + '%: ' + fmt(dep) + ' ريال · المتبقي ' + fmt(t - dep) : ''; }
}

const normName = t => { const s = String(t || '').trim().replace(/\s+/g, ' ').toLowerCase(); return NAME_ALIAS[s] || s; };
function findCat(desc) {
  const n = normName(desc);
  return n && DATA && DATA.catalog ? DATA.catalog.find(c => normName(c.desc) === n) : null;
}
function renderCatalog() {
  $('catList').innerHTML = ((DATA && DATA.catalog) || []).map(c => `<option value="${esc(c.desc)}"></option>`).join('');
}
$('items').addEventListener('input', e => {
  const k = e.target.dataset.k; if (!k) return;
  const card = e.target.closest('.item'), i = +card.dataset.i;
  items[i][k] = e.target.value;
  if (k === 'disc') items[i].discAuto = false;   // v109: لو كتبت الخصم بيدك يتقدم على التلقائي
  if (k === 'desc') {
    const c = findCat(e.target.value);
    if (c) {
      const vals = { w: c.w, h: c.h || '', m: c.m || '', sec: c.sec || '', price: c.price || '', acc: c.acc || '' };
      Object.keys(vals).forEach(f => { items[i][f] = vals[f]; card.querySelector('[data-k="' + f + '"]').value = vals[f]; });
      card.classList.add('filled'); setTimeout(() => card.classList.remove('filled'), 700);
    }
  }
  syncAutoDisc(items[i], card);
  updateTotals();
});
// v109: السعر المخصص الأقل من المقترح ← نسبة الخصم تنكتب تلقائياً بخانة «خصم %» (يظهر للعميل بالفاتورة)
function syncAutoDisc(it, card) {
  const c = calcItem(it), box = card.querySelector('[data-k="disc"]'); if (!box) return;
  if (c && c.autoD && (!(+it.disc > 0) || it.discAuto)) { it.discAuto = true; it.disc = String(Math.round((c.sugg - (+it.price)) / c.sugg * 1e4) / 100); box.value = it.disc; }
  else if (it.discAuto) { it.discAuto = false; it.disc = 0; box.value = 0; }
}
$('items').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const i = +b.closest('.item').dataset.i;
  if (b.dataset.addon !== undefined) { toggleAddon(items[i], b.dataset.addon); renderItems(); return; }
  if (b.dataset.cpick !== undefined) { openColor({ kind: 'new', i: i }, items[i].color); }
  else if (b.dataset.del !== undefined) { items.splice(i, 1); renderItems(); }
  else if (b.dataset.type) { items[i].type = b.dataset.type; renderItems(); }
});
$('addBtn').onclick = () => { if (items.length < 10) { items.push(newItem()); renderItems(); } };

// ================= v80: جرد الفلمنت (مشترك بين الدعم الفني ومدخل البيانات، ومربوط بالموقع) =================
// stock.json في المستودع الخاص: { v, types:[{name, site}], rows:[{t, c, q, buy, need}], next:'YYYY-MM-DD', mailedFor, u }
// need=true («للشراء؟») تذكير شراء للمالك فقط ولا يؤثر على الموقع (11-19). buy=true («غير متوفر بالموقع») ← اللون يظهر في الموقع بخط أحمر «غير متوفر» (للأنواع المربوطة بالموقع). الموقع يقرأه عبر الـWorker (/stock).
const STK_COLORS = SHOP_COLORS.filter(c => c[1]).map(c => c[0]), STK_HEX = Object.fromEntries(SHOP_COLORS.map(c => [c[0], c[1]]));
// v86: مطابقة أسماء الألوان بدون حساسية للهمزة (اسود = أسود)، وبعض المرادفات؛ نفس منطق الموقع والـWorker
const CN = s => String(s || '').replace(/[\u064B-\u065F\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
const STK_ALIAS = { 'اخضر فاتح': 'أخضر', 'ازرق غامق': 'أزرق', 'رصاصي': 'رمادي', 'كحلي': 'أزرق', 'سماوي': 'أزرق', 'زهري': 'وردي', 'قهوائي': 'بني', 'بنفسجى': 'بنفسجي' };
const STK_HEX_X = { 'كحلي': '#1f3a7a', 'رصاصي': '#8f969a' };
const STK_EN = { white: 'أبيض', black: 'أسود', gray: 'رمادي', grey: 'رمادي', silver: 'رمادي', graphite: 'رمادي', charcoal: 'رمادي', red: 'أحمر', orange: 'برتقالي', yellow: 'أصفر', green: 'أخضر', lime: 'أخضر', olive: 'أخضر', mint: 'أخضر', blue: 'أزرق', navy: 'أزرق', cyan: 'أزرق', sky: 'أزرق', purple: 'بنفسجي', violet: 'بنفسجي', lavender: 'بنفسجي', pink: 'وردي', magenta: 'وردي', rose: 'وردي', gold: 'ذهبي', brown: 'بني', coffee: 'بني', bronze: 'بني', chocolate: 'بني' };
const STK_BYN = Object.fromEntries(STK_COLORS.map(c => [CN(c), c]));
const STK_ENN = { 'أبيض': 'White', 'أسود': 'Black', 'رمادي': 'Gray', 'أحمر': 'Red', 'أخضر': 'Green', 'برتقالي': 'Orange', 'أصفر': 'Yellow', 'أزرق': 'Blue', 'بنفسجي': 'Purple', 'وردي': 'Pink', 'ذهبي': 'Gold', 'بني': 'Brown' };   // اختصارات الإضافة السريعة بالاسم الإنجليزي كما تُسجَّل ألوان الفلمنت (كلها تُربط بلون الموقع عبر STK_EN)
function stkCanon(c, loose) {   // الاسم الرسمي في الموقع، أو '' لو غير معروف. loose = يقبل «اخضر ريميدي» (أول كلمة)
  const n = CN(c); if (STK_BYN[n]) return STK_BYN[n]; if (STK_ALIAS[n]) return STK_ALIAS[n];
  if (loose) { const w = n.split(' ')[0]; if (STK_BYN[w]) return STK_BYN[w]; if (STK_ALIAS[w]) return STK_ALIAS[w]; const hit = [...new Set(n.toLowerCase().split(/[^a-z]+/).map(x => STK_EN[x]).filter(Boolean))]; if (hit.length === 1) return hit[0]; }   // لونان (Blue Green) = جرد فقط، بدون ربط بالموقع return '';   // الإنجليزي كما في استكر الفلمنت: Matte Ice Blue 10100 ← أزرق
}
const stkRegName = (ar, d) => { const r = d.rows.find(x => /[A-Za-z]/.test(x.c) && (x.k || stkSiteKey(x.c)) === ar); return r ? r.c : (STK_ENN[ar] || ar); };   // اسم اللون كما هو مسجل عندك في أي نوع (Dark green, Blue Sky...) وإلا الاسم القياسي
const stkRC = r => stkCanon(r.c, true) || stkCanon(r.code, true);   // لون الموقع للصف: من الاسم، وإلا من رمز الاستكر (BROWN 10100)
/* نقطة اللون في الجرد (عرض فقط، لا تؤثر على ربط الموقع): ألوان مسمّاة، ثم تفتيح/تغميق حسب كلمات الاسم (Sky/Light/Ice ← أفتح، Dark/Navy/Deep ← أغمق)، حتى يتميّز أزرق عن أزرق */
const STK_DOT = { 'sky blue': '#5bb5ea', 'blue sky': '#5bb5ea', 'ice blue': '#a9d6f2', 'baby blue': '#a9d6f2', 'navy': '#1f3a7a', 'beige': '#d6c3a1', 'cream': '#f1e6c8', 'tan': '#c9a77c', 'khaki': '#b9ac7a', 'ivory': '#f2eedd', 'teal': '#1f8a8a', 'turquoise': '#2bb3b1', 'maroon': '#7a1f2b', 'burgundy': '#7a1f3a', 'soft pink': '#f08cb4', 'lavender': '#b79be0', 'mint': '#7fd6a8', 'lime': '#9bd13a', 'كاربون': '#4a3322', 'carbon': '#4a3322', 'فضي': '#c0c0c0', 'تركواز': '#2bb3b1', 'فيروزي': '#2bb3b1', 'عنابي': '#7a1f2b', 'كريمي': '#f1e6c8', 'زيتي': '#6b7a2a', 'نعناعي': '#7fd6a8', 'ليموني': '#9bd13a', 'لافندر': '#b79be0', 'كحلي': '#1f3a7a', 'سماوي': '#5bb5ea' };   // v230: أسماء عربية للألوان الجديدة   // v228: كاربون فايبر eSUN PLA-CF (بني شوكولاتة من صورة قطعة مطبوعة)
const stkMix = (h, t, a) => { const n = parseInt(h.slice(1), 16), f = c => Math.round(c + (t - c) * a); return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join(''); };
function stkHexR(r) {
  const f = STK_FIXC.find(s => s[0] === r.c); if (f) r = { c: f[2], code: r.code };   // v230: نقطة اللون الثابت من اسمه الإنجليزي (أزرق فاتح سماوي مو غامق)
  const nm = String(r.c || '').toLowerCase().trim(), keys = Object.keys(STK_DOT).sort((a, b) => b.length - a.length), k = keys.find(x => nm.includes(x));
  if (k) return STK_DOT[k];
  const base = STK_HEX[stkRC(r)] || stkHex(r.c); if (!base) return '';
  if (/\b(light|pale|sky|ice|baby|pastel|silk)\b|فاتح/.test(nm)) return stkMix(base, 255, 0.4);
  if (/\b(dark|deep|navy|midnight)\b|غامق|داكن/.test(nm)) return stkMix(base, 0, 0.35);
  return base;
}
const stkHex = c => STK_HEX[c] || STK_HEX_X[c] || STK_HEX[stkCanon(c, true)] || '';
const STK_START = '2026-11-26';   // أول موعد جرد: بعد أسبوعين من تاريخ الطلب (12 نوفمبر 2026)
const addDays = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const BUY_CATS = [['part', 'قطع غيار للطابعة'], ['fil', 'فلمنت'], ['medal', 'ميداليات'], ['bag', 'أكياس شفافة'], ['bulb', 'لمبات'], ['mag', 'مغناطيس'], ['hand', 'خيط يد 20 سم'], ['car', 'تعليقة سيارة 40 سم'], ['pack', 'أكياس تغليف'], ['other', 'أخرى']];
const BUY_ICON = { part: '🔧', fil: '🧵', medal: '🏅', bag: '🛍', bulb: '💡', mag: '🧲', hand: '🪢', car: '🚗', pack: '📦', other: '🧾' };
const ACC_SEED = BUY_CATS.filter(c => c[0] !== 'fil' && c[0] !== 'other');   // v134: أقسام مستلزمات الجرد = أصناف فواتير المشتريات (ما عدا الفلمنت وأخرى)
/* v229 (المالك 2027-01-02): أقسام الفلمنت ثلاثة ثابتة PLA و PETG و TPU، وكل قسم فيه نفس ألوان «الإضافة السريعة» الستة عشر ثابتة (ما تنحذف)،
   وتحتها خانة لون جديد يختار قسمه. الأنواع القديمة (PLA-BASIC و PLA- HS و PLA-Silke و PLA-Mate و PLA+ و PLA-CF) تندمج في PLA بجمع البكرات لنفس لون الموقع. */
const STK_FIX = ['PLA', 'PETG', 'TPU'], STK_FIX_SITE = { PLA: true, PETG: false, TPU: false };
/* v230 (المالك 2027-01-02): «ضع الأسماء العربية ولا تستخدم الإنجليزية»: [الاسم الظاهر بالعربي، مفتاح الموقع (ثابت لا يتغير)، الاسم الإنجليزي القديم للمطابقة والنقطة] */
const STK_FIXC = [['أحمر', 'أحمر', 'Fire engine red', 'أحمر ناري'], ['رمادي', 'رمادي', 'Gray'], ['أسود', 'أسود', 'Black'], ['أبيض', 'أبيض', 'White'], ['أزرق غامق', 'أزرق', 'Blue'], ['أخضر فاتح', 'أخضر', 'Green'], ['أصفر', 'أصفر', 'Yellow'], ['برتقالي', 'برتقالي', 'Orange'], ['أخضر غامق', 'x:dark green', 'Dark green'], ['ذهبي', 'ذهبي', 'Gold'], ['وردي', 'وردي', 'Pink'], ['بنفسجي', 'بنفسجي', 'Purple'], ['أزرق فاتح', 'x:blue sky', 'Blue Sky'], ['بيج', 'x:beige', 'Beige'], ['بني شوكولاتة (كاربون فايبر)', 'x:بني شوكولاتة (كاربون فايبر)', 'Chocolate Brown (Carbon Fiber)'], ['بني', 'بني', 'Brown']];
const stkFixByName = c => { const n = CN(c), e = stkNm(c).toLowerCase(); return STK_FIXC.find(s => CN(s[0]) === n || s[2].toLowerCase() === e || (s[3] && CN(s[3]) === n)) || null; };   // v231: «أحمر ناري» صار «أحمر» (الاسم القديم يُطابَق)
const stkArr = a => Array.isArray(a) ? a.filter(x => typeof x === 'string' && x).slice(0, 60) : [];   // بالاسم العربي أو الإنجليزي القديم
const stkFixOf = n => /tpu/i.test(n) ? 'TPU' : /petg/i.test(n) ? 'PETG' : 'PLA';   // أي نوع فلمنت قديم أو جديد ← أحد الأقسام الثلاثة
const stkSlot = (c, k) => { const kk = k || stkSiteKey(c); return stkFixByName(c) || STK_FIXC.find(s => s[1] === kk) || null; };   // اللون الثابت المقابل (بالاسم ثم بمفتاح الموقع)
const stkIsFixC = c => STK_FIXC.some(s => s[0] === c);
function stkFold(d) {   // يطبّق الأقسام الثابتة على البيانات (قبل تنظيف الصفوف، لأن مفتاح الموقع k الأصلي يُستعمل للمطابقة)
  const fil = d.types.filter(t => !t.acc), filN = new Set(fil.map(t => t.name)), site = {};
  fil.forEach(t => { const f = stkFixOf(t.name); site[f] = (site[f] || false) || t.site; });
  d.types = STK_FIX.map(n => ({ name: n, site: n in site ? site[n] : STK_FIX_SITE[n], acc: false, cat: '' })).concat(d.types.filter(t => t.acc));
  d.rows = (Array.isArray(d.rows) ? d.rows : []).map(r => { if (!r || !filN.has(String(r.t || ''))) return r; const s = stkSlot(r.c, typeof r.k === 'string' && r.k ? r.k : ''); return Object.assign({}, r, { t: stkFixOf(String(r.t)), c: s ? s[0] : r.c }); });
}
function stkFixFill(d) {   // كل قسم فيه الألوان الستة عشر دائمًا؛ الناقص يُضاف بعدد 0 و«نفد» (نفس حاله بالموقع: غير مسجّل = غير متوفر)
  const hid = new Set(stkArr(d.hid));   // v231: لون ثابت حذفته بـ× لا يرجع تلقائيًا (يرجع من الاقتراحات)
  STK_FIX.forEach(t => STK_FIXC.forEach(s => { if (!hid.has(t + '|' + s[0]) && !d.rows.some(r => r.t === t && r.c === s[0])) d.rows.push({ t: t, c: s[0], q: 0, buy: true, need: false, nq: 1, code: '' }); }));
}
function stkDefault() {
  const rows = STK_COLORS.map(c => ({ t: 'PLA', c: c, q: 1, buy: c === 'بنفسجي', need: c === 'بنفسجي' }));   // نفس حال الموقع اليوم: البنفسجي غير متوفر
  return { v: 1, types: [{ name: 'PLA', site: true }, { name: 'PETG', site: false }, { name: 'TPU', site: false }], rows: rows, next: STK_START, mailedFor: '', u: 0 };
}
let STK = null, STK_TYPE = '', STK_Q = [], STK_T = null, STK_BUSY = false, STK_OK = false;
/* ألوان الموقع التلقائية (المالك 11-27): كل لون مسجّل بنوع مربوط بالموقع يظهر بالموقع تلقائيًا بنفسه (Blue Sky غير Blue، Dark green غير Green)،
   وحين يُحذف من الجرد يبقى بالموقع بعلامة «غير متوفر». الألوان الأساسية الاثنا عشر باسمها الدقيق فقط (Blue = أزرق)، وغيرها لون مستقل.
   السجل append-only في stock.json: d.sb (أساسية رُئيت) و d.sc ([{k, ar, en, h}] مستقلة)، وكل صف يحمل k (مفتاحه). الـ worker يقرأها. */
const STK_BASE_EN = { white: 'أبيض', black: 'أسود', gray: 'رمادي', grey: 'رمادي', red: 'أحمر', orange: 'برتقالي', yellow: 'أصفر', green: 'أخضر', blue: 'أزرق', purple: 'بنفسجي', pink: 'وردي', gold: 'ذهبي', brown: 'بني' };
const stkNm = c => String(c || '').replace(/\s+/g, ' ').trim();
function stkSiteKey(c) {   // أساسي: اسمه العربي؛ مستقل: 'x:' + الاسم بحروف صغيرة
  const f = STK_FIXC.find(s => CN(s[0]) === CN(c) || (s[3] && CN(s[3]) === CN(c))); if (f) return f[1];   // v230: الاسم العربي للون الثابت يحتفظ بمفتاح الموقع القديم (أزرق فاتح = x:blue sky)
  const n = CN(c); if (STK_BYN[n]) return STK_BYN[n]; if (n === 'رصاصي') return 'رمادي'; if (n === 'اخضر فاتح') return 'أخضر';
  const e = STK_BASE_EN[stkNm(c).toLowerCase()]; if (e) return e; return 'x:' + stkNm(c).toLowerCase();
}
const STK_ARW = { base: { blue: 'أزرق', green: 'أخضر', red: 'أحمر', yellow: 'أصفر', orange: 'برتقالي', pink: 'وردي', purple: 'بنفسجي', brown: 'بني', gray: 'رمادي', grey: 'رمادي', gold: 'ذهبي', white: 'أبيض', black: 'أسود' }, mod: { sky: 'سماوي', ice: 'ثلجي', baby: 'بيبي', light: 'فاتح', pale: 'باهت', dark: 'غامق', deep: 'غامق', navy: 'كحلي', soft: 'ناعم', matte: 'مطفي', silk: 'حريري', mint: 'نعناعي', lime: 'ليموني', fire: 'ناري', engine: '' }, one: { beige: 'بيج', cream: 'كريمي', tan: 'رملي', khaki: 'خاكي', ivory: 'عاجي', teal: 'تيل', turquoise: 'فيروزي', maroon: 'عنابي', burgundy: 'خمري', lavender: 'لافندر', silver: 'فضي', transparent: 'شفاف', clear: 'شفاف', rose: 'وردي غامق' } };
function stkArName(en) { return colLbl(stkArRaw(en)); }
function stkArRaw(en) {   // «Blue Sky» ← «أزرق سماوي»؛ غير المعروف يبقى كما كُتب
  const w = stkNm(en).toLowerCase().split(/[^a-z]+/).filter(Boolean); if (!w.length) return stkNm(en);
  if (w.length === 1 && STK_ARW.one[w[0]]) return STK_ARW.one[w[0]];
  const b = w.find(x => STK_ARW.base[x]), mods = w.filter(x => x !== b && STK_ARW.mod[x] != null).map(x => STK_ARW.mod[x]).filter(Boolean);
  if (b && w.every(x => x === b || STK_ARW.mod[x] != null)) return [STK_ARW.base[b]].concat(mods).join(' ');
  if (w.every(x => STK_ARW.one[x])) return w.map(x => STK_ARW.one[x]).join(' ');
  return stkNm(en);
}
function stkSiteSync(d) {
  const linked = new Set(d.types.filter(t => t.site).map(t => t.name)), baseHex = {}; Object.keys(STK_HEX).forEach(k => { if (STK_HEX[k]) baseHex[STK_HEX[k].toLowerCase()] = k; });
  d.sb = Array.isArray(d.sb) ? d.sb.filter(x => typeof x === 'string').slice(0, 20) : [];
  // لا ألوان مكررة بالمظهر: لون مستقل بنفس لون أساسي (أو بنفس لون مستقل سبقه) يُدمج فيه بدل أن يظهر سواتش مطابقًا ثانيًا
  const sc = [], same = {};
  (Array.isArray(d.sc) ? d.sc : []).filter(x => x && x.k && x.ar && /^#[0-9a-f]{6}$/i.test(x.h)).slice(0, 40).forEach(x => {
    const h = x.h.toLowerCase(), t = baseHex[h] || (sc.find(y => y.h.toLowerCase() === h) || {}).k;
    if (t) same[x.k] = t; else sc.push({ k: String(x.k).slice(0, 40), ar: colLbl(String(x.ar)).slice(0, 30), en: String(x.en || x.ar).slice(0, 30), h: x.h });
  });
  d.sc = sc;
  d.rows.forEach(r => {
    r.k = stkSiteKey(r.c); if (!linked.has(r.t)) return;
    if (r.k.startsWith('x:')) {
      if (same[r.k]) r.k = same[r.k];
      else if (!d.sc.some(x => x.k === r.k)) {
        const h = ((typeof stkHexR === 'function' && stkHexR(r)) || '#8a8a8a').toLowerCase(), t = baseHex[h] || (d.sc.find(y => y.h.toLowerCase() === h) || {}).k;
        if (t) { same[r.k] = t; r.k = t; } else if (d.sc.length < 40) d.sc.push({ k: r.k, ar: stkArName(r.c), en: stkNm(r.c), h: h });
      }
    }
    if (!r.k.startsWith('x:') && !d.sb.includes(r.k)) d.sb.push(r.k);
  });
}
function stkNorm(d) {
  d = d && typeof d === 'object' ? d : stkDefault(); d.types = (Array.isArray(d.types) && d.types.length ? d.types : stkDefault().types).map(t => ({ name: String(t.name || '').slice(0, 20), site: !!t.site, acc: !!t.acc, cat: String(t.cat || '').slice(0, 10) })).filter(t => t.name);
  if (!d.accSeed) { d.accSeed = 1; ACC_SEED.forEach(c => { if (!d.types.some(t => t.name === c[1])) d.types.push({ name: c[1], site: false, acc: true, cat: c[0] }); }); }   // أقسام المستلزمات تُضاف مرة وحدة (حذفها بعدها يبقى)
  d.types.forEach(t => { const a = ACC_SEED.find(c => c[1] === t.name); if (a) { t.acc = true; t.cat = a[0]; t.site = false; } });
  stkFold(d);
  d.rows = (Array.isArray(d.rows) ? d.rows : []).map(r => ({ t: String(r.t || ''), c: String(r.c || '').slice(0, 30), q: Math.max(0, Math.min(999, Math.floor(+r.q || 0))), buy: !!r.buy, need: r.need == null ? !!r.buy : !!r.need, nq: Math.max(1, Math.min(999, Math.floor(+r.nq || 1))), code: String(r.code || '').slice(0, 30) })).filter(r => r.t && r.c);
  const seen = new Map(); d.rows = d.rows.reduce((a, r) => { const k = STK_BYN[CN(r.c)]; if (k) r.c = k; const id = r.t + '|' + r.c, o = seen.get(id); if (o) { o.q = Math.min(999, o.q + r.q); o.buy = o.buy && r.buy; o.need = o.need || r.need; o.nq = Math.max(o.nq, r.nq); o.code = o.code || r.code; } else { seen.set(id, r); a.push(r); } return a; }, []);   // اسود → أسود (ودمج المكرر)
  const filT = new Set(d.types.filter(t => !t.acc).map(t => t.name)); d.hid = stkArr(d.hid).filter(id => { const i = id.indexOf('|'); return filT.has(id.slice(0, i)) && !d.rows.some(r => r.t + '|' + r.c === id); });   // رجع اللون ← ينشال من قائمة المحذوف
  stkFixFill(d); stkSiteSync(d);
  const lkT = new Set(d.types.filter(t => t.site && !t.acc).map(t => t.name)); d.off = stkArr(d.off).filter(k => !d.rows.some(r => lkT.has(r.t) && r.k === k && !r.buy));   // v231: d.off = ألوان حذفتها بـ× فتختفي من الموقع (الـ worker يخفيها ما دام ما هي «متوفر» في أي نوع مربوط)
  d.next = /^\d{4}-\d{2}-\d{2}$/.test(d.next) ? d.next : STK_START; d.mailedFor = d.mailedFor || '';
  if (!(d.v >= 2)) { d.v = 2; d.types.slice(1).forEach(t => { const rs = d.rows.filter(r => r.t === t.name); if (rs.length === STK_COLORS.length && rs.every(r => r.q === 0 && !r.buy)) d.rows = d.rows.filter(r => r.t !== t.name); }); }   // تنظيف مرة وحدة: النوع الجديد كان يتعبّى بكل الألوان تلقائيًا بالغلط
  if (d.v < 3) d.v = 3;
  return d;
}
const stkRow = (d, t, c) => d.rows.find(r => r.t === t && r.c === c);
const stkTy = (d, name) => d.types.find(t => t.name === name) || null;
const stkIsAcc = name => { const t = STK && stkTy(STK, name); return !!(t && t.acc); };   // قسم مستلزمات (بالقطع) وليس فلمنت (بكرات)
function stkLoadLocal() { try { STK = stkNorm(JSON.parse(localStorage.getItem('rax3d_stock') || 'null')); } catch (e) { STK = stkNorm(null); } }
let STK_SV = null;
function stkSaveLocal() { clearTimeout(STK_SV); STK_SV = setTimeout(() => { try { localStorage.setItem('rax3d_stock', JSON.stringify(STK)); } catch (e) {} }, 400); }   // مفتاح مستقل وبعد توقف الضغط: ما نحمّل ونكتب قاعدة الفواتير كاملة مع كل ضغطة
async function stkSync(force) {
  if (STK_BUSY || STK_Q.length) return; const sy = getSync(); STK_BUSY = true;
  try {
    if (!sy) { STK_OK = false; return; }
    const r = await readJson(sy, 'stock.json', null);
    if (r.data) { const odd = (Array.isArray(r.data.rows) ? r.data.rows : []).some(x => x && STK_BYN[CN(x.c)] && STK_BYN[CN(x.c)] !== x.c); const sig = d0 => JSON.stringify([d0.sc, (d0.rows || []).map(x => x && x.k)]), s0 = sig(r.data); STK = stkNorm(r.data); if (odd || !r.data.sc || !r.data.sb || sig(STK) !== s0) setTimeout(() => stkEdit(() => {}), 300); }   // أسماء بلا همزة (اسود) ← تُكتب تلقائيًا بالاسم الرسمي (أسود)
    else { STK = stkNorm(STK); await updateJson(sy, 'stock.json', null, d => d ? undefined : STK, 'إنشاء جرد الفلمنت'); }
    STK_OK = true; stkSaveLocal();
  } catch (e) { STK_OK = false; }
  finally { STK_BUSY = false; }
  stkRender(); stkDueCheck();
}
function stkEdit(m, quick) {   // m(d) تُطبَّق فورًا على النسخة المحلية، وتُكتب للمستودع بعد 0.7 ثانية (تجمع الضغطات المتتالية في كتابة واحدة)
  if (!STK) stkLoadLocal(); m(STK); stkSaveLocal(); if (quick) stkRowUI(quick[0], quick[1]); else stkRender(); STK_Q.push(m); clearTimeout(STK_T); STK_T = setTimeout(stkFlush, 700); $('stkMsg').textContent = '';
  setTimeout(() => { try { slReconcile(); } catch (e) {} }, 0);   // الجرد ← قائمة الشراء فورًا (الضغطات السريعة لا تعيد رسم الجدول)
}
async function stkFlush() {
  const q = STK_Q.splice(0); if (!q.length) return; const sy = getSync();
  if (!sy) { $('stkMsg').textContent = 'محفوظ على هذا الجوال فقط: الربط المشترك غير مفعّل'; return; }
  try {
    const nd = await updateJson(sy, 'stock.json', null, d => { d = stkNorm(d || STK); q.forEach(m => m(d)); d.u = Date.now(); return d; }, 'تحديث جرد الفلمنت');
    STK = stkNorm(nd); STK_OK = true; stkSaveLocal(); $('stkMsg').style.color = 'var(--good)'; $('stkMsg').textContent = 'تم الحفظ ✔ والموقع يتحدث خلال دقيقة'; try { outColourToast(); } catch (e) {}
  } catch (e) { $('stkMsg').style.color = 'var(--bad)'; $('stkMsg').textContent = 'تعذّر الحفظ، جرّب مرة ثانية: ' + ((e && e.message) || e); STK_OK = false; setTimeout(() => stkSync(true), 1500); }
  stkRender();
}
function stkRowUI(t, c) {   // تحديث الصف المتغيّر فقط (أسرع بكثير من إعادة رسم الجدول كله)
  const r = stkRow(STK, t, c), el = [...document.querySelectorAll('#stkBody .stk-row')].find(x => x.dataset.c === c && x.dataset.t === t); if (!r || !el || STK_ONLY || STK_TYPE !== t) return stkRender();
  el.querySelector('.stk-q b').textContent = r.q; el.classList.toggle('zero', !r.q); const b = el.querySelector('.stk-b[data-buy]'); if (b) { b.className = 'stk-b ' + (r.buy ? 'buy' : 'ok'); b.textContent = r.buy ? '🔴 نفد' : '🟢 متوفر'; } const nb2 = el.querySelector('.stk-b[data-need]'); if (nb2) { nb2.className = 'stk-b ' + (r.need ? 'need' : 'off'); nb2.textContent = r.need ? '🛒 اشترِ' : 'لا'; } const nqi = el.querySelector('.stk-nq'); if (nqi) { nqi.classList.toggle('off', !r.need); if (document.activeElement !== nqi) nqi.value = r.nq; }
  const n = STK.rows.filter(x => x.need).length; $('stkDone').textContent = '✔ تم الجرد (التذكير القادم بعد شهر ونصف)' + (n ? ' · ' + n + ' بحاجة شراء' : '');
}
let STK_ONLY = false, STK_G = 'fil', STK_LAST = {};
function stkRender() {
  if (!STK) stkLoadLocal(); const d = STK;
  if (!d.types.some(t => t.name === STK_TYPE)) STK_TYPE = d.types[0].name;
  { const g = (stkTy(d, STK_TYPE) || {}).acc ? 'acc' : 'fil', nF = d.types.filter(t => !t.acc).length, nA = d.types.length - nF;
    $('stkGroups').innerHTML = `<button type="button" data-grp="fil" class="${g === 'fil' ? 'on' : ''}">🧵 الفلمنت (${nF})</button><button type="button" data-grp="acc" class="${g === 'acc' ? 'on' : ''}">🧰 المستلزمات (${nA})</button>`; STK_G = g; }
  if (STK_G === 'fil') $('stkTabs').innerHTML = d.types.filter(t => !t.acc).map(t => `<button type="button" data-ty="${esc(t.name)}" class="${t.name === STK_TYPE ? 'on' : ''}">${esc(t.name)}${t.site ? ' 🔗' : ''}</button>`).join('');
  else $('stkTabs').innerHTML = `<select id="stkPick" aria-label="${STK_G === 'acc' ? 'القسم' : 'نوع الفلمنت'}">` + d.types.filter(t => !!t.acc === (STK_G === 'acc')).map(t => `<option value="${esc(t.name)}"${t.name === STK_TYPE ? ' selected' : ''}>${t.acc ? (BUY_ICON[t.cat] || '🧾') + ' ' : ''}${esc(t.name)}${t.site ? ' 🔗' : ''}</option>`).join('') + '</select>';
  const ty = d.types.find(t => t.name === STK_TYPE), acc = !!ty.acc, fix = !acc && STK_FIX.includes(STK_TYPE), ord = c => { const i = STK_FIXC.findIndex(s => s[0] === c); return i < 0 ? 99 : i; }, rows = d.rows.filter(r => r.t === STK_TYPE).sort((a, b) => acc ? 0 : ord(a.c) - ord(b.c));
  $('stkNote').innerHTML = acc ? '🧰 <b>قسم مستلزمات</b> (بالقطع، للجرد فقط ولا يؤثر على الموقع). أي صنف عليه «🛒 اشترِ» أو نزل عدده إلى 0 يظهر تلقائيًا في «قائمة الشراء» بتبويب المشتريات.' : ty.site ? '🔗 <b>مربوط بالموقع</b>: اللون الذي عليه «🔴 نفد» يظهر للعميل بخط أحمر «غير متوفر»، وإذا رجع «🟢 متوفر» يرجع متوفرًا. خانة «للشراء؟» تذكير شراء لك فقط ولا تؤثر على الموقع. <button type="button" class="linkbtn" data-site="0">إلغاء الربط</button>'
    : 'هذا النوع غير مربوط بالموقع (للجرد فقط). <button type="button" class="linkbtn" data-site="1">ربطه بالموقع</button>';
  if (!fix) $('stkNote').innerHTML += ' · <button type="button" class="linkbtn" data-deltype="1" style="color:var(--bad)">🗑 حذف هذا ' + (acc ? 'القسم' : 'النوع') + '</button>';
  if (ty.site && !acc) {   // لون «نفد» هنا لكنه يظهر متوفرًا بالموقع لأن نوعًا آخر مربوطًا فيه نفس اللون «متوفر»
    const lk = new Set(d.types.filter(t => t.site && !t.acc && t.name !== STK_TYPE).map(t => t.name)), clash = [];
    rows.forEach(r => { if (!r.buy) return; const o = d.rows.filter(x => lk.has(x.t) && (x.k || stkSiteKey(x.c)) === (r.k || stkSiteKey(r.c)) && !x.buy); if (o.length) clash.push(r.c + ' (متوفر في ' + [...new Set(o.map(x => x.t))].join('، ') + ')'); });
    if (clash.length) $('stkNote').innerHTML += '<div style="margin-top:8px;padding:8px 10px;border:1px solid var(--bad);border-radius:10px;color:var(--bad);font-size:13px;line-height:1.7">⚠️ ألوان «نفد» هنا لكنها تظهر <b>متوفرة بالموقع</b> لأن نوعًا آخر مربوطًا فيه نفس اللون «🟢 متوفر»: <b>' + clash.map(esc).join('، ') + '</b>. الموقع يعتبر اللون متوفرًا ما دام أي نوع مربوط فيه متوفرًا. غيّر «متوفر بالموقع؟» هناك إلى «نفد»، أو «إلغاء الربط» عن ذلك النوع.</div>';
  }
  $('stkBody').innerHTML = (acc ? '<div class="stk-row hd acc"><span>الصنف</span><span>العدد (قطع)</span><span>للشراء؟</span><span>الكمية</span><span></span></div>' : '<div class="stk-row hd"><span>اللون</span><span>العدد (بكرات)</span><span>متوفر بالموقع؟</span><span>للشراء؟</span><span>الكمية</span><span></span></div>') + (rows.length ? rows.map(r => acc
    ? `<div class="stk-row acc" data-c="${esc(r.c)}" data-t="${esc(r.t)}"><span class="stk-c"><span>${esc(r.c)}</span></span>
      <span class="stk-q"><button type="button" data-q="-1" aria-label="إنقاص">−</button><b>${r.q}</b><button type="button" data-q="1" aria-label="زيادة">+</button></span>
      <button type="button" class="stk-b ${r.need ? 'need' : 'off'}" data-need="1">${r.need ? '🛒 اشترِ' : 'لا'}</button>
      <input class="stk-nq${r.need ? '' : ' off'}" type="number" inputmode="numeric" min="1" max="999" step="1" data-nq="1" value="${r.nq}" aria-label="الكمية المطلوب شراؤها">
      <button type="button" class="stk-x" data-del="1" aria-label="حذف الصنف">×</button></div>`
    : `<div class="stk-row${r.q ? '' : ' zero'}" data-c="${esc(r.c)}" data-t="${esc(r.t)}"><span class="stk-c"><i style="${stkHexR(r) ? 'background:' + stkHexR(r) : ''}"></i><span>${esc(r.c)}</span></span>
      <span class="stk-q"><button type="button" data-q="-1" aria-label="إنقاص">−</button><b>${r.q}</b><button type="button" data-q="1" aria-label="زيادة">+</button></span>
      <button type="button" class="stk-b ${r.buy ? 'buy' : 'ok'}" data-buy="1">${r.buy ? '🔴 نفد' : '🟢 متوفر'}</button>
      <button type="button" class="stk-b ${r.need ? 'need' : 'off'}" data-need="1">${r.need ? '🛒 اشترِ' : 'لا'}</button>
      <input class="stk-nq${r.need ? '' : ' off'}" type="number" inputmode="numeric" min="1" max="999" step="1" data-nq="1" value="${r.nq}" aria-label="الكمية المطلوب شراؤها">
      <button type="button" class="stk-x" data-del="1" aria-label="حذف اللون">×</button></div>`).join('') : '<p class="hint">' + (acc ? 'لا أصناف في هذا القسم، أضف من الأسفل.' : 'لا ألوان في هذا النوع، أضف من الأسفل.') + '</p>');
  const have = new Set(rows.map(r => r.k || stkSiteKey(r.c))), miss = SHOP_COLORS.filter(c => c[1] && !have.has(c[0])), linked = new Set(d.rows.filter(r => (d.types.find(t => t.name === r.t) || {}).site).map(stkRC));
  const gone = SHOP_COLORS.filter(c => c[1] && !linked.has(c[0])).map(c => c[0]);
  // الألوان الجديدة (المستقلة) المسجّلة في أي نوع أو في سجل الموقع وليست في هذا النوع: تظهر اختصارات هنا لتسهيل إضافتها بين الأنواع
  const xtra = [], xk = new Set(have);
  if (!acc) {
    d.rows.forEach(r2 => { if (r2.t === STK_TYPE || stkIsAcc(r2.t)) return; const k = r2.k || stkSiteKey(r2.c); if (!k.startsWith('x:') || xk.has(k)) return; xk.add(k); xtra.push({ n: r2.c, ar: stkArName(r2.c), h: stkHexR(r2) || '#8a8a8a', k: k }); });
    (d.sc || []).forEach(x => { if (xk.has(x.k)) return; xk.add(x.k); xtra.push({ n: x.en, ar: x.ar, h: x.h, k: x.k }); });
  }
  const fmiss = fix ? STK_FIXC.filter(s => !rows.some(r => r.c === s[0])) : [];   // v231: الثابت المحذوف بـ× يبقى اقتراحًا
  const hcus = fix ? stkArr(d.hid).filter(id => id.startsWith(STK_TYPE + '|')).map(id => id.slice(STK_TYPE.length + 1)).filter(c => !stkIsFixC(c) && !rows.some(r => r.c === c)) : [];   // لون جديد حذفته من هذا القسم: يبقى اقتراحًا
  if (fix) { STK_FIXC.forEach(s => xk.add(s[1])); hcus.forEach(c => xk.add(stkSiteKey(c))); xtra.forEach((x, i) => { if (x.k && xk.has(x.k)) xtra[i] = null; }); }
  const fq = fix ? (fmiss.length || hcus.length || xtra.some(Boolean) ? '<p class="hint" style="margin:0 0 4px">اقتراحات: اضغط لون لإرجاعه إلى ' + esc(STK_TYPE) + ':</p><div class="cchips">' + fmiss.map(s => `<button type="button" class="cchip" data-qc="${esc(s[0])}"><i style="background:${stkHexR({ c: s[0] }) || '#8a8a8a'}"></i>${esc(s[0])}</button>`).join('') + hcus.map(c => `<button type="button" class="cchip" data-qc="${esc(c)}"><i style="background:${stkHexR({ c: c }) || '#8a8a8a'}"></i>${esc(c)}</button>`).join('') + xtra.filter(Boolean).map(x => `<button type="button" class="cchip" data-qc="${esc(x.n)}"><i style="background:${x.h}"></i>${esc(x.ar)}</button>`).join('') + '</div>' : '') : '';
  $('stkQuick').innerHTML = fix ? fq : acc ? (rows.some(r => r.c === STK_TYPE) ? '' : '<p class="hint" style="margin:0 0 4px">إضافة سريعة:</p><div class="cchips"><button type="button" class="cchip" data-qc="' + esc(STK_TYPE) + '">＋ ' + esc(STK_TYPE) + '</button></div>') : (gone.length ? '<p class="hint" style="margin:0 0 6px;color:var(--bad)">⚠️ ألوان بالموقع غير مسجلة في أي نوع مربوط (تظهر متوفرة للعميل): <b>' + gone.join('، ') + '</b></p>' : '') + (miss.length || xtra.length ? '<p class="hint" style="margin:0 0 4px">اضغط لون لإضافته إلى ' + esc(STK_TYPE) + ':</p><div class="cchips">' + miss.map(c => { const nm = stkRegName(c[0], d); return `<button type="button" class="cchip" data-qc="${esc(nm)}" title="${c[0]}"><i style="background:${c[1]}"></i>${esc(nm)}</button>`; }).join('') + xtra.map(x => `<button type="button" class="cchip" data-qc="${esc(x.n)}" title="${esc(x.ar)} (لون جديد من نوع آخر)"><i style="background:${x.h}"></i>${esc(x.n)}</button>`).join('') + '</div>' : '');
  const tsel = $('stkTySel'); if (document.activeElement !== tsel) tsel.innerHTML = d.types.filter(t => !!t.acc === acc).map(t => `<option${t.name === STK_TYPE ? ' selected' : ''}>${esc(t.name)}</option>`).join('');
  $('stkAddHd').textContent = acc ? '➕ صنف جديد في قسم:' : '➕ لون جديد: اختر قسمه ثم اكتب اسم اللون'; $('stkAccRow').hidden = !acc; $('stkAccRow').style.display = acc ? 'flex' : 'none';
  $('stkSync').textContent = getSync() ? (STK_OK ? '🔄 مرتبط ومتزامن مع الجهاز الثاني والموقع' : '⚠️ تعذّر الاتصال، المعروض آخر نسخة محفوظة') : '📴 الربط المشترك غير مفعّل: الجرد على هذا الجوال فقط ولا يؤثر على الموقع';
  stkFormUI();
  const n = d.rows.filter(r => r.need).length; $('stkDone').textContent = '✔ تم الجرد (التذكير القادم بعد شهر ونصف)' + (n ? ' · ' + n + ' بحاجة شراء' : '');
  setTimeout(() => { try { slReconcile(); } catch (e) {} }, 0);
}
function stkFormUI() {   // نموذج الإضافة: «اسم اللون + رقم» للفلمنت، «اسم الصنف» للمستلزمات
  const acc = stkIsAcc($('stkTySel').value || STK_TYPE);
  $('stkColTxt').placeholder = acc ? 'اسم الصنف' : 'اسم اللون الجديد (مثل فضي)'; $('stkColTxt').removeAttribute('list'); $('stkCodeTxt').hidden = true;   // v230: «رقم اللون» مخفي (طلب المالك)، والأرقام المحفوظة تبقى بالبيانات $('stkTySel').setAttribute('aria-label', acc ? 'القسم' : 'قسم اللون');
}
$('stkTySel').addEventListener('change', stkFormUI);
function stkDueCheck() {
  const d = STK; if (!d) return; const due = todayStr() >= d.next;
  $('stkDue').hidden = !due; $('stockDot').hidden = !due;
  if (due) { $('stkDue').innerHTML = '🧾 <b>موعد الجرد الدوري</b> (كل شهر ونصف): راجع الكميات وحدّث «طلب شراء»، ثم اضغط «تم الجرد».'; const k = 'rax3d_stk_toast'; try { if (localStorage.getItem(k) !== todayStr()) { localStorage.setItem(k, todayStr()); toast('🧾 موعد جرد الفلمنت'); } } catch (e) {} }
  // الإيميل: مرة وحدة لكل موعد (الـWorker يرسله تلقائيًا لو فعّلت المهمة المجدولة، وهذا احتياط لو ما فُعّلت)
  if (due && DATA && DATA.role === 'admin' && getSync() && d.mailedFor !== d.next && STK_OK) {
    const due0 = d.next, list = d.rows.filter(r => r.need).map(r => r.t + ' ' + r.c).join('، ') || 'لا شيء';
    stkEdit(x => { x.mailedFor = due0; });
    notify('🧾 موعد جرد الفلمنت — RAX3D', { 'المطلوب': 'راجع الجرد في التطبيق ثم اضغط «تم الجرد»', 'بحاجة شراء': list });
  }
}
$('stkGroups').addEventListener('click', e => { const b = e.target.closest('[data-grp]'); if (!b || b.dataset.grp === STK_G) return; STK_LAST[STK_G] = STK_TYPE; const want = b.dataset.grp === 'acc', t = (STK.types.find(x => x.name === STK_LAST[b.dataset.grp] && !!x.acc === want) || STK.types.find(x => !!x.acc === want)); if (t) { STK_TYPE = t.name; stkRender(); } });
$('stkTabs').addEventListener('change', e => { const x = e.target.closest('#stkPick'); if (x) { STK_TYPE = x.value; STK_ONLY = false; stkRender(); } });
$('stkTabs').addEventListener('click', e => { const b = e.target.closest('[data-ty]'); if (b) { STK_TYPE = b.dataset.ty; STK_ONLY = false; stkRender(); } });
$('stkNote').addEventListener('click', e => {
  const dt = e.target.closest('[data-deltype]');
  if (dt) { const t = STK_TYPE; if (STK.types.length < 2) { $('stkMsg').style.color = 'var(--bad)'; $('stkMsg').textContent = 'لازم يبقى نوع واحد على الأقل'; return; } if (!confirm('حذف ' + (stkIsAcc(t) ? 'قسم المستلزمات' : 'نوع الفلمنت') + ' «' + t + '» بكل ما فيه؟')) return; stkEdit(d => { d.types = d.types.filter(x => x.name !== t); d.rows = d.rows.filter(r => r.t !== t); }); return; }
  const b = e.target.closest('[data-site]'); if (!b) return; const t = STK_TYPE, v = b.dataset.site === '1'; stkEdit(d => { const x = d.types.find(y => y.name === t); if (x) x.site = v; }); });
$('stkBody').addEventListener('click', e => {
  const cd = e.target.closest('[data-code]'); if (cd) { const rw = cd.closest('.stk-row'), t0 = (rw && rw.dataset.t) || STK_TYPE, c0 = rw && rw.dataset.c, r0 = c0 && stkRow(STK, t0, c0); if (r0) { const v = prompt('رقم اللون كما في الاستكر (مثل: 10100)', r0.code || ''); if (v !== null) stkEdit(d => { const r = stkRow(d, t0, c0); if (r) r.code = v.trim().slice(0, 30); }); } return; }
  const b = e.target.closest('button'); if (!b) return; const row = b.closest('.stk-row'); if (!row || !row.dataset.c) return; const t = row.dataset.t || STK_TYPE, c = row.dataset.c, cur = stkRow(STK, t, c); if (!cur) return;
  if (b.dataset.q) { const nq = Math.max(0, Math.min(999, cur.q + (+b.dataset.q))), was = cur.q; if (nq === 0 && was > 0) stkAlert(); stkEdit(d => { const r = stkRow(d, t, c); if (!r) return; r.q = nq; if (nq === 0) { r.buy = true; r.need = true; } else if (was === 0) { r.buy = false; r.need = false; } }, [t, c]); }   // وصل للصفر ← غير متوفر بالموقع + للشراء، وأول ما يوصل مخزون يرجعان
  else if (b.dataset.need) { const nn = !cur.need; if (nn) stkAlert(); stkEdit(d => { const r = stkRow(d, t, c); if (r) r.need = nn; }, [t, c]); }
  else if (b.dataset.buy) { const nb = !cur.buy; stkEdit(d => { const r = stkRow(d, t, c); if (r) r.buy = nb; }, [t, c]); }
  else if (b.dataset.del) {   // v231: × لكل لون (الثابت أيضًا): يختفي من الجدول ومن الموقع مباشرة، ويبقى في الاقتراحات تحت الجدول لإرجاعه بضغطة
    const fil = !stkIsAcc(t), key = cur.k || stkSiteKey(c), lk = new Set(STK.types.filter(x => x.site && !x.acc).map(x => x.name)), oth = [...new Set(STK.rows.filter(r => r !== cur && lk.has(r.t) && !r.buy && (r.k || stkSiteKey(r.c)) === key).map(r => r.t))];
    const msg = !fil ? 'حذف ' + c + ' من ' + t + '؟' : 'حذف «' + c + '» من ' + t + '؟\n' + (oth.length ? 'يبقى ظاهرًا بالموقع لأنه «متوفر» في ' + oth.join(' و ') + '، و' : lk.has(t) ? 'يختفي من الموقع مباشرة، و' : '') + 'يبقى في الاقتراحات تحت الجدول لإرجاعه بضغطة.';
    if (!confirm(msg)) return;
    stkEdit(d => { d.rows = d.rows.filter(r => !(r.t === t && r.c === c)); if (!fil) return; d.hid = stkArr(d.hid); if (!d.hid.includes(t + '|' + c)) d.hid.push(t + '|' + c); d.off = stkArr(d.off); if (!d.off.includes(key)) d.off.push(key); });
  }
});
$('stkBody').addEventListener('change', e => {
  const i = e.target.closest('[data-nq]'); if (!i) return; const row = i.closest('.stk-row'), t = row.dataset.t, c = row.dataset.c, v = Math.max(1, Math.min(999, Math.floor(+i.value || 1))); i.value = v;
  stkEdit(d => { const r = stkRow(d, t, c); if (r) r.nq = v; }, [t, c]);
});
$('stkQuick').addEventListener('click', e => { const b = e.target.closest('[data-qc]'); if (!b) return; const t = STK_TYPE, c = b.dataset.qc; stkEdit(d => { if (!stkRow(d, t, c)) d.rows.push({ t: t, c: c, q: 1, buy: false, need: false }); }); });
$('stkAddColor').onclick = () => {
  const t = $('stkTySel').value || STK_TYPE; const isA = stkIsAcc(t); let c = $('stkColTxt').value.trim().slice(0, 30); if (!isA) c = stkCanon(c) || c; const code = ($('stkCodeTxt').value || '').trim().slice(0, 30); if (!c) { $('stkColTxt').focus(); return; }
  if (!isA && STK_FIX.includes(t)) { const s = stkSlot(c); if (s && !stkRow(STK, t, s[0])) { $('stkColTxt').value = ''; STK_TYPE = t; stkEdit(d => { if (!stkRow(d, t, s[0])) d.rows.push({ t: t, c: s[0], q: 1, buy: false, need: false }); }); return; } if (s) { $('stkMsg').style.color = 'var(--bad)'; $('stkMsg').textContent = '«' + s[0] + '» من الألوان الثابتة وموجود في ' + t + '، غيّر عدده من الجدول'; STK_TYPE = t; stkRender(); return; } }
  if (stkRow(STK, t, c)) { $('stkMsg').style.color = 'var(--bad)'; $('stkMsg').textContent = (isA ? 'هذا الصنف موجود في ' : 'هذا اللون موجود في ') + t; return; }
  $('stkColTxt').value = ''; $('stkCodeTxt').value = ''; STK_TYPE = t; stkEdit(d => { if (!stkRow(d, t, c)) d.rows.push({ t: t, c: c, q: 1, buy: false, need: false, code: code }); });
};
$('stkAddType').onclick = () => {
  const n = $('stkTypeTxt').value.trim().slice(0, 20); if (!n) return; if (STK.types.some(t => t.name.toLowerCase() === n.toLowerCase())) { $('stkMsg').style.color = 'var(--bad)'; $('stkMsg').textContent = 'النوع موجود'; return; }
  $('stkTypeTxt').value = ''; STK_TYPE = n; stkEdit(d => { if (!d.types.some(t => t.name === n)) d.types.push({ name: n, site: false }); });   // النوع الجديد فاضي: تضيف ألوانه بنفسك
};
$('stkAddAcc').onclick = () => {
  const n = $('stkAccTxt').value.trim().slice(0, 20); if (!n) return; if (STK.types.some(t => t.name.toLowerCase() === n.toLowerCase())) { $('stkMsg').style.color = 'var(--bad)'; $('stkMsg').textContent = 'القسم موجود'; return; }
  $('stkAccTxt').value = ''; STK_TYPE = n; stkEdit(d => { if (!d.types.some(t => t.name === n)) d.types.push({ name: n, site: false, acc: true, cat: 'other' }); });
};
$('stkDone').onclick = () => { const nx = addDays(todayStr(), 45); /* v232: كل شهر ونصف بطلب المالك */ stkEdit(d => { d.next = nx; }); $('stkDue').hidden = true; $('stockDot').hidden = true; toast('✔ تم الجرد — التذكير القادم ' + nx); };
document.querySelector('nav button[data-tab="stock"]').addEventListener('click', () => stkSync(true));
setInterval(() => { if (document.hidden || !DATA) return; if ($('stock').classList.contains('on')) stkSync(); }, 45000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && DATA) stkSync(); });

/* ---------- طلب خاص: رابط دفع لطلب واحد (يكتبه التطبيق في مستودع البيانات، ويقرأه الموقع عبر الـworker) ---------- */
const CU_KEY = 'rax3d_custom', CU_SITE = 'https://rax3d.com/?c=';
const cuLoad = () => { try { return JSON.parse(localStorage.getItem(CU_KEY) || '[]'); } catch (e) { return []; } };
const cuSave = l => { try { localStorage.setItem(CU_KEY, JSON.stringify(l.slice(0, 40))); } catch (e) {} };
const cuMsg = (t, bad) => { const m = $('cuMsg'); m.textContent = t; m.style.color = bad ? '#c0392b' : ''; };
const cuId = () => { const a = new Uint8Array(16); crypto.getRandomValues(a); const c = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...a].map(x => c[x % c.length]).join(''); };
let cuImgData = '';
function cuShrink(file) {
  return new Promise((ok, no) => {
    const fr = new FileReader(); fr.onerror = () => no(); fr.onload = () => {
      const im = new Image(); im.onerror = () => no(); im.onload = () => {
        let w = im.width, h = im.height; const k = Math.min(1, 900 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
        const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
        let q = 0.78, d = c.toDataURL('image/jpeg', q); while (d.length > 260000 && q > 0.35) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
        ok(d);
      }; im.src = fr.result;
    }; fr.readAsDataURL(file);
  });
}
$('cuImg').onchange = async e => {
  const f = e.target.files[0]; cuImgData = ''; $('cuImgN').textContent = '';
  if (!f) return;
  try { cuImgData = await cuShrink(f); $('cuImgN').textContent = '✔ ' + Math.round(cuImgData.length / 1024) + ' ك.ب'; } catch (er) { cuMsg('تعذّر قراءة الصورة', true); }
};
const cuStat = (s, man) => s === 'paid' ? (man ? '✅ مدفوع (تأكيد يدوي)' : '✅ مدفوع') : s === 'cod' ? '🚚 دفع عند الاستلام' : s === 'gone' ? '🗑 ملغي' : '⏳ بانتظار العميل';
function cuRender() {
  const l = cuLoad();
  $('cuList').innerHTML = l.length ? l.map(r => `<div class="hint" style="border:1px solid var(--ghost-b,#7a7466);border-radius:12px;padding:10px;margin-bottom:8px;line-height:1.8"><b>${esc(r.name || 'بدون اسم')}</b>${r.phone ? ' <span dir="ltr">' + esc(r.phone) + '</span>' : ''} · ${r.price} ريال${r.rem ? ' · 🤝 ريمدي' : ''} · ${cuStat(r.status, r.manual)}${r.num ? ' · ORD-' + r.num : ''}<br>${esc(String(r.desc || '').slice(0, 80))}<br><button class="ghost" style="margin:6px 4px 0 0;width:auto;padding:8px 12px" data-cu="cp" data-id="${r.id}">نسخ الرابط</button>${r.status === 'open' || !r.status ? `<button class="ghost" style="margin:6px 4px 0 0;width:auto;padding:8px 12px" data-cu="paid" data-id="${r.id}">✅ تم الدفع</button><button class="ghost" style="margin:6px 4px 0 0;width:auto;padding:8px 12px" data-cu="del" data-id="${r.id}">إلغاء الرابط</button>` : ''}<button class="ghost" style="margin:6px 0 0;width:auto;padding:8px 12px;color:var(--bad)" data-cu="rm" data-id="${r.id}">🗑 حذف</button></div>`).join('') : '<p class="hint">لا توجد طلبات خاصة بعد.</p>';
}
const cuShare = r => `طلبك الخاص من RAX3D\n${r.desc}\nالمبلغ: ${r.price} ريال\nللدفع افتح الرابط:\n${CU_SITE}${r.id}`;
$('cuPhone').oninput = () => { const l = normPhone($('cuPhone').value).length >= 10 ? loyalty($('cuPhone').value) : null; $('cuPts').textContent = l ? (l.balance ? '⭐ رصيد العميل: ' + l.balance + ' نقطة' : '⭐ عميل جديد، تبدأ نقاطه بعد هذا الطلب') : ''; };
$('cuMake').onclick = async () => {
  const sync = getSync(); if (!sync) { cuMsg('اربط التطبيق بالمزامنة أولاً', true); return; }
  const desc = $('cuDesc').value.trim(), price = Math.round(+$('cuPrice').value), name = $('cuClient').value.trim(), phone = normPhone($('cuPhone').value);
  if (name.length < 2) { cuMsg('اكتب اسم العميل', true); return; }
  if (!/^05\d{8}$/.test(phone)) { cuMsg('اكتب جوال العميل بصيغة 05xxxxxxxx', true); return; }
  if (desc.length < 5) { cuMsg('اكتب وصف الطلب', true); return; }
  if (!(price >= 1 && price <= 50000)) { cuMsg('اكتب السعر النهائي بالريال', true); return; }
  const id = cuId(), rec = { id, name, phone, desc, price, img: cuImgData, ...($('cuRem').checked ? { rem: 1 } : {}), status: 'open', at: new Date().toISOString() };
  $('cuMake').disabled = true; cuMsg('جاري إنشاء الرابط…');
  try {
    await ghPut(sync, 'custom/' + id + '.json', rec, 'طلب خاص جديد ' + id.slice(0, 5));
    const l = cuLoad(); l.unshift({ id, name, phone, desc, price, ...(rec.rem ? { rem: 1 } : {}), status: 'open', at: rec.at }); cuSave(l);
    const url = CU_SITE + id; cuMsg('تم إنشاء الرابط ✔');
    $('cuOut').hidden = false; $('cuOut').innerHTML = `<div class="hint" style="word-break:break-all;direction:ltr;text-align:left;border:1px solid var(--ghost-b,#7a7466);border-radius:12px;padding:10px">${esc(url)}</div><div class="tools"><button class="ghost" id="cuCp1">📋 انسخ رابط + تفاصيل</button><button class="ghost" id="cuWa">واتساب</button></div>`;
    $('cuCp1').onclick = () => navigator.clipboard.writeText(cuShare(rec)).then(() => toast('تم النسخ ✔'), () => toast('تعذّر النسخ'));
    $('cuWa').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(cuShare(rec)), '_blank');
    $('cuDesc').value = ''; $('cuPrice').value = ''; $('cuClient').value = ''; $('cuPhone').value = ''; $('cuPts').textContent = ''; $('cuImg').value = ''; $('cuRem').checked = false; cuImgData = ''; $('cuImgN').textContent = '';
    cuRender();
  } catch (e) { cuMsg('تعذّر إنشاء الرابط: ' + (e.message || e), true); }
  $('cuMake').disabled = false;
};
$('cuRefresh').onclick = async () => {
  const sync = getSync(); if (!sync) { cuMsg('اربط التطبيق بالمزامنة أولاً', true); return; }
  cuMsg('جاري التحديث…'); const l = cuLoad();
  try {
    for (const r of l.slice(0, 20)) { if (r.status && r.status !== 'open') continue; const f = await ghFile(sync, 'custom/' + r.id + '.json'); if (!f) r.status = 'gone'; else { r.status = f.data.status || 'open'; r.num = f.data.num || r.num; } }
    cuSave(l); cuRender(); cuMsg('تم التحديث ✔');
  } catch (e) { cuMsg('تعذّر التحديث: ' + (e.message || e), true); }
};
$('cuList').onclick = async e => {
  const b = e.target.closest('[data-cu]'); if (!b) return; const l = cuLoad(), r = l.find(x => x.id === b.dataset.id); if (!r) return;
  if (b.dataset.cu === 'cp') { navigator.clipboard.writeText(cuShare(r)).then(() => toast('تم النسخ ✔'), () => toast('تعذّر النسخ')); return; }
  if (b.dataset.cu === 'paid') { b.disabled = true; try { await cuMarkPaid(r); } finally { b.disabled = false; } return; }
  if (b.dataset.cu === 'rm') { await cuRemove(r); return; }
  if (b.dataset.cu !== 'del') return;
  if (!confirm('إلغاء هذا الرابط؟ العميل ما راح يقدر يدفع به.')) return;
  const sync = getSync(); if (!sync) return;
  try { const f = await ghFile(sync, 'custom/' + r.id + '.json'); if (f && f.data.status && f.data.status !== 'open') { cuMsg('الرابط انستخدم قبل شوي: حدّث الحالة', true); return; } await ghDel(sync, 'custom/' + r.id + '.json', 'إلغاء طلب خاص ' + r.id.slice(0, 5)); r.status = 'gone'; cuSave(l); cuRender(); cuMsg('تم إلغاء الرابط ✔'); } catch (er) { cuMsg('تعذّر الإلغاء: ' + (er.message || er), true); }
};
cuRender();

const NAV = $('mainNav');
$('navT').onclick = () => NAV.classList.toggle('open');
document.addEventListener('click', e => { if (!NAV.contains(e.target)) NAV.classList.remove('open'); });
document.querySelectorAll('.mgSw [data-go]').forEach(b => b.onclick = () => document.querySelector('nav button[data-tab="' + b.dataset.go + '"]').click());
const navDot = () => { $('navDot').hidden = $('stockDot').hidden; };
new MutationObserver(navDot).observe($('stockDot'), { attributes: true, attributeFilter: ['hidden'] }); navDot();
document.querySelectorAll('nav button[data-tab]').forEach(b => b.onclick = () => {
  $('navTx').textContent = b.dataset.lbl || b.firstChild.textContent; NAV.classList.remove('open');
  document.querySelectorAll('nav button[data-tab]').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === b.dataset.tab));
  $('bar').classList.toggle('hide', b.dataset.tab !== 'new');
  window.scrollTo(0, 0);
});


/* ---------- v129: فواتير مشتريات داخلية (قطع غيار، فلمنت، أكياس...) — تظهر كعمود ينافس الربح في الإحصائيات ---------- */
// purchases.json في المستودع الخاص: { v, rows:[{id, date, cat, desc, price}], u }
const BUY_KEY = 'rax3d_buys';
let BUYS = null, BUY_BUSY = false, BUY_OK = false;
function buyNorm(d) {
  const rows = (d && Array.isArray(d.rows) ? d.rows : []).map(r => ({ id: String(r.id || '').slice(0, 24), date: /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : todayStr(), cat: String(r.cat || 'other').slice(0, 10), desc: String(r.desc || '').slice(0, 120), price: Math.max(0, Math.round((+r.price || 0) * 100) / 100), no: String(r.no || '').slice(0, 14), ship: Math.max(0, Math.round((+r.ship || 0) * 100) / 100) || undefined, tax: Math.max(0, Math.round((+r.tax || 0) * 100) / 100) || undefined, disc: Math.max(0, Math.round((+r.disc || 0) * 100) / 100) || undefined, rcv: r.rcv === 0 ? 0 : r.rcv === 1 ? 1 : undefined, mk: Array.isArray(r.mk) && r.mk.length ? r.mk.slice(0, 60).map(x => String(x).slice(0, 60)) : undefined, pb: Array.isArray(r.pb) && r.pb.length ? r.pb.slice(0, 60).map(x => String(x).slice(0, 60)) : undefined, lk: Array.isArray(r.lk) && r.lk.length ? r.lk.slice(0, 20).map(x => String(x).slice(0, 20)) : undefined, lines: Array.isArray(r.lines) ? r.lines.slice(0, 60).map(l => ({ n: String(l.n || '').slice(0, 80), q: Math.max(1, Math.round(+l.q || 1)), p: Math.max(0, Math.round((+l.p || 0) * 100) / 100), c: String(l.c || 'other').slice(0, 10), s: l.s ? String(l.s).slice(0, 60) : undefined })) : undefined })).filter(r => r.id && r.price > 0);
  return { v: 1, rows: rows.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0), u: (d && d.u) || 0 };
}
function buyLoad() { if (BUYS) return BUYS; try { BUYS = buyNorm(JSON.parse(localStorage.getItem(BUY_KEY) || 'null')); } catch (e) { BUYS = buyNorm(null); } return BUYS; }
function buySaveLocal() { try { localStorage.setItem(BUY_KEY, JSON.stringify(BUYS)); } catch (e) {} }
const buyRows = () => buyLoad().rows;
const buysOn = day => buyRows().reduce((a, r) => a + (r.date === day ? r.price : 0), 0);
const buysIn = f => buyRows().reduce((a, r) => a + (f(r) ? r.price : 0), 0);
async function buySync() {
  if (BUY_BUSY) return; const sy = getSync(); buyLoad(); BUY_BUSY = true;
  try {
    if (!sy) { BUY_OK = false; return; }
    const r = await readJson(sy, 'purchases.json', null);
    if (r.data) BUYS = buyNorm(r.data); else if (BUYS.rows.length) await updateJson(sy, 'purchases.json', null, d => d ? undefined : BUYS, 'إنشاء مشتريات داخلية');
    BUY_OK = true; buySaveLocal();
  } catch (e) { BUY_OK = false; }
  finally { BUY_BUSY = false; }
  buyRender(); try { if ($('stats').classList.contains('on')) renderStats(); } catch (e) {}
}
async function buyApply(op, msg) {   // op(d) تُطبَّق محليًا فورًا ثم تُكتب للمستودع المشترك
  buyLoad(); op(BUYS); BUYS = buyNorm(BUYS); buySaveLocal(); buyRender(); try { renderStats(); } catch (e) {}
  const sy = getSync(), m = $('buyMsg'); if (!sy) { m.style.color = ''; m.textContent = 'محفوظ على هذا الجوال فقط: الربط المشترك غير مفعّل'; return; }
  try {
    const nd = await updateJson(sy, 'purchases.json', null, d => { d = buyNorm(d || BUYS); op(d); d = buyNorm(d); d.u = Date.now(); return d; }, msg);
    BUYS = buyNorm(nd); BUY_OK = true; buySaveLocal(); m.style.color = 'var(--good)'; m.textContent = 'تم الحفظ ✔'; buyRender(); try { renderStats(); } catch (e) {}
  } catch (e) { BUY_OK = false; m.style.color = 'var(--bad)'; m.textContent = 'تعذّر الحفظ في المستودع (محفوظ على الجوال): ' + ((e && e.message) || e); }
}
const buyNextNo = () => 'PUR-' + (buyRows().reduce((m, r) => Math.max(m, parseInt(String(r.no || '').replace(/\D/g, ''), 10) || 0), 0) + 1);
/* فاتورة مشتريات داخلية (PDF): نسخة للمالك ومدخل البيانات، ليست للعملاء. صفحة A4 لكل 22 بندًا */
function buyPdf(row) {
  const fontReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('700 30px "IBM Plex Sans Arabic"'), document.fonts.load('400 24px "IBM Plex Sans Arabic"')]).catch(() => {}) : Promise.resolve();
  return Promise.all([getLogo(), fontReady]).then(([logo]) => {
    const W = 1240, H = 1754, M = 80, R = W - M, rh = 54, PER = 15, F = '"IBM Plex Sans Arabic","Geeza Pro",Tahoma,Arial,sans-serif';
    const GOLD = '#B8902A', GOLDL = '#E0B64A', CREAM = '#FBF5E6', LINE = '#D9D2C0', INK = '#1a1a1a', money = v => fmt(v) + ' ر.س';
    const lines = row.lines && row.lines.length ? row.lines : [{ n: row.desc, q: 1, p: row.price, c: row.cat }], pages = Math.max(1, Math.ceil(lines.length / PER)), jp = [];
    const label = c => (BUY_CATS.find(x => x[0] === c) || [, 'أخرى'])[1];
    for (let pg = 0; pg < pages; pg++) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
      const txt = (t, x, y, o = {}) => { c.font = (o.w || 400) + ' ' + (o.s || 24) + 'px ' + F; c.fillStyle = o.c || INK; c.textAlign = o.a || 'right'; c.direction = o.ltr ? 'ltr' : 'rtl'; c.textBaseline = 'middle'; let q = String(t); if (o.max) while (q.length > 1 && c.measureText(q).width > o.max) q = q.slice(0, -2) + '…'; c.fillText(q, x, y); };
      const box = (x, y, w, h, fill) => { if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); } c.strokeStyle = LINE; c.lineWidth = 1.5; c.strokeRect(x, y, w, h); };
      if (logo) { const lh = 130, lw = lh * logo.width / logo.height; c.drawImage(logo, (W - lw) / 2, 60, lw, lh); } else txt('RAX3D', W / 2, 120, { s: 80, w: 700, c: GOLD, a: 'center', ltr: true });
      c.fillStyle = GOLD; c.fillRect(M, 215, W - 2 * M, 5);
      txt('فاتورة مشتريات داخلية', W / 2, 268, { s: 42, w: 700, c: GOLD, a: 'center' });
      c.fillStyle = '#FFF6DC'; c.fillRect(M, 305, W - 2 * M, 50); c.strokeStyle = GOLD; c.lineWidth = 2; c.strokeRect(M, 305, W - 2 * M, 50);
      txt('نسخة داخلية للمالك ومدخل البيانات فقط — ليست للعملاء', W / 2, 330, { a: 'center', s: 24, w: 700, c: GOLD });
      let y = 385; const lab = 190;
      box(R - lab, y, lab, rh, '#F1ECE0'); txt('رقم الفاتورة', R - 14, y + rh / 2, { w: 700 });
      box(W / 2, y, R - lab - W / 2, rh); txt(row.no || '—', R - lab - 14, y + rh / 2, { w: 700, s: 26, c: GOLD, ltr: true });
      box(W / 2 - lab, y, lab, rh, '#F1ECE0'); txt('التاريخ', W / 2 - 14, y + rh / 2, { w: 700 });
      box(M, y, W / 2 - lab - M, rh); txt(row.date, M + (W / 2 - lab - M) / 2, y + rh / 2, { a: 'center', ltr: true, s: 26 });
      y += rh + 40;
      const cols = [80, 470, 230, 130, 170], heads = ['#', 'الصنف', 'الفئة', 'الكمية', 'المبلغ'], xs = []; let x = R; cols.forEach(w => { xs.push([x - w, w]); x -= w; });
      c.fillStyle = '#111'; c.fillRect(M, y, W - 2 * M, rh); heads.forEach((h, k) => txt(h, xs[k][0] + xs[k][1] / 2, y + rh / 2, { a: 'center', c: GOLDL, w: 700 })); y += rh;
      lines.slice(pg * PER, pg * PER + PER).forEach((l, k) => {
        const fill = k % 2 ? CREAM : '#fff'; xs.forEach(([cx, cw]) => box(cx, y, cw, rh, fill));
        txt(pg * PER + k + 1, xs[0][0] + xs[0][1] / 2, y + rh / 2, { a: 'center', c: '#888', ltr: true });
        txt(l.n, xs[1][0] + xs[1][1] - 12, y + rh / 2, { max: xs[1][1] - 24 }); txt(label(l.c), xs[2][0] + xs[2][1] - 12, y + rh / 2, { max: xs[2][1] - 24, s: 22, c: '#555' });
        txt(l.q, xs[3][0] + xs[3][1] / 2, y + rh / 2, { a: 'center', ltr: true }); txt(money(l.p), xs[4][0] + xs[4][1] / 2, y + rh / 2, { a: 'center' }); y += rh;
      });
      if (pg === pages - 1) {
        y += 36; const tw = 520, tl = 240;
        box(M + tw - tl, y, tl, rh, '#F1ECE0'); txt('عدد الأصناف', M + tw - tl / 2, y + rh / 2, { a: 'center', w: 700 }); box(M, y, tw - tl, rh); txt(lines.length, M + (tw - tl) / 2, y + rh / 2, { a: 'center', ltr: true }); y += rh;
        if (row.disc > 0) { box(M + tw - tl, y, tl, rh, '#F1ECE0'); txt('الخصم', M + tw - tl / 2, y + rh / 2, { a: 'center', w: 700 }); box(M, y, tw - tl, rh); txt('−' + money(row.disc), M + (tw - tl) / 2, y + rh / 2, { a: 'center' }); y += rh; }
        if (row.ship > 0) { box(M + tw - tl, y, tl, rh, '#F1ECE0'); txt('الشحن', M + tw - tl / 2, y + rh / 2, { a: 'center', w: 700 }); box(M, y, tw - tl, rh); txt(money(row.ship), M + (tw - tl) / 2, y + rh / 2, { a: 'center' }); y += rh; }
        if (row.tax > 0) { box(M + tw - tl, y, tl, rh, '#F1ECE0'); txt('الضريبة', M + tw - tl / 2, y + rh / 2, { a: 'center', w: 700 }); box(M, y, tw - tl, rh); txt(money(row.tax), M + (tw - tl) / 2, y + rh / 2, { a: 'center' }); y += rh; }
        box(M + tw - tl, y, tl, rh + 6, '#111'); txt('إجمالي المشتريات', M + tw - tl / 2, y + (rh + 6) / 2, { a: 'center', w: 700, c: GOLDL }); box(M, y, tw - tl, rh + 6, '#111'); txt(money(row.price), M + (tw - tl) / 2, y + (rh + 6) / 2, { a: 'center', w: 700, s: 30, c: GOLDL });
      }
      c.fillStyle = GOLD; c.fillRect(M, H - 110, W - 2 * M, 5);
      txt('RAX3D — سجل المشتريات الداخلي — وثيقة العمل الحر \u2066' + FL_NO + '\u2069', W / 2, H - 75, { a: 'center', s: 24, w: 700, c: GOLD });
      txt('صفحة ' + (pg + 1) + ' من ' + pages, W / 2, H - 40, { a: 'center', s: 20, c: '#777' });
      const url = cv.toDataURL('image/jpeg', 0.9), bin = atob(url.split(',')[1]), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      jp.push({ bytes, w: cv.width, h: cv.height, url });
    }
    return { blob: imagesToPdf(jp, 595.28, 841.89), preview: jp[0].url };
  });
}
function buyShowPdf(row) {
  openFileSheet('فاتورة مشتريات ' + (row.no || ''), 'نسخة داخلية: ' + fmt(row.price) + ' ريال'); fileCaption = '';
  buyPdf(row).then(o => fileReady(o.blob, 'RAX3D-Purchase-' + (row.no || 'PUR') + '-' + row.date + '.pdf', o.preview)).catch(e => { $('fileMsg').textContent = 'تعذّر تجهيز الـ PDF: ' + ((e && e.message) || e); $('fileGo').textContent = 'غير متاح'; });
}
/* استلام الشحنة: يضيف كميات الفاتورة للجرد (والموقع) كل لون في مكانه؛ غير المسجّل يُسجَّل بعدده. إلغاء النشر يرجّعها. */
function stkFixRef(m) { if (stkIsAcc(m.t) || ACC_SEED.some(a => a[1] === m.t)) return m; const s = stkSlot(m.c); return { t: stkFixOf(m.t), c: s ? s[0] : m.c }; }   // فاتورة قديمة «PLA- HS — Yellow» ← PLA / Yellow
function buyMap(l) {
  if (!STK) stkLoadLocal();
  if (l.s) { const m = slSrc(l.s); return m.t && m.c ? stkFixRef(m) : null; }
  const m = /^فلمنت (.+?) — (.+)$/.exec(l.n); if (l.c === 'fil' && m) return stkFixRef({ t: m[1], c: m[2] });
  const lab = (BUY_CATS.find(x => x[0] === l.c) || [])[1]; return lab && l.c !== 'other' && l.c !== 'fil' && stkTy(STK, lab) ? { t: lab, c: l.n } : null;
}
function buyReceive(r, recv) {   // recv=true: نشر (الجرد + الموقع) · false: إلغاء النشر (يرجّع كل شيء كما كان فعلًا)
  const all = (r.lines || []).map(l => ({ l: l, m: buyMap(l), n: Math.max(1, +l.q || 1) })), ls = all.filter(x => x.m);
  if (!all.length || (recv && !ls.length)) { toast('لا أصناف في هذه الفاتورة تُربط بالجرد'); return; }
  if (!STK) stkLoadLocal();
  const pv = ls.map(x => { const w = stkRow(STK, x.m.t, x.m.c), cur = w ? w.q : 0; return '• ' + x.m.c + ': ' + cur + ' ← ' + (recv ? Math.min(999, cur + x.n) : Math.max(0, cur - x.n)); }).join('\n');   // معاينة التغيير في عدد الجرد قبل التأكيد
  if (!confirm((recv ? 'نشر ' + (r.no || 'الفاتورة') + ': تُضاف كمياتها للجرد وتصير متوفرة بالموقع (وتُربط أنواعها بالموقع)، والألوان غير المسجّلة تُسجَّل بعددها.' : 'إلغاء نشر ' + (r.no || 'الفاتورة') + ': تُنقَص كمياتها من الجرد، وتُحذف الألوان التي أنشأها النشر، ويرجع «نفد» و«🛒 اشترِ» لما كان.') + '\n\nالعدد في الجرد (قبل ← بعد):\n' + pv + '\n\nمتابعة؟')) return;
  if (!STK) stkLoadLocal(); const made = [], was = [], linked = [], notSite = [], gone = [], back = all.filter(x => !x.m).map(x => x.l);
  const mk0 = (r.mk || []).slice(), pb0 = (r.pb || []).slice(), lk0 = (r.lk || []).slice(), leg0 = r.rcv === undefined;   // لقطة ثابتة: التعديل يُطبَّق مرة محليًا ومرة على نسخة المستودع بعد لحظات، وصف الفاتورة يتغير بينهما
  stkEdit(d => {
    ls.forEach(x => {
      const t = x.m.t, c = x.m.c, k = t + '|' + c; let w = stkRow(d, t, c);
      if (recv) {
        if (!w) { if (!stkTy(d, t)) d.types.push({ name: t, site: false, acc: false, cat: '' }); w = { t: t, c: c, q: 0, buy: false, need: false, nq: 1, code: '' }; d.rows.push(w); made.push(k); }
        else if (w.buy) was.push(k);
        w.q = Math.min(999, w.q + x.n); w.buy = false; w.need = false; w.nq = 1;
        const ty = stkTy(d, t); if (ty && !ty.acc) { if (!ty.site && !linked.includes(t)) { ty.site = true; linked.push(t); } if (!stkCanon(c, true) && !stkCanon(w.code, true)) notSite.push(c); }   // نشر بالموقع: النوع يُربط، واللون خارج ألوان الموقع ينبَّه عنه
      } else if (w) {
        w.q = Math.max(0, w.q - x.n);
        if (w.q === 0 && (mk0.includes(k) || (leg0 && !pb0.includes(k) && !w.code && !w.need))) { d.rows = d.rows.filter(y => y !== w); gone.push(c); back.push(x.l); return; }   // لون أنشأه النشر (أو لم يكن مسجّلًا قبله): يُحذف من الجرد ويرجع للقائمة صنفًا مطلوبًا
        if (pb0.includes(k) || w.q === 0) w.buy = true;   // رجع «نفد»
        w.need = true; w.nq = Math.min(999, x.n);   // كل ما كان في الفاتورة كان مطلوب شراؤه: رجعت علامة «🛒 اشترِ» بكمية الطلب
      }
    });
    if (!recv) lk0.forEach(n => { const ty = stkTy(d, n); if (ty) ty.site = false; });
  });
  if (recv && r.no) slApply(d => { d.items = d.items.filter(y => y.inv !== r.no); }, 'قائمة الشراء: نُشرت ' + r.no, true);
  buyApply(d => { const y = d.rows.find(z => z.id === r.id); if (y) { y.rcv = recv ? 1 : 0; y.mk = recv && made.length ? made : undefined; y.pb = recv && was.length ? was : undefined; y.lk = recv && linked.length ? linked : undefined; } }, (recv ? 'نشر ' : 'إلغاء نشر ') + (r.no || ''));
  if (!recv) {   // الأصناف المطلوبة ترجع لقائمة الشراء: ما حُذف من الجرد أو لا يرتبط به يُعاد صنفًا في القائمة، وما بقي في الجرد يعيده الربط التلقائي
    slApply(d => {   // كل سطر الفاتورة يرجع في القائمة مشطوبًا بسعره وكميته (لأن له فاتورة)، موسومًا برقمها، فلا يُحسب مرة ثانية ولا يُسجَّل بفاتورة جديدة
      all.forEach((x, i) => { const l = x.l; if (d.items.some(y => y.inv === r.no && y.name === l.n)) return; d.items = d.items.filter(y => y.done || !((x.m && y.src === x.m.t + '|' + x.m.c) || y.name === l.n));
        d.items.push({ id: Date.now().toString(36) + i + Math.random().toString(36).slice(2, 5), name: l.n, qty: String(Math.max(1, +l.q || 1)), ts: Date.now() + i, done: 1, price: Math.max(0, +l.p || 0), cat: l.c || 'other', src: x.m ? x.m.t + '|' + x.m.c : '', auto: x.m ? 1 : 0, inv: r.no || 'PUR' }); });
    }, 'قائمة الشراء: رجوع أصناف إلغاء النشر (مشطوبة بفاتورتها)', true);
    setTimeout(() => { try { slReconcile(); } catch (e) {} }, 900);
  }
  toast(recv ? '✔ نُشرت في الجرد والموقع (' + ls.length + ' صنف' + (made.length ? '، ' + made.length + ' لون جديد' : '') + ')' + (notSite.length ? ' · تنبيه: ' + [...new Set(notSite)].join('، ') + ' ليس من ألوان الموقع' : '') : '↩️ أُلغي النشر: رجع الجرد والموقع كما كانا' + (gone.length ? ' (حُذف ' + gone.length + ')' : ''));
}
/* تعديل الشحن والضريبة والخصم على فاتورة مشتريات مسجّلة: نافذة بحقول أرقام (لوحة أرقام، عربي أو إنجليزي، يُسجَّل بالإنجليزي) */
function buyExtraSheet(r) {
  let el = document.getElementById('buyXSheet');
  if (!el) { el = document.createElement('div'); el.className = 'sheet'; el.id = 'buyXSheet'; document.body.appendChild(el); el.addEventListener('click', e => { if (e.target === el) el.classList.remove('on'); }); }
  const lns = r.lines || [];
  const fld = (id, lab, v) => `<label for="${id}">${lab}</label><input id="${id}" type="text" data-num="1" inputmode="decimal" autocomplete="off" placeholder="0" value="${v > 0 ? v : ''}">`;
  el.innerHTML = `<div class="box"><h2>🚚 الشحن والضريبة والخصم</h2><p class="hint" style="margin:0 0 8px">${esc(r.no || r.desc || '')} — الإجمالي = الأصل + الشحن + الضريبة − الخصم</p>${fld('bxShip', 'تكلفة الشحن (ريال)', r.ship)}${fld('bxTax', 'ضريبة القيمة المضافة (ريال)', r.tax)}${fld('bxDisc', 'الخصم / الكوبون (ريال)', r.disc)}${lns.length ? `<label style="margin-top:10px">الكميات (المبلغ لكل سطر يبقى كما هو)</label>` + lns.map((l, i) => `<div class="slr" style="border-bottom:0;padding:4px 0"><span class="sln" style="font-size:14px">${esc(l.n)}</span><input class="slq" type="text" data-num="1" inputmode="numeric" data-bq="${i}" value="${l.q}" aria-label="كمية ${esc(l.n)}"></div>`).join('') + (r.rcv === 0 ? '<p class="hint" style="margin:0 0 6px">لم تُنشر الفاتورة بعد: الجرد لا يتغير.</p>' : `<label style="display:flex;gap:8px;align-items:center;margin:6px 0;font-size:13px"><input type="checkbox" id="bxStk" checked style="width:20px;height:20px;margin:0"> عدّل عدد الجرد بفرق الكمية (للأصناف الموجودة في الجرد)</label>`) : ''}<div class="hint" id="bxTot" style="margin:10px 0;font-size:15px"></div><button type="button" class="save" id="bxGo">حفظ</button><button type="button" class="ghost" id="bxX">إلغاء</button></div>`;
  const num = v => Math.max(0, Math.round((parseFloat(String(v).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776).replace(/[٫،,]/g, '.').replace(/[^\d.]/g, '')) || 0) * 100) / 100);
  const base = r.price - (r.ship || 0) - (r.tax || 0) + (r.disc || 0), val = () => [num($('bxShip').value), num($('bxTax').value), num($('bxDisc').value)];
  const upd = () => { const [a, b, c] = val(); $('bxTot').innerHTML = 'الإجمالي الجديد: <b style="font-size:20px;direction:ltr;display:inline-block">' + fmt(Math.max(0, base + a + b - c)) + '</b> ريال'; };
  el.addEventListener('input', upd); upd();
  $('bxX').onclick = () => el.classList.remove('on');
  $('bxGo').onclick = () => {
    const [sh, tx, dc] = val(), np = Math.round((base + sh + tx - dc) * 100) / 100; if (!(np > 0)) { toast('الإجمالي لازم يكون أكبر من صفر'); return; }
    const nq = lns.map((l, i) => { const q = el.querySelector('[data-bq="' + i + '"]'); return q ? Math.max(1, Math.round(num(q.value) || 1)) : l.q; }), adj = [];
    if (lns.length && r.rcv !== 0 && $('bxStk') && $('bxStk').checked) lns.forEach((l, i) => { const df = nq[i] - l.q; if (!df) return; let t = '', c = '', m = /^فلمنت (.+?) — (.+)$/.exec(l.n);
      if (m) { const f = stkFixRef({ t: m[1], c: m[2] }); t = f.t; c = f.c; } else { t = (BUY_CATS.find(x => x[0] === l.c) || [])[1] || ''; c = l.n; }
      if (!STK) stkLoadLocal(); if (t && stkRow(STK, t, c)) adj.push({ t, c, df }); });
    buyApply(d => { const x = d.rows.find(y => y.id === r.id); if (x) { x.ship = sh || undefined; x.tax = tx || undefined; x.disc = dc || undefined; x.price = np; if (x.lines) x.lines.forEach((l, i) => { if (nq[i]) l.q = nq[i]; }); } }, 'مشتريات: تعديل ' + (r.no || ''));
    if (adj.length) stkEdit(d => { adj.forEach(a => { const w = stkRow(d, a.t, a.c); if (w) w.q = Math.max(0, Math.min(999, w.q + a.df)); }); });
    el.classList.remove('on'); toast('✔ ' + (r.no || 'الفاتورة') + ': الإجمالي ' + fmt(np) + ' ريال' + (adj.length ? ' · عُدّل الجرد (' + adj.length + ')' : ''));
  };
  el.classList.add('on');
}
function buyColors() {   // الألوان المتفق عليها = ألوان الجرد (الفلمنت فقط)
  try { if (!STK) stkLoadLocal(); } catch (e) {}
  const set = []; (STK && STK.rows || []).forEach(r => { if (r.c && !stkIsAcc(r.t) && !set.includes(r.c)) set.push(r.c); }); return set;
}
const CATF = {};   // آخر صنف لكل نموذج (buy / sl)
function catDescFill(p) {   // نفس منطق «الصنف ← الوصف» لنموذج الفواتير ونموذج قائمة الشراء
  const cat = $(p + 'Cat').value, lab = (BUY_CATS.find(c => c[0] === cat) || [])[1] || '';
  $(p + 'Fil').hidden = $(p + 'FCT').hidden = $(p + 'FTT').hidden = true; $(p + 'Fil').style.display = 'none';
  if (cat === 'fil') {
    $(p + 'Fil').hidden = false; $(p + 'Fil').style.display = 'flex';
    const oth = $(p + 'FC').value === '__o', ot = $(p + 'FT').value === '__o'; $(p + 'FCT').hidden = !oth; $(p + 'FTT').hidden = !ot;
    const col = oth ? $(p + 'FCT').value.trim() : $(p + 'FC').value;
    $(p + 'Desc').value = 'فلمنت ' + (ot ? $(p + 'FTT').value.trim() : ($(p + 'FT').value || '')) + (col ? ' — ' + col : '');
  } else if (cat === 'other') { if (CATF[p] === 'fil' || BUY_CATS.some(c => c[1] === $(p + 'Desc').value)) $(p + 'Desc').value = ''; }
  else $(p + 'Desc').value = lab;
  CATF[p] = cat;
}
function catFillFil(p) {   // أنواع وألوان الفلمنت من الجرد
  let ts = []; try { if (!STK) stkLoadLocal(); ts = (STK.types || []).filter(x => !x.acc).map(x => x.name); } catch (e) {}
  if (!ts.length) ts = ['PLA', 'PETG'];
  const ft = $(p + 'FT').value, fc = $(p + 'FC').value;
  $(p + 'FT').innerHTML = ts.map(x => `<option>${esc(x)}</option>`).join('') + '<option value="__o">أخرى</option>';
  $(p + 'FC').innerHTML = buyColors().map(x => `<option>${esc(x)}</option>`).join('') + '<option value="__o">أخرى</option>';
  if (ts.includes(ft) || ft === '__o') $(p + 'FT').value = ft; if (fc) $(p + 'FC').value = fc;
}
function catWire(p, onChange) {
  $(p + 'Cat').innerHTML = BUY_CATS.map(c => `<option value="${c[0]}">${esc(c[1])}</option>`).join('');
  catFillFil(p);
  $(p + 'Cat').addEventListener('change', () => { catFillFil(p); catDescFill(p); onChange && onChange(); if ($(p + 'Cat').value === 'other') $(p + 'Desc').focus(); });
  [p + 'FT', p + 'FC'].forEach(id => $(id).addEventListener('change', () => catDescFill(p))); $(p + 'FCT').addEventListener('input', () => catDescFill(p)); $(p + 'FTT').addEventListener('input', () => catDescFill(p));
  catDescFill(p); onChange && onChange();
}
const buyDescFill = () => catDescFill('buy');
function buyRender() {
  try { renderBuyBox(); } catch (e) {}
  if (!$('buyList')) return; const rows = buyRows(), t = todayStr(), ym = t.slice(0, 7);
  const mo = buysIn(r => r.date.startsWith(ym)), all = buysIn(() => true), sy = getSync();
  $('buySync').textContent = sy ? (BUY_OK ? '🔗 مربوطة بالمستودع المشترك' : '⏳ جارٍ الاتصال بالمستودع…') : 'محفوظة على هذا الجوال فقط';
  const cl = BUY_ICON;
  $('buyList').innerHTML = `<div class="period"><h3>إجمالي المشتريات</h3><div class="kv"><div>هذا الشهر<b>${fmt(mo)}</b></div><div>الكل<b>${fmt(all)}</b></div><div>عدد الفواتير<b>${rows.length}</b></div></div></div>` +
    (rows.length ? '<div class="period"><h3>آخر المشتريات</h3>' + rows.slice(0, 60).map(r => `<div style="display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line);font-size:14px"><span style="flex:1;line-height:1.6">${cl[r.cat] || '🧾'} ${esc(r.desc || '—')}<br>${buyCanConvert(r) ? `<button type="button" class="ghost" data-bcv="${esc(r.id)}" style="margin:4px 0;width:auto;padding:6px 10px;font-size:13px">🚀 نشر (أضفها للجرد والموقع)</button><br><small style="color:var(--gold-t)">⏳ لم تُنشر: لم تدخل الجرد ولا الموقع بعد</small><br>` : r.lines && r.lines.length && r.rcv === 0 ? `<button type="button" class="ghost" data-brc="${esc(r.id)}" style="margin:4px 0;width:auto;padding:6px 10px;font-size:13px">🚀 نشر (أضفها للجرد والموقع)</button><br><small style="color:var(--gold-t)">⏳ لم تُنشر: لم تدخل الجرد ولا الموقع بعد</small><br>` : r.lines && r.lines.length ? `<button type="button" class="ghost" data-bru="${esc(r.id)}" style="margin:4px 0;width:auto;padding:6px 10px;font-size:13px">↩️ إلغاء النشر (يرجّع الجرد والموقع كما كانا)</button><br><small style="color:var(--good)">✅ منشورة في الجرد والموقع</small><br>` : ''}<small style="color:var(--mute)">${esc(r.date)}${r.no ? ' · ' + esc(r.no) : ''}${r.ship || r.tax || r.disc ? ' · شحن ' + fmt(r.ship || 0) + ' + ضريبة ' + fmt(r.tax || 0) + (r.disc ? ' − خصم ' + fmt(r.disc) : '') : ''}</small></span><b style="direction:ltr">${fmt(r.price)}</b><button type="button" class="ghost" data-be="${esc(r.id)}" style="margin:0;width:auto;padding:6px 10px" aria-label="تعديل الشحن والضريبة">🚚</button>${r.lines && r.lines.length ? `<button type="button" class="ghost" data-bp="${esc(r.id)}" style="margin:0;width:auto;padding:6px 10px" aria-label="PDF">📄</button>` : ''}<button type="button" class="ghost" data-bd="${esc(r.id)}" style="margin:0;width:auto;padding:6px 10px" aria-label="حذف">✕</button></div>`).join('') + '</div>' : '<p class="hint">لا توجد مشتريات بعد.</p>');
}
/* v209: فاتورة «حفظ فاتورة المشتريات» المفردة لصنف من أصناف الجرد تصير فاتورة بسطر واحد (مثل فواتير قائمة الشراء):
   تأخذ الكمية من سطر قائمة الشراء المطابق إن وُجد، ويُحذف ذلك السطر وتُلغى «🛒 اشترِ»، ولا تدخل الجرد إلا بزر «نشر» */
function buyLinkSingle(r) {
  if (!STK) { try { stkLoadLocal(); } catch (e) {} }
  const cat = r.cat, desc = r.desc; let src = '';
  if (cat === 'fil') { const m = /^فلمنت (.+?) — (.+)$/.exec(desc), f = m && stkFixRef({ t: m[1], c: m[2] }); if (f && STK && stkRow(STK, f.t, f.c)) src = f.t + '|' + f.c; else if (!m) return null; }
  else { const lab = (BUY_CATS.find(c => c[0] === cat) || [])[1]; if (!lab || !STK || !stkTy(STK, lab)) return null; if (stkRow(STK, lab, desc)) src = lab + '|' + desc; }
  const it = slLoad().items.find(x => !x.inv && ((src && x.src === src) || x.name === desc)), q = it ? slQtyN(it) : 1;
  return { lines: [{ n: desc, q: q, p: r.price, c: cat, s: src || (it && it.src) || undefined }], sl: it ? it.id : '', src: src || (it && it.src) || '', q: q };
}
function buySlClear(lk) {   // سطر قائمة الشراء المطابق اشتُري: يُحذف، و«🛒 اشترِ» في الجرد تُلغى (الكمية تُضاف عند «نشر» فقط)
  if (lk.sl) slApply(d => { d.items = d.items.filter(y => y.id !== lk.sl); }, 'قائمة الشراء: اشتُري بفاتورة مفردة', true);
  if (lk.src) slStockApply([{ src: lk.src, n: lk.q }], false);
}
const buyCanConvert = r => !(r.lines && r.lines.length) && r.rcv === undefined && r.cat !== 'other' && !!buyLinkSingle(r);   // فاتورة مفردة قديمة (قبل v209) لصنف من الجرد
function buyConvertSingle(r) {   // تحويلها مرة واحدة ثم النشر العادي (معاينة العدد قبل ← بعد، وإلغاء النشر يرجّعه)؛ rcv يمنع إضافتها مرتين
  const lk = buyLinkSingle(r); if (!lk) { toast('هذا الصنف غير موجود في الجرد'); return; }
  const no = r.no || buyNextNo();
  buyApply(d => { const x = d.rows.find(y => y.id === r.id); if (x && !(x.lines && x.lines.length) && x.rcv === undefined) Object.assign(x, { no: x.no || no, rcv: 0, lines: lk.lines }); }, 'مشتريات: ربط ' + no + ' بالجرد').then(() => buySlClear(lk));
  const nr = buyRows().find(y => y.id === r.id); if (nr && nr.rcv === 0) buyReceive(nr, true);
}
function buyInit() {
  $('buyDate').value = todayStr();
  catWire('buy');
  $('buyAdd').onclick = () => {
    const desc = $('buyDesc').value.trim(), price = Math.round((+$('buyPrice').value || 0) * 100) / 100, date = $('buyDate').value || todayStr(), m = $('buyMsg');
    m.style.color = 'var(--bad)';
    if (!desc) { m.textContent = 'اكتب وصف القطعة أو اختر الصنف'; return; }
    if (!(price > 0)) { m.textContent = 'اكتب السعر'; return; }
    const cat = $('buyCat').value, row = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date: date, cat: cat, desc: desc, price: price };
    const lk = cat !== 'other' ? buyLinkSingle(row) : null;   // v209: صنف من أصناف الجرد → فاتورة بسطر وزر «نشر» مثل فواتير قائمة الشراء
    if (lk) Object.assign(row, { no: buyNextNo(), rcv: 0, lines: lk.lines });
    m.textContent = ''; $('buyPrice').value = ''; if (cat === 'other') $('buyDesc').value = '';
    buyApply(d => { if (!d.rows.some(x => x.id === row.id)) d.rows.unshift(row); }, 'مشتريات داخلية: ' + (row.no ? row.no + ' ' : '') + desc.slice(0, 40)).then(() => lk && buySlClear(lk));
    toast('✔ أُضيفت فاتورة مشتريات ' + (row.no ? row.no + ': ' : ': ') + fmt(price) + ' ريال' + (lk ? ' · اضغط «🚀 نشر» لتدخل الجرد' : ''));
  };
  $('buyList').addEventListener('click', e => {
    const bcv = e.target.closest('[data-bcv]'); if (bcv) { const r = buyRows().find(x => x.id === bcv.dataset.bcv); if (r) buyConvertSingle(r); return; }
    const brc = e.target.closest('[data-brc]'), bru = e.target.closest('[data-bru]');
    if (brc || bru) { const r = buyRows().find(x => x.id === (brc || bru).dataset[brc ? 'brc' : 'bru']); if (r) buyReceive(r, !!brc); return; }
    const be = e.target.closest('[data-be]'); if (be) { const r = buyRows().find(x => x.id === be.dataset.be); if (r) buyExtraSheet(r); return; }
    const bp = e.target.closest('[data-bp]'); if (bp) { const r = buyRows().find(x => x.id === bp.dataset.bp); if (r) buyShowPdf(r); return; }
    const b = e.target.closest('[data-bd]'); if (!b) return; const id = b.dataset.bd, r = buyRows().find(x => x.id === id); if (!r) return;
    if (!confirm('حذف «' + r.desc + '» (' + fmt(r.price) + ' ريال)؟')) return;
    buyApply(d => { d.rows = d.rows.filter(x => x.id !== id); }, 'حذف فاتورة مشتريات داخلية');
  });
  buyRender();
}
/* ---------- v134: قائمة الشراء (مدخل البيانات يجهّزها، المالك يشتري ويسعّر وتُشطب مثل قائمة البقالة) + ربط تلقائي بالجرد ---------- */
// shoplist.json في المستودع الخاص: { v, items:[{id, name, qty, ts, done, price, cat, src, auto}], u }
// src = «نوع|لون» أو «قسم|صنف» من الجرد؛ auto = أضافه الجرد تلقائيًا (ويزول لو انتهت الحاجة قبل شطبه)
const SL_KEY = 'rax3d_shoplist';
let SL = null, SL_BUSY = false, SL_OK = false;
const slAdm = () => !document.body.classList.contains('partner');
const slQtyN = it => Math.max(1, Math.round(parseFloat(String(it.qty || '').replace(/[^\d.]/g, '')) || 1));
const slSrc = src => { const i = String(src).indexOf('|'); return { t: src.slice(0, i), c: src.slice(i + 1) }; };
const slId = src => 'k' + [...String(src)].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7).toString(36);
function slNorm(d) {
  const items = (d && Array.isArray(d.items) ? d.items : []).map(r => ({ id: String(r.id || '').slice(0, 24), name: String(r.name || '').slice(0, 80), qty: String(r.qty || '').slice(0, 20), ts: +r.ts || 0, done: r.done ? 1 : 0, price: Math.max(0, Math.round((+r.price || 0) * 100) / 100), cat: String(r.cat || 'other').slice(0, 10), src: String(r.src || '').slice(0, 60), auto: r.auto ? 1 : 0, inv: String(r.inv || '').slice(0, 14) })).filter(r => r.id && r.name);
  items.sort((a, b) => (a.done - b.done) || (a.ts - b.ts));
  return { v: 2, items: items, ship: Math.max(0, Math.round((+(d && d.ship) || 0) * 100) / 100), tax: Math.max(0, Math.round((+(d && d.tax) || 0) * 100) / 100), u: (d && d.u) || 0 };
}
function slLoad() { if (SL) return SL; try { SL = slNorm(JSON.parse(localStorage.getItem(SL_KEY) || 'null')); } catch (e) { SL = slNorm(null); } return SL; }
function slSaveLocal() { try { localStorage.setItem(SL_KEY, JSON.stringify(SL)); } catch (e) {} }
function slRender() {
  const box = $('slList'); if (!box) return; const adm = slAdm(), its = slLoad().items, sy = getSync();
  $('slSync').textContent = sy ? (SL_OK ? '🔗 مربوطة بالمستودع المشترك وبالجرد' : '⏳ جارٍ الاتصال بالمستودع…') : 'محفوظة على هذا الجوال فقط';
  const done = its.filter(x => x.done && !x.inv), sub = done.reduce((a, x) => a + x.price, 0), SH = slLoad().ship, TX = slLoad().tax, tot = sub + SH + TX, noPrice = done.filter(x => !(x.price > 0)).length;
  box.innerHTML = its.length ? its.map(x => `<div class="slr${x.done ? ' dn' : ''}">${adm ? `<input type="checkbox" data-slc="${esc(x.id)}" ${x.done ? 'checked' : ''} aria-label="تم شراؤه">` : ''}<span class="sln">${BUY_ICON[x.cat] || '🧾'} ${esc(x.name)}${x.auto ? '<span class="tg">من الجرد</span>' : ''}${x.inv ? `<span class="tg">🧾 ${esc(x.inv)}</span>` : ''}</span>${adm || !x.done ? `<button type="button" class="ghost slx" data-slx="${esc(x.id)}" aria-label="حذف">✕</button>` : ''}`
      + `<div class="slsub">${adm ? `<label for="q${esc(x.id)}">الكمية</label><input id="q${esc(x.id)}" class="slq" type="number" inputmode="numeric" min="1" step="1" data-slq="${esc(x.id)}" value="${slQtyN(x)}"><label for="p${esc(x.id)}">السعر</label><input id="p${esc(x.id)}" class="slp" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0" data-slp="${esc(x.id)}" value="${x.price > 0 ? x.price : ''}" aria-label="سعر ${esc(x.name)}">` : `<small style="color:var(--mute)">الكمية: ${slQtyN(x)}</small>`}</div></div>`).join('')
    + (adm ? `<div class="slr" style="border-bottom:0"><div class="slsub" style="padding-inline-start:0"><label for="slShip">🚚 الشحن</label><input id="slShip" class="slp" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0" data-slship value="${SH > 0 ? SH : ''}" aria-label="تكلفة الشحن"><label for="slTax">🧾 الضريبة</label><input id="slTax" class="slp" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0" data-sltax value="${TX > 0 ? TX : ''}" aria-label="مبلغ الضريبة"></div></div>`
      + (SH > 0 || TX > 0 ? `<div class="slt" style="padding:4px 0;font-size:13px;color:var(--mute)"><span>الأصناف ${fmt(sub)} + شحن ${fmt(SH)} + ضريبة ${fmt(TX)}</span></div>` : '')
      + `<div class="slt"><span>إجمالي المشتريات (${done.length} من ${its.length})</span><b>${fmt(tot)}</b></div>`
      + (noPrice ? `<p class="hint" style="margin:0 0 6px;color:var(--bad)">${noPrice} مشطوب بلا سعر: اكتب سعره ليدخل في الإجمالي.</p>` : '')
      + `<button class="${done.some(x => x.price > 0) ? '' : 'ghost'}" id="slRec" style="margin-top:8px">📥 سجّلها فاتورة مشتريات واحدة + PDF</button>` : '')
    : '<p class="hint">القائمة فاضية.</p>';
}
async function slSync() {
  if (SL_BUSY) return; const sy = getSync(); slLoad(); SL_BUSY = true;
  try {
    if (!sy) { SL_OK = false; return; }
    const r = await readJson(sy, 'shoplist.json', null);
    if (r.data) SL = slNorm(r.data); else if (SL.items.length) await updateJson(sy, 'shoplist.json', null, d => d ? undefined : SL, 'إنشاء قائمة الشراء');
    SL_OK = true; slSaveLocal();
  } catch (e) { SL_OK = false; }
  finally { SL_BUSY = false; }
  const a = document.activeElement; if (!(a && a.closest && a.closest('#slList'))) slRender(); else $('slSync').textContent = '🔗 مربوطة بالمستودع المشترك وبالجرد';
  setTimeout(() => { try { slReconcile(); } catch (e) {} }, 0);
}
async function slApply(op, msg, quiet) {
  slLoad(); op(SL); SL = slNorm(SL); slSaveLocal(); slRender();
  const sy = getSync(), m = $('slMsg'); if (!sy) { if (!quiet) { m.style.color = ''; m.textContent = 'محفوظة على هذا الجوال فقط: الربط المشترك غير مفعّل'; } return false; }
  try {
    const nd = await updateJson(sy, 'shoplist.json', null, d => { d = slNorm(d || SL); op(d); d = slNorm(d); d.u = Date.now(); return d; }, msg);
    SL = slNorm(nd); SL_OK = true; slSaveLocal(); if (!quiet) { m.style.color = 'var(--good)'; m.textContent = 'تم الحفظ ✔'; } slRender(); return true;
  } catch (e) { SL_OK = false; m.style.color = 'var(--bad)'; m.textContent = 'تعذّر الحفظ في المستودع (محفوظ على الجوال): ' + ((e && e.message) || e); return false; }
}
/* الجرد ← القائمة: كل صف «🛒 اشترِ» (فلمنت أو مستلزمات) يظهر هنا تلقائيًا، ويزول إن أُلغيت الحاجة قبل شطبه */
function slStockNeeds() {
  if (!STK) stkLoadLocal();
  return STK.rows.filter(r => r.need).map(r => { const ty = stkTy(STK, r.t) || {}, acc = !!ty.acc; return { src: r.t + '|' + r.c, cat: acc ? (ty.cat || 'other') : 'fil', name: acc ? r.c : 'فلمنت ' + r.t + ' — ' + r.c, qty: String(r.nq || 1) }; });
}
function slReconcile() {
  if (!STK) stkLoadLocal(); const sy = getSync(); if (sy && !STK_OK) return;   // لا نعتمد على نسخة جرد قديمة
  slLoad(); const need = slStockNeeds(), want = new Set(need.map(n => n.src)), have = new Set(SL.items.map(x => x.src).filter(Boolean));
  const nqOf = Object.fromEntries(STK.rows.map(r => [r.t + '|' + r.c, String(r.nq || 1)])), add = need.filter(n => !have.has(n.src)), del = SL.items.filter(x => x.auto && !x.done && x.src && !want.has(x.src)), upd = SL.items.filter(x => x.src && !x.done && nqOf[x.src] && x.qty !== nqOf[x.src]);   // الكمية تتبع الجرد لكل صنف مرتبط (تلقائي أو أضفته أنت)
  if (!add.length && !del.length && !upd.length) return;
  slApply(d => {
    d.items = d.items.filter(x => !(x.auto && !x.done && x.src && !want.has(x.src)));
    d.items.forEach(x => { if (x.src && !x.done && nqOf[x.src] && x.qty !== nqOf[x.src]) x.qty = nqOf[x.src]; });
    add.forEach((n, i) => { if (!d.items.some(x => x.src === n.src)) d.items.push({ id: slId(n.src), name: n.name, qty: n.qty, ts: Date.now() + i, done: 0, price: 0, cat: n.cat, src: n.src, auto: 1 }); });
  }, 'قائمة الشراء: مزامنة مع الجرد', true);
}
function slStockApply(list, bought) {   // list: [{src, n}] ← الجرد: يُلغى «للشراء؟»، وعند الشراء تُضاف الكمية
  if (!list.length) return; if (!STK) stkLoadLocal();
  stkEdit(d => { list.forEach(x => { const s = slSrc(x.src), f = stkFixRef(s), r = stkRow(d, s.t, s.c) || stkRow(d, f.t, f.c); if (!r) return; if (bought) { r.q = Math.min(999, r.q + x.n); r.buy = false; } r.need = false; r.nq = 1; }); });
}
const slDLFill = () => {   // اقتراحات الوصف من أصناف القسم في الجرد
  try { if (!STK) stkLoadLocal(); const lab = (BUY_CATS.find(c => c[0] === $('slCat').value) || [])[1]; $('slDL').innerHTML = (lab && stkTy(STK, lab) ? STK.rows.filter(r => r.t === lab).map(r => `<option value="${esc(r.c)}">`).join('') : ''); } catch (e) {}
};
function buyTab(t) {   // v133: تبويبان داخل «المشتريات»: قائمة الشراء / الفواتير
  if (!slAdm()) t = 'sl';
  $('slBox').hidden = t !== 'sl'; $('buyInv').hidden = t !== 'inv';
  document.querySelectorAll('#buyTabs [data-bt]').forEach(b => b.classList.toggle('on', b.dataset.bt === t));
  try { sessionStorage.setItem('rax3d_buytab', t); } catch (e) {}
}
$('buyTabs').addEventListener('click', e => { const b = e.target.closest('[data-bt]'); if (b) buyTab(b.dataset.bt); });
let slWas = false;
const slAllDone = () => { const i = slLoad().items; return i.length > 0 && i.every(x => x.done); };
const slBoughtCheck = () => { if (!slWas && slAllDone()) pushNotify('bought'); };
(function slInit() {
  catWire('sl', slDLFill);
  const add = () => {
    const m = $('slMsg'); m.style.color = 'var(--bad)'; if (!STK) { try { stkLoadLocal(); } catch (e) {} }
    const desc = $('slDesc').value.trim(), cat = $('slCat').value, qty = Math.max(1, Math.round(+$('slQty').value || 1));
    if (!desc) { m.textContent = 'اكتب وصف الصنف أو اختر الصنف'; return; }
    let src = '';
    if (cat === 'fil') { const t = $('slFT').value === '__o' ? $('slFTT').value.trim() : $('slFT').value, c = $('slFC').value === '__o' ? $('slFCT').value.trim() : $('slFC').value; if (t && c && STK && stkRow(STK, t, c)) src = t + '|' + c; }
    else if (cat !== 'other') { const lab = (BUY_CATS.find(c => c[0] === cat) || [])[1]; if (lab && STK && stkRow(STK, lab, desc)) src = lab + '|' + desc; }
    if (src && slLoad().items.some(x => x.src === src)) { m.textContent = 'هذا الصنف موجود في القائمة'; return; }
    m.textContent = '';
    const it = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: desc, qty: String(qty), ts: Date.now(), done: 0, price: 0, cat: cat, src: src, auto: 0 };
    $('slQty').value = 1; if (cat === 'other') { $('slDesc').value = ''; $('slDesc').focus(); }
    slApply(d => { if (!d.items.some(x => x.id === it.id || (src && x.src === src))) d.items.push(it); }, 'قائمة الشراء: ' + desc.slice(0, 40));
    if (src) { const s2 = slSrc(src); stkEdit(d => { const r = stkRow(d, s2.t, s2.c); if (r) r.nq = qty; }); }
    if (!slAdm()) pushNotify('sl');
  };
  $('slAdd').onclick = add; $('slDesc').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  $('slList').addEventListener('change', e => {
    slWas = slAllDone(); const c = e.target.closest('[data-slc]'), p = e.target.closest('[data-slp]'), q = e.target.closest('[data-slq]'), sh = e.target.closest('[data-slship]'), tx = e.target.closest('[data-sltax]');
    if (sh || tx) { const v = Math.max(0, Math.round((+(sh || tx).value || 0) * 100) / 100); slApply(d => { if (sh) d.ship = v; else d.tax = v; }, 'قائمة الشراء: ' + (sh ? 'شحن' : 'ضريبة')); }
    else if (c) { const id = c.dataset.slc, v = c.checked ? 1 : 0; slApply(d => { const x = d.items.find(y => y.id === id); if (x) x.done = v; }, 'قائمة الشراء: تحديث').then(slBoughtCheck); }
    else if (p) { const id = p.dataset.slp, v = Math.max(0, Math.round((+p.value || 0) * 100) / 100); slApply(d => { const x = d.items.find(y => y.id === id); if (x) { x.price = v; if (v > 0) x.done = 1; } }, 'قائمة الشراء: سعر').then(slBoughtCheck); }
    else if (q) { const id = q.dataset.slq, v = Math.max(1, Math.round(+q.value || 1)); slApply(d => { const x = d.items.find(y => y.id === id); if (x) x.qty = String(v); }, 'قائمة الشراء: كمية', true); const it = slLoad().items.find(y => y.id === id); if (it && it.src) { const s2 = slSrc(it.src); if (!STK) stkLoadLocal(); stkEdit(d => { const r = stkRow(d, s2.t, s2.c); if (r) r.nq = v; }); } }
  });
  $('slList').addEventListener('click', e => {
    const x = e.target.closest('[data-slx]');
    if (x) {
      const id = x.dataset.slx, r = slLoad().items.find(y => y.id === id); if (!r) return;
      if (slAdm() && r.done && r.price > 0 && !confirm('حذف «' + r.name + '» المشطوب بسعره؟')) return;
      if (r.auto && !r.done && !confirm('«' + r.name + '» مطلوب من الجرد. حذفه يلغي «🛒 اشترِ» في الجرد. متابعة؟')) return;
      slApply(d => { d.items = d.items.filter(y => y.id !== id); }, 'قائمة الشراء: حذف'); if (r.auto && !r.done) slStockApply([{ src: r.src, n: 0 }], false); return;
    }
    if (e.target.closest('#slRec')) {
      const dn = slLoad().items.filter(y => y.done && y.price > 0 && !y.inv); if (!dn.length) { const m = $('slMsg'); m.style.color = 'var(--bad)'; m.textContent = 'اشطب الأصناف التي اشتريتها (✔) واكتب سعر كل صنف أولًا'; return; }
      const SH = slLoad().ship, TX = slLoad().tax, tot = dn.reduce((a, y) => a + y.price, 0) + SH + TX, ids = dn.map(y => y.id), t = todayStr(), lnk = dn.filter(y => y.src).map(y => ({ src: y.src, n: slQtyN(y) })), rest = slLoad().items.some(y => !y.done);
      if (!confirm('تسجيل ' + dn.length + ' صنف كفاتورة مشتريات واحدة بإجمالي ' + fmt(tot) + ' ريال' + (SH || TX ? ' (يشمل شحن ' + fmt(SH) + ' وضريبة ' + fmt(TX) + ')' : '') + '، وحذفها من القائمة، وتجهيز PDF داخلي؟' + (lnk.length ? '\nويُلغى «للشراء؟» (' + lnk.length + ' صنف من الجرد). الكميات لا تُضاف للجرد والموقع إلا بزر «نشر».' : ''))) return;
      const no = buyNextNo(), nm = dn.map(y => y.name + (slQtyN(y) > 1 ? ' × ' + slQtyN(y) : '')).join('، ');
      const row = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date: t, cat: 'other', no: no, desc: ('فاتورة مشتريات ' + no + ' (' + dn.length + ' أصناف): ' + nm).slice(0, 120), price: r2(tot), ship: SH || undefined, tax: TX || undefined, rcv: lnk.length || dn.some(y => y.cat !== 'other') ? 0 : undefined, lines: dn.map(y => ({ n: y.name, q: slQtyN(y), p: y.price, c: y.cat || 'other', s: y.src || undefined })) };
      buyApply(d => { if (!d.rows.some(x => x.id === row.id)) d.rows.unshift(row); }, 'فاتورة مشتريات ' + no + ' من قائمة الشراء (' + dn.length + ' أصناف)').then(() => slApply(d => { d.items = d.items.filter(y => !ids.includes(y.id)); d.ship = 0; d.tax = 0; }, 'قائمة الشراء: تسجيل المشتريات')).then(() => slStockApply(lnk, false));
      buyShowPdf(row);
      if (rest) pushNotify('bought');
      toast('✔ سُجّلت فاتورة ' + no + ': ' + fmt(tot) + ' ريال');
    }
  });
  setInterval(() => { try { if ($('buys').classList.contains('on') && !document.hidden) { slSync(); stkSync(); } } catch (e) {} }, 45000);
})();
document.querySelector('nav button[data-tab="buys"]').addEventListener('click', () => { let t = 'sl'; try { t = sessionStorage.getItem('rax3d_buytab') || 'sl'; } catch (e) {} buyTab(t); slRender(); slSync(); stkSync(); if (slAdm()) { buyInit.done || (buyInit.done = 1); buyRender(); buySync(); } });
document.querySelector('nav button[data-tab="stats"]').addEventListener('click', () => { try { renderStats(); } catch (e) {} });
try { buyInit(); } catch (e) {}

// ===== حاسبة التوزيعات: الصيغة في distUnit (فوق calcLocal) =====
function distCalc() {
  const out = $('dOut'), cfg = S || DEF_SETTINGS, val = id => $(id).value === '' ? null : +$(id).value;
  const w = val('dW') || 0, q = Math.floor(val('dQ') || 0);
  if (!(w > 0)) { out.innerHTML = '<p class="hint">اكتب وزن القطعة لتبدأ الحاسبة.</p>'; return; }
  let hrs = (val('dH') || 0) + (val('dM') || 0) / 60, est = false;
  if (!(hrs > 0)) { hrs = 0.25 + 0.042 * w; est = true; }   // لو ما كتبت الوقت: تقدير من ملفاتنا
  const pack = DIST_PACK, pr = 1, fl = DIST_FAIL;
  const base = distUnit(cfg, w, hrs, DIST_TIERS[0][0], 0, fl, pack), cost = base.cost, mat = base.mat, mach = base.mach;
  const fee = (cfg.payFee || 0) / 100, fix = cfg.payFix || 0;
  const sel = Array.from(document.querySelectorAll('#dA input:checked')).map(i => DIST_ADD.find(x => x[0] === i.value)).filter(Boolean);
  const adSell = Math.max(0, sel.length - 1) * DIST_EXTRA, adCost = sel.reduce((s, x) => s + x[3], 0);   // الأولى مجانية، وكل إضافة بعدها +DIST_EXTRA
  const price = (n, m) => distUnit(cfg, w, hrs, n, 0, fl, pack).price + adSell;
  const net = (p, n) => p - (p * fee + fix / n) - cost - adCost;
  const tierFor = n => { let t = null; DIST_TIERS.forEach(x => { if (n >= x[0]) t = x; }); return t; };
  const dur = n => { const h = n * hrs / pr; return fmt(h) + ' ساعة' + (h >= 24 ? ' (≈ ' + fmt(h / 24) + ' يوم)' : '') + (pr > 1 ? ' على ' + pr + ' طابعات' : ''); };
  let h = '<div class="row"><div class="hint" style="line-height:1.8">كلفة الحبة <b style="color:var(--text)">' + fmt(cost) + '</b> ريال: خامة وهدر ' + fmt(mat * (1 + fl / 100)) + ' + ماكينة ' + fmt(mach * (1 + fl / 100)) + ' (شاملة بدل فشل ' + fmt(fl) + '%) + تغليف ' + fmt(pack) + (est ? '<br>⚠ الوقت تقدير (' + Math.round(hrs * 60) + ' دقيقة): اكتب الوقت الحقيقي من Bambu Studio.' : '') + '</div></div>';
  const t = q ? tierFor(q) : null;
  const oQ = Math.floor(val('dOq') || 0), oP = Math.min(90, Math.max(0, val('dOp') || 0));
  const nextT = DIST_TIERS.find(x => x[0] > oQ), oEnd = nextT ? nextT[0] : Infinity;   // العرض يسري من كمية العرض حتى قبل الشريحة التالية
  const offerP = n => R2(Math.ceil(distUnit(cfg, w, hrs, n, 0, fl, pack).price * (1 - oP / 100) / 0.05 - 1e-9) * 0.05) + adSell;   // الخصم على سعر الحبة (دون الإضافة) ويُقرَّب لأعلى 0.05
  const hasOffer = oQ >= DIST_TIERS[0][0] && oP > 0;
  if (hasOffer && q >= oQ && q < oEnd) {
    const op = offerP(q), on_ = net(op, q);
    h += '<div class="row" style="border:1px solid var(--gold-t)"><div class="hint">🏷️ عرض خاص: خصم ' + fmt(oP) + '% (من ' + oQ + ' حتى ' + (oEnd === Infinity ? '∞' : oEnd - 1) + ' حبة)</div><div class="tot" style="font-size:30px;color:var(--gold-t);font-weight:700;direction:ltr;text-align:center;margin:4px 0">' + fmt(op) + ' ريال</div>'
      + '<div class="kv"><div>الإجمالي<b>' + fmt(R2(op * q)) + '</b></div><div>صافي الربح<b>' + fmt(R2(on_ * q)) + '</b></div><div>النسبة<b>' + Math.round(on_ / op * 100) + '%</b></div></div>'
      + (on_ <= 0 ? '<div style="color:#e5484d;margin-top:6px">⚠ العرض بخسارة: صافي الربح صفر أو أقل.</div>' : on_ / op < 0.10 ? '<div style="color:#e5484d;margin-top:6px">⚠ صافي الربح أقل من 10%.</div>' : '') + '</div>';
  }
  if (q > 0 && !t) h += '<div class="row" style="color:#e5484d">أقل من الحد الأدنى: التوزيعات تبدأ من 50 حبة.</div>';
  else if (t) {
    const U = distUnit(cfg, w, hrs, q, 0, fl, pack), p = U.price + adSell, n = net(p, q);
    h += '<div class="row"><div class="hint">سعر الحبة (شريحة ' + t[0] + ' فأكثر، ' + 'أقل سعر: ربح ' + fmt(DIST_MINP) + ' للحبة بعد كلفة إضافة ' + fmt(DIST_ADDREF) + ')</div><div class="tot" style="font-size:34px;color:var(--gold-t);font-weight:700;direction:ltr;text-align:center;margin:4px 0">' + fmt(p) + ' ريال</div>'
      + '<div class="kv"><div>الإجمالي<b>' + fmt(R2(p * q)) + '</b></div><div>صافي الربح<b>' + fmt(R2(n * q)) + '</b></div><div>النسبة<b>' + Math.round(n / p * 100) + '%</b></div></div>'
      + (adCost > DIST_ADDREF + 1e-9 ? '<div style="color:#e5484d;margin-top:6px">⚠ كلفة الإضافات المختارة ' + fmt(adCost) + ' أعلى من المفترض (' + fmt(DIST_ADDREF) + ') فالربح أقل من الأقل المستهدف.</div>' : '')
      + '<div class="hint" style="margin-top:8px">مدة الطباعة: ' + dur(q) + '</div></div>';
  }
  const gr = 'display:grid;grid-template-columns:.9fr .9fr 1fr 1.3fr;gap:6px;padding:6px 0;align-items:center;white-space:nowrap;font-size:14px';
  h += '<div class="row"><div class="hint" style="margin-bottom:4px">كل الشرائح (المبالغ بالريال)</div>'
    + '<div style="' + gr + ';color:var(--mute);font-size:13px;border-bottom:1px solid var(--line)"><span>الكمية</span><span>سعر الحبة</span><span>المجموع</span><span>صافي الربح</span></div>'
    + DIST_TIERS.map(x => { const p = price(x[0], x[1]), n = net(p, x[0]), on = q === x[0]; return '<div style="' + gr + ';border-top:1px solid var(--line)' + (on ? ';color:var(--gold-t);font-weight:700' : '') + '"><span>' + x[0] + ' حبة</span><span>' + fmt(p) + '</span><span>' + fmt(R2(p * x[0])) + '</span><span>' + Math.round(n * x[0]) + ' (' + Math.round(n / p * 100) + '%)</span></div>'; }).join('')
    + (q > 0 && !DIST_TIERS.some(x => x[0] === q) ? (t ? (() => { const p = price(q), n = net(p, q); return '<div style="' + gr + ';border-top:1px solid var(--line);color:var(--gold-t);font-weight:700"><span>أخرى ' + q + ' حبة</span><span>' + fmt(p) + '</span><span>' + fmt(R2(p * q)) + '</span><span>' + Math.round(n * q) + ' (' + Math.round(n / p * 100) + '%)</span></div>'; })() : '<div style="border-top:1px solid var(--line);padding:6px 0;color:#e5484d;font-size:14px">أخرى ' + q + ' حبة: أقل من الحد الأدنى (50 حبة)</div>') : '')
    + (hasOffer ? (() => { const op = offerP(oQ), on_ = net(op, oQ); return '<div style="' + gr + ';border-top:1px solid var(--line);color:#e5484d;font-weight:700"><span>🏷️ ' + oQ + ' عرض</span><span>' + fmt(op) + '</span><span>' + fmt(R2(op * oQ)) + '</span><span>' + Math.round(on_ * oQ) + ' (' + Math.round(on_ / op * 100) + '%)</span></div>'; })() : '') + '</div>';
  out.innerHTML = h;
}
$('dA').innerHTML = DIST_ADD.map(x => '<label style="display:flex;align-items:center;gap:8px;margin:6px 0"><input type="checkbox" value="' + x[0] + '"' + (x[0] === 'm3' ? ' checked' : '') + ' style="width:auto"> ' + x[1] + ' <span class="hint">(كلفة ' + x[3] + ')</span></label>').join('');
try { const o = JSON.parse(localStorage.getItem('rax3d_distoffer') || 'null'); if (o) { $('dOq').value = o.q; $('dOp').value = o.p; } } catch (e) {}   // العرض يُحفظ على الجهاز (الافتراضي 100 حبة، 15%)
['dOq', 'dOp'].forEach(id => $(id).addEventListener('input', () => { try { localStorage.setItem('rax3d_distoffer', JSON.stringify({ q: $('dOq').value, p: $('dOp').value })); } catch (e) {} }));
['dW', 'dH', 'dM', 'dQ', 'dOq', 'dOp'].forEach(id => $(id).addEventListener('input', distCalc)); $('dA').addEventListener('change', distCalc);   // مربعات الاختيار
distCalc();

// v212: التسليم في الفاتورة (نظام التجارة الإلكترونية): الطريقة والمكان والتاريخ المتوقع (الافتراضي بعد 7 أيام) ورسوم التوصيل كسطر مستقل
const DLV_HOME = 'استلام مباشر، الدمام', DLV_FEE = 25;
const dlvPlus = (d, n) => { const t = Date.parse(String(d || todayStr()) + 'T00:00:00Z'); return isNaN(t) ? '' : new Date(t + n * 864e5).toISOString().slice(0, 10); };
function dlvSync(reset) {
  const del = $('dlvM').value === 'delivery'; $('dlvFW').hidden = !del;
  if (reset || !$('dlvD').value) $('dlvD').value = dlvPlus(todayStr(), 7);
  if (del) { if ($('dlvP').value === DLV_HOME) $('dlvP').value = ''; $('dlvP').placeholder = 'المدينة والحي'; if ($('dlvF').value === '') $('dlvF').value = DLV_FEE; }
  else { $('dlvP').value = DLV_HOME; $('dlvP').placeholder = ''; $('dlvF').value = ''; }
}
function dlvReset() { $('dlvM').value = 'pickup'; $('dlvP').value = DLV_HOME; $('dlvF').value = ''; dlvSync(true); }
$('dlvM').addEventListener('change', () => dlvSync(false)); dlvReset();
$('saveBtn').onclick = () => {
  $('err').textContent = '';
  const valid = items.filter(it => +it.w > 0);
  if (!valid.length) { $('err').textContent = 'اكتب وزن قطعة واحدة على الأقل'; return; }
  if (valid.some(it => !String(it.desc).trim())) { $('err').textContent = 'اكتب وصفاً لكل قطعة'; return; }
  const btn = $('saveBtn'); btn.disabled = true; btn.textContent = 'جاري الحفظ…';
  const cName = $('client').value, cPhone = $('phone').value, cDesc = valid.map(it => String(it.desc).trim()).join(' + ');
  google.script.run
    .withSuccessHandler(res => {
      btn.disabled = false; btn.textContent = 'حفظ الفاتورة وإنشاء PDF';
      $('doneTitle').textContent = 'تم حفظ الفاتورة رقم ' + res.num;
      $('doneTotal').textContent = fmt(res.total) + ' ريال';
      lastNum = res.num;
      const wph = ordWaPhone(cPhone); lastWa = wph ? { ph: wph, txt: waInvoiceMsg(cName, res.num, cDesc, res.total, cPhone) } : null; $('doneWa').hidden = !lastWa;   // 11-26: إرسال الفاتورة للعميل على واتساب بضغطة
      $('done').classList.add('on');
      if (res.milestone) { seenGoal(res.milestone.reached); setTimeout(() => celebrate(res.milestone), 400); }
      mailInvoice('admin:' + res.num, 'new'); mailOrderFiles(res.num);
      resetForm(); load();
    })
    .withFailureHandler(err => {
      btn.disabled = false; btn.textContent = 'حفظ الفاتورة وإنشاء PDF';
      if (pinError(err)) return;
      $('err').textContent = 'لم تُحفظ الفاتورة: ' + (err.message || err);
    })
    .saveFromApp({ client: $('client').value, phone: $('phone').value, pay: $('payM').value, mode: $('dlvM').value, place: $('dlvP').value, dlvDate: $('dlvD').value, ship: $('dlvM').value === 'delivery' ? $('dlvF').value : 0, items: valid, code: ORDER && ORDER.o && ORDER.o.ref || '', num: ORDER && ORDER.o && ORDER.o.num || 0 }, PIN);
};
let lastNum = null, lastWa = null;
$('doneWa').onclick = () => { if (!lastWa) return; window.open('https://wa.me/' + lastWa.ph + '?text=' + encodeURIComponent(lastWa.txt), '_blank'); toast('فتحنا محادثة العميل والرسالة جاهزة: اضغط إرسال. لإرفاق ملف الفاتورة اضغط «الفاتورة PDF» واختر واتساب'); };
$('doneSave').onclick = () => { $('done').classList.remove('on'); if (lastNum !== null) savePdf(lastNum); };
$('doneNew').onclick = () => $('done').classList.remove('on');

function resetForm() { ORDER = null; if ($('ptsHint')) $('ptsHint').textContent = '⭐ نقاط الولاء تظهر هنا'; $('client').value = ''; $('phone').value = ''; if ($('payM')) $('payM').value = ''; dlvReset(); items = [newItem()]; renderItems(); }

const pts = r => isLive(r) && normPhone(r.phone).length >= 9 ? Math.floor(+r.total || 0) : 0;   // نقاط الفاتورة: ريال = نقطة (للفواتير اللي فيها جوال)
function loyaltyCard() {   // ترتيب العملاء حسب رصيد نقاط الولاء
  const db = loadDb(), m = new Map();
  DATA.log.forEach(r => { const ph = normPhone(r.phone); if (ph.length < 9 || !isLive(r)) return; const c = m.get(ph) || { ph, name: '', pts: 0, n: 0 }; c.n++; if (r.client) c.name = r.client; m.set(ph, c); });
  m.forEach(c => { c.pts = ptsBalanceFor(c.ph, db); });
  const list = [...m.values()].sort((a, b) => b.pts - a.pts);
  const total = list.reduce((a, c) => a + c.pts, 0);
  const rd = (db.redeems || []).slice().reverse().slice(0, 5);
  return `<div class="period"><h3>⭐ نقاط الولاء</h3><div class="kv"><div>العملاء<b>${list.length}</b></div><div>إجمالي النقاط<b>${total}</b></div><div>ريال = نقطة<b>1</b></div></div>
    <p style="margin:8px 0 0;font-size:12px;color:var(--mute)">1000 نقطة = خصم 10 ريال · 3000 نقطة = توصيل مجاني · 5000 نقطة = قطعة مجانية حتى 250 ريال · تنتهي النقطة بعد 12 شهراً · لا تُستبدل بمبالغ مالية.</p>
    ${list.length ? '<div style="margin-top:10px;display:grid;gap:6px">' + list.slice(0, 15).map((c, i) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--line,#333);padding-top:6px"><span>${i + 1}. ${esc(c.name || 'بدون اسم')} <small style="color:var(--mute)" dir="ltr">${esc(c.ph)}</small> <small style="color:var(--mute)">· ${c.n} فاتورة</small></span><span style="display:flex;align-items:center;gap:8px"><b style="color:var(--gold-t)">${c.pts}</b>${c.pts >= PTS_RULES.discPts ? `<button type="button" class="ghost" style="margin:0;padding:4px 10px;font-size:12px" data-act="redeem" data-ph="${esc(c.ph)}">استبدل</button>` : ''}</span></div>`).join('') + '</div>' : '<p style="color:var(--mute)">ما فيه عملاء بجوال بعد.</p>'}
    ${rd.length ? '<div style="margin-top:12px;font-size:12px;color:var(--mute)">آخر الاستبدالات:</div><div style="display:grid;gap:4px;font-size:12px">' + rd.map(x => `<div style="display:flex;justify-content:space-between;gap:8px"><span>${esc(x.date)} · ${esc(x.name || x.phone)} · ${(x.kind === 'free' ? 'قطعة مجانية' + (x.item ? ' (' + esc(x.item) + ')' : '') : (x.ship ? 'توصيل مجاني (خصم ' + x.sar + ' ريال)' : 'خصم ' + x.sar + ' ريال')) + ((x.kind === 'free' ? x.applied : (+x.used || 0) >= (+x.sar || 1)) ? ' ✓ طُبّق' : ' ⏳ بانتظار فاتورته')} · −${x.pts}</span><button type="button" class="ghost" style="margin:0;padding:2px 8px;font-size:11px" data-act="undo-redeem" data-id="${esc(x.id)}">تراجع</button></div>`).join('') + '</div>' : ''}
    <button type="button" class="ghost" style="margin-top:10px" data-act="pub-points">🔄 انشر الأرصدة للموقع</button></div>`;
}
// ===== v55: استبدال النقاط (خصم أو قطعة مجانية) =====
// أزرار بطاقة نقاط الولاء: مستمع واحد بدل onclick داخل النص (سياسة الأمان تمنع السكربت المضمّن في الصفحة)
document.addEventListener('click', ev => {
  const b = ev.target && ev.target.closest && ev.target.closest('[data-act]'); if (!b) return;
  const k = b.getAttribute('data-act');
  if (k === 'redeem') openRedeem(b.getAttribute('data-ph') || '');
  else if (k === 'undo-redeem') undoRedeem(b.getAttribute('data-id') || '');
  else if (k === 'pub-points') { b.disabled = true; publishPoints().then(n => toast('✔ اننشرت أرصدة ' + n + ' عميل للموقع')).catch(e => toast('تعذّر النشر: ' + ((e && e.message) || e))).finally(() => { b.disabled = false; }); }
});
function openRedeem(ph) {
  const db = loadDb(), bal = ptsBalanceFor(ph, db), c = (db.log || []).filter(r => normPhone(r.phone) === ph && r.client).pop();
  let el = document.getElementById('rdSheet');
  if (!el) { el = document.createElement('div'); el.className = 'sheet'; el.id = 'rdSheet'; document.body.appendChild(el); el.addEventListener('click', e => { if (e.target === el) el.classList.remove('on'); }); }
  const maxD = Math.floor(bal / PTS_RULES.discPts);
  el.innerHTML = `<div class="box"><h2>استبدال نقاط</h2><p style="margin:0 0 8px">${esc((c && c.client) || '')} <small dir="ltr" style="color:var(--mute)">${esc(ph)}</small></p><div class="tot">${bal}</div>
    <label for="rdKind">النوع</label><select id="rdKind"><option value="disc">خصم ${PTS_RULES.discSar} ريال لكل ${PTS_RULES.discPts} نقطة</option>${bal >= PTS_RULES.shipPts ? `<option value="ship">توصيل مجاني (${PTS_RULES.shipPts} نقطة = ${PTS_RULES.shipSar} ريال رسوم التوصيل)</option>` : ''}${bal >= PTS_RULES.freePts ? `<option value="free">قطعة مجانية (${PTS_RULES.freePts} نقطة، حتى ${PTS_RULES.freeMax} ريال)</option>` : ''}</select>
    <div id="rdD"><label for="rdN">عدد الخصومات (كل واحد ${PTS_RULES.discPts} نقطة)</label><input id="rdN" type="number" min="1" max="${maxD}" value="1" inputmode="numeric"></div>
    <div id="rdF" hidden><label for="rdItem">القطعة المجانية</label><input id="rdItem" maxlength="60" placeholder="اسم القطعة"></div>
    <p id="rdSum" style="color:var(--gold-t)"></p>
    <button type="button" class="save" id="rdGo">تأكيد الاستبدال</button><button type="button" class="ghost" id="rdX">إلغاء</button></div>`;
  const kind = el.querySelector('#rdKind'), n = el.querySelector('#rdN'), sum = el.querySelector('#rdSum');
  const upd = () => { const f = kind.value === 'free', sh = kind.value === 'ship'; el.querySelector('#rdD').hidden = f || sh; el.querySelector('#rdF').hidden = !f; const k = Math.max(1, Math.min(maxD, Math.floor(+n.value) || 1)); sum.textContent = sh ? 'يُخصم ' + PTS_RULES.shipPts + ' نقطة، وتُخصم رسوم التوصيل ' + PTS_RULES.shipSar + ' ريال من فاتورته القادمة (توصيل مجاني).' : f ? 'يُخصم ' + PTS_RULES.freePts + ' نقطة، وتُجهّز القطعة المجانية بدون تجاوز ' + PTS_RULES.freeMax + ' ريال.' : 'يُخصم ' + (k * PTS_RULES.discPts) + ' نقطة، والخصم ' + (k * PTS_RULES.discSar) + ' ريال على الفاتورة القادمة.'; };
  kind.onchange = upd; n.oninput = upd; upd();
  el.querySelector('#rdX').onclick = () => el.classList.remove('on');
  el.querySelector('#rdGo').onclick = () => {
    const d2 = loadDb(), b2 = ptsBalanceFor(ph, d2), free = kind.value === 'free', ship = kind.value === 'ship';
    const k = (free || ship) ? 1 : Math.max(1, Math.min(Math.floor(b2 / PTS_RULES.discPts), Math.floor(+n.value) || 1)), need = ship ? PTS_RULES.shipPts : free ? PTS_RULES.freePts : k * PTS_RULES.discPts;
    if (b2 < need) { toast('الرصيد ما يكفي'); return; }
    const item = free ? String(el.querySelector('#rdItem').value || '').trim().slice(0, 60) : '';
    d2.redeems.push(Object.assign({ id: newId(), phone: ph, name: (c && c.client) || '', kind: free ? 'free' : 'disc', pts: need, sar: ship ? PTS_RULES.shipSar : free ? 0 : k * PTS_RULES.discSar, item, date: todayStr() }, ship ? { ship: 1 } : {}));
    saveDb(d2); publishPointsSoon(); el.classList.remove('on');
    toast(ship ? '✔ التوصيل المجاني: خصم ' + PTS_RULES.shipSar + ' ريال (رسوم التوصيل) ينضاف تلقائياً لفاتورته القادمة (خُصم ' + need + ' نقطة)' : free ? '✔ القطعة المجانية تنضاف تلقائياً لفاتورته القادمة (خُصم ' + need + ' نقطة)' : '✔ خصم ' + (k * PTS_RULES.discSar) + ' ريال ينضاف تلقائياً لفاتورته القادمة (خُصم ' + need + ' نقطة)');
    try { renderStats(); } catch (e) {}
  };
  el.classList.add('on');
}
function undoRedeem(id) {
  const d = loadDb(), i = d.redeems.findIndex(x => x.id === id); if (i < 0) return;
  if ((+d.redeems[i].used || 0) > 0 || d.redeems[i].applied) { toast('ما يمكن التراجع: انطبق على فاتورة'); return; }
  d.redeems.splice(i, 1); saveDb(d); publishPointsSoon(); toast('تم التراجع عن الاستبدال'); try { renderStats(); } catch (e) {}
}

function renderAcctSum() {   // v100: ملخص الدعم الفني فقط — فواتير لم تُدخل للحساب بعد (لا يتأثر بالبحث)
  const el = $('acctSum'); if (!el) return;
  const L = DATA.log.filter(r => isLive(r)), todo = L.filter(r => !r.acct), paid = todo.filter(r => r.paid);
  const sum = a => a.reduce((t, r) => t + (+r.total || 0), 0);
  el.hidden = false;
  el.innerHTML = `🏦 بانتظار الإدخال للحساب: <b>${todo.length}</b> فاتورة · <b>${fmt(sum(todo))}</b> ريال<br>منها مدفوعة من العميل: ${paid.length} فاتورة · ${fmt(sum(paid))} ريال<br><button type="button" class="pdf" data-acf="1" style="margin-top:8px">${ORD_FS.has(12) ? '✖ إلغاء التصفية (عرض كل الفواتير)' : '📋 عرض هذه الفواتير فقط (' + todo.length + ')'}</button>`;
  el.onclick = e => { if (e.target.closest('[data-acf]')) { if (ORD_FS.has(12)) ORD_FS.delete(12); else ORD_FS.add(12); ORD_LIM = 40; ordRender(); } };
}
// v106: «الخصم التلقائي» عن السعر المقترح = المقترح − سعر البيع (داخلي فقط: السجل والإحصائيات، ولا يدخل في الفاتورة المطبوعة ولا يغيّر الإجمالي)
const gapOf = r => isLive(r) && Number(r.sugg) > 0 ? Math.round((Number(r.sugg) - Number(r.total)) * 100) / 100 : 0;

const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const monthName = ym => { const [yy, mm] = String(ym).split('-'); return AR_MONTHS[+mm - 1] + ' ' + yy; };
function lastMonths(n) {   // آخر n أشهر (حتى لو ما فيها مبيعات)
  const [y, m] = DATA.today.split('-').map(Number), out = [];
  for (let k = n - 1; k >= 0; k--) { const d = new Date(y, m - 1 - k, 1); out.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')); }
  return out;
}
function monthTotals(ym) { const rs = scLog().filter(r => isLive(r) && String(r.date).startsWith(ym)); return { n: rs.length, sales: rs.reduce((a, r) => a + (+r.total || 0), 0), profit: rs.reduce((a, r) => a + (+r.profit || 0), 0) }; }
function lastDays(n) {   // آخر n أيام (تنتهي باليوم)، كل يوم بصيغة YYYY-MM-DD
  const out = [];
  for (let k = n - 1; k >= 0; k--) { const d = new Date(DATA.today + 'T00:00:00'); d.setDate(d.getDate() - k); out.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); }
  return out;
}
function dayTotals(day) { const rs = scLog().filter(r => isLive(r) && r.date === day); return { n: rs.length, sales: rs.reduce((a, r) => a + (+r.total || 0), 0), profit: rs.reduce((a, r) => a + (+r.profit || 0), 0), loss: rs.reduce((a, r) => a + Math.max(0, gapOf(r)), 0) }; }
function chartSvg(labels, a, b, c, e) {   // أعمدة: المبيعات (ذهبي) وصافي الربح (أخضر) والخسارة (أحمر)
  const W = 340, H = 190, top = 22, base = 166, n = labels.length, slot = (W - 20) / n, bw = Math.min(16, slot / (e ? 4 : 3) - 2);
  const max = Math.max(1, ...a, ...b.map((v, i) => v + (c[i] || 0)), ...c, ...(e || [])), hgt = v => Math.max(0, v) / max * (base - top);
  let g = `<line x1="10" y1="${base}" x2="${W - 10}" y2="${base}" style="stroke:var(--line)"/>`;
  for (let k = 1; k <= 3; k++) { const yy = base - (base - top) * k / 3; g += `<line x1="10" y1="${yy}" x2="${W - 10}" y2="${yy}" style="stroke:var(--row-line)"/>`; }
  const bar = (x, v, fill, tf) => { const h = hgt(v); return `<rect x="${x}" y="${base - h}" width="${bw}" height="${h}" rx="2" style="fill:${fill}"/>` + (v ? `<text x="${x + bw / 2}" y="${base - h - 3}" font-size="8" style="fill:${tf}" text-anchor="middle">${fmtN(v)}</text>` : ''); };
  labels.forEach((l, i) => {
    const cx = W - 10 - slot * (i + 0.5), m = e ? 4 : 3, xr = cx + (m * bw + m - 1) / 2, x1 = xr - bw, x2 = xr - 2 * bw - 1, x3 = xr - 3 * bw - 2, x4 = xr - 4 * bw - 3;
    g += bar(x1, a[i], 'var(--gold)', 'var(--text)') + bar(x2, b[i], b[i] < 0 ? 'var(--bad)' : 'var(--good)', 'var(--mute)') + bar(x3, c[i], 'var(--bad)', 'var(--bad)') + (e ? bar(x4, e[i], '#e08a2e', '#e08a2e') : '');
    if (c[i] > 0 && b[i] >= 0) { const hb = hgt(b[i]), hx = hgt(b[i] + c[i]) - hb; g += `<rect x="${x2}" y="${base - hb - hx}" width="${bw}" height="${hx}" rx="2" style="fill:none;stroke:var(--good);stroke-dasharray:2 2"/>`; }   // v117: الجزء المنقّط = الخصم الضائع من الربح (هامش بدون الخصم)
    g += `<text x="${cx}" y="${base + 16}" font-size="9" style="fill:var(--mute)" text-anchor="middle">${esc(l)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="رسم بياني يومي للمبيعات وصافي الربح والخسارة" style="display:block;font-family:inherit">${g}</svg>`;
}
function statsChartHtml() {   // v111: يومي (آخر 7 أيام) بدل آخر 6 أشهر + عمود الخسارة (خصم عن المقترح)
  const ds = lastDays(7), t = ds.map(dayTotals), bu = ds.map(buysOn), dl = d => +d.slice(8) + '/' + +d.slice(5, 7);
  const rows = ds.slice().reverse().map((d, i) => { const v = t[ds.length - 1 - i]; return `<tr><td>${dl(d)}</td><td>${v.n}</td><td>${fmt(v.sales)}</td><td style="color:${v.loss > 0.005 ? 'var(--bad)' : 'inherit'}">${fmt(v.loss)}</td><td style="color:${v.profit < 0 ? 'var(--bad)' : 'inherit'}">${fmt(v.profit)}</td><td>${fmt(v.profit + v.loss)}</td><td style="color:${bu[ds.length - 1 - i] > 0 ? '#e08a2e' : 'inherit'}">${fmt(bu[ds.length - 1 - i])}</td><td style="color:${v.profit - bu[ds.length - 1 - i] < 0 ? 'var(--bad)' : 'inherit'}">${fmt(v.profit - bu[ds.length - 1 - i])}</td></tr>`; }).join('');
  return `<div class="period"><h3>📊 المبيعات والخسارة وصافي الربح — يوميًا (آخر 7 أيام)</h3>
    <div style="display:flex;gap:14px;font-size:12px;color:var(--mute);margin:-4px 0 6px"><span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:var(--gold);margin-left:5px"></i>المبيعات</span><span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:var(--good);margin-left:5px"></i>صافي الربح</span><span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:var(--bad);margin-left:5px"></i>الخسارة</span><span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;border:1px dashed var(--good);margin-left:5px"></i>هامش بدون خصم (المنقّط)</span><span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#e08a2e;margin-left:5px"></i>مشتريات داخلية</span></div>${chartSvg(ds.map(dl), t.map(v => r2(v.sales)), t.map(v => r2(v.profit)), t.map(v => r2(v.loss)), bu.map(r2))}
    <div style="overflow-x:auto;margin-top:10px"><table class="st"><thead><tr><th>اليوم</th><th>الفواتير</th><th>المبيعات</th><th>الخسارة</th><th>صافي الربح</th><th>هامش بدون خصم</th><th>مشتريات</th><th>الربح بعد المشتريات</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
function gapVsProfitHtml(loss, profit) {   // v113: شريط أحمر (خصم عن المقترح) وأخضر (صافي الربح) بنفس المقياس لمقارنتهما
  const ls = Math.max(0, +loss || 0), pf = Math.max(0, +profit || 0) + ls, mx = Math.max(pf, ls, 1), w = v => v > 0 ? Math.max(2, v / mx * 100).toFixed(1) + '%' : '0%';
  return `<div class="loss-bar" style="margin-top:12px"><i style="width:${w(ls)}"></i></div><div class="loss-bar" style="margin-top:4px"><i style="width:${w(pf)};background:var(--good)"></i></div>
    <div class="loss-sub">🔴 خصم عن المقترح ${fmt(ls)} · 🟢 هامش الربح بدون الخصومات ${fmt(pf)}${pf > 0 && ls > 0 ? ' · الخصم يعادل <b>' + (ls / pf * 100).toFixed(1) + '%</b> منه' : ''}</div>`;
}
// ===== لوحة التقارير (فكرة المالك 5، 11-16): أرباح الأسبوع، أكثر القطع ربحًا، تنبيهات (ألوان ناقصة، طلبات متأخرة). كلها من بيانات التطبيق الحالية =====
function dayOff(t, n) { const d = new Date(t + 'T00:00:00'); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function itemProfits(rs) {   // ربح الفاتورة يتوزع على قطعها بنسبة قيمة كل سطر؛ الاسم بدون اللون
  const m = new Map();
  rs.forEach(r => { const its = r.items || [], tot = its.reduce((a, i) => a + (Number(i.line) || 0), 0) || 1;
    its.forEach(i => { const k = String(i.desc || '').trim(); if (!k) return; const o = m.get(k) || { n: k, q: 0, p: 0 }; o.q += Number(i.q) || 0; o.p += (Number(r.profit) || 0) * ((Number(i.line) || 0) / tot); m.set(k, o); }); });
  return [...m.values()].sort((a, b) => b.p - a.p);
}
// 🎨 لون نفد بالموقع وعليه طلبات مفتوحة: يظهر في تنبيهات الإحصائيات وكرسالة بعد حفظ الجرد
function outColourOrders() {
  if (!STK) { try { stkLoadLocal(); } catch (e) {} } if (!STK) return [];
  const linked = new Set(STK.types.filter(t => t.site && !t.acc).map(t => t.name)), g = {};
  STK.rows.filter(r => linked.has(r.t)).forEach(r => { const k = r.k || stkSiteKey(r.c); (g[k] = g[k] || { n: k.indexOf('x:') === 0 ? String(r.c) : k, all: true }); if (!r.buy) g[k].all = false; });
  const out = Object.keys(g).filter(k => g[k].all).map(k => g[k].n); if (!out.length) return [];
  const now = Date.now(), res = [];
  ordAll().forEach(r => {
    if (r.void || r.cancelled || (typeof isLive === 'function' && !r._pending && !isLive(r))) return;
    const sh = (typeof ORD_ST !== 'undefined' && ORD_ST[String(r.num)]) || null, age = (now - (Date.parse(r.date) || now)) / 864e5;
    const st = sh ? Number(sh.st) || 0 : r.stage != null ? Number(r.stage) || 0 : (age > 10 ? 4 : 0); if (st >= 4) return;
    out.forEach(c => { const hit = (r.items || []).filter(i => i && i.color && String(i.color).split(/[،,+]|\s—\s/).some(x => x.trim() === c || String(i.color).indexOf(c) >= 0)); if (hit.length) res.push({ c: c, num: r.num, d: hit.map(i => String(i.desc || '').split(' — ')[0]).join('، ') }); });
  });
  return res;
}
function outColourAlertHtml() {
  const l = outColourOrders(); if (!l.length) return '';
  const by = {}; l.forEach(x => { (by[x.c] = by[x.c] || []).push('ORD-' + esc(String(x.num))); });
  return '🎨 <b>لون نفد بالموقع وعليه طلبات مفتوحة:</b> ' + Object.keys(by).map(c => '<b>' + esc(c) + '</b> (' + by[c].slice(0, 6).join('، ') + (by[c].length > 6 ? ' و' + (by[c].length - 6) + ' أخرى' : '') + ')').join('؛ ') + ' <span style="color:var(--mute)">(تواصل مع العميل لتغيير اللون أو انتظر وصول الفلمنت)</span>';
}
let OUTC_SEEN = (() => { try { return JSON.parse(localStorage.getItem('rax3d_outc') || '[]'); } catch (e) { return []; } })();
function outColourToast() {   // بعد حفظ الجرد: لون صار «نفد» حديثًا وعليه طلبات مفتوحة ← رسالة
  if (!slAdm()) return; const l = outColourOrders(), now = [...new Set(l.map(x => x.c))], fresh = now.filter(c => OUTC_SEEN.indexOf(c) < 0);
  OUTC_SEEN = now; try { localStorage.setItem('rax3d_outc', JSON.stringify(now)); } catch (e) {}
  if (fresh.length) { toast('🎨 نفد ' + fresh.join('، ') + ' وعليه طلبات مفتوحة: راجع الإحصائيات'); try { pushNotify('outc'); } catch (e) {} }
}
function itemQty(rs) {   // الأكثر مبيعًا بالعدد؛ الاسم بدون اللون، والإيراد = مجموع قيمة الأسطر
  const m = new Map();
  rs.forEach(r => (r.items || []).forEach(i => { const k = String(i.desc || '').split(' — ')[0].trim(); if (!k) return; const o = m.get(k) || { n: k, q: 0, v: 0, o: 0 }; o.q += Number(i.q) || 0; o.v += Number(i.line) || 0; o.o++; m.set(k, o); }));
  return [...m.values()].sort((a, b) => b.q - a.q || b.v - a.v);
}
function colorQty(rs) {   // الأكثر مبيعًا بالعدد حسب اللون؛ السطر متعدد الألوان يُحسب لكل لون فيه
  const m = new Map();
  rs.forEach(r => (r.items || []).forEach(i => { const cs = String(i.color || '').split(/[،,+]|\s—\s/).map(x => colLbl(x.trim())).filter(Boolean); if (!cs.length) return; cs.forEach(c => { const o = m.get(c) || { n: c, q: 0, o: 0 }; o.q += Number(i.q) || 0; o.o++; m.set(c, o); }); }));
  return [...m.values()].sort((a, b) => b.q - a.q || b.o - a.o);
}
function topColorHtml(title, rs) {
  const top = colorQty(rs).slice(0, 8), mx = top.length ? top[0].q || 1 : 1;
  return `<div class="period"><h3>${title}</h3>${top.length ? top.map((x, i) => `<div style="margin:0 0 9px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><span>${i + 1}. ${esc(x.n)} <span style="color:var(--mute)">· ${x.o} فاتورة</span></span><b style="direction:ltr">× ${x.q}</b></div><div style="height:6px;border-radius:4px;background:var(--line);margin-top:3px"><i style="display:block;height:100%;width:${Math.max(4, Math.round(x.q / mx * 100))}%;border-radius:4px;background:linear-gradient(90deg,var(--gold-d),var(--gold))"></i></div></div>`).join('') : '<p class="hint" style="margin:0">لا توجد مبيعات بألوان مسجّلة.</p>'}</div>`;
}
function topSoldHtml(title, rs) {
  const top = itemQty(rs).slice(0, 7), mx = top.length ? top[0].q || 1 : 1;
  return `<div class="period"><h3>${title}</h3>${top.length ? top.map((x, i) => `<div style="margin:0 0 9px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><span>${i + 1}. ${esc(x.n)} <span style="color:var(--mute)">· ${x.o} فاتورة · ${fmt(x.v)} ر.س</span></span><b style="direction:ltr">× ${x.q}</b></div><div style="height:6px;border-radius:4px;background:var(--line);margin-top:3px"><i style="display:block;height:100%;width:${Math.max(4, Math.round(x.q / mx * 100))}%;border-radius:4px;background:linear-gradient(90deg,var(--gold-d),var(--gold))"></i></div></div>`).join('') : '<p class="hint" style="margin:0">لا توجد مبيعات.</p>'}</div>`;
}
function custTop(rs) {   // أكثر عميل يشتري: التجميع بالجوال الصالح، وإلا بالاسم؛ الترتيب بإجمالي المشتريات
  const m = new Map();
  rs.forEach(r => { const ph = normPhone(r.phone), nm = String(r.client || '').trim(), k = ph.length >= 9 ? 'p' + ph : (nm ? 'n' + nm : ''); if (!k) return;
    const o = m.get(k) || { n: nm || 'بدون اسم', ph: ph.length >= 9 ? ph : '', o: 0, q: 0, v: 0, d: '' }; if (nm && o.n === 'بدون اسم') o.n = nm;
    o.o++; o.v += Number(r.total) || 0; o.q += (r.items || []).reduce((a, i) => a + (Number(i.q) || 0), 0); if (String(r.date || '') > o.d) o.d = String(r.date || ''); m.set(k, o); });
  return [...m.values()].sort((a, b) => b.v - a.v || b.o - a.o);
}
function topCustHtml(title, rs) {
  const top = custTop(rs).slice(0, 10), mx = top.length ? top[0].v || 1 : 1;
  return `<div class="period"><h3>${title}</h3>${top.length ? top.map((x, i) => `<div style="margin:0 0 9px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><span>${i + 1}. ${esc(x.n)}${x.ph ? ' <span dir="ltr" style="color:var(--mute)">' + esc(x.ph) + '</span>' : ''}<br><span style="color:var(--mute)">${x.o} طلب · ${x.q} قطعة · آخر طلب ${esc(x.d)}</span></span><b style="direction:ltr">${fmt(x.v)}</b></div><div style="height:6px;border-radius:4px;background:var(--line);margin-top:3px"><i style="display:block;height:100%;width:${Math.max(4, Math.round(x.v / mx * 100))}%;border-radius:4px;background:linear-gradient(90deg,var(--gold-d),var(--gold))"></i></div></div>`).join('') : '<p class="hint" style="margin:0">لا توجد مبيعات.</p>'}</div>`;
}
// أقسام المتجر لكل قطعة (id ← قسم): تُقرأ من ITEMS في app.js المتجر وتُحفظ 6 ساعات؛ بدونها تظهر «غير مصنّف»
const SITEC_KEY = 'rax3d_sitec'; let SITEC = null; try { SITEC = JSON.parse(localStorage.getItem(SITEC_KEY) || 'null'); } catch (e) {}
async function loadSiteCats() {
  try {
    if (SITEC && SITEC.c && Date.now() - (SITEC.t || 0) < 6 * 3600e3) return;
    const t = await (await fetch('https://rax3d.com/app.js', { cache: 'no-store' })).text(), c = {}, re = /\{id:"([a-z0-9_]+)",cat:"([^"]+)"/g; let m;
    while ((m = re.exec(t))) c[m[1]] = m[2];
    if (Object.keys(c).length > 10) { SITEC = { t: Date.now(), c }; localStorage.setItem(SITEC_KEY, JSON.stringify(SITEC)); }
  } catch (e) {}
}
function catOfItem(it) {   // القطعة ← قسمها في المتجر: بمعرّفها (pid) أو باسمها كما في siteLine
  if (!SITEC || !SITEC.c || !SITEP) return '';
  let id = it.pid && SITEC.c[it.pid] ? it.pid : '';
  if (!id) { const nm0 = String(it.desc || '').split(' — ')[0].replace(/^طلب خاص:\s*/, '').trim().replace(/\s+/g, ' ').toLowerCase(), nm = NAME_ALIAS[nm0] || nm0; id = (SITEP.n || {})[nm] || ''; }
  return id && SITEC.c[id] || '';
}
function catQty(rs) {
  const m = new Map(); let un = 0;
  rs.forEach(r => (r.items || []).forEach(i => { const q = Number(i.q) || 0, v = Number(i.line) || 0, c = catOfItem(i); if (!c) { un += q; return; } const o = m.get(c) || { n: c, q: 0, v: 0, o: 0 }; o.q += q; o.v += v; o.o++; m.set(c, o); }));
  const l = [...m.values()].sort((a, b) => b.q - a.q || b.v - a.v); l.un = un; return l;
}
function topCatHtml(title, rs) {
  const top = catQty(rs), mx = top.length ? top[0].q || 1 : 1;
  return `<div class="period"><h3>${title}</h3>${top.length ? top.map((x, i) => `<div style="margin:0 0 9px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><span>${i + 1}. ${esc(x.n)} <span style="color:var(--mute)">· ${x.o} بند · ${fmt(x.v)} ر.س</span></span><b style="direction:ltr">× ${x.q}</b></div><div style="height:6px;border-radius:4px;background:var(--line);margin-top:3px"><i style="display:block;height:100%;width:${Math.max(4, Math.round(x.q / mx * 100))}%;border-radius:4px;background:linear-gradient(90deg,var(--gold-d),var(--gold))"></i></div></div>`).join('') + (top.un ? `<p class="hint" style="margin:6px 0 0">${top.un} قطعة غير مصنّفة (طلب خاص أو اسم لا يطابق قطعة بالمتجر).</p>` : '') : '<p class="hint" style="margin:0">' + (SITEC ? 'لا توجد مبيعات مصنّفة.' : 'جاري تحميل أقسام المتجر… أعد فتح التبويب بعد لحظات.') + '</p>'}</div>`;
}
function colorByCat(rs) {   // لكل قسم: ألوانه الأكثر مبيعًا بالعدد (السطر متعدد الألوان يُحسب لكل لون)
  const m = new Map();
  rs.forEach(r => (r.items || []).forEach(i => { const c = catOfItem(i), cs = String(i.color || '').split(/[،,+]|\s—\s/).map(x => colLbl(x.trim())).filter(Boolean); if (!c || !cs.length) return; const q = Number(i.q) || 0;
    const o = m.get(c) || { n: c, q: 0, cl: new Map() }; o.q += q; cs.forEach(x => o.cl.set(x, (o.cl.get(x) || 0) + q)); m.set(c, o); }));
  return [...m.values()].sort((a, b) => b.q - a.q).map(o => ({ n: o.n, q: o.q, cl: [...o.cl].sort((a, b) => b[1] - a[1]).slice(0, 3) }));
}
function topCatColorHtml(title, rs) {
  const l = colorByCat(rs);
  return `<div class="period"><h3>${title}</h3>${l.length ? l.map(x => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;border-top:1px solid var(--line);padding:7px 0"><b>${esc(x.n)}</b><span style="text-align:left">${x.cl.map(([c, q], i) => (i ? '<br>' : '') + esc(c) + ' <b dir="ltr">× ' + q + '</b>').join('')}</span></div>`).join('') : '<p class="hint" style="margin:0">' + (SITEC ? 'لا توجد مبيعات مصنّفة بألوان.' : 'جاري تحميل أقسام المتجر… أعد فتح التبويب بعد لحظات.') + '</p>'}</div>`;
}
function renderTop() {
  try { $('topSc').innerHTML = scBar(); } catch (e) {}
  const t = DATA.today, live = scLog().filter(isLive), m = live.filter(r => r.date >= dayOff(t, 29) && r.date <= t);
  $('topBody').innerHTML = topSoldHtml('🔥 القطع الأكثر مبيعًا (آخر 30 يومًا)', m) + topSoldHtml('🔥 القطع الأكثر مبيعًا (الإجمالي)', live) + topColorHtml('🎨 الألوان الأكثر مبيعًا (آخر 30 يومًا)', m) + topColorHtml('🎨 الألوان الأكثر مبيعًا (الإجمالي)', live) + topCustHtml('👤 أكثر العملاء شراءً (آخر 30 يومًا)', m) + topCatHtml('🗂️ الأقسام الأكثر مبيعًا (آخر 30 يومًا)', m) + topCatHtml('🗂️ الأقسام الأكثر مبيعًا (الإجمالي)', live) + topCatColorHtml('🎨 ألوان كل قسم الأكثر مبيعًا (آخر 30 يومًا)', m) + topCatColorHtml('🎨 ألوان كل قسم الأكثر مبيعًا (الإجمالي)', live) + topCustHtml('👤 أكثر العملاء شراءً (الإجمالي)', live);
}
document.querySelector('nav button[data-tab="top"]').addEventListener('click', () => { try { renderTop(); } catch (e) {} loadSiteCats().then(() => { if ($('top').classList.contains('on')) try { renderTop(); } catch (e) {} }); });
function dashHtml() {
  const t = DATA.today, live = scLog().filter(isLive), sum = (rs, k) => rs.reduce((a, r) => a + (Number(r[k]) || 0), 0);
  const cur = live.filter(r => r.date >= dayOff(t, 6) && r.date <= t), prev = live.filter(r => r.date >= dayOff(t, 13) && r.date <= dayOff(t, 7));
  const pc = sum(cur, 'profit'), pp = sum(prev, 'profit'), ch = pp > 0 ? Math.round((pc - pp) / pp * 100) : null;
  const trend = ch === null ? '<span style="color:var(--mute)">لا يوجد أسبوع سابق للمقارنة</span>' : `<span style="color:${ch >= 0 ? 'var(--good,#4CAF50)' : 'var(--bad,#e5533d)'}">${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch)}% عن الأسبوع الماضي (${fmt(pp)})</span>`;
  const top = itemProfits(live.filter(r => r.date >= dayOff(t, 29) && r.date <= t)).filter(x => x.p > 0).slice(0, 5), mx = top.length ? top[0].p : 1;
  // التنبيهات
  if (!STK) { try { stkLoadLocal(); } catch (e) {} }
  const low = (STK && STK.rows || []).filter(r => r.need);
  const late = live.filter(r => { const age = (new Date(t + 'T00:00:00') - new Date(String(r.date) + 'T00:00:00')) / 864e5, st = r.stage != null ? Number(r.stage) : (age > 10 ? 4 : 0); return st < 4 && age > 5 && age <= 60; });
  const al = [];
  if (low.length) al.push('🛒 <b>مطلوب شراؤه (من الجرد):</b> ' + esc(low.slice(0, 8).map(r => r.t + ' ' + r.c + (r.q === 0 ? ' (نفد)' : '')).join('، ')) + (low.length > 8 ? ' و' + (low.length - 8) + ' أخرى' : ''));
  { const oa = outColourAlertHtml(); if (oa) al.push(oa); }
  if (late.length) al.push('⏳ <b>طلبات مضى عليها أكثر من 5 أيام ولم تُسلَّم:</b> ' + late.slice(0, 8).map(r => 'ORD-' + esc(String(r.num))).join('، ') + (late.length > 8 ? ' و' + (late.length - 8) + ' أخرى' : '') + ' <span style="color:var(--mute)">(غيّر المرحلة من سجل الفواتير)</span>');
  const econ = econHtml(live.filter(r => r.date >= dayOff(t, 29) && r.date <= t));
  const oc = ORD_OK ? ordCounts() : null, ordCard = oc ? `<div class="period"><h3>📦 حالة طلبات الموقع</h3><div class="kv">${STAGES.map((n, i) => `<div>${esc(n)}<b>${oc[i]}</b></div>`).join('')}<div>الإجمالي<b>${ORD.length}</b></div></div></div>` : '';
  return `<div class="period"><h3>📊 أرباح آخر 7 أيام</h3><div style="font-size:30px;font-weight:600;direction:ltr;text-align:right">${fmt(pc)} <small style="font-size:14px;font-weight:400;color:var(--mute)">ر.س</small></div>
    <div style="font-size:13px;margin:4px 0 10px">${trend}</div>
    <div class="kv"><div>الفواتير<b>${cur.length}</b></div><div>المبيعات<b>${fmt(sum(cur, 'total'))}</b></div><div>متوسط الفاتورة<b>${cur.length ? fmt(sum(cur, 'total') / cur.length) : 0}</b></div></div></div>
  <div class="period"><h3>🏆 القطع الأكثر ربحًا (آخر 30 يومًا)</h3>${top.length ? top.map((x, i) => `<div style="margin:0 0 9px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><span>${i + 1}. ${esc(x.n)} <span style="color:var(--mute)">× ${x.q}</span></span><b style="direction:ltr">${fmt(x.p)}</b></div><div style="height:6px;border-radius:4px;background:var(--line);margin-top:3px"><i style="display:block;height:100%;width:${Math.max(4, Math.round(x.p / mx * 100))}%;border-radius:4px;background:linear-gradient(90deg,var(--gold-d),var(--gold))"></i></div></div>`).join('') : '<p class="hint" style="margin:0">لا توجد مبيعات في آخر 30 يومًا.</p>'}</div>
  ${ordCard}${econ}
  <div class="period"><h3>🔔 تنبيهات</h3>${al.length ? al.map(x => '<p style="margin:0 0 8px;line-height:1.8;font-size:13px">' + x + '</p>').join('') : '<p class="hint" style="margin:0">✅ لا توجد تنبيهات: لا نقص في الألوان ولا طلبات متأخرة.</p>'}</div>`;
}
function remStatCard() {   // بطاقة «ربح ريمدي»: المبيعات، العمولة، الصافي لنا (كل الفواتير السليمة)
  const rs = DATA.log.filter(r => isLive(r) && isRem(r)); if (!rs.length) return SC === 'rem' ? '<div class="period"><h3>' + REM_LOGO + '</h3><p class="hint" style="margin:0">لا فواتير من باركود ريمدي بعد.</p></div>' : '';
  const t = DATA.today, m = t.slice(0, 7), sum = (a, f) => a.reduce((x, r) => x + f(r), 0), blk = (n, a) => `<div class="period"><h3>${n}</h3><div class="kv"><div>الفواتير<b>${a.length}</b></div><div>مبيعات ريمدي<b>${fmt(sum(a, r => r2(remBase(r))))}</b></div><div>عمولة ريمدي (25%)<b style="color:#e08a2e">${fmt(sum(a, remComm))}</b></div><div>ربحنا قبل العمولة<b>${fmt(sum(a, remProfit))}</b></div><div>صافي ربحنا بعد العمولة<b style="color:var(--good)">${fmt(sum(a, r => remProfit(r) - remComm(r)))}</b></div></div></div>`;
  return blk(REM_LOGO + ' ربح — هذا الشهر', rs.filter(r => String(r.date).startsWith(m))) + blk(REM_LOGO + ' ربح — الإجمالي', rs);
}
document.addEventListener('click', e => { const b = e.target.closest('#statSc [data-sc]'); if (!b) return; SC = b.dataset.sc; renderStats(); });
document.addEventListener('click', e => { const b = e.target.closest('#topSc [data-sc]'); if (!b) return; SC = b.dataset.sc; renderTop(); });
function renderStats() {
  try { initRepDates(); } catch (e) {}
  const t = DATA.today, [y, m] = t.split('-');
  const d0 = new Date(t + 'T00:00:00'); d0.setDate(d0.getDate() - 6);
  const wk = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0') + '-' + String(d0.getDate()).padStart(2, '0');
  const periods = [
    ['أسبوعي (آخر 7 أيام)', r => r.date >= wk && r.date <= t],
    ['شهري (هذا الشهر)', r => r.date.startsWith(y + '-' + m)],
    ['سنوي (هذه السنة)', r => r.date.startsWith(y)]
  ];
  try { $('statSc').innerHTML = scBar() + (SC !== 'all' ? '' : '') ; } catch (e) {}
  try { $('statDash').innerHTML = remStatCard() + dashHtml(); } catch (e) { $('statDash').innerHTML = ''; }
  try { renderPoll(); } catch (e) {}
  try { renderLoy(); } catch (e) {}
  $('statList').innerHTML = statsChartHtml();
  $('statPeriods').innerHTML = periods.map(([name, f]) => {
    const rs = scLog().filter(r => isLive(r) && f(r)), s = k => rs.reduce((a, r) => a + r[k], 0);
    return `<div class="period"><h3>${name}</h3><div class="kv">
      <div>الفواتير<b>${rs.length}</b></div><div>القطع<b>${s('qty')}</b></div><div>المبيعات<b>${fmt(s('total'))}</b></div>
      <div>الخصومات<b>${fmt(s('disc'))}</b></div><div>خصم عن المقترح<b>${fmt(rs.reduce((t, r) => t + Math.max(0, gapOf(r)), 0))}</b></div><div>صافي الربح<b>${fmt(s('profit'))}</b></div>
      <div>متوسط الفاتورة<b>${rs.length ? fmt(s('total') / rs.length) : 0}</b></div><div>🧾 مشتريات داخلية<b style="color:#e08a2e">${fmt(buysIn(f))}</b></div><div>الربح بعد المشتريات<b style="color:${s('profit') - buysIn(f) < 0 ? 'var(--bad)' : 'inherit'}">${fmt(s('profit') - buysIn(f))}</b></div><div>⭐ نقاط الولاء<b>${rs.reduce((a, r) => a + pts(r), 0)}</b></div></div>${gapVsProfitHtml(rs.reduce((t, r) => t + Math.max(0, gapOf(r)), 0), s('profit'))}</div>`;
  }).join('') + loyaltyCard();
}


// ================= v17: حفظ الملفات في تطبيق «الملفات» =================
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zip(files) {
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  files.forEach(([name, text]) => {
    const n = enc.encode(name), d = text instanceof Uint8Array ? text : enc.encode(text), c = crc32(d);
    const common = [...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(n.length), ...u16(0)];
    const head = new Uint8Array([...u32(0x04034b50), ...common]);
    parts.push(head, n, d);
    cen.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...common, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), n);
    off += head.length + n.length + d.length;
  });
  const cenLen = cen.reduce((a, x) => a + x.length, 0);
  return new Blob([...parts, ...cen, new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cenLen), ...u32(off), ...u16(0)])],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function chartPng(title, cats, series) {   // رسم بياني أعمدة على خلفية بيضاء → PNG
  const W = 1000, H = 560, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), F = '"IBM Plex Sans Arabic","Geeza Pro",Tahoma,Arial,sans-serif';
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#1a1a1a'; c.font = '700 30px ' + F; c.fillText(title, W / 2, 34);
  // مفتاح الألوان
  let lx = W / 2 + 110; series.forEach(se => { c.fillStyle = se.color; c.fillRect(lx - 9, 74, 18, 18); c.fillStyle = '#333'; c.font = '400 20px ' + F; c.textAlign = 'right'; c.fillText(se.name, lx - 24, 84); c.textAlign = 'center'; lx -= 220; });
  const L = 70, R = W - 30, T = 115, B = H - 70, all = series.flatMap(se => se.vals);
  const max = Math.max(1, ...all), min = Math.min(0, ...all), span = max - min || 1, y = v => B - (v - min) / span * (B - T);
  c.strokeStyle = '#e6e6e6'; c.lineWidth = 1; c.fillStyle = '#777'; c.font = '400 16px Arial'; c.textAlign = 'right';
  for (let k = 0; k <= 4; k++) { const v = min + span * k / 4, yy = y(v); c.beginPath(); c.moveTo(L, yy); c.lineTo(R, yy); c.stroke(); c.fillText(Math.round(v).toLocaleString('en-US'), L - 8, yy); }
  c.strokeStyle = '#999'; c.beginPath(); c.moveTo(L, y(0)); c.lineTo(R, y(0)); c.stroke();
  const n = cats.length || 1, slot = (R - L) / n, bw = Math.min(46, slot / (series.length + 1));
  cats.forEach((cat, i) => {
    const cx = R - slot * (i + 0.5);   // من اليمين لليسار
    series.forEach((se, k) => {
      const v = se.vals[i] || 0, x0 = cx + bw * series.length / 2 - (k + 1) * bw + 2;
      const top = Math.min(y(v), y(0)), h = Math.abs(y(v) - y(0));
      c.fillStyle = v < 0 ? '#e05545' : se.color; c.fillRect(x0, top, bw - 4, Math.max(h, v ? 1 : 0));
      if (v) { c.fillStyle = '#222'; c.font = '700 16px Arial'; c.textAlign = 'center'; c.fillText(Math.round(v).toLocaleString('en-US'), x0 + (bw - 4) / 2, v < 0 ? top + h + 12 : top - 12); }
    });
    c.fillStyle = '#333'; c.font = '400 18px ' + F; c.textAlign = 'center'; c.fillText(cat, cx, B + 26);
  });
  const url = cv.toDataURL('image/png'), bin = atob(url.split(',')[1]), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes: bytes, w: W, h: H };
}
// sheets: [{name, cols:[عرض], rows:[[...]] , head:[أرقام صفوف العناوين]}]
function makeXlsx(sheets) {
  const x = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const col = i => { let s = ''; i++; while (i) { s = String.fromCharCode(65 + (i - 1) % 26) + s; i = Math.floor((i - 1) / 26); } return s; };
  const files = [
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
      sheets.map((sh, i) => sh.chart ? `<Override PartName="/xl/drawings/drawing${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>` : '').join('') + '</Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      sheets.map((sh, i) => `<sheet name="${x(sh.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
      `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="2"><font><sz val="11"/><name val="Arial"/><family val="2"/><charset val="178"/></font><font><b/><sz val="11"/><color rgb="FFE0B64A"/><name val="Arial"/><family val="2"/><charset val="178"/></font></fonts>' +
      '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF111111"/></patternFill></fill></fills>' +
      '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment readingOrder="2"/></xf>' +
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="right" readingOrder="2"/></xf>' +
      '<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/>' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="right" readingOrder="2"/></xf>' +
      '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']
  ];
  sheets.forEach((sh, i) => {
    const rows = sh.rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((v, ci) => {
      const ref = col(ci) + (ri + 1), st = (sh.head || [0]).includes(ri) ? ' s="1"' : '';
      if (v === '' || v === null || v === undefined) return st ? `<c r="${ref}"${st}/>` : '';
      if (typeof v === 'number' && isFinite(v)) return `<c r="${ref}"${st || (Number.isInteger(v) ? ' s="2"' : ' s="4"')}><v>${v}</v></c>`;
      return `<c r="${ref}" t="inlineStr"${st || ' s="3"'}><is><t xml:space="preserve">${x(v)}</t></is></c>`;
    }).join('') + '</row>').join('');
    if (sh.chart) {   // الرسم البياني كصورة داخل الملف (تظهر في أي برنامج، حتى معاينة الإيميل)
      const n = i + 1, ch = sh.chart;
      const png = chartPng(ch.title, ch.rows.map(r => String(sh.rows[r][0])), ch.series.map(se => ({ name: String(sh.rows[0][se.col]), color: '#' + se.color, vals: ch.rows.map(r => Number(sh.rows[r][se.col]) || 0) })));
      files.push([`xl/media/image${n}.png`, png.bytes]);
      const ncol = Math.max(1, (sh.cols || []).length || sh.rows[0].length), wpx = (sh.cols || []).slice(0, ncol).reduce((t, w) => t + Math.round(w * 7 + 5), 0) || 700;
      const nrow = Math.ceil(wpx * png.h / png.w / 20), a = { col: 0, row: sh.rows.length + 2 };
      sh.chartRows = { from: a.row, to: a.row + nrow };   // صفوف فاضية تحت الجدول مخصصة للرسم
      const cx = Math.round(wpx * 9525), cy = Math.round(nrow * 20 * 9525);
      files.push([`xl/drawings/drawing${n}.xml`, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${a.col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${a.row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${a.col + ncol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${a.row + nrow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>` +
        `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Chart ${n}" descr="${x(ch.title)}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>` +
        `<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>` +
        `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>`]);
      files.push([`xl/drawings/_rels/drawing${n}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${n}.png"/></Relationships>`]);
      files.push([`xl/worksheets/_rels/sheet${n}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${n}.xml"/></Relationships>`]);
    }
    files.push([`xl/worksheets/sheet${i + 1}.xml`, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView rightToLeft="1" workbookViewId="0">' + (sh.chart ? '' : '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>') + '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>' +
      (sh.cols ? '<cols>' + sh.cols.map((w, ci) => `<col min="${ci + 1}" max="${ci + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>' : '') +
      `<sheetData>${rows}${sh.chartRows ? Array.from({ length: sh.chartRows.to - sh.chartRows.from + 1 }, (_, k) => `<row r="${sh.chartRows.from + k + 1}" ht="15" customHeight="1"/>`).join('') : ''}</sheetData>` + (sh.chart ? '<drawing r:id="rId1"/>' : '') + '</worksheet>']);
  });
  return zip(files);
}

// يحفظ الملف: في الآيفون تطلع قائمة المشاركة ← «حفظ في الملفات» ← مجلد RAX3D
const mailedFiles = new Set();
function fileSubject(name) {
  const n = name.replace(/\.[a-z]+$/i, '');
  return /\.pdf$/i.test(name) ? '📄 ' + n : /\.xlsx$/i.test(name) ? (/إحصائيات/.test(n) ? '📈 ' : '📊 ') + n : /\.json$/i.test(name) ? '📦 ' + n : '📎 ' + n;
}
function mailName(name) {   // اسم إنجليزي للمرفق عشان خدمة الإيميل ما تحذفه
  if (/^RAX3D-Purchase-/.test(name)) return name;
  const num = (name.match(/فاتورة\s+(\d+)/) || [])[1], date = (name.match(/\d{4}-\d{2}-\d{2}/) || [todayStr()])[0], ext = (name.match(/\.[a-z]+$/i) || [''])[0].toLowerCase();
  if (num) return 'RAX3D-Invoice-' + num + (/محذوفة/.test(name) ? '-DELETED' : '') + '.pdf';
  if (/سجل/.test(name)) return 'RAX3D-Invoices-Log-' + date + ext;
  if (/إحصائيات/.test(name)) return 'RAX3D-Statistics-' + date + ext;
  if (/نسخة/.test(name)) return 'RAX3D-Backup-' + date + ext;
  return ('RAX3D-' + name.replace(/[^\x20-\x7e]/g, '').replace(/[^\w.-]+/g, '-')).replace(/-+/g, '-');
}
function mailFile(blob, name, subject, fields) {   // نسخة من أي ملف يحفظه الدعم الفني تنرسل للإيميل
  if (loadDb().role !== 'admin') return;
  mailedFiles.add(name);
  const an = mailName(name);
  notify(subject || fileSubject(name), { 'الرسالة': (fields && fields.msg) || ('📎 الملف مرفق: ' + an) }, { blob: new Blob([blob], { type: /\.pdf$/i.test(an) ? 'application/pdf' : blob.type || 'application/octet-stream' }), name: an })
    .then(r => toast(r === 'sent' ? '📧 انرسلت نسخة لإيميلك' : r === 'activate' ? '📧 فعّل إيميلك أول مرة (رسالة FormSubmit)' : '⚠️ ما انرسل الإيميل — تأكد من الإنترنت'));
}
let fileCaption = '';   // نص يُرسل مع الملف عند المشاركة (مثل رابط المتابعة مع الفاتورة)
function deliverFile(blob, name, cap) {
  if (!mailedFiles.has(name)) mailFile(blob, name);
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    if (cap) { try { navigator.clipboard && navigator.clipboard.writeText(cap); } catch (_) {} }   // نسخة احتياطية: واتساب أحيانًا يتجاهل النص مع الملف فيُلصق
    return navigator.share(cap ? { files: [file], text: cap } : { files: [file] }).then(() => true).catch(e => { if (e && e.name === 'AbortError') return false; throw e; });
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  return Promise.resolve(true);
}
const safeName = t => String(t).replace(/[\\/:*?"<>|]+/g, '-').trim();

// تحميل PDF من Drive وتجهيزه (يحتاج ضغطتين لأن الآيفون يطلب أن تكون المشاركة بضغطة مباشرة)
function fetchPdf(num, cb, internal) {
  const db = loadDb(), id = String(num), pick = L => id.indexOf(':') > 0 ? (L || []).find(x => rk(x) === id) : (L || []).slice().reverse().find(x => String(x.num) === id);
  // مدخل البيانات يشوف فواتير الموقع والبرنامج من النسخة السحابية (DATA.log) وهي مو في قاعدة جواله المحلية، فنرجع لها إذا ما لقينا الفاتورة محلياً
  const r = pick(db.log) || (typeof DATA !== 'undefined' && DATA ? pick(DATA.log) : null);
  if (!r) { cb(new Error('الفاتورة غير موجودة')); return; }
  if (internal) { internalPdf(r).then(o => cb(null, o.blob, safeName('فاتورة داخلية ريمدي ' + r.num + '.pdf'), o.preview)).catch(e => cb(e)); return; }
  invoicePdf(r, isLive(r) ? null : { label: 'ملغاة', sub: 'تاريخ الإلغاء ' + (r.voidAt || '') }).then(o => cb(null, o.blob, safeName('فاتورة ' + r.num + (r.client ? ' - ' + r.client : '') + '.pdf'), o.preview))
    .catch(e => cb(e));
}
let readyFile = null;
function openFileSheet(title, msg) {
  readyFile = null; fileCaption = ''; $('filePrev').style.display = 'none'; $('fileTitle').textContent = title; $('fileMsg').textContent = msg || '';
  const b = $('fileGo'); b.disabled = true; b.textContent = 'جاري التجهيز…'; $('fileDl').hidden = true; $('fileSheet').classList.add('on');
}
function fileReady(blob, name, prev) {
  readyFile = { blob, name }; const b = $('fileGo'); b.disabled = false; b.textContent = '💾 حفظ / مشاركة / طباعة';
  if (prev) { $('filePrev').src = prev; $('filePrev').style.display = 'block'; }
  $('fileMsg').textContent = name;
}
$('fileGo').onclick = () => {
  if (!readyFile) return;
  deliverFile(readyFile.blob, readyFile.name, fileCaption).then(ok => { if (ok) $('fileSheet').classList.remove('on'); })
    .catch(e => { $('fileMsg').textContent = 'تعذّر الحفظ: ' + ((e && e.message) || e); });
};
$('fileClose').onclick = () => $('fileSheet').classList.remove('on');
$('fileDl').onclick = () => {   // v217: تحميل الملف كما هو (بدون مشاركة ولا طباعة)
  if (!readyFile) return; const a = document.createElement('a'); a.href = URL.createObjectURL(readyFile.blob); a.download = readyFile.name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  toast('⬇️ تم تحميل ' + readyFile.name);
};

function invFields(r) {
  return { 'رقم الفاتورة': r.num, 'التاريخ': r.date, 'العميل': r.client || '—', 'الجوال': r.phone || '—', 'القطع': r.desc,
    'الخصم': fmt(r.disc) + ' ريال', 'المجموع': fmt(r.total) + ' ريال', 'نقاط الولاء': (l => l ? '+' + l.earned + ' (الرصيد ' + l.balance + ')' : '—')(r.phone ? loyalty(r.phone, r) : null), 'صافي الربح': fmt(r.profit) + ' ريال', 'أنشأها': r.by === 'partner' ? 'مدخل البيانات' : 'الدعم الفني' };
}
function mailInvoice(id, kind) {
  if (loadDb().role !== 'admin') return;
  fetchPdf(id, (err, blob, name) => {
    const r = loadDb().log.slice().reverse().find(x => String(id).indexOf(':') > 0 ? rk(x) === id : String(x.num) === String(id)); if (!r) return;
    const subj = (kind === 'edit' ? '✏️ تعديل الفاتورة رقم ' : '🧾 فاتورة جديدة رقم ') + r.num + (r.client ? ' — ' + r.client : '') + ' — ' + fmt(r.total) + ' ريال';
    if (err) { notify(subj, invFields(r)); return; }
    mailFile(blob, name, subj, { msg: '📎 مرفق ملف الفاتورة رقم ' + r.num + ' بصيغة PDF' });
  });
}
function savePdf(num, cap, internal) {
  openFileSheet((internal ? 'فاتورة داخلية رقم ' : 'فاتورة رقم ') + String(num).split(':').pop(), internal ? 'للاستخدام الداخلي فقط، لا تُرسل للعميل' : cap ? 'ستُرسل الفاتورة مع رابط المتابعة' : ''); fileCaption = internal ? '' : cap || '';
  fetchPdf(num, (err, blob, name, prev) => {
    if (err) { $('fileMsg').textContent = 'تعذّر تجهيز الـ PDF: ' + ((err && err.message) || err); $('fileGo').textContent = 'غير متاح'; return; }
    fileReady(blob, name, prev);
  }, internal);
}
// ===== السجل (11-21): أرشيف نظيف للقراءة فقط؛ الإدارة والمتابعة والتعديل في تبويب «الطلبات» =====
let LOG_LIM = 60, LOG_SC = 'all';
function renderLog() {
  if (!DATA) return;
  const q = $('lq').value.trim().toLowerCase(), all = DATA.log.slice().sort((a, b) => (Number(b.num) || 0) - (Number(a.num) || 0));
  const remN = all.filter(isRem).length, raxN = all.filter(r => !isRem(r) || remMixed(r)).length;   // 201: الطلب المختلط يُعدّ في القسمين
  $('logSc').innerHTML = [['all', '🔀 راكس + ريمدي مع بعض', all.length], ['rem', '<span class="rlg"><img src="remedy-logo.png" alt="ريمدي"></span>', remN], ['rax', 'راكس فقط', raxN]].map(([k, n, c]) => `<button type="button" data-lsc="${k}" class="${LOG_SC === k ? 'save' : 'ghost'}">${n}<b>${c}</b></button>`).join('');
  const rows = all.flatMap(r => LOG_SC !== 'all' && remMixed(r) ? [remPart(r, LOG_SC === 'rem')] : LOG_SC === 'all' || (LOG_SC === 'rem') === isRem(r) ? [r] : []).filter(r => (!q || ((r.client || '') + ' ' + (r.phone || '') + ' ' + r.num + ' ' + (r.desc || '')).toLowerCase().includes(q)));
  const shown = rows.slice(0, LOG_LIM), live = rows.filter(isLive), sale = live.reduce((a, r) => a + (Number(r.total) || 0), 0);
  $('logCount').innerHTML = rows.length ? `${rows.length} فاتورة<span class="adm"> · المبيعات ${fmt(sale)} ريال</span>` : '';
  $('logList').innerHTML = rows.length ? shown.map(r => `<div class="lg${isLive(r) ? '' : ' x'}"><span><span class="no">ORD-${esc(String(r.num))}</span> &nbsp; <b>${esc(r.client || 'بدون اسم')}</b>${isRem(r) ? ' <span class="rlg"><img src="remedy-logo.png" alt="ريمدي"></span>' : ''}${r._part ? ' <span class="tag">' + (r._part === 'rem' ? 'قطع ريمدي من طلب مختلط' : 'قطع راكس من طلب مختلط مع ريمدي') + '</span>' : ''}${isLive(r) ? '' : ' <span class="tag" style="color:var(--bad);border-color:var(--bad)">ملغاة</span>'}</span><span class="amt">${fmt(Number(r.total) || 0)} ريال</span><span class="d">${esc(r.date || '')}${r.phone ? ' · ' + esc(r.phone) : ''} · ${r._part ? esc(r.desc || '') : remDescHtml(r)}</span><button class="pdf" data-dl="1" data-num="${esc(rk(r))}">📄 PDF</button>${isRem(r) || r._part ? `<button class="pdf adm" data-dli="${esc(rk(r))}">🧾 داخلية</button>` : ''}</div>`).join('') + (rows.length > shown.length ? `<button type="button" class="ghost" data-lmore="1" style="margin:10px 0">عرض المزيد (${rows.length - shown.length})</button>` : '')
    : '<div class="empty">' + (q ? 'لا توجد فاتورة تطابق البحث' : 'لا توجد فواتير بعد.') + '</div>';
}
$('logSc').addEventListener('click', e => { const b = e.target.closest('[data-lsc]'); if (!b) return; LOG_SC = b.dataset.lsc; LOG_LIM = 60; renderLog(); });
$('lq').oninput = () => { LOG_LIM = 60; renderLog(); };
$('logList').addEventListener('click', e => { if (e.target.closest('[data-lmore]')) { LOG_LIM += 60; renderLog(); return; } const bi = e.target.closest('[data-dli]'); if (bi) { savePdf(bi.dataset.dli, '', true); return; } const b = e.target.closest('[data-dl]'); if (b) savePdf(b.dataset.num); });
// سجل الفواتير (Excel)
function buildLogXlsx(log, title) {
  const admin = DATA.role === 'admin';
  const head = ['رقم الفاتورة', 'التاريخ', 'اسم العميل', 'الجوال', 'نقاط الولاء', 'الوصف', 'العدد', 'الخصم', 'المجموع النهائي'].concat(admin ? ['صافي الربح', 'السعر المقترح'] : []);
  const rows = log.map(r => { const v = isLive(r); return [Number(r.num) || r.num, r.date, r.client, r.phone, pts(r), (v ? '' : '[ملغاة] ') + r.desc, r.qty, v ? r.disc : 0, v ? r.total : 0].concat(admin ? [v ? r.profit : 0, r.sugg || ''] : []); });
  return makeXlsx([{ name: title || 'سجل الفواتير', rows: [head].concat(rows), cols: [11, 12, 20, 14, 11, 40, 8, 10, 14].concat(admin ? [12, 13] : []) }]);
}
$('dlLog').onclick = () => {
  if (!DATA) return;
  deliverFile(buildLogXlsx(DATA.log), 'سجل فواتير RAX3D ' + DATA.today + '.xlsx').catch(e => alert('تعذّر الحفظ: ' + ((e && e.message) || e)));
};
$('dlRem').onclick = () => {
  if (!DATA) return;
  const L = DATA.log.filter(isRem);
  if (!L.length) return alert('لا توجد طلبات Remedy بعد');
  deliverFile(buildLogXlsx(L, 'سجل Remedy'), 'سجل Remedy ' + DATA.today + '.xlsx').catch(e => alert('تعذّر الحفظ: ' + ((e && e.message) || e)));
};
const sumK = (rs, k) => Math.round(rs.reduce((a, r) => a + (Number(r[k]) || 0), 0) * 100) / 100;
const statLine = (name, rs) => [name, rs.length, sumK(rs, 'qty'), sumK(rs, 'total'), sumK(rs, 'disc'), sumK(rs, 'profit'), rs.length ? Math.round(sumK(rs, 'total') / rs.length * 100) / 100 : 0];
const STAT_HEAD = ['الفترة', 'الفواتير', 'القطع', 'المبيعات', 'الخصومات', 'صافي الربح', 'متوسط الفاتورة'];
const CHART_SERIES = [{ col: 3, color: 'E0B64A' }, { col: 5, color: '4CAF50' }];
function monthsSheet() {
  const L = DATA.log.filter(isLive), months = [...new Set(L.map(r => String(r.date).slice(0, 7)).concat(lastMonths(6)))].sort().map(mo => statLine(monthName(mo), L.filter(r => String(r.date).startsWith(mo))));
  return { name: 'حسب الشهر', rows: [['الشهر'].concat(STAT_HEAD.slice(1))].concat(months), cols: [16, 10, 10, 13, 12, 13, 15],
    chart: { title: 'المبيعات وصافي الربح حسب الشهر', rows: months.map((_, k) => k + 1), series: CHART_SERIES } };
}
function buildStatsXlsx() {
  const t = DATA.today, [y, m] = t.split('-');
  const d0 = new Date(t + 'T00:00:00'); d0.setDate(d0.getDate() - 6);
  const wk = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0') + '-' + String(d0.getDate()).padStart(2, '0');
  const L = DATA.log.filter(isLive);
  const periods = [statLine('اليوم', L.filter(r => r.date === t)), statLine('آخر 7 أيام', L.filter(r => r.date >= wk && r.date <= t)),
    statLine('هذا الشهر', L.filter(r => r.date.startsWith(y + '-' + m))), statLine('هذه السنة', L.filter(r => r.date.startsWith(y))), statLine('الإجمالي', L)];
  const g = DATA.goal || {};
  const extra = [[], ['هدف المبيعات', g.goal || ''], ['الخسارة عن السعر المقترح', g.gap || 0], ['تاريخ التقرير', t]];
  return makeXlsx([
    { name: 'الإحصائيات', rows: [STAT_HEAD].concat(periods, extra), cols: [26, 10, 10, 13, 12, 13, 15],
      chart: { title: 'المبيعات وصافي الربح حسب الفترة', rows: [1, 2, 3, 4, 5], series: CHART_SERIES } },
    monthsSheet()
  ]);
}
function buildMonthStatsXlsx(ym) {   // إحصائيات شهر معيّن: كل يوم + الإجمالي + رسم بياني
  const rs = DATA.log.filter(r => isLive(r) && String(r.date).startsWith(ym));
  const days = [...new Set(rs.map(r => r.date))].sort().map(d => statLine(d, rs.filter(r => r.date === d)));
  const rows = [['اليوم'].concat(STAT_HEAD.slice(1))].concat(days.length ? days : [['لا توجد فواتير في هذا الشهر']], [statLine('إجمالي ' + monthName(ym), rs)]);
  const g = DATA.goal || {};
  rows.push([], ['هدف المبيعات الحالي', g.goal || ''], ['تاريخ التقرير', DATA.today]);
  return makeXlsx([
    Object.assign({ name: 'ملخص ' + monthName(ym), rows: rows, cols: [22, 10, 10, 13, 12, 13, 15] },
      days.length ? { chart: { title: 'المبيعات وصافي الربح — ' + monthName(ym), rows: days.map((_, k) => k + 1), series: CHART_SERIES } } : {}),
    monthsSheet()
  ]);
}

// v117: «تحليل الوضع الكامل» — ملف HTML واحد (رسوم + جداول + تحليلات) لفترة من/إلى، يُفتح بالمتصفح ويُطبع PDF
const PAY_LBL = { bank: 'تحويل بنكي', cod: 'الدفع عند الاستلام', cash: 'نقدًا', online: 'دفع إلكتروني', paid: 'مدفوعة (تأكيد يدوي)' };
function repChartSvg(labels, a, b, c) {
  const W = 680, H = 250, top = 24, base = 210, n = labels.length, slot = (W - 30) / n, bw = Math.max(3, Math.min(20, slot / 3 - 1.5));
  const max = Math.max(1, ...a, ...b.map((v, i) => v + (c[i] || 0)), ...c), hgt = v => Math.max(0, v) / max * (base - top), showV = n <= 12;
  let g = `<line x1="15" y1="${base}" x2="${W - 15}" y2="${base}" stroke="#bbb"/>`;
  for (let k = 1; k <= 4; k++) { const yy = base - (base - top) * k / 4; g += `<line x1="15" y1="${yy}" x2="${W - 15}" y2="${yy}" stroke="#eee"/><text x="${W - 12}" y="${yy - 2}" font-size="9" fill="#999" text-anchor="end">${fmtN(max * k / 4)}</text>`; }
  const step = Math.ceil(n / 14);
  labels.forEach((l, i) => {
    const cx = W - 25 - slot * (i + 0.5), xs = [cx + bw / 2 + 1, cx - bw / 2, cx - bw * 1.5 - 1], vals = [a[i], b[i], c[i]], cols = ['#c9a24b', b[i] < 0 ? '#d0523f' : '#3f9f6b', '#d0523f'];
    vals.forEach((v, k) => { const h = hgt(v); g += `<rect x="${xs[k]}" y="${base - h}" width="${bw}" height="${h}" rx="2" fill="${cols[k]}"/>` + (showV && v ? `<text x="${xs[k] + bw / 2}" y="${base - h - 3}" font-size="8" fill="#555" text-anchor="middle">${fmtN(v)}</text>` : ''); });
    if (c[i] > 0 && b[i] >= 0) { const hb = hgt(b[i]), hx = hgt(b[i] + c[i]) - hb; g += `<rect x="${xs[1]}" y="${base - hb - hx}" width="${bw}" height="${hx}" rx="2" fill="none" stroke="#3f9f6b" stroke-dasharray="2 2"/>`; }
    if (i % step === 0) g += `<text x="${cx}" y="${base + 16}" font-size="10" fill="#666" text-anchor="middle">${esc(l)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block">${g}</svg>`;
}
function buildAnalysisHtml(from, to) {
  const L = DATA.log.filter(r => isLive(r) && r.date >= from && r.date <= to), sm = (a, f) => a.reduce((t, r) => t + (+f(r) || 0), 0);
  const gp = r => Math.max(0, gapOf(r)), pieces = r => sm(r.items || [], i => i.gift ? 0 : i.q);
  const sales = sm(L, r => r.total), profit = sm(L, r => r.profit), loss = sm(L, gp), disc = sm(L, r => r.disc), margin = profit + loss;
  const pct = (a, b) => b > 0 ? (a / b * 100).toFixed(1) + '%' : '—';
  const days = []; { const d = new Date(from + 'T00:00:00'), e = new Date(to + 'T00:00:00'); while (d <= e && days.length < 800) { days.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); d.setDate(d.getDate() + 1); } }
  const mode = days.length <= 14 ? 'd' : days.length <= 90 ? 'w' : 'm', monthly = mode === 'm', dIdx = {}; days.forEach((d, i) => { dIdx[d] = i; });
  const keyOf = mode === 'm' ? (d => d.slice(0, 7)) : mode === 'w' ? (d => days[Math.floor((dIdx[d] || 0) / 7) * 7]) : (d => d), keys = [...new Set(days.map(keyOf))];
  const lab = k => mode === 'm' ? monthName(k) : (mode === 'w' ? 'من ' : '') + (+k.slice(8) + '/' + +k.slice(5, 7)), unit = mode === 'm' ? 'شهر' : mode === 'w' ? 'أسبوع' : 'يوم', unitAdv = mode === 'm' ? 'شهريًا' : mode === 'w' ? 'أسبوعيًا' : 'يوميًا';
  const bk = keys.map(k => { const rs = L.filter(r => keyOf(r.date) === k); return { k, n: rs.length, pcs: sm(rs, pieces), sales: sm(rs, r => r.total), profit: sm(rs, r => r.profit), loss: sm(rs, gp) }; });
  const th = hs => '<tr>' + hs.map(h => '<th>' + h + '</th>').join('') + '</tr>', td = cs => '<tr>' + cs.map(c => '<td>' + c + '</td>').join('') + '</tr>';
  const table = (hs, rows) => '<table><thead>' + th(hs) + '</thead><tbody>' + (rows.length ? rows.join('') : '<tr><td colspan="' + hs.length + '" class="mute">لا توجد بيانات</td></tr>') + '</tbody></table>';
  // القطع
  const pm = {}; L.forEach(r => (r.items || []).forEach(i => { if (i.gift || !(+i.line > 0)) return; const k = i.desc, o = pm[k] || (pm[k] = { q: 0, sales: 0, profit: 0 }); o.q += +i.q || 0; const net = (+i.line || 0) * (1 - (+i.dp || 0) / 100); o.sales += net; o.profit += net - (+i.cost || 0) * (+i.q || 0); }));
  const prods = Object.entries(pm).sort((a, b) => b[1].sales - a[1].sales);
  // المصدر والدفع والحالة
  const src = r => r.online ? 'المتجر' : r.by === 'partner' ? 'مدخل البيانات' : 'الدعم الفني', grp = f => { const m = {}; L.forEach(r => { const k = f(r), o = m[k] || (m[k] = { n: 0, sales: 0, profit: 0 }); o.n++; o.sales += +r.total || 0; o.profit += +r.profit || 0; }); return Object.entries(m).sort((a, b) => b[1].sales - a[1].sales); };
  const grpRows = m => m.map(([k, o]) => td([esc(k), o.n, fmt(o.sales), fmt(o.profit), pct(o.profit, o.sales)]));
  const unpaid = L.filter(r => !r.paid), unacct = L.filter(r => !r.acct);
  // خصومات
  const gaps = L.filter(r => gp(r) > 0.005).sort((a, b) => gp(b) - gp(a));
  const belowCost = L.filter(r => Number(r.profit) < -0.005);
  // ملاحظات آلية (كلها محسوبة من البيانات)
  const notes = [], bestDay = bk.slice().sort((a, b) => b.sales - a.sales)[0], top = prods[0], byQ = Object.entries(pm).sort((a, b) => b[1].q - a[1].q)[0];
  if (L.length) {
    notes.push('متوسط الفاتورة <b>' + fmt(sales / L.length) + '</b> ريال، وهامش الربح الصافي <b>' + pct(profit, sales) + '</b> من المبيعات.');
    if (bestDay && bestDay.sales > 0) notes.push('أعلى ' + unit + ' مبيعًا: <b>' + esc(lab(bestDay.k)) + '</b> بـ ' + fmt(bestDay.sales) + ' ريال (' + bestDay.n + ' فاتورة).');
    if (top) notes.push('أعلى قطعة مبيعًا بالمبلغ: <b>' + esc(top[0]) + '</b> (' + fmt(top[1].sales) + ' ريال)' + (byQ && byQ[0] !== top[0] ? '، وأعلى كمية: <b>' + esc(byQ[0]) + '</b> (' + byQ[1].q + ' قطعة).' : '.'));
    notes.push(loss > 0 ? 'الخصم عن المقترح <b>' + fmt(loss) + '</b> ريال، يعادل <b>' + pct(loss, margin) + '</b> من الهامش بدون الخصومات (' + fmt(margin) + ' ريال)، على ' + gaps.length + ' فاتورة.' : 'لا توجد خصومات عن السعر المقترح في هذه الفترة.');
    if (belowCost.length) notes.push('⚠️ <b>' + belowCost.length + '</b> فاتورة بيعت بأقل من التكلفة: ' + belowCost.map(r => 'ORD-' + r.num + ' (' + fmt(-r.profit) + ')').join('، ') + '.');
    const zero = L.filter(r => !(+r.sugg > 0)).length; if (zero) notes.push('<b>' + zero + '</b> فاتورة بلا سعر مقترح مسجل (طلبات خاصة أو بيانات ناقصة)، فلا تدخل في حساب الخصم.');
    const nopay = L.filter(r => !r.pay).length; if (nopay) notes.push('<b>' + nopay + '</b> فاتورة بلا طريقة دفع مسجلة.');
    notes.push('بانتظار دفع العميل: <b>' + unpaid.length + '</b> فاتورة (' + fmt(sm(unpaid, r => r.total)) + ' ريال)، وبانتظار الإدخال للحساب: <b>' + unacct.length + '</b> فاتورة (' + fmt(sm(unacct, r => r.total)) + ' ريال).');
  } else notes.push('لا توجد فواتير في هذه الفترة.');
  const g = window.__goal, goalHtml = g ? `<h2>🎯 الهدف واسترداد الطابعة (الوضع الحالي)</h2><div class="kpis"><div><span>هدف المبيعات</span><b>${fmtN(g.goal)}</b></div><div><span>المحقق</span><b>${fmtN(g.sales)}</b></div><div><span>الباقي</span><b>${fmtN(g.remaining)}</b></div>${g.printer && g.printer.price > 0 ? `<div><span>استرداد الطابعة</span><b>${Math.min(100, Math.max(0, g.printer.profit) / g.printer.price * 100).toFixed(1)}%</b></div>` : ''}</div>` : '';
  const kp = (t, v, sub) => `<div><span>${t}</span><b>${v}</b>${sub ? '<small>' + sub + '</small>' : ''}</div>`;
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>تحليل RAX3D ${from} إلى ${to}</title><style>
  body{font-family:-apple-system,"Segoe UI",Tahoma,sans-serif;background:#faf7f0;color:#222;margin:0;padding:18px;line-height:1.6}
  .w{max-width:820px;margin:auto}h1{margin:0;font-size:24px;color:#8a6a1e}h2{font-size:17px;margin:26px 0 8px;border-right:4px solid #c9a24b;padding-right:8px}
  .sub{color:#777;font-size:13px;margin:2px 0 14px}.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
  .kpis div{background:#fff;border:1px solid #e6dcc3;border-radius:12px;padding:10px 12px}.kpis span{display:block;font-size:12px;color:#777}.kpis b{font-size:20px}.kpis small{display:block;font-size:11px;color:#999}
  table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e6dcc3;border-radius:10px;font-size:13px;overflow:hidden}th,td{padding:6px 8px;border-bottom:1px solid #eee;text-align:right}th{background:#f3ead2;font-weight:600}.mute{color:#999;text-align:center}
  .box{background:#fff;border:1px solid #e6dcc3;border-radius:12px;padding:10px 12px}.leg{display:flex;gap:14px;font-size:12px;color:#666;margin:4px 0}.leg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-left:5px}
  ul{margin:0;padding:0 18px}li{margin:4px 0}.red{color:#d0523f}@media print{body{background:#fff;padding:0}h2{break-after:avoid}table,.box{break-inside:avoid}}
  </style></head><body><div class="w"><h1>RAX3D — تحليل الوضع</h1><div class="sub">الفترة من <bdi dir="ltr">${from}</bdi> إلى <bdi dir="ltr">${to}</bdi> · أُنشئ <bdi dir="ltr">${DATA.today}</bdi> · ${L.length} فاتورة</div>
  <h2>📌 الملخص</h2><div class="kpis">${kp('الفواتير', L.length)}${kp('القطع', sm(L, pieces))}${kp('المبيعات', fmt(sales) + ' ريال')}${kp('صافي الربح', fmt(profit) + ' ريال', 'هامش ' + pct(profit, sales))}${kp('هامش الربح بدون الخصومات', fmt(margin) + ' ريال')}${kp('الخصم عن المقترح', '<span class="red" style="display:inline;font-size:20px">' + fmt(loss) + ' ريال</span>', 'يعادل ' + pct(loss, margin) + ' من الهامش')}${kp('الخصومات المكتوبة بالفواتير', fmt(disc) + ' ريال')}${kp('متوسط الفاتورة', L.length ? fmt(sales / L.length) + ' ريال' : '—')}</div>
  <h2>💡 تحليلات وملاحظات</h2><div class="box"><ul>${notes.map(n => '<li>' + n + '</li>').join('')}</ul></div>
  <h2>📊 المبيعات والربح والخسارة — ${unitAdv}</h2><div class="box"><div class="leg"><span><i style="background:#c9a24b"></i>المبيعات</span><span><i style="background:#3f9f6b"></i>صافي الربح</span><span><i style="background:#d0523f"></i>الخسارة (خصم عن المقترح)</span><span><i style="border:1px dashed #3f9f6b"></i>هامش بدون خصم (المنقّط)</span></div>${repChartSvg(bk.map(x => lab(x.k)), bk.map(x => r2(x.sales)), bk.map(x => r2(x.profit)), bk.map(x => r2(x.loss)))}</div>
  <h2>🗓 جدول ${mode === 'm' ? 'الأشهر' : mode === 'w' ? 'الأسابيع' : 'الأيام'}</h2>${table([unit === 'يوم' ? 'اليوم' : unit === 'أسبوع' ? 'الأسبوع' : 'الشهر', 'الفواتير', 'القطع', 'المبيعات', 'الخسارة', 'صافي الربح', 'هامش بدون خصم'], bk.filter(x => x.n).map(x => td([esc(lab(x.k)), x.n, x.pcs, fmt(x.sales), x.loss > 0.005 ? '<span class="red">' + fmt(x.loss) + '</span>' : '0', fmt(x.profit), fmt(x.profit + x.loss)])).concat(L.length ? [td(['<b>الإجمالي</b>', '<b>' + L.length + '</b>', '<b>' + sm(L, pieces) + '</b>', '<b>' + fmt(sales) + '</b>', '<b>' + fmt(loss) + '</b>', '<b>' + fmt(profit) + '</b>', '<b>' + fmt(margin) + '</b>'])] : []))}
  <h2>🧩 القطع الأكثر مبيعًا</h2>${table(['القطعة', 'الكمية', 'المبيعات', 'الربح', 'الهامش'], prods.slice(0, 15).map(([k, o]) => td([esc(k), o.q, fmt(o.sales), fmt(o.profit), pct(o.profit, o.sales)])))}
  <h2>👥 حسب مصدر الفاتورة</h2>${table(['المصدر', 'الفواتير', 'المبيعات', 'الربح', 'الهامش'], grpRows(grp(src)))}
  <h2>💳 حسب طريقة الدفع</h2>${table(['الطريقة', 'الفواتير', 'المبيعات', 'الربح', 'الهامش'], grpRows(grp(r => PAY_LBL[r.pay] || 'غير محدد')))}
  <h2>📉 الفواتير التي بيعت بأقل من المقترح</h2>${table(['الفاتورة', 'التاريخ', 'العميل', 'المقترح', 'البيع', 'الخصم'], gaps.map(r => td(['<bdi dir="ltr" style="white-space:nowrap">ORD-' + esc(r.num) + '</bdi>', '<bdi dir="ltr" style="white-space:nowrap">' + esc(r.date) + '</bdi>', esc(r.client || '—'), fmt(r.sugg), fmt(r.total), '<span class="red">' + fmt(gp(r)) + '</span>'])))}
  <h2>🏦 حالة الدفع والإدخال للحساب</h2>${table(['البند', 'عدد الفواتير', 'المبلغ'], [td(['بانتظار دفع العميل', unpaid.length, fmt(sm(unpaid, r => r.total))]), td(['بانتظار الإدخال للحساب', unacct.length, fmt(sm(unacct, r => r.total))])])}
  ${goalHtml}<p class="sub" style="margin-top:22px">الأرقام محسوبة من سجل الفواتير الحيّة فقط (بدون الملغاة). «الخسارة» = مجموع (السعر المقترح − سعر البيع) للفواتير المبيعة بأقل من المقترح. «هامش الربح بدون الخصومات» = صافي الربح + الخسارة.</p></div></body></html>`;
}
$('repBtn').onclick = () => {
  if (!DATA) return;
  const f = $('repFrom').value, t = $('repTo').value;
  if (!f || !t) { toast('اختر تاريخ البداية والنهاية'); return; }
  if (f > t) { toast('تاريخ البداية بعد النهاية'); return; }
  try { deliverFile(new Blob([buildAnalysisHtml(f, t)], { type: 'text/html;charset=utf-8' }), 'تحليل RAX3D ' + f + ' إلى ' + t + '.html').catch(e => alert('تعذّر الحفظ: ' + ((e && e.message) || e))); } catch (e) { alert('تعذّر إنشاء التقرير: ' + ((e && e.message) || e)); }
};
function initRepDates() {   // افتراضيًا: من أول فاتورة إلى اليوم (لا يغيّر اختيارك إن عدّلته)
  if (!DATA || $('repFrom').value) return;
  $('repFrom').value = DATA.log.reduce((m, r) => r.date && r.date < m ? r.date : m, DATA.today); $('repTo').value = DATA.today;
}

// ================= التقرير الشهري: الإحصائيات + السجل + كل الفواتير PDF =================
const ymOf = d => String(d).slice(0, 7);
const ymAdd = (ym, k) => { const [y, m] = ym.split('-').map(Number), d = new Date(y, m - 1 + k, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
async function sendMonthlyReport(ym, manual) {
  const rs = DATA.log.filter(r => isLive(r) && String(r.date).startsWith(ym));
  const en = ym, files = [
    { blob: buildMonthStatsXlsx(ym), name: 'RAX3D-Statistics-' + en + '.xlsx' },
    { blob: buildLogXlsx(rs, 'سجل ' + monthName(ym)), name: 'RAX3D-Invoices-Log-' + en + '.xlsx' }
  ];
  // كل فواتير الشهر في ملف PDF واحد (ينقسم لأكثر من إيميل إذا كبر حجمه)
  const parts = []; let cur = [], size = 0;
  for (const r of rs) {
    const jp = await invoiceJpeg(r, null, 0.72);
    if (cur.length && size + jp.bytes.length > 7.5e6) { parts.push(cur); cur = []; size = 0; }
    cur.push(jp); size += jp.bytes.length;
  }
  if (cur.length) parts.push(cur);
  const total = Math.max(1, parts.length), sales = sumK(rs, 'total'), profit = sumK(rs, 'profit');
  for (let k = 0; k < total; k++) {
    const pdf = parts[k] ? [{ blob: imagesToPdf(parts[k], 595.28, 841.89), name: 'RAX3D-Invoices-' + en + (total > 1 ? '-part' + (k + 1) : '') + '.pdf' }] : [];
    const att = (k === 0 ? files : []).concat(pdf);
    const fields = { 'الشهر': monthName(ym) + (total > 1 ? ' — الجزء ' + (k + 1) + ' من ' + total : ''), 'عدد الفواتير': rs.length,
      'المبيعات': fmt(sales) + ' ريال', 'صافي الربح': fmt(profit) + ' ريال',
      'المرفقات': att.map(f => f.name).join(' ، ') || 'لا توجد فواتير في هذا الشهر' };
    if (manual) fields['ملاحظة'] = 'تقرير حتى تاريخ ' + DATA.today + ' (إرسال يدوي)';
    const r = att.length ? await notify('Monthly Reports', fields, att) : await notify('Monthly Reports', fields);
    if (r !== 'sent') return r;
  }
  return 'sent';
}
let monthlyBusy = false;
async function checkMonthly() {   // أول ما ينفتح التطبيق في شهر جديد، يرسل تقرير الشهر اللي قبله
  if (monthlyBusy || !DATA || DATA.role !== 'admin' || navigator.onLine === false) return;
  const cur = ymOf(DATA.today), db = loadDb();
  if (!db.monthlySent) { db.monthlySent = ymAdd(cur, -1); saveDb(db); return; }   // أول مرة: يبدأ من الشهر الجاي
  monthlyBusy = true;
  try {
    for (let i = 0; i < 6 && loadDb().monthlySent < ymAdd(cur, -1); i++) {
      const target = ymAdd(loadDb().monthlySent, 1);
      const r = await sendMonthlyReport(target);
      if (r !== 'sent') break;
      const d = loadDb(); d.monthlySent = target; saveDb(d);
      toast('📊 انرسل التقرير الشهري — ' + monthName(target));
    }
  } catch (e) {} finally { monthlyBusy = false; }
}

// ================= إعدادات، نسخ احتياطي، أول تشغيل =================
const SET_FIELDS = [['spool', 'سعر البكرة (ريال)'], ['spoolW', 'وزن البكرة (جم)'], ['run', 'التشغيل للساعة (ريال)'], ['printer', 'سعر الطابعة (ريال)'], ['printerLife', 'عمر الطابعة (ساعة طباعة)'], ['watt', 'استهلاك الطابعة (واط)'], ['kwh', 'سعر الكهرباء (ريال/ك.و.س)'], ['waste', 'الهدر (0.1 = 10%)'],
  ['pack', 'التغليف (ريال)'], ['netOne', 'صافي الربح المستهدف للقطعة % (الجملة = المفرد × 7÷9)'], ['payFee', 'رسوم الدفع الإلكتروني (% من المبلغ)'], ['payFix', 'رسوم الدفع الثابتة لكل عملية (ريال)'], ['goalStart', 'هدف المبيعات الأول'], ['nextNum', 'رقم الفاتورة القادم'],
  ['bankName', 'اسم البنك (يظهر في الفاتورة)'], ['bankHolder', 'اسم صاحب الحساب (المستفيد)'], ['bankIban', 'رقم الآيبان IBAN'],
  ['nfcLink', 'رابط NFC (المكتوب على الاستيكر)'], ['nfcApp', 'رابط تطبيق NFC Tools (للتحميل)'], ['nfcRem', 'رابط صفحة Remedy (باركود وNFC)']];
function nfcUrls() { const S0 = (DATA && DATA.settings) || {}; return { link: S0.nfcLink || DEF_SETTINGS.nfcLink, app: S0.nfcApp || DEF_SETTINGS.nfcApp, rem: S0.nfcRem || '' }; }
function renderNfc() { const u = nfcUrls(); if ($('nfcLinkTxt')) { $('nfcLinkTxt').textContent = u.link; $('nfcAppTxt').textContent = u.app; $('nfcRemTxt').textContent = u.rem || 'لم يُدخل بعد: ضعه في الإعدادات (رابط صفحة Remedy)'; } }
[['nfcLink', 'link'], ['nfcApp', 'app'], ['nfcRem', 'rem']].forEach(([id, k]) => {
  $(id + 'Cp').onclick = () => { const t = nfcUrls()[k]; Promise.resolve().then(() => navigator.clipboard.writeText(t)).then(() => toast('تم النسخ ✔'), () => { try { prompt('انسخ الرابط:', t); } catch (e) {} }); };
  $(id + 'Op').onclick = () => { window.open(nfcUrls()[k], '_blank', 'noopener'); };
});
function renderSettings() {
  renderNfc();
  if (!DATA) return;
  const v = Object.assign({}, DATA.settings, { nextNum: DATA.nextNum });
  $('setGrid').innerHTML = SET_FIELDS.map(([k, l]) => `<div><label for="set_${k}">${l}</label><input id="set_${k}" ${STR_SET.indexOf(k) < 0 ? 'type="number" inputmode="decimal"' : 'type="text" ' + (k === 'bankIban' ? 'dir="ltr" autocapitalize="characters" placeholder="SA00 0000 0000 0000 0000 0000"' : (k === 'nfcLink' || k === 'nfcApp') ? 'dir="ltr" inputmode="url" autocapitalize="off" placeholder="https://"' : '')} value="${esc(v[k] || '')}"></div>`).join('');
  // v215: إظهار كل الإعدادات لمدخل البيانات مؤقتًا بزر من الدعم الفني (التنفيذ يبقى للدعم الفني)
  const pOn = +(DATA.settings && DATA.settings.partnerSet) === 1, isP = DATA.role !== 'admin';
  if ($('pSetTog')) $('pSetTog').checked = pOn;
  document.body.classList.toggle('pset', isP && pOn);
  if (isP && !pOn && $('settings').classList.contains('on')) document.querySelector('nav button[data-tab="new"]').click();
}
$('renumBtn').onclick = () => {
  const pl = renumberPlan(DATA.log), msg = $('setMsg');
  if (!pl.plan.length) { msg.style.color = 'var(--good)'; msg.textContent = 'الترقيم متسلسل ما فيه فجوات ✔'; return; }
  const lines = pl.plan.map(x => x.from + ' ← ' + x.to + (x.r.online ? ' (طلب من المتجر)' : '') + (x.r.client ? ' — ' + x.r.client : '')).join('\n');
  if (!confirm('بتنتقل هذي الفواتير لأرقام أقل:\n\n' + lines + '\n\nالفاتورة القادمة تصير ' + pl.next + '.\nأرقام الطلبات اللي وصلت للعملاء (إيميل أو إيصال) تبقى عندهم بالرقم القديم. نكمل؟')) return;
  const btn = $('renumBtn'); btn.disabled = true; msg.style.color = 'var(--mute)'; msg.textContent = 'جاري الترقيم…';
  google.script.run.withSuccessHandler(r => { btn.disabled = false; msg.style.color = 'var(--good)'; msg.textContent = 'تم ✔ ' + r.map.map(m => m[0] + '←' + m[1]).join('، ') + ' · القادمة ' + r.next; mailedFiles.clear(); load();
      notify('🔢 سد فجوات ترقيم الفواتير', { 'التغييرات': r.map.map(m => m[0] + ' ← ' + m[1]).join('، '), 'الفاتورة القادمة': String(r.next) }); })
    .withFailureHandler(e => { btn.disabled = false; if (pinError(e)) return; msg.style.color = 'var(--bad)'; msg.textContent = 'لم يتم: ' + ((e && e.message) || e); })
    .renumberGaps({}, PIN);
};
$('pSetTog').onchange = () => {
  const on = $('pSetTog').checked, msg = $('setMsg');
  google.script.run.withSuccessHandler(() => { msg.style.color = 'var(--good)'; msg.textContent = on ? 'تم ✔ كل الإعدادات ظاهرة لمدخل البيانات حتى توقفها' : 'تم ✔ أُخفيت الإعدادات عن مدخل البيانات'; load();
    notify('⚙️ عرض الإعدادات لمدخل البيانات', { 'الحالة': on ? 'مفعّل مؤقتًا (عرض فقط)' : 'متوقف' }); })
    .withFailureHandler(e => { $('pSetTog').checked = !on; if (pinError(e)) return; msg.style.color = 'var(--bad)'; msg.textContent = 'لم يتم: ' + ((e && e.message) || e); })
    .saveSettings({ partnerSet: on ? 1 : 0 }, PIN);
};
$('setSave').onclick = () => {
  const d = {}; SET_FIELDS.forEach(([k]) => d[k] = $('set_' + k).value.trim());
  const msg = $('setMsg');
  google.script.run.withSuccessHandler(() => { msg.style.color = 'var(--good)'; msg.textContent = 'تم الحفظ ✔'; load();
    const f = {}; SET_FIELDS.forEach(([k, l]) => f[l] = d[k]); notify('⚙️ تحديث إعدادات التسعير والترقيم', f); })
    .withFailureHandler(e => { if (pinError(e)) return; msg.style.color = 'var(--bad)'; msg.textContent = 'لم تُحفظ: ' + ((e && e.message) || e); })
    .saveSettings(d, PIN);
};
$('backupBtn').onclick = () => {
  // v47: النسخة بدون أي أسرار (الرموز، محاولات الدخول، رمز الاسترجاع، الإعدادات المشتركة فيها هاش رمز مدخل البيانات). التوكن أصلاً منفصل.
  const raw = JSON.stringify(Object.assign(backupCopy(loadDb()), { _keys: bkKeys() }));   // v208: مع الجرد والمشتريات وريمدي وباقي البيانات
  deliverFile(new Blob([raw], { type: 'application/json' }), 'نسخة RAX3D ' + todayStr() + '.json')
    .catch(e => alert('تعذّر الحفظ: ' + ((e && e.message) || e)));
};
function backupCopy(d) { const c = Object.assign({}, d); ['pins', 'fails', 'recMail0', 'shared', 'pinNotice', 'recHash'].forEach(k => delete c[k]); return c; }
$('restoreBtn').onclick = () => $('restoreIn').click();
$('restoreIn').onchange = () => {
  const f = $('restoreIn').files[0]; if (!f) return; const msg = $('restoreMsg');
  f.text().then(t => {
    let d = JSON.parse(t); if (d && d.db && d.keys) d = Object.assign({}, d.db, { _keys: d.keys });   // v208: يقبل ملف full.json السحابي كمان
    if (!d || !Array.isArray(d.log) || !d.settings) throw new Error('هذا ليس ملف نسخة RAX3D');
    const cur = loadDb();   // v66: نقرأ بيانات هذا الجوال قبل أي كتابة. كان الملف يُكتب أولًا فتضيع رموز الدخول وينقفل الجوال
    if (cur.role && d.role && d.role !== cur.role) throw new Error('هذي نسخة ' + (d.role === 'admin' ? 'الدعم الفني' : 'مدخل البيانات') + ' وما تنفع على هذا الجوال');
    if (!confirm('بيتم استبدال كل بيانات هذا الجوال بـ ' + d.log.length + ' فاتورة من الملف. متأكد؟')) return;
    const keys = d._keys || null; d = bkRestore(d, keys);   // v208: نفس الاسترجاع السحابي (يخلي رموز هذا الجوال، ويرجّع الجرد وريمدي لو موجودة بالملف)
    if (!d.role && d.pins && (d.pins.admin || d.pins.adminH)) { d.role = 'admin'; localStorage.setItem(DB_KEY, JSON.stringify(d)); }
    if (d.pins && d.pins.admin) savePin(d.pins.admin); cloudBackupSoon();
    msg.style.color = 'var(--good)'; msg.textContent = (d.pins && (d.pins.admin || d.pins.adminH || d.pins.partnerSH)) ? 'تم الاسترجاع ✔' : 'تم الاسترجاع ✔ — هذا الجوال بلا رمز دخول: اضغط «نسيت الرمز» لتعيين رمز جديد';
    migratePins().catch(() => {}).then(() => load());
  }).catch(e => { msg.style.color = 'var(--bad)'; msg.textContent = 'تعذّر الاسترجاع: ' + ((e && e.message) || e); })
    .finally(() => { $('restoreIn').value = ''; });
};
function renderSync() {
  const sy = getSync(), st = $('syncState');
  $('syncRepo').value = sy ? sy.repo : ($('syncRepo').value || 'rax3dsa/rax3d-data');
  $('syncToken').placeholder = sy ? (sy.sess ? 'ما يحتاج — التوكن محفوظ في السيرفر فقط 🔒' : 'محفوظ ✔') : 'github_pat_…';
  $('syncOff').style.display = sy ? '' : 'none';
  st.style.color = sy ? 'var(--good)' : 'var(--mute)';
  st.textContent = sy ? 'مفعّل ✔ — الجوالين يأخذون الأرقام من نفس العدّاد' + (sy.sess ? ' · مربوط عبر السيرفر برقمك السري، وما فيه توكن على هذا الجوال 🔒' : ' · التوكن لسا على هذا الجوال، وبينتقل للسيرفر تلقائيًا أول ما تفتح التطبيق برقمك السري وأنت متصل') : 'غير مفعّل — هذا الجوال يرقّم لحاله';
}
function syncCall(d) {
  const msg = $('syncMsg'); msg.style.color = 'var(--mute)'; msg.textContent = 'جاري الاتصال…';
  $('syncSave').disabled = true;
  google.script.run
    .withSuccessHandler(r => {
      $('syncSave').disabled = false; $('syncToken').value = ''; $('syncNext').value = '';
      msg.style.color = 'var(--good)'; msg.textContent = r === 'off' ? 'تم الإيقاف' : 'تم ✔ الفاتورة القادمة رقم ' + r;
      renderSync(); load();
    })
    .withFailureHandler(e => { $('syncSave').disabled = false; if (pinError(e)) return; msg.style.color = 'var(--bad)'; msg.textContent = (e && e.message) || e; })
    .saveSync(d, PIN);
}
$('syncSave').onclick = () => syncCall({ repo: $('syncRepo').value, token: $('syncToken').value, next: $('syncNext').value });
$('syncOff').onclick = () => { if (confirm('إيقاف الترقيم المشترك على هذا الجوال؟')) syncCall({ off: true }); };
function showNextNum(local) {
  $('invNum').textContent = local;
  if (!getSync()) return;
  google.script.run.withSuccessHandler(n => { if (n) $('invNum').textContent = n; })
    .withFailureHandler(() => { $('invNum').textContent = '—'; }).peekNumber(PIN);
}
function isFirstRun() { return !loadDb().role; }
// رابط مدخل البيانات: …/#join=RAX3D-… (يُستخدم مرة وحدة للربط)
const JOIN = (location.hash.match(/join=([^&]+)/) || [])[1] || '';
let frMode = 'choose';
function frShow(mode) {
  frMode = mode;
  $('frChoose').hidden = mode !== 'choose'; $('frAdmin').hidden = mode !== 'admin'; $('frPartner').hidden = mode !== 'partner';
  $('pinBtn').hidden = mode === 'choose'; $('frBack').hidden = mode === 'choose'; $('pinErr').textContent = '';
  $('lockHint').textContent = mode === 'admin' ? 'اختر رمز دخولك (أرقام من 4 إلى 12 خانة)'
    : mode === 'partner' ? (JOIN ? 'أهلاً 👋 اختر رقمك السري واكتبه مرتين' : 'الصق رمز الربط واختر رقمك السري') : 'أول تشغيل — هذا الجوال لمين؟';
  $('pinBtn').textContent = mode === 'partner' ? 'حفظ والدخول' : 'ابدأ';
  if (mode === 'partner') { $('fJoinBox').hidden = !!JOIN; if (JOIN) { $('fJoin').value = JOIN; $('frBack').hidden = true; } }
}
function showFirstRun() {
  $('lock').classList.add('on'); $('firstRun').style.display = ''; $('pinIn').style.display = 'none'; $('remBox').style.display = 'none'; $('forgotBtn').hidden = true;
  frShow(JOIN ? 'partner' : 'choose');
}
function endFirstRun() {
  $('firstRun').style.display = 'none'; $('pinIn').style.display = ''; $('remBox').style.display = 'flex'; $('frBack').hidden = true; $('pinBtn').hidden = false;
  $('lockHint').textContent = 'اكتب رمز الدخول'; $('pinBtn').textContent = 'دخول';
}
$('frA').onclick = () => frShow('admin');
$('frP').onclick = () => frShow('partner');
$('frBack').onclick = () => frShow('choose');
function doFirstRun() {
  if (frMode === 'partner') {
    const p1 = $('fJ1').value.trim(), p2 = $('fJ2').value.trim();
    if (!/^[0-9]{4,12}$/.test(p1)) { $('pinErr').textContent = 'الرقم السري لازم يكون أرقام من 4 إلى 12 خانة'; return; }
    if (p1 !== p2) { $('pinErr').textContent = 'الرقمين مو متطابقين، اكتبه مرة ثانية'; $('fJ2').value = ''; $('fJ2').focus(); return; }
    const btn = $('pinBtn'); btn.disabled = true; $('pinErr').style.color = ''; $('pinErr').textContent = 'جاري الربط…';
    google.script.run
      .withSuccessHandler(() => {
        btn.disabled = false; endFirstRun(); savePin(p1); $('lock').classList.remove('on'); toast('تم الربط ✔ من الحين تدخل برقمك السري');
        load(); setInterval(() => { if (!document.hidden) checkReset(); }, 45000);
      })
      .withFailureHandler(e => { btn.disabled = false; $('pinErr').textContent = (e && e.message) || e; })
      .joinPartner({ code: $('fJoin').value, pass: $('fJP').value, pin: p1, pin2: p2 });
    return;
  }
  const a = $('fAdmin').value.trim(), pp = '', n = Math.floor(+$('fNum').value) || 1;
  if (!/^[0-9]{4,12}$/.test(a)) { $('pinErr').textContent = 'رمز الدعم الفني لازم يكون أرقام من 4 إلى 12 خانة'; return; }
  if (pp && !/^[0-9]{4,12}$/.test(pp)) { $('pinErr').textContent = 'رمز مدخل البيانات لازم يكون أرقام من 4 إلى 12 خانة'; return; }
  if (pp && pp === a) { $('pinErr').textContent = 'رمز مدخل البيانات لازم يختلف عن رمز الدعم الفني'; return; }
  const db = loadDb(); db.role = 'admin'; db.pins = pp ? { admin: a, partner: pp } : { admin: a }; db.nextNum = n > 0 ? n : 1; saveDb(db);
  endFirstRun(); savePin(a); $('lock').classList.remove('on');
  migratePins().catch(() => {}).then(() => load());
}
function updateForgot() { $('forgotBtn').hidden = !loadDb().role; }


// ================= v36: الربط مع موقع الطلبات + ملفات الطباعة =================
// موقع العملاء (rax3d.com) يحط في رسالة الطلب رابط فيه ?order=… ، والبرنامج يعبي الفاتورة منه.
// ملفات الطباعة في المستودع الخاص files/<id>.3mf وبياناتها files/<id>.json ، وما تنحمل إلا بعد رمز الدخول.
let ORDER = null;   // الطلب اللي انعبت منه الفاتورة الحالية (عشان إيميل ملفات الطباعة)
function b64uDecode(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return b64d(s); }
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
function b62bytes(s) { let n = 0n; for (const ch of s) { const v = B62.indexOf(ch); if (v < 0) throw new Error('bad'); n = n * 62n + BigInt(v); } const out = []; while (n > 0n) { out.unshift(Number(n % 256n)); n /= 256n; } return new Uint8Array(out.slice(1)); }
async function inflateRaw(bytes) { const ds = new DecompressionStream('deflate-raw'); const s = new Blob([bytes]).stream().pipeThrough(ds); return new Uint8Array(await new Response(s).arrayBuffer()); }
let CATALOG = null;
async function catalog() { if (CATALOG) return CATALOG; for (const u of ['https://rax3d.com/catalog.json'])   // (كان فيه نسخة قديمة احتياطية في /shop/ بأسماء وأوزان قديمة، حُذفت: الأفضل يفشل الاستيراد من تعبئة غلط)
   { try { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) continue; CATALOG = await r.json(); if (CATALOG && CATALOG.items) return CATALOG; } catch (e) {} } CATALOG = { items: {}, colors: [] }; return CATALOG; }
function parseSpecialMsg(s) {   // رسائل المتجر الثانية: «طلب خاص» (النوع/الوصف) و«سعّر ملفي» (الملف): تتحول لسطر فاتورة واحد
  const one = (k) => { const m = s.match(new RegExp('\\*?\\s*(?:' + k + ')\\s*:\\s*(.*)')); return m ? m[1].trim() : ''; };
  const sp = /\*?\s*(?:النوع|Type)\s*:/.test(s) && /\*?\s*(?:الوصف|Description)\s*:/.test(s), fl = /\*?\s*(?:الملف|File)\s*:/.test(s);
  if (!sp && !fl) return null;
  const n = one('الاسم|Name'), ph = one('الجوال|Mobile'); let name, color = '', q = 1, size = '', note = '', g = 0;
  if (sp) {
    const dm = s.match(/(?:الوصف|Description)\s*:\s*([\s\S]*?)(?=\n\s*\*\s*\S[^\n:]*:|$)/);
    name = 'طلب خاص' + (one('النوع|Type') ? ': ' + one('النوع|Type') : ''); note = dm ? dm[1].trim().replace(/\s*\n\s*/g, ' ') : '';
    size = one('المقاس التقريبي|Approx\\. size').replace(/\s*(مم|mm)\s*$/, ''); if (/^(غير محدد|not decided)$/i.test(size)) size = '';
    color = one('اللون|Colou?r'); if (/^(غير محدد|not decided)$/i.test(color)) color = '';
    q = parseInt(one('الكمية|Quantity'), 10) || 1;
  } else {
    name = 'طباعة ملف العميل: ' + one('الملف|File'); size = one('المقاس|Size').replace(/\s*(مم|mm)\s*$/, ''); g = parseFloat(one('الوزن التقديري|Estimated weight')) || 0;
    note = 'سعر الموقع التقديري ' + (parseFloat(one('السعر التقديري|Estimated price')) || '—') + ' ريال';
  }
  return { v: 3, i: [['', name, color, q, g, size, note]], c: n || ph ? [n, ph] : null, ref: '', num: 0 };
}
function parseMsg(text, cat) {   // رسالة الطلب الجديدة (بدون رابط): نقرأ الخانات سطر سطر
  const s = String(text || ''); if (!/(القطعة|القطعه|Piece)\s*:/.test(s)) return parseSpecialMsg(s);
  const val = (blk, keys) => { for (const k of keys) { const m = blk.match(new RegExp('\\*?\\s*' + k + '\\s*:\\s*(.*)')); if (m) return m[1].trim(); } return ''; };
  const byName = {}; Object.entries(cat.items || {}).forEach(([id, it]) => { byName[(it.n || '').trim()] = id; if (it.en) byName[it.en.trim().toLowerCase()] = id; });
  const blocks = s.split(/\n(?=\s*\*?\s*(?:القطعة|القطعه|Piece)\s*:)/).slice(1);
  const items = blocks.map(b => {
    const name = val(b, ['القطعة', 'القطعه', 'Piece']), id = byName[name] || byName[name.toLowerCase()] || '', it = (cat.items || {})[id] || {};
    let size = val(b, ['المقاس', 'Size']); if (/^(الأصلي|Original)/.test(size)) size = ''; size = size.replace(/\s*(مم|mm)\s*$/, '');
    let note = val(b, ['خيارات إضافية', 'خيارات اضافية', 'Extra options']); if (/^(لا يوجد|None)$/i.test(note)) note = '';
    const ex = [['الإضافة', 'Add-on'], ['رقم التصميم', 'Design no.']].map(k => { const v = val(s, k); return v ? k[0] + ' ' + v : ''; }).filter(Boolean).join(' · ');   // رسالة التوزيعات
    if (ex) note = [note, ex].filter(Boolean).join(' · ');
    const color = val(b, ['اللون', 'Colour', 'Color']), q = parseInt(val(b, ['الكمية', 'Quantity']), 10) || 1;
    return [id || name, it.n || name, color, q, it.g || 0, size, note];
  }).filter(x => x[1]);
  if (!items.length) return null;
  const n = val(s, ['الاسم', 'Name']), ph = val(s, ['الجوال', 'Mobile']), ref = (s.match(/RX-[A-Z0-9]{4,8}/) || [''])[0], on = (s.match(/ORD-(\d{1,7})/) || [])[1];
  return { v: 3, i: items, c: n || ph ? [n, ph] : null, ref, num: on ? +on : 0 };
}
async function parseCode(text) {   // كود الطلب من الموقع: RX2 + z (مضغوط) أو j + base62
  const m = String(text || '').match(/RX2([zj])([0-9A-Za-z]{6,})/); if (!m) return null;
  try {
    let b = b62bytes(m[2]); if (m[1] === 'z') b = await inflateRaw(b);
    const o = JSON.parse(new TextDecoder().decode(b)), cat = await catalog();
    return { v: 2, c: o.c, i: (o.i || []).map(([id, ci, q, size, note]) => { const it = cat.items[id] || {}; return [id, it.n || id, cat.colors[ci] || '', q, it.g || 0, size, note]; }) };
  } catch (e) { return null; }
}
function parseOrder(text) {
  const m = String(text || '').match(/[?&]order=([A-Za-z0-9_-]+)/) || String(text || '').trim().match(/^([A-Za-z0-9_-]{8,})$/);
  if (!m) return null;
  try { const o = JSON.parse(b64uDecode(m[1])); return o && Array.isArray(o.i) && o.i.length ? o : null; } catch (e) { return null; }
}
const pieceCache = {};
async function pieceInfo(id) {
  if (id in pieceCache) return pieceCache[id];
  const sync = getSync(); if (!sync || !/^[a-z0-9_-]+$/i.test(id)) return pieceCache[id] = null;
  try { const r = await readJson(sync, 'files/' + id + '.json', null); return pieceCache[id] = r.data; } catch (e) { return pieceCache[id] = null; }
}
async function fillFromOrder(o) {
  const out = [];
  for (const x of o.i.slice(0, 10)) {
    const [id, name, color0, q, g, size, note0] = x, info = await pieceInfo(id);
    let color = color0, note = note0 || '';
    // v78: طلب خاص من المتجر (ألوان مختلفة): الألوان تنتقل لخانة اللون، ويبقى في الوصف توضيح العميل فقط
    const sp = /^🎨\s*طلب خاص\s*[—–-]\s*ألوان مختلفة:\s*([^|]+?)(?:\s*\|\s*(.*))?$/.exec(note);
    if (sp) { color = sp[1]; note = (sp[2] || '').trim(); }
    // أسماء الألوان بالإنجليزي (رسالة عميل يستخدم النسخة الإنجليزية) تتحول للعربي. أي لون غير معروف يبقى في الوصف حتى لا تضيع معلومة كتبها العميل
    const names = colSet(String(color || '').replace(/,/g, '،')).map(n => colLbl(EN_COL[n.toLowerCase()] || n));
    const okCol = names.filter(n => n !== 'كما بالصورة' && allColors().some(c => c[0] === n)).slice(0, 5).join('، ');
    const odd = names.filter(n => !allColors().some(c => c[0] === n) && !/^(اللون الأساسي|ألوان متعددة|original colou?r|multiple colou?rs)$/i.test(n)).join('، ');
    const extra = [odd, size ? 'مقاس ' + size : '', note].filter(Boolean).join(' · ');
    out.push(Object.assign(newItem(), { desc: name + (extra ? ' — ' + extra : ''), color: okCol, acc: (findCat(name) || {}).acc || '', q: +q || 1,
      w: info && info.weight ? info.weight : (g || ''), h: info ? info.h || '' : '', m: info ? info.m || '' : '', sec: info ? info.sec || '' : '', pid: id, pinfo: !!info }));
  }
  items = out.length ? out : [newItem()]; ORDER = { o, at: Date.now() }; renderItems();
  if (Array.isArray(o.c)) { $('client').value = String(o.c[0] || '').slice(0, 60); $('phone').value = normPhone(o.c[1]); showPts(); }
  const miss = out.filter(it => !it.pinfo).length;
  toast(miss ? '✅ انعبت الفاتورة — ' + miss + ' قطعة بدون وقت طباعة، كمّله يدوي' : '✅ انعبت الفاتورة من طلب الموقع');
  document.querySelector('nav button[data-tab="new"]').click();
}
async function downloadPiece(id) {
  const sync = getSync();
  openFileSheet('ملف الطباعة', 'جاري التحميل من المستودع الخاص…');
  try {
    if (!sync) throw new Error('الجوال غير مربوط بالمستودع — فعّل الترقيم المشترك أول');
    const info = await pieceInfo(id); if (!info || !info.file) throw new Error('ما لقينا ملف لهذي القطعة');
    $('fileTitle').textContent = '🖨️ ' + info.name;
    const res = await gh(sync, 'GET', null, info.file, true);   // v211: عبر السيرفر (أو التوكن القديم لين ينتقل)
    if (!res.ok) throw ghErr(res);
    const blob = new Blob([await res.arrayBuffer()], { type: 'application/octet-stream' }), name = info.fileName || (id + '.3mf');
    mailedFiles.add(name);   // ملف كبير — ما ينرسل للإيميل
    fileReady(blob, name);
    $('fileGo').textContent = '📤 مشاركة / فتح في تطبيق'; $('fileDl').hidden = false;   // v217: التحميل المباشر هو الخيار الأول، والمشاركة (Bambu Handy مثلًا) ثاني
    $('fileMsg').textContent = [name, info.h || info.m ? '⏱ ' + (info.h || 0) + ' س ' + (info.m || 0) + ' د' : '', info.weight ? '⚖️ ' + info.weight + ' غ' : '', info.settings || ''].filter(Boolean).join(' · ');
  } catch (e) { $('fileMsg').textContent = 'تعذّر التحميل: ' + ((e && e.message) || e); $('fileGo').textContent = 'غير متاح'; }
}
let PC_LIST = [];
function pcRender(list) { const box = $('pcList');
  box.innerHTML = list.length ? list.map(i => `<button class="add" type="button" data-pc="${esc(i.id)}" style="text-align:right">⬇️ ${esc(i.name)}<br><small style="color:var(--mute)">${esc([i.h || i.m ? '⏱ ' + (i.h || 0) + ' س ' + (i.m || 0) + ' د' : '', i.weight ? '⚖️ ' + i.weight + ' غ' : '', i.size || ''].filter(Boolean).join(' · '))}</small></button>`).join('') : '<p style="color:var(--mute)">ما فيه ملف بهذا الاسم</p>'; }
function pcNorm(s) { return String(s || '').replace(/[ً-ْ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim(); }
async function openPieces() {
  $('pcSheet').classList.add('on'); const box = $('pcList'); box.innerHTML = '<p style="color:var(--mute)">جاري التحميل…</p>';
  $('pcSearch').value = ''; $('pcAll').hidden = true; $('pcSearch').hidden = true;
  const sync = getSync(); if (!sync) { box.innerHTML = '<p class="err">الجوال غير مربوط بالمستودع</p>'; return; }
  try {
    const idx = (await readJson(sync, 'files/index.json', { pieces: [] })).data;
    PC_LIST = (await Promise.all((idx.pieces || []).map(pieceInfo))).filter(Boolean);
    // القطع اللي في الفاتورة الحالية فقط (بالكود من طلب الموقع، أو باسم القطعة المكتوب)
    const descs = (typeof items !== 'undefined' ? items : []).map(it => pcNorm(it.desc)), pids = new Set((typeof items !== 'undefined' ? items : []).map(it => it.pid).filter(Boolean));
    const mine = PC_LIST.filter(i => pids.has(i.id) || descs.some(d => d && (d === pcNorm(i.name) || d.startsWith(pcNorm(i.name) + ' '))));
    if (mine.length) { pcRender(mine); $('pcAll').hidden = false; }
    else { $('pcSearch').hidden = false; pcRender(PC_LIST); }
  } catch (e) { box.innerHTML = '<p class="err">' + esc((e && e.message) || e) + '</p>'; }
}
$('pcAll').onclick = () => { $('pcAll').hidden = true; $('pcSearch').hidden = false; pcRender(PC_LIST); $('pcSearch').focus(); };
$('pcSearch').addEventListener('input', () => { const q = pcNorm($('pcSearch').value); pcRender(q ? PC_LIST.filter(i => pcNorm(i.name).includes(q)) : PC_LIST); });
function mailOrderFiles(num) {   // بعد حفظ فاتورة جاية من الموقع: إيميل بالقطع وروابط ملفات الطباعة
  if (!ORDER) return; const o = ORDER.o; ORDER = null;
  const lines = o.i.map(x => '• ' + x[1] + ' [' + x[0] + '] — ' + (x[2] || '') + ' × ' + x[3] + (x[5] ? ' — مقاس ' + x[5] : '') + (x[6] ? ' — ملاحظة: ' + x[6] : ''));
  const links = [...new Set(o.i.map(x => x[0]))].map(id => id + ': https://rax3dsa.github.io/?piece=' + encodeURIComponent(id));
  notify('🖨️ طلب جاهز للطباعة — فاتورة رقم ' + num, { 'رقم الفاتورة': num, 'كود الطلب': o.ref || '—', 'القطع': lines.join('\n'),
    'ملفات الطباعة (تحتاج رمز الدخول)': links.join('\n') });
}
$('ordBtn').onclick = () => { $('ordErr').textContent = ''; $('ordIn').value = ''; $('ordSheet').classList.add('on');
  try { navigator.clipboard.readText().then(t => { if (/(القطعة|Piece|النوع|الملف)\s*:/.test(t) || /RX2[zj]/.test(t) || parseOrder(t)) $('ordIn').value = t; }).catch(() => {}); } catch (e) {} };
$('ordClose').onclick = () => $('ordSheet').classList.remove('on');
$('ordGo').onclick = async () => { const v = $('ordIn').value, o = parseMsg(v, await catalog()) || (await parseCode(v)) || parseOrder(v); if (!o) { $('ordErr').textContent = 'ما لقينا كود طلب صحيح — تأكد إنك نسخت الكود كامل'; return; }
  $('ordSheet').classList.remove('on'); fillFromOrder(o);
  const rq = v.match(/(?:استبدال نقاط الولاء|Loyalty redemption)\s*:\s*(.*)/); if (rq) setTimeout(() => toast('🎁 العميل طلب استبدال نقاط: ' + rq[1].trim().slice(0, 80) + ' — تأكد من رصيده ثم اضغط «استبدل» في الإحصائيات'), 600); };
$('pcBtn').onclick = openPieces;
new MutationObserver(() => document.documentElement.classList.toggle('sheetopen', !!document.querySelector('.sheet.on'))).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
$('pcClose').onclick = () => $('pcSheet').classList.remove('on');
$('pcList').addEventListener('click', e => { const b = e.target.closest('[data-pc]'); if (b) { $('pcSheet').classList.remove('on'); downloadPiece(b.dataset.pc); } });
function showPts() { const h = $('ptsHint'); if (!h) return; const l = loyalty($('phone').value); h.textContent = l && l.balance ? '⭐ رصيد العميل: ' + l.balance + ' نقطة' : (l ? '⭐ عميل جديد — يبدأ يجمع نقاط من هذي الفاتورة' : '⭐ نقاط الولاء تظهر هنا');
  try { const ph = normPhone($('phone').value), pc = ph.length >= 9 ? pendingCredit(loadDb(), ph) : null; if (pc && (pc.sar > 0 || pc.free.length)) h.textContent += ' · 🎁 يُطبَّق تلقائياً: ' + [pc.sar > 0 ? 'خصم ' + pc.sar + ' ريال' : '', pc.free.length ? 'قطعة مجانية' : ''].filter(Boolean).join(' + '); } catch (e) {} }
$('phone').addEventListener('input', showPts);
let LINK = (() => { const p = new URLSearchParams(location.search); return { order: p.get('order'), piece: p.get('piece') }; })();
if (LINK.order || LINK.piece) try { history.replaceState(null, '', location.pathname); } catch (e) {}
function handleLinks() {   // تنفذ مرة وحدة بعد الدخول بالرمز
  const L = LINK; LINK = {};
  if (L.order) { const o = parseOrder('?order=' + L.order); if (o) fillFromOrder(o); else toast('⚠️ رابط الطلب غير صحيح'); }
  if (L.piece) downloadPiece(L.piece);
}

let CARRY = null;
setTimeout(() => flushOutbox(), 3000);   // رسائل وصلت مع الدخول (تظهر مرة وحدة)
function load() {
  google.script.run
    .withSuccessHandler(d => {
      DATA = d; S = d.settings; applyRole(d.role); renderCatalog(); renderGoal(d.goal); checkMilestone(d.goal);
      showNextNum(d.nextNum);
      if ($('boot')) { $('boot').remove(); $('new').classList.add('on'); $('bar').classList.remove('hide'); resetForm(); }
      else updateTotals();
      ordRender(); renderLog(); renderStats(); renderSettings(); renderSync(); renderPartnerBox();
      const cy = CARRY || {}; CARRY = null;
      if (d.pinNotice || cy.pinNotice) showOk('تم تعديل الرقم السري بنجاح', 'من الحين تدخل بالرقم الجديد');
      if ($('recMail') && !$('recMail').value) $('recMail').value = d.recMail || '';
      if (LINK.order || LINK.piece) setTimeout(handleLinks, 300);
      setTimeout(() => { try { offerCloudRestore(); } catch (e) {} }, 1500);   // v208: جوال فاضي والنسخة السحابية فيها فواتير ← يعرض إرجاعها
    })
    .withFailureHandler(err => {
      if (pinError(err)) { if ($('boot')) $('boot').textContent = ''; return; }
      if ($('boot')) $('boot').textContent = 'تعذّر تحميل البيانات: ' + (err.message || err);
    })
    .getAppData(PIN);
}
function applyRole(role) {
  const admin = role === 'admin';
  document.body.classList.toggle('partner', !admin);
  if (!admin && !$('new').classList.contains('on')) document.querySelector('nav button[data-tab="new"]').click();
  $('roleTag').hidden = false; $('roleTag').textContent = admin ? ' · الدعم الفني' : ' · مدخل البيانات';
  stkLoadLocal(); stkRender(); stkDueCheck(); setTimeout(() => stkSync(), 600);
  $('bellBtn').hidden = !admin; $('supBtn').hidden = admin;
  if (admin) startPoll();
}
$('pinSave').onclick = () => {
  const a = $('newAdmin').value.trim(), msg = $('pinMsg');
  msg.style.color = 'var(--bad)';
  if (!/^[0-9]{4,12}$/.test(a)) { msg.textContent = 'الرمز لازم يكون أرقام من 4 إلى 12 خانة'; return; }
  const btn = $('pinSave'); btn.disabled = true; msg.textContent = '';
  google.script.run
    .withSuccessHandler(() => { btn.disabled = false; savePin(a); $('newAdmin').value = ''; msg.style.color = 'var(--good)'; msg.textContent = 'تم الحفظ ✔'; notify('🔐 تم تغيير رمز دخول الدعم الفني', { 'التفاصيل': 'تم تغيير الرمز من داخل التطبيق (الإحصائيات)' }); })
    .withFailureHandler(err => { btn.disabled = false; if (pinError(err)) return; msg.textContent = 'لم يُحفظ: ' + ((err && err.message) || err); })
    .changePins({ admin: a }, PIN);
};
const fmtN = n => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
function renderGoal(g) {
  window.__goal = g;
  const card = $('goalCard');
  if (!g) { card.style.display = 'none'; return; }
  card.style.display = '';
  const pct = Math.max(0, Math.min(100, (g.sales - g.prev) / (g.goal - g.prev) * 100));
  $('goalAmt').textContent = fmtN(g.goal) + ' ريال';
  $('goalBar').style.width = pct.toFixed(1) + '%';
  $('goalSales').textContent = fmtN(g.sales);
  $('goalLeft').textContent = fmtN(g.remaining);
  renderPrinter(g.printer); try { renderBuyBox(); } catch (e) {}
  const box = $('gapBox');
  if (!g.gapCount) { box.style.display = 'none'; return; }
  box.style.display = '';
  const gap = Math.round(g.gap), stage = (g.goal - g.prev) || 1;
  const loss = Math.max(0, gap);
  $('gapAmt').textContent = fmtN(loss) + ' ريال';
  $('gapBar').style.width = loss > 0 ? Math.max(2, Math.min(100, loss / stage * 100)).toFixed(1) + '%' : '0%';
  const pf = g.printer && Number.isFinite(+g.printer.profit) ? Math.max(0, +g.printer.profit) + loss : null;   // هامش الربح بدون الخصومات = صافي الربح + الخصم
  $('gapProf').style.display = pf === null ? 'none' : '';
  if (pf !== null) {
    $('gapProfBar').style.width = pf > 0 ? Math.max(2, Math.min(100, pf / stage * 100)).toFixed(1) + '%' : '0%';
    $('gapProfAmt').textContent = fmtN(pf) + ' ريال';
  }
  const pctTxt = pf && loss > 0 ? 'الخصم يعادل <b>' + (loss / pf * 100).toFixed(1) + '%</b> من الهامش · ' : '';
  $('gapTxt').innerHTML = pctTxt + (loss > 0 ? 'يرتفع لما تبيعون أقل من المقترح، وينزل لما تبيعون أعلى منه'
                          : gap < 0 ? 'تم التعويض ✔ وبعتوا فوق المقترح بـ ' + fmtN(-gap) + ' ريال'
                          : 'لا توجد خسارة ✔');
}
function renderBuyBox() {   // v130: خط المشتريات الداخلية ينافس صافي الربح داخل بطاقة الهدف
  const box = $('buyBox'); if (!box) return; const g = window.__goal, tot = buysIn(() => true);
  if (!g) { box.style.display = 'none'; return; }
  box.style.display = '';
  const pf = g.printer && Number.isFinite(+g.printer.profit) ? Math.max(0, +g.printer.profit) : 0, mx = Math.max(tot, pf, 1), w = v => v > 0 ? Math.max(2, v / mx * 100).toFixed(1) + '%' : '0%';
  $('buyAmt').textContent = fmtN(tot) + ' ريال'; $('buyBar').style.width = w(tot);
  $('buyProfAmt').textContent = fmtN(pf) + ' ريال'; $('buyProfBar').style.width = w(pf);
  $('buyTxt').innerHTML = (tot <= 0 ? 'لم تُسجَّل مشتريات داخلية بعد · ' : '') + (pf > 0 && tot > 0 ? 'المشتريات تعادل <b>' + (tot / pf * 100).toFixed(1) + '%</b> من صافي الربح · ' : '') + 'الربح بعد المشتريات <b style="color:' + (pf - tot < 0 ? 'var(--bad)' : 'inherit') + '">' + fmtN(pf - tot) + '</b> ريال';
}
function renderPrinter(pr) {
  const box = $('prnBox'); if (!box) return;
  if (!pr || !(pr.price > 0)) { box.style.display = 'none'; return; }
  box.style.display = '';
  const got = Math.max(0, pr.profit), pct = Math.min(100, got / pr.price * 100), left = Math.max(0, pr.price - got), dep = pr.hours * pr.price / pr.life;
  $('prnAmt').textContent = (pct >= 100 ? '100' : pct.toFixed(1)) + '%';
  $('prnBar').style.width = pct > 0 ? Math.max(2, pct).toFixed(1) + '%' : '0%';
  $('prnTxt').innerHTML = (pct >= 100 ? 'تم استرداد سعر الطابعة ✔ من صافي الربح (' + fmtN(got) + ' ريال)' : 'صافي ربح الفواتير <b>' + fmtN(got) + '</b> من <b>' + fmtN(pr.price) + '</b> ريال · باقي <b>' + fmtN(left) + '</b>');
}
function celebrate(m) {
  $('partyAmt').textContent = fmtN(m.reached) + ' ريال';
  $('partyReached').textContent = fmtN(m.reached);
  $('partyNext').textContent = fmtN(m.next);
  $('party').classList.add('on');
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = $('confetti'), ctx = cv.getContext('2d');
  const W = cv.width = innerWidth, H = cv.height = innerHeight;
  const cols = ['#E0B64A', '#C9A227', '#fff3c4', '#ffffff', '#b8860b'];
  const ps = Array.from({ length: 160 }, () => ({ x: Math.random() * W, y: -20 - Math.random() * H, r: 4 + Math.random() * 6,
    vy: 2 + Math.random() * 3, vx: -1.5 + Math.random() * 3, a: Math.random() * 6, va: -.2 + Math.random() * .4, c: cols[Math.floor(Math.random() * cols.length)] }));
  const t0 = Date.now();
  (function tick() {
    ctx.clearRect(0, 0, W, H);
    ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.a += p.va;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
      if (p.y > H + 20 && Date.now() - t0 < 4000) { p.y = -20; p.x = Math.random() * W; } });
    if (Date.now() - t0 < 7000 && $('party').classList.contains('on')) requestAnimationFrame(tick); else ctx.clearRect(0, 0, W, H);
  })();
  if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
}
$('partyBtn').onclick = () => $('party').classList.remove('on');
// احتفال على كل جهاز لم يشاهد الإنجاز بعد (حتى لو الفاتورة انحفظت من جهاز ثاني)
function seenGoal(v) { try { if (v === undefined) return localStorage.getItem('rax3d_goal_seen'); localStorage.setItem('rax3d_goal_seen', String(v)); } catch (e) { return null; } }
function checkMilestone(g) {
  if (!g) return;
  const seen = seenGoal();
  if (seen === null || seen === undefined) { seenGoal(g.prev); return; }
  if (g.prev > Number(seen)) { seenGoal(g.prev); celebrate({ reached: g.prev, next: g.goal }); }
}
function tryPin() {
  const v = $('pinIn').value.trim();
  if (!v) { $('pinErr').textContent = 'اكتب الرمز'; return; }
  $('pinBtn').disabled = true; $('pinErr').textContent = '';
  google.script.run
    .withSuccessHandler(d => { $('pinBtn').disabled = false; savePin(v); if ($('remMe').checked) remSet(v); $('lock').classList.remove('on'); CARRY = { pinNotice: d.pinNotice }; load(); })
    .withFailureHandler(err => {
      $('pinBtn').disabled = false;
      const m = String((err && err.message) || err);
      $('pinErr').textContent = m.indexOf('LOCKED') >= 0 ? 'محاولات كثيرة خاطئة، جرّب بعد 15 دقيقة' : m.indexOf('BAD_PIN') >= 0 ? 'الرمز غير صحيح' : 'خطأ: ' + m;
    })
    .getAppData(v);
}
$('pinBtn').onclick = () => isFirstRun() ? doFirstRun() : tryPin();
function closeSheets() { document.querySelectorAll('.sheet.on').forEach(x => x.classList.remove('on')); }
$('pinIn').addEventListener('keydown', e => { if (e.key === 'Enter') tryPin(); });
$('logoutBtn').onclick = () => { savePin(''); closeSheets(); showLock(''); updateForgot(); };
// ================= v21: الدعم الفني (مدخل البيانات) والإشعارات (الدعم الفني) =================
let toastT = null;
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3500); }
const errTxt = e => String((e && e.message) || e);
function setMsg(id, ok, t) { const m = $(id); m.style.color = ok ? 'var(--good)' : ok === null ? 'var(--mute)' : 'var(--bad)'; m.textContent = t; }

// --- مدخل البيانات ---
let supFromLock = false;
function openSup(fromLock) {
  supFromLock = !!fromLock;
  $('supChoose').hidden = false; $('supForm').hidden = true; $('supMsgBtn').hidden = supFromLock; $('supMine').innerHTML = '';
  $('supText').value = ''; $('supInv').value = ''; setMsg('supMsg', null, '');
  $('supSheet').classList.add('on');
  if (!supFromLock) loadMine();
}
function loadMine() {
  google.script.run.withSuccessHandler(list => {
    $('supMine').innerHTML = list.length ? '<h3 style="margin:16px 0 0;font-size:15px;color:var(--gold-t);font-weight:500">طلباتي الأخيرة</h3>' + list.map(x => `
      <div class="rq ${x.status}"><div class="rq-h"><b>${x.type === 'pin' ? '🔑 الرقم السري' : '✏️ طلب'}${x.inv ? ' — فاتورة ' + esc(x.inv) : ''}</b><span>${x.status === 'new' ? '⏳ عند الدعم الفني' : x.status === 'approved' ? '✔ تمت الموافقة' : '✔ تم'}</span></div>
      ${x.text ? `<p>${esc(x.text)}</p>` : ''}${x.reply ? `<div class="rep">رد الدعم الفني: ${esc(x.reply)}</div>` : ''}<div class="rq-h"><span>${esc(x.date || '')}</span></div></div>`).join('') : '';
  }).withFailureHandler(() => {}).myRequests(PIN);
}
function sendReq(d) {
  setMsg('supMsg', null, 'جاري الإرسال…'); $('supSend').disabled = true; $('supPin').disabled = true;
  google.script.run
    .withSuccessHandler(r => {
      $('supSend').disabled = false; $('supPin').disabled = false;
      if (r === 'exists') { setMsg('supMsg', null, 'طلبك السابق للرقم السري لسه عند الدعم الفني ⏳'); checkReset(); return; }
      setMsg('supMsg', true, d.type === 'pin' ? 'تم إرسال الطلب ✔ أول ما يوافق الدعم الفني بيطلع لك تختار رقمك الجديد' : 'تم إرسال طلبك للدعم الفني ✔');
      $('supForm').hidden = true; $('supChoose').hidden = false; if (!supFromLock) loadMine();
    })
    .withFailureHandler(e => { $('supSend').disabled = false; $('supPin').disabled = false; if (!supFromLock && pinError(e)) return; setMsg('supMsg', false, 'لم يُرسل: ' + errTxt(e)); })
    .sendRequest(d, PIN);
}
$('supBtn').onclick = () => openSup(false);
$('forgotBtn').onclick = () => { if (loadDb().role === 'admin') openRec(); else openSup(true); };
$('supPin').onclick = () => sendReq({ type: 'pin', text: supFromLock ? 'نسيت الرقم السري' : 'أبي أغيّر الرقم السري' });
$('supMsgBtn').onclick = () => { $('supChoose').hidden = true; $('supForm').hidden = false; setMsg('supMsg', null, ''); setTimeout(() => $('supText').focus(), 50); };
$('supSend').onclick = () => {
  if (!$('supText').value.trim()) { setMsg('supMsg', false, 'اكتب طلبك'); return; }
  sendReq({ type: 'msg', text: $('supText').value, inv: $('supInv').value });
};
$('supClose').onclick = () => $('supSheet').classList.remove('on');

// --- الدعم الفني ---
let REQS = [], NT_ERR = '', pollT = null, lastNew = -1;
function startPoll() {
  if (pollT) return;
  pollAdmin(); pollT = setInterval(() => { if (!document.hidden) pollAdmin(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pollAdmin(); });
}
function pollAdmin() {
  if (!DATA || DATA.role !== 'admin' || !PIN || $('lock').classList.contains('on')) return;
  google.script.run
    .withSuccessHandler(r => {
      NT_ERR = r.off ? 'فعّل الترقيم المشترك من الإحصائيات عشان توصلك طلبات وفواتير مدخل البيانات' : '';
      REQS = (r.requests || []).slice().reverse();
      const n = REQS.filter(x => x.status === 'new').length;
      const msgs = [];
      if (n > lastNew && n > 0) msgs.push(lastNew < 0 ? '📩 عندك ' + n + ' طلب من مدخل البيانات' : '📩 وصلك طلب جديد من مدخل البيانات');
      if (r.imported) msgs.push(r.importedOnline ? '🛒 وصلت ' + r.importedOnline + ' فاتورة من المتجر' + (r.imported > r.importedOnline ? ' + ' + (r.imported - r.importedOnline) + ' من مدخل البيانات' : '') : '📥 وصلت ' + r.imported + ' فاتورة من مدخل البيانات');
      if (r.voided) msgs.push('🚫 انلغت ' + r.voided + ' فاتورة بسبب استرداد');
      if (r.repriced) msgs.push('✏️ عدّل مدخل البيانات السعر في ' + r.repriced + ' فاتورة');
      if (msgs.length) toast(msgs.join(' · '));
      lastNew = n; renderBell();
      if (r.imported || r.voided || r.repriced) load();
      if ($('ntSheet').classList.contains('on')) renderNt();
    })
    .withFailureHandler(e => { if (pinError(e)) return; NT_ERR = 'تعذّر التحديث: ' + errTxt(e); if ($('ntSheet').classList.contains('on')) renderNt(); })
    .adminSync(PIN);
}
function renderBell() { const n = REQS.filter(x => x.status === 'new').length; $('bellN').hidden = !n; $('bellN').textContent = n; }
function renderNt() {
  $('ntState').textContent = NT_ERR || (REQS.length ? '' : 'ما فيه طلبات حالياً ✔');
  $('ntList').innerHTML = REQS.map(x => {
    const isNew = x.status === 'new', id = esc(x.id);
    let acts = '';
    if (isNew && x.type === 'pin') acts = `<div class="acts"><button class="save" data-approve="${id}">✔ موافقة</button><button class="ghost" data-reject="${id}">رفض</button></div>`;
    else if (x.status === 'approved') acts = `<div class="acts"><button class="ghost" data-resend="${id}">📤 إرسال الرابط مرة ثانية</button></div>`;
    else if (isNew) acts = `<input id="rp_${id}" placeholder="ردك على مدخل البيانات (اختياري)">
      <div class="acts">${x.inv ? `<button class="ghost" data-open="${esc(x.inv)}">✏️ فتح الفاتورة ${esc(x.inv)}</button>` : ''}<button class="save" data-done="${id}">تم ✔</button></div>`;
    return `<div class="rq ${x.status === 'approved' ? 'new' : x.status}"><div class="rq-h"><b>${x.type === 'pin' ? '🔑 تغيير / استعادة الرقم السري' : '✏️ طلب من مدخل البيانات'}${x.inv ? ' — فاتورة ' + esc(x.inv) : ''}</b><span>${isNew ? '🟡 جديد' : x.status === 'approved' ? '⏳ بانتظار مدخل البيانات' : '✔ تم'}</span></div>
      ${x.text ? `<p>${esc(x.text)}</p>` : ''}${x.reply ? `<div class="rep">${x.status === 'approved' ? '' : 'ردك: '}${esc(x.reply)}</div>` : ''}<div class="rq-h"><span>${esc(x.date || '')}</span></div>${acts}</div>`;
  }).join('');
}
function shareResetLink(id) {
  const pass = askLinkPass(); if (!pass) return;
  google.script.run.withSuccessHandler(code => {
    const link = location.origin + location.pathname + '#reset=' + encodeURIComponent(id) + '&join=' + encodeURIComponent(code);
    shareText('تمت الموافقة على طلب تغيير الرقم السري ✔\nافتح الرابط، واكتب «رمز الرابط» اللي بقوله لك، ورقمك الجديد مرتين، وبعدها ادخل التطبيق من الشاشة الرئيسية:\n' + link);
    setTimeout(() => alert('لا تنسى: قل له «رمز الرابط» بالصوت أو برسالة منفصلة (مو مع الرابط).'), 400);
  }).withFailureHandler(e => toast(errTxt(e))).makeJoinCode(PIN, pass);
}
function resolveReqX(d, done) {
  google.script.run.withSuccessHandler(list => { REQS = (list || []).slice().reverse(); lastNew = REQS.filter(x => x.status === 'new').length; renderBell(); renderNt(); done && done(); })
    .withFailureHandler(e => { if (pinError(e)) return; NT_ERR = 'تعذّر: ' + errTxt(e); renderNt(); })
    .resolveRequest(d, PIN);
}
function resolveReq(id, reply, done) {
  google.script.run.withSuccessHandler(list => { REQS = (list || []).slice().reverse(); lastNew = REQS.filter(x => x.status === 'new').length; renderBell(); renderNt(); done && done(); })
    .withFailureHandler(e => { if (pinError(e)) return; NT_ERR = 'تعذّر: ' + errTxt(e); renderNt(); })
    .resolveRequest({ id: id, reply: reply }, PIN);
}
$('bellBtn').onclick = () => { renderNt(); $('ntSheet').classList.add('on'); pollAdmin(); };
$('ntClose').onclick = () => $('ntSheet').classList.remove('on');
$('ntList').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.done) { b.disabled = true; const rp = $('rp_' + b.dataset.done); resolveReq(b.dataset.done, rp ? rp.value : ''); }
  else if (b.dataset.open) {
    const hit = DATA.log.slice().reverse().find(r => String(r.num) === String(b.dataset.open) && r.by === 'partner') || DATA.log.slice().reverse().find(r => String(r.num) === String(b.dataset.open));
    if (!hit) { toast('الفاتورة ' + b.dataset.open + ' ما وصلت لجوالك بعد'); return; }
    $('ntSheet').classList.remove('on'); openEdit(rk(hit));
  } else if (b.dataset.approve) {
    b.disabled = true;
    const id = b.dataset.approve; resolveReqX({ id: id, approve: true }, () => { shareResetLink(id); notify('✔ موافقة على طلب تغيير الرقم السري — مدخل البيانات', { 'التفاصيل': 'وافقت على الطلب وانرسل له رابط اختيار الرقم الجديد (صالح 48 ساعة)' }); });
  } else if (b.dataset.reject) {
    b.disabled = true; resolveReqX({ id: b.dataset.reject, reply: 'تم رفض الطلب — تواصل مع الدعم الفني' });
  } else if (b.dataset.resend) shareResetLink(b.dataset.resend);

});
function shareText(t) {
  if (navigator.share) return navigator.share({ text: t }).catch(() => {});
  Promise.resolve().then(() => navigator.clipboard.writeText(t)).then(() => toast('تم النسخ ✔ الصقه لمدخل البيانات في واتساب'), () => { try { prompt('انسخ الرسالة وأرسلها لمدخل البيانات:', t); } catch (e) {} });
}

// تعديل فاتورة (الدعم الفني)
let ED = null;
function edCalc(it) {
  const w = +it.w || 0; if (!w) return null;
  const acc = Math.max(0, +it.acc || 0), base = w * S.spool / S.spoolW * (1 + S.waste) + ((+it.h || 0) + (+it.m || 0) / 60 + (+it.sec || 0) / 3600) * S.run + S.pack;
  const hg = hangOf(it);   // v224
  return { cost: base + acc + hg.cost, sugg: Math.ceil(r2(base * (isBulk(it) ? S.multSet : S.multOne) + acc) - 1e-9) + hg.sell };
}
function openEdit(key) {
  const r = DATA && DATA.log.find(x => rk(x) === key); if (!r) return;
  ED = { key: key, num: r.num, items: (r.items || []).map((i, oi) => ({ oi: oi, gift: i.gift === true, acc: i.acc || '', an: i.an || '', ha: i.ha || '', color: i.color || '', desc: i.desc, q: i.q, unit: i.unit, w: i.w || '', h: i.h || '', m: i.m || '', sec: i.sec || '',
    type: i.type || 'واحدة', auto: i.auto === true, dp: i.dp !== undefined ? +i.dp || 0 : 0 })) };
  if (!(r.items || []).some(i => i.dp !== undefined) && +r.disc > 0) {   // فاتورة قديمة: نوزّع خصمها كنسبة واحدة على كل القطع (نفس المجموع)
    const sub = ED.items.reduce((a, i) => a + (+i.q || 0) * (+i.unit || 0), 0); if (sub > 0) ED.items.forEach(i => i.dp = +r.disc / sub * 100);
  }
  $('edTitle').textContent = 'تعديل الفاتورة رقم ' + r.num + (r.by === 'partner' ? ' (مدخل البيانات)' : '');
  $('edClient').value = r.client || ''; $('edPhone').value = r.phone || ''; $('edPay').value = r.pay || (r.cod ? 'cod' : r.online ? 'online' : ''); setMsg('edMsg', null, '');
  renderEdItems(); $('edSheet').classList.add('on');
}
function renderEdItems() {
  $('edItems').innerHTML = ED.items.map((it, i) => it.gift ? `<div class="ed-it" data-i="${i}"><div style="display:flex;justify-content:space-between;align-items:center"><label>🎁 هدية</label>${ED.items.length > 1 ? '<button type="button" class="ghost" data-rm="1" style="width:auto;margin:0;padding:4px 12px;font-size:13px;color:var(--bad);border-color:rgba(255,123,107,.45)">× حذف القطعة</button>' : ''}</div><input data-k="desc" value="${esc(it.desc)}" placeholder="اسم الهدية" autocomplete="off"><div class="hint">تظهر في الفاتورة بكلمة «هدية» بدون سعر، ولا تدخل في المجموع</div></div>` : `<div class="ed-it" data-i="${i}"><div style="display:flex;justify-content:space-between;align-items:center"><label>${it.oi < 0 ? 'قطعة جديدة' : 'وصف القطعة'}</label>${ED.items.length > 1 ? '<button type="button" class="ghost" data-rm="1" style="width:auto;margin:0;padding:4px 12px;font-size:13px;color:var(--bad);border-color:rgba(255,123,107,.45)">× حذف القطعة</button>' : ''}</div><input data-k="desc" value="${esc(it.desc)}" list="catList" autocomplete="off" placeholder="وصف القطعة">
    <div class="grid g4" style="margin-top:8px">
      <div><label>الوزن (جم)</label><input data-k="w" type="number" inputmode="decimal" value="${esc(it.w)}"></div>
      <div><label>ساعات</label><input data-k="h" type="number" inputmode="numeric" value="${esc(it.h)}"></div>
      <div><label>دقائق</label><input data-k="m" type="number" inputmode="numeric" value="${esc(it.m)}"></div>
      <div><label>ثواني</label><input data-k="sec" type="number" inputmode="numeric" value="${esc(it.sec)}"></div></div>
    <div class="grid g3" style="margin-top:8px;grid-template-columns:1.4fr 1fr 1fr">
      <div><label>النوع</label><div class="seg"><button data-type="واحدة" class="${it.type === 'واحدة' ? 'on' : ''}">واحدة</button><button data-type="مجموعة" class="${it.type === 'مجموعة' ? 'on' : ''}">مجموعة / جملة</button></div></div>
      <div><label>العدد</label><input data-k="q" type="number" inputmode="numeric" value="${esc(it.q)}"></div>
      <div><label>سعر مخصص للوحدة</label><input data-k="unit" type="number" inputmode="decimal" value="${esc(it.unit)}" placeholder="${esc(edCalc(it) ? edCalc(it).sugg : '')}"></div></div>
    <div style="margin-top:8px"><label>اللون</label>${colorBtn(it.color)}</div>
    <div style="margin-top:8px"><label>قطع إضافية للحبة (ريال)</label><input data-k="acc" type="number" inputmode="decimal" value="${esc(it.acc || '')}" placeholder="0"><div style="margin-top:6px">${addonChips(it)}</div></div>
    <div style="margin-top:8px"><label>خصم %</label><input data-k="dp" type="number" inputmode="decimal" value="${esc(fmt(+it.dp || 0))}"></div>
    <div class="hint" id="eh${i}"></div></div>`).join('');
  edSum();
}
function edSum() {
  ED.items.forEach((it, i) => {
    const c = edCalc(it), h = $('eh' + i); if (!h) return;
    if (c && it.auto) { it.unit = c.sugg; const u = document.querySelector('.ed-it[data-i="' + i + '"] [data-k="unit"]'); if (u) { u.placeholder = c.sugg; if (document.activeElement !== u) u.value = c.sugg; } }
    else if (c) { const u = document.querySelector('.ed-it[data-i="' + i + '"] [data-k="unit"]'); if (u) u.placeholder = c.sugg; }
    h.innerHTML = !c ? 'اكتب الوزن والوقت عشان يتحسب السعر المقترح والربح بدقة'
      : `التكلفة ${fmt(c.cost)} · المقترح ${fmt(c.sugg)} · ${it.auto ? 'السعر تلقائي — عدّل الخانة فوق لتكتب سعرك' : 'سعر مخصص — امسح الخانة للرجوع للتلقائي'}${+it.unit < c.cost ? ' <b style="color:var(--bad)">⚠️ أقل من التكلفة</b>' : ''}`;
  });
  const ln = i => Math.max(0, Math.floor(+i.q || 0)) * Math.max(0, +i.unit || 0);
  const sub = ED.items.reduce((a, i) => a + ln(i), 0);
  const disc = ED.items.reduce((a, i) => a + r2(ln(i) * Math.min(100, Math.max(0, +i.dp || 0)) / 100), 0);
  const dp0 = depositFor(ED.items, sub - disc);
  $('edSum').textContent = 'المجموع الجديد: ' + fmt(sub - disc) + ' ريال' + (dp0 > 0 ? ' · عربون الجملة ' + DEP_PCT + '%: ' + fmt(dp0) + ' ريال' : '');
}
$('edItems').addEventListener('input', e => {
  const k = e.target.dataset.k; if (!k) return;
  const it = ED.items[+e.target.closest('.ed-it').dataset.i]; it[k] = e.target.value;
  if (k === 'desc' && !it.gift) {   // نفس الفاتورة الجديدة: اختيار قطعة من الكتالوج يعبّي الوزن والوقت والسعر
    const c = findCat(e.target.value);
    if (c) { Object.assign(it, { w: c.w || '', h: c.h || '', m: c.m || '', sec: c.sec || '', acc: c.acc || '', unit: c.price || '', auto: !c.price && !!(+c.w) }); renderEdItems(); return; }
  }
  if (k === 'unit') it.auto = e.target.value === '' && !!edCalc(it);   // أي كتابة = سعر مخصص، وفاضي = يرجع للسعر التلقائي
  edSum();
});
$('edItems').addEventListener('click', e => {
  const ad = e.target.closest('[data-addon]');
  if (ad) { toggleAddon(ED.items[+ad.closest('.ed-it').dataset.i], ad.dataset.addon); renderEdItems(); return; }
  const cc = e.target.closest('[data-cpick]');
  if (cc) { openColor({ kind: 'ed', i: +cc.closest('.ed-it').dataset.i }, ED.items[+cc.closest('.ed-it').dataset.i].color); return; }
  const rm = e.target.closest('[data-rm]');
  if (rm) { if (ED.items.length > 1) { ED.items.splice(+rm.closest('.ed-it').dataset.i, 1); renderEdItems(); } return; }
  const b = e.target.closest('[data-type]'); if (!b) return;
  ED.items[+b.closest('.ed-it').dataset.i].type = b.dataset.type; renderEdItems();
});
// نافذة اختيار اللون (لون واحد أو أكثر حسب طلب العميل) — للفاتورة الجديدة والتعديل
let COLCTX = null, COLSEL = [];
function renderColSheet() { $('colChips').innerHTML = '<div class="cchips">' + allColors().map(([n, h]) => `<button type="button" class="cchip${COLSEL.indexOf(n) >= 0 ? ' on' : ''}" data-color="${n}" aria-pressed="${COLSEL.indexOf(n) >= 0}"><i style="${h ? 'background:' + h : ''}"></i>${n}</button>`).join('') + '</div>'; }
function openColor(ctx, cur) { COLCTX = ctx; COLSEL = colSet(cur).map(colLbl); renderColSheet(); $('colSheet').classList.add('on'); }
$('colChips').addEventListener('click', e => {
  const b = e.target.closest('[data-color]'); if (!b) return; const n = b.dataset.color, k = COLSEL.indexOf(n);
  if (k >= 0) COLSEL.splice(k, 1); else { if (n === 'كما بالصورة') COLSEL = []; else COLSEL = COLSEL.filter(x => x !== 'كما بالصورة'); if (COLSEL.length < 8) COLSEL.push(n); }
  renderColSheet();
});
$('colClear').onclick = () => { COLSEL = []; renderColSheet(); };
$('colOk').onclick = () => {
  const v = COLSEL.join('، '); $('colSheet').classList.remove('on'); if (!COLCTX) return;
  if (COLCTX.kind === 'new') { if (items[COLCTX.i]) { items[COLCTX.i].color = v; renderItems(); } }
  else if (ED && ED.items[COLCTX.i]) { ED.items[COLCTX.i].color = v; renderEdItems(); }
  COLCTX = null;
};
$('edAdd').onclick = () => {
  if (ED.items.length >= 10) { setMsg('edMsg', false, 'الحد الأقصى 10 قطع في الفاتورة'); return; }
  ED.items.push({ oi: -1, acc: '', color: '', desc: '', q: 1, unit: '', w: '', h: '', m: '', sec: '', type: 'واحدة', auto: false, dp: 0 }); renderEdItems();
  const L = document.querySelectorAll('#edItems .ed-it'); const last = L[L.length - 1]; if (last) { last.scrollIntoView({ block: 'center' }); const f = last.querySelector('[data-k="desc"]'); if (f) f.focus(); }
};
$('edGift').onclick = () => {
  if (ED.items.length >= 10) { setMsg('edMsg', false, 'الحد الأقصى 10 قطع في الفاتورة'); return; }
  ED.items.push({ oi: -1, gift: true, desc: '', q: 1, unit: 0, w: '', h: '', m: '', sec: '', type: 'واحدة', auto: false, dp: 0 }); renderEdItems();
  const L = document.querySelectorAll('#edItems .ed-it'); const last = L[L.length - 1]; if (last) { last.scrollIntoView({ block: 'center' }); const f = last.querySelector('[data-k="desc"]'); if (f) f.focus(); }
};
$('edClose').onclick = () => $('edSheet').classList.remove('on');
$('edDel').onclick = () => {
  const n = ED.num;
  if (!confirm('إلغاء الفاتورة رقم ' + n + '؟\n\nالرقم يبقى محجوز وما يتغير أي رقم ثاني. الفاتورة تبقى بالسجل بختم «ملغاة» وتطلع من المبيعات والإحصائيات ونقاط الولاء.')) return;
  const btn = $('edDel'); btn.disabled = true;
  const old = DATA.log.find(x => rk(x) === ED.key);
  google.script.run
    .withSuccessHandler(r => { btn.disabled = false; $('edSheet').classList.remove('on'); toast('🚫 انلغت الفاتورة ' + r.num + ' (رقمها باقي)'); mailedFiles.clear();
      if (old) {   // نسخة PDF من الفاتورة الملغاة وعليها ختم «ملغاة»
        const subj = '🚫 إلغاء الفاتورة رقم ' + old.num + (old.client ? ' — ' + old.client : '');
        invoicePdf(old, { label: 'ملغاة', sub: 'تاريخ الإلغاء ' + todayStr() })
          .then(o => mailFile(o.blob, safeName('فاتورة ' + old.num + (old.client ? ' - ' + old.client : '') + ' - ملغاة.pdf'), subj, { msg: '🚫 مرفق نسخة الفاتورة رقم ' + old.num + ' الملغاة بصيغة PDF' }))
          .catch(() => notify(subj, { 'الرسالة': 'تم إلغاء الفاتورة رقم ' + old.num }));
      }
      load(); })
    .withFailureHandler(e => { btn.disabled = false; if (pinError(e)) return; setMsg('edMsg', false, errTxt(e)); })
    .voidInvoice({ key: ED.key }, PIN);
};
$('edHard').onclick = () => {
  const n = ED.num;
  if (!confirm('حذف الفاتورة رقم ' + n + ' نهائيًا من السجل؟\n\nلا يمكن التراجع. لو هي آخر فاتورة يرجع رقمها وتنعاد الفاتورة التالية بنفس الرقم، وإذا بعدها فواتير يبقى رقمها فجوة (أرقام الفواتير الصادرة للعملاء ما تتغير). للإبقاء على الرقم استخدم «إلغاء».')) return;
  if (!confirm('تأكيد أخير: حذف الفاتورة ' + n + ' نهائيًا؟')) return;
  const btn = $('edHard'); btn.disabled = true;
  google.script.run
    .withSuccessHandler(r => { btn.disabled = false; $('edSheet').classList.remove('on'); toast('🗑 انحذفت الفاتورة ' + r.num + (r.freed ? ' ورجع رقمها للعداد' : ' (الرقم صار فجوة)')); mailedFiles.clear(); load(); })
    .withFailureHandler(e => { btn.disabled = false; if (pinError(e)) return; setMsg('edMsg', false, errTxt(e)); })
    .deleteInvoice({ key: ED.key }, PIN);
};
$('edSave').onclick = () => {
  const btn = $('edSave'); btn.disabled = true;
  google.script.run
    .withSuccessHandler(() => { btn.disabled = false; $('edSheet').classList.remove('on'); toast('تم تعديل الفاتورة ✔'); mailedFiles.clear(); mailInvoice(ED.key, 'edit'); load(); })
    .withFailureHandler(e => { btn.disabled = false; if (pinError(e)) return; setMsg('edMsg', false, errTxt(e)); })
    .editInvoice({ key: ED.key, client: $('edClient').value, phone: $('edPhone').value, pay: $('edPay').value, items: ED.items }, PIN);
};


// v118: تعديل السعر المخصص فقط (مدخل البيانات) — بقية بيانات الفاتورة لا تتغير
let PED = null;
const pedEff = it => (+it.q > 0 ? (+it.line || 0) * (1 - (+it.dp || 0) / 100) / +it.q : 0);
function openPriceEdit(key) {
  const r = DATA && DATA.log.find(x => rk(x) === key); if (!r || !isLive(r)) return;
  PED = { key: key, items: (r.items || []).map((i, oi) => ({ oi: oi, i: i })).filter(x => !x.i.gift && +x.i.w > 0).map(x => ({ oi: x.oi, i: x.i, val: x.i.auto ? '' : fmt(pedEff(x.i)), v0: x.i.auto ? '' : fmt(pedEff(x.i)) })) };
  if (!PED.items.length) { toast('لا توجد قطع قابلة لتعديل السعر'); return; }
  $('pedTitle').textContent = 'تعديل السعر — فاتورة ' + r.num; setMsg('pedMsg', null, '');
  $('pedItems').innerHTML = PED.items.map((x, n) => { const c = pedCalc(x, 0); return `<div class="ed-it" data-n="${n}"><label>${esc(withColor(x.i))} · العدد ${esc(x.i.q)}</label><input data-pk="1" type="number" inputmode="decimal" value="${esc(x.val)}" placeholder="${esc(c.sugg)}"><div class="hint" id="ph${n}"></div></div>`; }).join('');
  pedSum(); $('pedSheet').classList.add('on');
}
function pedCalc(x, price) { const i = x.i; return calcLocal(DATA.settings, { desc: i.desc, pid: i.pid, w: i.w, h: i.h, m: i.m, sec: i.sec, acc: i.acc, type: i.type, q: i.q, price: price, disc: 0 }); }
function pedSum() {
  let tot = 0;
  PED.items.forEach((x, n) => {
    const pr = +x.val > 0 ? +x.val : 0, c = pedCalc(x, pr), h = $('ph' + n); tot += c.total;
    if (h) h.textContent = 'المقترح ' + fmt(c.sugg) + (c.disc > 0 ? ' · خصم تلقائي ' + fmt(c.disc) + ' ريال' : '') + (c.total / (+x.i.q || 1) < c.cost ? ' · ⚠️ السعر أقل من التكلفة — راجع السعر' : '');
  });
  const r = DATA.log.find(y => rk(y) === PED.key), gift = r ? r.items.filter(i => i.gift).length : 0;
  $('pedSum').textContent = 'الإجمالي الجديد: ' + fmt(tot) + ' ريال' + (gift ? ' (+ الهدايا)' : '');
}
$('pedItems').addEventListener('input', e => { if (!e.target.dataset.pk) return; PED.items[+e.target.closest('.ed-it').dataset.n].val = e.target.value; pedSum(); });
$('pedClose').onclick = () => $('pedSheet').classList.remove('on');
$('pedSave').onclick = () => {
  const ch = PED.items.filter(x => String(x.val).trim() !== String(x.v0).trim());
  if (!ch.length) { setMsg('pedMsg', false, 'ما غيّرت أي سعر'); return; }
  const btn = $('pedSave'); btn.disabled = true;
  google.script.run
    .withSuccessHandler(() => { btn.disabled = false; $('pedSheet').classList.remove('on'); toast('تم تعديل السعر ✔'); load(); })
    .withFailureHandler(e => { btn.disabled = false; setMsg('pedMsg', false, errTxt(e)); })
    .editPrice({ key: PED.key, prices: ch.map(x => ({ oi: x.oi, d: x.i.desc, price: String(x.val).trim() === '' ? '' : +x.val })) });
};
// حساب مدخل البيانات (الإحصائيات)
function renderPartnerBox() {
  if (!DATA || DATA.role !== 'admin') return;
  const sy = getSync(), st = $('pState');
  st.style.color = sy ? 'var(--good)' : 'var(--mute)';
  st.textContent = sy ? 'أرسل له الرابط، ويختار رقمه السري بنفسه أول مرة يفتحه ✔' : 'فعّل الترقيم المشترك (فوق) عشان تقدر ترسل الرابط لمدخل البيانات';
}
$('pSave').onclick = () => {
  const v = $('newPartner').value.trim();
  if (!/^[0-9]{4,12}$/.test(v)) { setMsg('pMsg', false, 'الرمز لازم يكون أرقام من 4 إلى 12 خانة'); return; }
  $('pSave').disabled = true; setMsg('pMsg', null, 'جاري الحفظ…');
  google.script.run
    .withSuccessHandler(r => { $('pSave').disabled = false; $('newPartner').value = ''; DATA.partnerSet = true; renderPartnerBox();
      notify('🔐 تعيين رقم سري جديد لمدخل البيانات', { 'التفاصيل': 'غيّرت الرقم السري لمدخل البيانات من الإحصائيات' });
      setMsg('pMsg', true, r.synced ? 'تم ✔ الرمز الجديد يشتغل عند مدخل البيانات الحين' : 'تم الحفظ ✔ (فعّل الترقيم المشترك عشان يوصل لمدخل البيانات)'); })
    .withFailureHandler(e => { $('pSave').disabled = false; if (pinError(e)) return; setMsg('pMsg', false, errTxt(e)); })
    .setPartnerPin({ pin: v }, PIN);
};
$('joinBtn').onclick = () => {
  const pass = askLinkPass(); if (!pass) return;
  setMsg('joinMsg', null, 'جاري التجهيز…');
  google.script.run
    .withSuccessHandler(code => {
      const link = location.origin + location.pathname + '#join=' + encodeURIComponent(code);
      const t = 'تطبيق فواتير RAX3D 📝\n1) افتح الرابط من Safari:\n' + link + '\n2) زر المشاركة ← «إضافة إلى الشاشة الرئيسية»\n3) افتح التطبيق من الأيقونة، واكتب «رمز الرابط» اللي بقوله لك، واختر رقمك السري واكتبه مرتين\n\nالرابط تستخدمه مرة وحدة بس، وبعدها تدخل برقمك السري.';
      $('joinOut').value = link; $('joinOut').hidden = false;
      setMsg('joinMsg', true, 'جاهز ✔ أرسل الرابط بالواتساب، وقل له «رمز الرابط» بالصوت أو برسالة منفصلة');
      shareText(t);
    })
    .withFailureHandler(e => { if (pinError(e)) return; setMsg('joinMsg', false, errTxt(e)); })
    .makeJoinCode(PIN, pass);
};

// --- مدخل البيانات: اختيار رقم سري جديد بعد موافقة الدعم الفني ---
let RESET = null, resetSkip = null, resetBusy = false;
function checkReset() {
  if (resetBusy || loadDb().role !== 'partner' || $('resetSheet').classList.contains('on')) return;
  resetBusy = true;
  google.script.run.withSuccessHandler(r => {
    resetBusy = false;
    if (!r || r.id === resetSkip) return;
    RESET = r; $('rs1').value = ''; $('rs2').value = ''; setMsg('rsMsg', null, '');
    $('supSheet').classList.remove('on'); $('resetSheet').classList.add('on'); setTimeout(() => $('rs1').focus(), 80);
  }).withFailureHandler(() => { resetBusy = false; }).pendingReset();
}
$('rsSave').onclick = () => {
  const a = $('rs1').value.trim(), b2 = $('rs2').value.trim();
  if (!/^[0-9]{4,12}$/.test(a)) { setMsg('rsMsg', false, 'الرقم السري لازم يكون أرقام من 4 إلى 12 خانة'); return; }
  if (a !== b2) { setMsg('rsMsg', false, 'الرقمين مو متطابقين، اكتبه مرة ثانية'); $('rs2').value = ''; $('rs2').focus(); return; }
  const btn = $('rsSave'); btn.disabled = true; setMsg('rsMsg', null, 'جاري الحفظ…');
  google.script.run
    .withSuccessHandler(() => {
      btn.disabled = false; $('resetSheet').classList.remove('on'); RESET = null;
      savePin(a); $('lock').classList.remove('on'); toast('تم حفظ رقمك السري الجديد ✔'); load();
    })
    .withFailureHandler(e => { btn.disabled = false; setMsg('rsMsg', false, errTxt(e)); })
    .completeReset({ id: RESET && RESET.id, pin: a, pin2: b2 });
};
$('rsLater').onclick = () => { resetSkip = RESET && RESET.id; $('resetSheet').classList.remove('on'); };
if (loadDb().role === 'partner' && !location.hash.includes('reset=')) {
  checkReset();
  setInterval(() => { if (!document.hidden) checkReset(); }, 45000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { resetSkip = null; checkReset(); } });
}

// --- رسائل لمرة وحدة ---
function showOk(t, sub) { $('okTitle').textContent = t; $('okText').textContent = sub || ''; $('okSheet').classList.add('on'); }
$('okBtn').onclick = () => $('okSheet').classList.remove('on');
$('mailSave').onclick = () => {
  setMsg('mailMsg', null, 'جاري الإرسال…'); $('mailSave').disabled = true;
  google.script.run
    .withSuccessHandler(r => { $('mailSave').disabled = false;
      setMsg('mailMsg', true, r === 'activate' ? 'تم ✔ افتح إيميلك الحين واضغط Activate Form في رسالة FormSubmit (تفقد البريد غير الهام)' : 'تم ✔ الإيميل مفعّل ووصلتك رسالة تأكيد'); })
    .withFailureHandler(e => { $('mailSave').disabled = false; if (pinError(e)) return; setMsg('mailMsg', false, errTxt(e)); })
    .setRecMail({ email: $('recMail').value }, PIN);
};
// --- الدعم الفني نسي رمزه ---
function openRec() {
  ['rcCode', 'rc1', 'rc2'].forEach(k => $(k).value = ''); setMsg('rcMsg', null, ''); $('rcStep2').hidden = true; $('rcSend').hidden = false; $('rcSend').disabled = false;
  google.script.run.withSuccessHandler(m => { $('rcInfo').textContent = 'بنرسل رمز تحقق على إيميلك: ' + m; }).recInfo();
  $('recSheet').classList.add('on');
}
$('rcClose').onclick = () => $('recSheet').classList.remove('on');
$('rcSend').onclick = () => {
  $('rcSend').disabled = true; setMsg('rcMsg', null, 'جاري الإرسال…');
  google.script.run
    .withSuccessHandler(m => { $('rcSend').disabled = false; $('rcSend').textContent = '📧 إعادة الإرسال'; $('rcStep2').hidden = false;
      setMsg('rcMsg', true, 'تم الإرسال ✔ افتح إيميلك ' + m + ' (تفقد Junk / البريد غير الهام)'); setTimeout(() => $('rcCode').focus(), 80); })
    .withFailureHandler(e => { $('rcSend').disabled = false; setMsg('rcMsg', false, errTxt(e)); })
    .sendRecovery();
};
$('rcSave').onclick = () => {
  const a = $('rc1').value.trim(), b2 = $('rc2').value.trim();
  if (!/^[0-9]{4,12}$/.test(a)) { setMsg('rcMsg', false, 'الرمز لازم يكون أرقام من 4 إلى 12 خانة'); return; }
  if (a !== b2) { setMsg('rcMsg', false, 'الرمزين مو متطابقين، اكتبه مرة ثانية'); $('rc2').value = ''; return; }
  $('rcSave').disabled = true;
  google.script.run
    .withSuccessHandler(() => { $('rcSave').disabled = false; $('recSheet').classList.remove('on'); savePin(a); $('lock').classList.remove('on'); load(); })
    .withFailureHandler(e => { $('rcSave').disabled = false; setMsg('rcMsg', false, errTxt(e)); })
    .adminRecover({ code: $('rcCode').value, pin: a, pin2: b2 });
};

// --- رابط تغيير الرقم السري (يفتح في Safari) ---
const LR = (() => { const h = location.hash, r = (h.match(/reset=([^&]+)/) || [])[1], j = (h.match(/join=([^&]+)/) || [])[1]; return r && j ? { id: decodeURIComponent(r), code: j } : null; })();
$('lrSave').onclick = () => {
  const a = $('lr1').value.trim(), b2 = $('lr2').value.trim();
  if (!/^[0-9]{4,12}$/.test(a)) { setMsg('lrMsg', false, 'الرقم السري لازم يكون أرقام من 4 إلى 12 خانة'); return; }
  if (a !== b2) { setMsg('lrMsg', false, 'الرقمين مو متطابقين، اكتبه مرة ثانية'); $('lr2').value = ''; $('lr2').focus(); return; }
  $('lrSave').disabled = true; setMsg('lrMsg', null, 'جاري التحديث…');
  google.script.run
    .withSuccessHandler(() => {
      $('lrForm').hidden = true; $('lrDone').hidden = false;
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
      if (navigator.vibrate) navigator.vibrate(80);
    })
    .withFailureHandler(e => { $('lrSave').disabled = false; setMsg('lrMsg', false, errTxt(e)); })
    .resetByLink({ id: LR.id, code: LR.code, pass: $('lrP').value, pin: a, pin2: b2 });
};

// --- تحديث التطبيق تلقائياً لما ننزّل نسخة جديدة على GitHub ---
const formEmpty = () => !$('client').value.trim() && !$('phone').value.trim() && !items.some(it => +it.w > 0 || String(it.desc).trim());
let updWanted = null;
function applyUpdate() {
  if (!updWanted) return;
  const busy = !$('lock').classList.contains('on') && (!formEmpty() || document.querySelector('.sheet.on'));
  if (busy) return;   // ما نقاطع فاتورة شغّال عليها، نحدّث بعدين
  const v = updWanted; updWanted = null;
  let n = 0; try { n = +(sessionStorage.getItem('rax3d_upd_n_' + v) || 0); } catch (e) {}
  if (n >= 3) return;   // v125: حتى 3 محاولات لكل نسخة (بدل محاولة وحدة) — وكل محاولة تفتح رابطًا جديدًا يتخطى كاش الجوال
  try { sessionStorage.setItem('rax3d_upd_n_' + v, String(n + 1)); localStorage.setItem('rax3d_updated', v); } catch (e) {}
  fetch(location.pathname, { cache: 'reload' }).catch(() => {}).then(() => { const u = new URL(location.href); u.searchParams.set('u', v + '-' + Date.now()); location.replace(u.toString()); });
}
// v105: زر «تحديث الآن» — يفحص آخر نسخة منشورة ويفرض تحميلها حتى لو التحديث التلقائي ما اشتغل
$('updBtn').onclick = async () => {
  toast('جاري فحص آخر نسخة…');
  let remote = null;
  try { const t = await (await fetch(location.pathname + '?v=' + Date.now(), { cache: 'no-store' })).text(), m = t.match(/const APP_VERSION = '(\d+)'/); remote = m ? +m[1] : null; } catch (e) {}
  if (!remote) { toast('تعذّر فحص النسخة: تأكد من الاتصال بالإنترنت'); return; }
  setUpdBadge(Math.max(0, remote - +APP_VERSION));
  if (remote <= +APP_VERSION) { toast('أنت على آخر نسخة منشورة (' + APP_VERSION + ')'); return; }
  if (!formEmpty() && !confirm('فيه بيانات فاتورة غير محفوظة وراح تضيع عند التحديث. تكمل؟')) return;
  toast('جاري التحديث من ' + APP_VERSION + ' إلى ' + remote + '…');
  try { sessionStorage.removeItem('rax3d_upd_try'); localStorage.setItem('rax3d_updated', String(remote)); } catch (e) {}
  await fetch(location.pathname, { cache: 'reload' }).catch(() => {});
  location.reload();
};
function setUpdBadge(n) {
  const b = $('updBtn'); if (!b) return;
  b.textContent = n > 0 ? '🔄 يوجد تحديث (' + n + ')' : '🔄 تحديث';
  b.classList.toggle('upd-on', n > 0);
}
function checkUpdate() {
  if (!/^https?:$/.test(location.protocol) || LR) return;
  fetch(location.pathname + '?v=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => {
    const m = String(t).match(/const APP_VERSION = '(\d+)'/);
    if (!m) return;
    setUpdBadge(Math.max(0, +m[1] - +APP_VERSION));   // v108: يوجد تحديث (عدد التحديثات = فرق رقم الإصدار)
    if (+m[1] <= +APP_VERSION) return;
    updWanted = m[1]; applyUpdate();
  }).catch(() => {});
}
// v125: التحديث تلقائي بلا ضغط زر: يفحص عند الفتح والرجوع للتطبيق وعودة النت وكل دقيقتين، ويحدّث فورًا إن لم تكن في منتصف فاتورة
const updTick = () => { if (!document.hidden) { checkUpdate(); applyUpdate(); } };
document.addEventListener('visibilitychange', updTick); addEventListener('pageshow', updTick); addEventListener('online', updTick); addEventListener('focus', updTick);
setInterval(updTick, 2 * 60 * 1000);
try { if (localStorage.getItem('rax3d_updated')) { localStorage.removeItem('rax3d_updated'); setTimeout(() => toast('✨ تم تحديث التطبيق لآخر نسخة'), 600); } } catch (e) {}

// v47: ترحيل الرمز من نص صريح إلى هاش، وترحيل مفاتيح نقاط الولاء للصيغة الجديدة (مرة وحدة من جوال الدعم الفني)
migratePins().catch(() => {});
// v110: بطلب المالك مرة وحدة — ORD-1: اسم الموقع + سعر الموقع 145 + خصم تلقائي (6 = 4.14%)؛ ORD-7: سعر الموقع 145 + خصم 35 (24.14%)؛ ORD-4/5/6: المقترح = سعر الموقع + اسم الهدية؛ ORD-2 وORD-3: فواتير طلب خاص (بلا سعر مقترح). الإجماليات ما تتغير.
try {
  if (!localStorage.getItem('rax3d_v110_ord123')) {
    const d = loadDb();
    if (d.role === 'admin' && Array.isArray(d.log)) {
      const g = n => d.log.find(x => Number(x.num) === n);
      const a = g(1);
      if (a && Array.isArray(a.items) && a.items.length === 1 && Number(a.total) === 139) {
        const it = a.items[0]; it.desc = 'طقم حامل وكوب جانبي مع غطاء xBloom'; it.unit = 145; it.line = 145; it.dp = Math.round(6 / 145 * 1e6) / 1e4; it.auto = false;
        a.sub = 145; a.disc = 6; a.total = 139; a.sugg = 145; a.edited = todayStr(); a.desc = withColor(it) + ' (1)';
      }
      const c7 = g(7);
      if (c7 && Array.isArray(c7.items) && c7.items.length === 1 && Number(c7.total) === 110 && /اليقطين/.test(c7.items[0].desc || '')) {
        const it = c7.items[0]; it.desc = 'قناع اليقطين (مقاس M)'; it.unit = 145; it.line = 145; it.dp = Math.round(35 / 145 * 1e6) / 1e4; it.auto = false;
        c7.sub = 145; c7.disc = 35; c7.total = 110; c7.sugg = 145; c7.edited = todayStr(); c7.desc = withColor(it) + ' (1)';
      }
      [[4, 145], [5, 145], [6, 25]].forEach(([n, sp]) => { const r = g(n); if (r && Array.isArray(r.items) && r.items[0]) { r.sugg = sp; r.items.forEach(i => { if (i.gift && /ريترو/.test(i.desc || '')) i.desc = 'طقم 3 مقابض ريترو xBloom Studio'; }); r.desc = r.items.map((i, k) => withColor(i) + (i.gift ? ' (هدية)' : ' (' + i.q + ')')).join(' ، '); r.edited = todayStr(); } });
      [2, 3].forEach(n => { const r = g(n); if (r && !/^طلب خاص/.test(r.desc || '')) { r.desc = 'طلب خاص: ' + r.desc; if (Array.isArray(r.items) && r.items[0] && !/^طلب خاص/.test(r.items[0].desc || '')) r.items[0].desc = 'طلب خاص: ' + r.items[0].desc; r.sugg = 0; r.edited = todayStr(); } });
      saveDb(d);
    }
    localStorage.setItem('rax3d_v110_ord123', '1');
  }
} catch (e) {}
// v120: ORD-1 وORD-7 طريقة الدفع = عند الاستلام (بطلب المالك)، مرة وحدة
try {
  if (!localStorage.getItem('rax3d_v120_pay')) {
    const d = loadDb();
    if (d.role === 'admin' && Array.isArray(d.log)) { [1, 7].forEach(n => { const r = d.log.find(x => Number(x.num) === n && (x.by || 'admin') === 'admin'); if (r && !r.pay) { r.pay = 'cod'; r.edited = todayStr(); } }); saveDb(d); }
    localStorage.setItem('rax3d_v120_pay', '1');
  }
} catch (e) {}
// v121: كل الفواتير بلا طريقة دفع ← تحويل بنكي (حساب الراجحي المسجّل بالإعدادات)، بطلب المالك، مرة وحدة
try {
  if (!localStorage.getItem('rax3d_v121_bank')) {
    const d = loadDb();
    if (d.role === 'admin' && Array.isArray(d.log)) { d.log.forEach(r => { if (r && !r.pay && !r.cod && !r.online && !r.gone) { r.pay = 'bank'; r.edited = todayStr(); } }); saveDb(d); }
    localStorage.setItem('rax3d_v121_bank', '1');
  }
} catch (e) {}
// v123: تعديلات مدخل البيانات السابقة كانت تُحسب بدون اسم القطعة فلا يُحسب الخصم التلقائي من سعر الموقع. نعيد حسابها مرة وحدة: الإجمالي لا يتغير، فقط يظهر الخصم التلقائي.
try {
  if (!localStorage.getItem('rax3d_v123_auto')) {
    const d = loadDb();
    if (d.role === 'admin' && Array.isArray(d.log)) {
      d.log.forEach(r => { if (!r || !r.pedit || !Array.isArray(r.items) || r.items.length !== 1) return; const tot = r.total;
        const pr = r.items.map((it, oi) => ({ oi, d: it.desc, price: !it.gift && !it.auto && +it.w > 0 ? +it.unit || 0 : 0 })).filter(x => x.price > 0);
        if (pr.length && applyCustomPrices(d.settings, r, pr) && Math.abs(r.total - tot) > 0.01) { r.total = tot; } });
      saveDb(d);
    }
    localStorage.setItem('rax3d_v123_auto', '1');
  }
} catch (e) {}
// v124: تصحيح: ORD-1 وORD-7 (فواتير مدخل البيانات) = الدفع عند الاستلام بطلب المالك. ترحيل v120 كان يبحث عنهما بين فواتير الدعم الفني فقط وv121 حوّلهما لتحويل بنكي بالخطأ.
try {
  if (!localStorage.getItem('rax3d_v124_cod')) {
    const d = loadDb();
    if (d.role === 'admin' && Array.isArray(d.log)) { d.log.forEach(r => { if (r && !r.online && (Number(r.num) === 1 || Number(r.num) === 7) && r.pay !== 'cod') { r.pay = 'cod'; r.edited = todayStr(); } }); saveDb(d); }
    localStorage.setItem('rax3d_v124_cod', '1');
  }
} catch (e) {}
// v109: تصحيح فاتورة ORD-9 مرة وحدة بطلب المالك: الاسم الصحيح بالموقع + سعر المفرد بالموقع (44) + نسبة الخصم تلقائي — الإجمالي يبقى 60
try {
  if (!localStorage.getItem('rax3d_v109_ord9')) {
    const d9 = loadDb(), r9 = d9.role === 'admin' && Array.isArray(d9.log) ? d9.log.find(x => Number(x.num) === 9) : null;
    if (r9 && Array.isArray(r9.items) && r9.items.length === 1 && /نيقش/.test(r9.items[0].desc || '') && Number(r9.total) === 60 && (+r9.items[0].q || 0) === 2) {
      const it9 = r9.items[0], dp9 = Math.round((88 - 60) / 88 * 1e6) / 1e4;
      it9.desc = 'أومني دريبر 2 (نيقوشيتر) xBloom Studio'; it9.unit = 44; it9.line = 88; it9.dp = dp9; it9.auto = false;
      r9.sub = 88; r9.disc = 28; r9.total = 60; r9.sugg = 88; r9.edited = todayStr();
      r9.desc = withColor(it9) + ' (2)';
      saveDb(d9);
    }
    localStorage.setItem('rax3d_v109_ord9', '1');
  }
} catch (e) {}
// v103: طلب المالك — إزالة الطلب ORD-9 من قائمة «طلباتي الخاصة» فقط (مرة وحدة). الفاتورة بالسجل والرابط في GitHub ما يتأثران.
try { if (!localStorage.getItem('rax3d_v103_cu9')) { const l = cuLoad(), k = l.filter(x => Number(x.num) !== 9); if (k.length !== l.length) cuSave(k); localStorage.setItem('rax3d_v103_cu9', '1'); } } catch (e) {}
// v203 (طلب المالك 12-13): «✅ تم الدفع» للطلب الخاص اللي دفعه العميل خارج الرابط (تحويل أو كاش): بعد التأكيد ينقفل الرابط وتنعمل فاتورة برقم جديد في «الطلبات» مثل فواتير المتجر (نفس شكل فاتورة الـworker)
async function cuMarkPaid(r) {
  const sync = getSync(); if (!sync) { cuMsg('اربط التطبيق بالمزامنة أولاً', true); return; }
  if (!confirm('تأكيد إن ' + (r.name || 'العميل') + ' دفع ' + r.price + ' ريال؟\n\nبعد الموافقة ينقفل رابط الدفع، وتنتقل الفاتورة إلى «الطلبات» برقم جديد مثل الفواتير العادية.')) return;
  cuMsg('جاري تسجيل الدفع…');
  const path = 'custom/' + r.id + '.json'; let c = null, used = null, num = null;
  try {   // 1) قفل الرابط أولاً: لو العميل يدفع من الموقع بنفس اللحظة يفوز الأسبق، وما تنعمل فاتورتين
    await updateJson(sync, path, null, d => { c = null; used = null; if (!d) { used = { status: 'gone' }; return undefined; } if ((d.status || 'open') !== 'open') { used = d; return undefined; } c = d; return Object.assign({}, d, { status: 'paid', manual: 1, doneAt: new Date().toISOString() }); }, 'طلب خاص ' + r.id.slice(0, 5) + ' ← مدفوع (تأكيد يدوي)');
  } catch (e) { cuMsg('تعذّر تسجيل الدفع: ' + (e.message || e), true); return; }
  const l = cuLoad(), x = l.find(y => y.id === r.id);
  if (used) { if (x) { x.status = used.status || 'gone'; if (used.num) x.num = used.num; cuSave(l); cuRender(); } cuMsg(used.status === 'gone' ? 'الرابط ملغي، ما ينفع تأكيد دفعه' : 'الرابط انستخدم قبل شوي' + (used.num ? ' (ORD-' + used.num + ')' : '') + '، ما انعملت فاتورة ثانية', true); return; }
  try {
    const price = Math.round(+c.price), name = String(c.name || r.name || '').slice(0, 60), phone = String(c.phone || r.phone || ''), d0 = String(c.desc || '').slice(0, 120);
    if (!(price >= 1 && price <= 50000)) throw new Error('سعر الطلب غير صحيح');
    num = await reserveNumber(sync, loadDb().nextNum);
    const rec = { num, date: todayStr(), online: true, pay: 'paid', payId: 'man_custom_' + r.id, ...(c.rem === 1 ? { src: 'REMEDY', spc: 1 } : {}), mode: 'pickup', ship: 0, client: name, phone, code: 'CU-' + r.id.slice(0, 5).toUpperCase(),
      desc: 'طلب خاص: ' + d0, qty: 1, disc: 0, total: price, profit: 0, sugg: 0, sub: price,
      items: [{ desc: 'طلب خاص: ' + d0, color: '', q: 1, unit: price, line: price, cost: 0, w: 0, h: 0, m: 0, sec: 0, type: 'واحدة', auto: false, dp: 0 }] };
    await updateJson(sync, 'partner_log.json', [], arr => { arr = Array.isArray(arr) ? arr : []; if (arr.some(y => y && Number(y.num) === num)) return undefined; arr.push(rec); return arr; }, 'فاتورة طلب خاص مدفوع (تأكيد يدوي) ORD-' + num);
    await ghPut(sync, 'online/ORD-' + num + '.json', { num, manual: true, custom: r.id, mode: 'pickup', ship: 0, total: price, customer: { name, phone }, desc: c.desc, at: new Date().toISOString() }, 'طلب خاص مدفوع (تأكيد يدوي) ORD-' + num).catch(() => {});
    await updateJson(sync, path, null, d => d ? Object.assign({}, d, { num, mode: 'pickup', customer: { name, phone } }) : undefined, 'رقم الطلب الخاص ORD-' + num).catch(() => {});
    if (x) { x.status = 'paid'; x.manual = 1; x.num = num; cuSave(l); }
    cuRender(); cuMsg('✔ انتقلت الفاتورة إلى «الطلبات» برقم ORD-' + num); toast('✅ ORD-' + num + ' في الطلبات');
    try { ordLoad().then(ordRender); } catch (e) {}
  } catch (e) {   // ما اكتملت: نرجّع الرابط مفتوح، ونرجّع الرقم لو هو آخر رقم محجوز
    try { await updateJson(sync, path, null, d => d && d.manual && !d.num ? (({ manual, doneAt, ...o }) => Object.assign(o, { status: 'open' }))(d) : undefined, 'تراجع: طلب خاص ' + r.id.slice(0, 5) + ' يرجع مفتوح'); } catch (e2) {}
    if (num) { try { const k = await readCounter(sync); if (k.next === num + 1) await setCounter(sync, num); } catch (e3) {} }
    cuMsg('تعذّر تسجيل الدفع، ما تغيّر شيء: ' + (e.message || e), true);
  }
}
// v203: «🗑 حذف» يشيل الطلب من قائمة «طلباتي الخاصة». لو الرابط مفتوح يتلغى أولاً عشان العميل ما يدفع به؛ الفواتير اللي انعملت تبقى في السجل والطلبات
async function cuRemove(r) {
  const open = !r.status || r.status === 'open';
  if (!confirm('حذف طلب ' + (r.name || 'بدون اسم') + ' من القائمة؟' + (open ? '\n\nالرابط بينلغى، والعميل ما راح يقدر يدفع به.' : r.num ? '\n\nالفاتورة ORD-' + r.num + ' تبقى في السجل والطلبات.' : ''))) return;
  if (open) {
    const sync = getSync(); if (!sync) { cuMsg('اربط التطبيق بالمزامنة أولاً', true); return; }
    try { const f = await ghFile(sync, 'custom/' + r.id + '.json'); if (f && f.data.status && f.data.status !== 'open') { cuMsg('الرابط انستخدم قبل شوي: حدّث الحالة قبل الحذف', true); return; } await ghDel(sync, 'custom/' + r.id + '.json', 'حذف طلب خاص ' + r.id.slice(0, 5)); }
    catch (e) { cuMsg('تعذّر الحذف: ' + (e.message || e), true); return; }
  }
  cuSave(cuLoad().filter(y => y.id !== r.id)); cuRender(); cuMsg('تم الحذف ✔');
}
// v102: رجوع لسلوك v100 + استعادة مرة وحدة لأي طلب خاص انحذف بالخطأ في v101 (الفواتير بختم «محذوف» ترجع حيّة، وقائمة الطلبات الخاصة تُستعاد من GitHub)
try {
  if (!localStorage.getItem('rax3d_v102_restore')) {
    const d0 = loadDb();
    if (d0.role === 'admin' && Array.isArray(d0.log)) {
      let n = 0; d0.log.forEach(r => { if (r && r.deleted) { delete r.deleted; delete r.voidAt; delete r.status; n++; } });
      if (n) { saveDb(d0); setTimeout(() => { try { publishPointsSoon(); } catch (e) {} }, 3000); }
      const sync = getSync();
      if (sync) (async () => {
        const res = await gh(sync, 'GET', null, 'custom'); if (!res.ok) return;
        const files = (await res.json()).filter(x => /\.json$/.test(x.name)), l = cuLoad();
        for (const x of files) { const id = x.name.replace(/\.json$/, ''); if (l.some(y => y.id === id)) continue; const f = await ghFile(sync, 'custom/' + id + '.json'); if (!f) continue; const o = f.data; l.push({ id, name: o.name, phone: o.phone, desc: o.desc, price: o.price, status: o.status || 'open', num: o.num, at: o.at }); }
        l.sort((p, q) => String(q.at || '').localeCompare(String(p.at || ''))); cuSave(l); try { cuRender(); } catch (e) {}
      })().catch(() => {});
      localStorage.setItem('rax3d_v102_restore', '1');
    }
  }
} catch (e) {}
setTimeout(() => { try { if (loadDb().role === 'admin' && getSync() && localStorage.getItem('rax3d_pts_v') !== '4') publishPointsSoon(); } catch (e) {} }, 8000);
if (LR) { $('boot').textContent = ''; $('linkReset').classList.add('on'); setTimeout(() => $('lr1').focus(), 80); }
else {
  checkUpdate();
  if (isFirstRun()) { $('boot').textContent = ''; showFirstRun(); } else if (PIN) load(); else { $('boot').textContent = ''; showLock(''); }
}
