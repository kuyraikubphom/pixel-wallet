/**
 * สายมู01 · ชุดชีตสำหรับลูกค้า Pro (Code.gs)
 * ชีตนี้เป็นของคุณคนเดียว ข้อมูลไม่ผ่านใคร แอปอ่าน/เขียนผ่านเว็บแอปของสคริปต์นี้
 * วิธีตั้งค่า: เมนู "สายมู01" ด้านบนชีต > 1) ตั้งค่าครั้งแรก > 2) ลิงก์เชื่อมแอป
 * @OnlyCurrentDoc  ขอสิทธิ์เฉพาะชีตนี้ชีตเดียว ไม่แตะไฟล์อื่นใน Drive
 */

const PROPS_ = () => PropertiesService.getScriptProperties();
const SS_ = () => SpreadsheetApp.getActive();
// รหัสลับใช้ได้เฉพาะในชีตที่กดตั้งค่าเอง (สำเนาที่ยังไม่ตั้งค่าจะไม่มีรหัส)
const API_KEY_ = () => { const p = PROPS_(), ss = SpreadsheetApp.getActive(); return ss && p.getProperty('sheetId') === ss.getId() ? (p.getProperty('apiKey') || '') : ''; };
const TAB_TX = 'รายการ';
const TAB_SUM = 'สรุป';

// ชื่อหมวดในชีต -> รหัสหมวดในแอป
const CAT_KEYS = {
  'รายจ่าย': { 'อาหาร': 'food', 'เดินทาง': 'ride', 'บ้าน/บิล': 'home', 'ช้อปปิ้ง': 'shop', 'บันเทิง': 'game', 'สุขภาพ': 'care', 'บุหรี่': 'smoke', 'อื่น ๆ': 'box' },
  'รายรับ': { 'เงินเดือน': 'coin', 'ขายของ': 'tag', 'งานเสริม': 'star', 'อื่น ๆ': 'box' }
};

// หมวดที่ผู้ใช้เพิ่มเอง [{t:'ex'|'in', k:'uxxxx', n:'ชื่อ', i:'ไอคอน'}]
const customCats_ = () => { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('cats') || '[]'); } catch (e) { return []; } };
const catCode_ = (t, name) => { const base = CAT_KEYS[t === 'in' ? 'รายรับ' : 'รายจ่าย'][name]; if (base) return base; const c = customCats_().find(x => x.t === t && x.n === name); return c ? c.k : 'box'; };

const json_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

/** API สำหรับหน้าแอป: อ่านข้อมูล (ต้องมีรหัสลับ) */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!API_KEY_() || p.k !== API_KEY_()) return json_({ ok: false, error: 'forbidden' });
  const data = getData_();
  PropertiesService.getScriptProperties().deleteProperty('pending'); // แอปเห็นรายการจากเสียงแล้ว
  return json_({ ok: true, data: data });
}

/** API สำหรับหน้าแอป: บันทึกข้อมูลทั้งหมด (ต้องมีรหัสลับ) */
function doPost(e) {
  let body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_json' }); }
  if (!API_KEY_() || body.k !== API_KEY_()) return json_({ ok: false, error: 'forbidden' });
  if (body.a === 'quick') { markReport_(); return json_(quickAdd_(String(body.t || ''))); }
  if (body.a === 'slip') { markReport_(); return json_(slipAdd_(String(body.t || ''))); }
  if (body.a === 'catsset') { markReport_(); const list = (Array.isArray(body.cats) ? body.cats : []).slice(0, 40).filter(c => c && (c.t === 'ex' || c.t === 'in') && /^u[a-z]{3,10}$/.test(c.k) && typeof c.n === 'string' && c.n.trim() && c.n.length <= 20 && /^[a-z]+$/.test(c.i || '')).map(c => ({ t: c.t, k: c.k, n: c.n.trim(), i: c.i })); PropertiesService.getScriptProperties().setProperty('cats', JSON.stringify(list)); return json_({ ok: true, n: list.length }); }
  if (body.a === 'catmapset') { const m = {}; Object.keys(body.m || {}).slice(0, 300).forEach(k => { const v = String(body.m[k] || ''); if (k && k.length <= 60 && /^[a-z]+$/.test(v)) m[k] = v; }); PropertiesService.getScriptProperties().setProperty('catmap', JSON.stringify(m)); return json_({ ok: true }); }
  if (body.a === 'budgetset') { markReport_(); const b = {}; Object.keys(body.b || {}).forEach(k => { const v = Number(body.b[k]); if (/^[a-z]+$/.test(k) && v > 0) b[k] = v; }); PropertiesService.getScriptProperties().setProperty('budgets', JSON.stringify(b)); return json_({ ok: true }); }
  if (body.a === 'slipset') { PropertiesService.getScriptProperties().setProperty('slipAuto', body.on ? '1' : '0'); return json_({ ok: true, on: !!body.on }); }
  // กันข้อมูลหาย: ถ้าไม่มีรายการส่งมาจริงๆ จะไม่ล้างชีต
  if (!body.data || !Array.isArray(body.data.rows)) return json_({ ok: false, error: 'unknown_action' });
  saveAll_(body.data);
  markReport_();
  return json_({ ok: true });
}

/** อ่านรายการทั้งหมดและเงินตั้งต้นที่ตั้งเอง ส่งให้หน้าแอป */
function getData_() {
  const ss = SS_();
  const tz = ss.getSpreadsheetTimeZone();
  const sh = ss.getSheetByName(TAB_TX);
  const last = lastDataRow_(sh);
  const tx = [];
  if (last >= 2) {
    const vals = sh.getRange(2, 1, last - 1, 9).getValues(); // A:I
    const ids = [];
    let needIds = false;
    vals.forEach((r, i) => {
      const d = r[0];
      if (d === '' || d === null) { ids.push(['']); return; }
      const t = r[1] === 'รายรับ' ? 'in' : 'ex';
      const typeName = t === 'in' ? 'รายรับ' : 'รายจ่าย';
      let id = String(r[8] || '');
      if (!id) { id = String(Date.now() + i); needIds = true; }
      ids.push([id]);
      tx.push({
        id: Number(id),
        d: d instanceof Date ? Utilities.formatDate(d, tz, 'yyyy-MM-dd') : String(d).slice(0, 10),
        t: t,
        c: catCode_(t, r[2]),
        a: Number(r[3]) || 0,
        n: String(r[4] || '')
      });
    });
    // รายการที่เพิ่มในชีตเองและยังไม่มีรหัส ให้ใส่รหัสให้
    if (needIds) sh.getRange(2, 9, ids.length, 1).setValues(ids);
  }

  const starts = {};
  const sum = sumSheet_(ss);
  const sLast = sum.getLastRow();
  if (sLast >= 2) {
    sum.getRange(2, 8, sLast - 1, 3).getValues().forEach(r => {
      if (r[0] === '' || r[2] !== 'ตั้งเอง') return;
      const code = String(r[0]);
      starts[code.slice(0, 4) + '-' + code.slice(4, 6)] = Number(r[1]) || 0;
    });
  }
  return { tx: tx, starts: starts, url: ss.getUrl(), slipAuto: slipOn_(), budgets: JSON.parse(PropertiesService.getScriptProperties().getProperty('budgets') || '{}'), catmap: JSON.parse(PropertiesService.getScriptProperties().getProperty('catmap') || '{}'), cats: customCats_() };
}

/** เขียนรายการทั้งหมดและเงินตั้งต้นทับของเดิม (แอปส่งข้อมูลครบทุกครั้ง) */
function saveAll_(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SS_();
    const sh = ss.getSheetByName(TAB_TX);
    const max = sh.getMaxRows();
    // ล้างเฉพาะคอลัมน์ที่แอปเขียน (A:E และ I) ไม่แตะสูตรใน F:H
    if (max >= 2) {
      sh.getRange(2, 1, max - 1, 5).clearContent();
      sh.getRange(2, 9, max - 1, 1).clearContent();
    }
    const rows = data.rows || [];
    if (rows.length) {
      if (rows.length + 1 > max) sh.insertRowsAfter(max, rows.length + 1 - max);
      const main = rows.map(r => {
        const p = String(r[0]).split('-').map(Number);
        const note = String(r[4] || '');
        return ['=DATE(' + p[0] + ',' + p[1] + ',' + p[2] + ')', r[1], r[2], Number(r[3]) || 0,
                /^[=+\-@]/.test(note) ? "'" + note : note];
      });
      sh.getRange(2, 1, main.length, 5).setValues(main);
      sh.getRange(2, 9, rows.length, 1).setValues(rows.map(r => [r[5]]));
    }

    // รายการที่บันทึกด้วยเสียงหลังจากแอปโหลดข้อมูลครั้งล่าสุด จะไม่ถูกเขียนทับ
    const pend = JSON.parse(PropertiesService.getScriptProperties().getProperty('pending') || '[]');
    const known = {}; rows.forEach(r => known[String(r[5])] = 1);
    const extra = pend.filter(p => !known[String(p[5])]);
    if (extra.length) {
      const start = rows.length + 2;
      sh.getRange(start, 1, extra.length, 5).setValues(extra.map(p => p.slice(0, 5)));
      sh.getRange(start, 9, extra.length, 1).setValues(extra.map(p => [p[5]]));
    }

    const sum = sumSheet_(ss);
    const sMax = sum.getMaxRows();
    sum.getRange(2, 8, sMax - 1, 3).clearContent();
    const st = data.starts || [];
    if (st.length) sum.getRange(2, 8, st.length, 3).setValues(st);
    SpreadsheetApp.flush();
    return true;
  } finally {
    lock.releaseLock();
  }
}

function lastDataRow_(sh) {
  const max = sh.getMaxRows();
  if (max < 2) return 1;
  const col = sh.getRange(2, 1, max - 1, 1).getValues();
  for (let i = col.length - 1; i >= 0; i--) if (col[i][0] !== '' && col[i][0] !== null) return i + 2;
  return 1;
}

/* ---------- ใบเสร็จรายวัน (ทำงานอัตโนมัติตอนเที่ยงคืน) ---------- */

const TAB_RCPT = 'ใบเสร็จรายวัน';

/** รันฟังก์ชันนี้ 1 ครั้งจากหน้า Apps Script เพื่อตั้งเวลาออกใบเสร็จทุกวันตอน 23:59
 *  (Google อาจคลาดเคลื่อน ±15 นาที จึงมีรอบเก็บตก 00:10 ที่อัปเดตใบเสร็จของวันเดียวกันซ้ำ) */
function setupDailyReceipt() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'dailyReceipt')
    .forEach(t => ScriptApp.deleteTrigger(t));
  const tz = SS_().getSpreadsheetTimeZone();
  ScriptApp.newTrigger('dailyReceipt').timeBased().everyDays(1).atHour(23).nearMinute(59).inTimezone(tz).create();
  ScriptApp.newTrigger('dailyReceipt').timeBased().everyDays(1).atHour(0).nearMinute(10).inTimezone(tz).create();
  dailyReceipt();
}

/** เขียน/อัปเดตใบเสร็จของ "วันนี้" ลงแท็บ "ใบเสร็จรายวัน"
 *  ใช้เวลาปัจจุบันลบ 1 ชั่วโมง เพื่อให้รอบ 23:59 และรอบเก็บตก 00:10 อ้างถึงวันเดียวกัน */
function dailyReceipt() {
  const ss = SS_();
  const tz = ss.getSpreadsheetTimeZone();
  const key = Utilities.formatDate(new Date(Date.now() - 3600 * 1000), tz, 'yyyy-MM-dd');
  writeReceipts_(ss, [key]);
}

/** สร้างใบเสร็จใหม่ทุกวันที่มีอยู่ในแท็บ (ใช้ครั้งเดียวเพื่อเติมเวลาให้ใบเสร็จเก่า) */
function rebuildAllReceipts() {
  const ss = SS_();
  const tz = ss.getSpreadsheetTimeZone();
  const sh = ss.getSheetByName(TAB_RCPT);
  if (!sh || sh.getLastRow() < 2) return;
  const keys = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues()
    .filter(r => r[0] instanceof Date).map(r => Utilities.formatDate(r[0], tz, 'yyyy-MM-dd'));
  writeReceipts_(ss, keys, true);
}

function receiptSheet_(ss) {
  let sh = ss.getSheetByName(TAB_RCPT);
  if (!sh) {
    sh = ss.insertSheet(TAB_RCPT);
    sh.setFrozenRows(1);
    sh.getRange('A2:A').setNumberFormat('dd/mm/yyyy');
    sh.getRange('B2:D').setNumberFormat('#,##0;-#,##0;"-"');
    sh.setColumnWidths(1, 5, 100); sh.setColumnWidth(6, 260); sh.setColumnWidth(7, 360);
    sh.getRange('F2:G').setWrap(true);
  }
  if (sh.getRange(1, 8).getValue() !== 'ออกใบเสร็จเมื่อ') {
    sh.getRange(1, 1, 1, 8).setValues([['วันที่', 'รายรับ', 'รายจ่าย', 'สุทธิ', 'จำนวนรายการ', 'รายจ่ายตามหมวด', 'รายละเอียด', 'ออกใบเสร็จเมื่อ']])
      .setFontWeight('bold').setBackground('#24442c').setFontColor('#fbf8ea');
    sh.getRange('H2:H').setNumberFormat('dd/mm/yyyy HH:mm');
    sh.setColumnWidth(7, 400); sh.setColumnWidth(8, 140);
    sh.getRange('G2:G').setWrap(true).setVerticalAlignment('top');
  }
  return sh;
}

function writeReceipts_(ss, keys, rebuild) {
  const tz = ss.getSpreadsheetTimeZone();
  const sh = receiptSheet_(ss);
  const { tx } = getData_();
  const names = {};
  Object.keys(CAT_KEYS).forEach(t => Object.keys(CAT_KEYS[t]).forEach(n => names[(t === 'รายรับ' ? 'in:' : 'ex:') + CAT_KEYS[t][n]] = n));
  customCats_().forEach(c => names[c.t + ':' + c.k] = c.n);
  const now = new Date();
  keys.forEach(key => {
    const xs = tx.filter(x => x.d === key).sort((a, b) => a.id - b.id);
    const I = xs.filter(x => x.t === 'in').reduce((s, x) => s + x.a, 0);
    const O = xs.filter(x => x.t === 'ex').reduce((s, x) => s + x.a, 0);
    const byCat = {};
    xs.filter(x => x.t === 'ex').forEach(x => byCat[x.c] = (byCat[x.c] || 0) + x.a);
    const cats = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a])
      .map(c => names['ex:' + c] + ' ' + byCat[c].toLocaleString('th-TH')).join(', ');
    const items = xs.map(x => {
      // เวลาที่กดบันทึก มาจากรหัสรายการ (สร้างจากเวลาตอนบันทึก)
      let when = '--:--';
      if (x.id > 1e12) {
        const dt = new Date(x.id);
        when = Utilities.formatDate(dt, tz, 'yyyy-MM-dd') === key
          ? Utilities.formatDate(dt, tz, 'HH:mm') : Utilities.formatDate(dt, tz, 'dd/MM HH:mm');
      }
      return when + '  ' + (x.t === 'in' ? '+' : '-') + x.a.toLocaleString('th-TH') + ' ' + names[x.t + ':' + x.c] + (x.n ? ' (' + x.n + ')' : '');
    }).join('\n');
    const p = key.split('-').map(Number);
    const row = ['=DATE(' + p[0] + ',' + p[1] + ',' + p[2] + ')', I, O, I - O, xs.length, cats || '-', items || 'ไม่มีรายการ', now];

    // ถ้ามีใบเสร็จของวันนั้นอยู่แล้วให้อัปเดตแถวเดิม ไม่งั้นเพิ่มแถวใหม่
    let target = sh.getLastRow() + 1;
    if (sh.getLastRow() >= 2) {
      const ds = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
      for (let i = 0; i < ds.length; i++)
        if (ds[i][0] instanceof Date && Utilities.formatDate(ds[i][0], tz, 'yyyy-MM-dd') === key) { target = i + 2; break; }
    }
    // ใบเสร็จเก่าที่สร้างใหม่: คงเวลาออกใบเสร็จเดิมไว้ ถ้าไม่มีให้ใช้ 23:59 ของวันนั้น
    if (rebuild) {
      const old = target <= sh.getLastRow() ? sh.getRange(target, 8).getValue() : '';
      row[7] = old instanceof Date ? old : new Date(p[0], p[1] - 1, p[2], 23, 59);
    }
    sh.getRange(target, 1, 1, 8).setValues([row]);
  });
}

/* ---------- บันทึกด้วยเสียง (เรียกจากคำสั่งลัด Siri) ---------- */

const VOICE_CATS = [
  ['in', 'เงินเดือน', /เงินเดือน|โบนัส/],
  ['in', 'ขายของ', /ขาย/],
  ['in', 'งานเสริม', /รับงาน|ค่าจ้าง|ค่าตัด|งานเสริม|ฟรีแลนซ์/],
  ['in', 'อื่น ๆ', /ได้เงิน|รายรับ|เงินเข้า|ได้รับ|คืนเงิน/],
  ['ex', 'บุหรี่', /บุหรี่|ยาสูบ/],
  ['ex', 'อาหาร', /ข้าว|อาหาร|กาแฟ|ชา|น้ำดื่ม|ขนม|ก๋วยเตี๋ยว|หมู|ไก่|ส้มตำ|ชาบู|บุฟเฟ่ต์|มื้อ|เครื่องดื่ม|เบียร์|เหล้า|7-?11|เซเว่น/],
  ['ex', 'เดินทาง', /น้ำมัน|รถ|วิน|แท็กซี่|grab|แกร็บ|bts|mrt|ทางด่วน|ค่าเดินทาง|จอด|เติมลม/i],
  ['ex', 'บ้าน/บิล', /ค่าห้อง|ค่าเช่า|ค่าไฟ|ค่าน้ำ|เน็ต|อินเทอร์เน็ต|ค่าโทร|บิล|ผ่อน/],
  ['ex', 'สุขภาพ', /ยา|หมอ|คลินิก|โรงพยาบาล|ฟิตเนส/],
  ['ex', 'บันเทิง', /เกม|หนัง|คอนเสิร์ต|เติมเกม|netflix|spotify|youtube/i],
  ['ex', 'ช้อปปิ้ง', /ซื้อ|เสื้อ|รองเท้า|ช้อป|lazada|shopee|ของใช้/i]
];

function thaiNum_(s) {
  const d = { 'ศูนย์':0,'หนึ่ง':1,'เอ็ด':1,'สอง':2,'ยี่':2,'สาม':3,'สี่':4,'ห้า':5,'หก':6,'เจ็ด':7,'แปด':8,'เก้า':9 };
  const u = { 'สิบ':10,'ร้อย':100,'พัน':1000,'หมื่น':10000,'แสน':100000 };
  const m = s.match(/(?:ศูนย์|หนึ่ง|เอ็ด|สอง|ยี่|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน|หมื่น|แสน)+/);
  if (!m) return null;
  let total = 0, cur = 0, txt = m[0];
  const re = /ศูนย์|หนึ่ง|เอ็ด|สอง|ยี่|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน|หมื่น|แสน/g; let t;
  while ((t = re.exec(txt))) {
    const w = t[0];
    if (w in d) cur = d[w]; else { total += (cur || 1) * u[w]; cur = 0; }
  }
  return { value: total + cur, text: txt };
}

function quickAdd_(text) {
  let t = text.replace(/,/g, '').trim();
  let amount = null, numText = '';
  const m = t.match(/(\d+(?:\.\d+)?)/);
  if (m) { amount = parseFloat(m[1]); numText = m[0]; }
  else { const n = thaiNum_(t); if (n) { amount = n.value; numText = n.text; } }
  if (!(amount > 0)) return { ok: false, msg: '❌ ไม่เจอจำนวนเงิน ลองพูดใหม่ เช่น "ค่าข้าว 50"' };
  let type = 'ex', cat = 'อื่น ๆ';
  for (const [ty, name, re] of VOICE_CATS) if (re.test(t)) { type = ty; cat = name; break; }
  // หมวดที่เพิ่มเอง: ถ้าพูดชื่อหมวดนั้น ให้ใช้หมวดนั้นก่อน
  const cc = customCats_().find(c => t.indexOf(c.n) >= 0);
  if (cc) { type = cc.t; cat = cc.n; }
  const note = t.replace(numText, '').replace(/บาท|ค่า(?=\s*$)/g, '').replace(/\s+/g, ' ').trim();
  addRow_(type, cat, amount, note);
  const baht = amount.toLocaleString('th-TH');
  return { ok: true, msg: '✅ บันทึกแล้ว: ' + (type === 'in' ? 'รายรับ ' : '') + cat + ' ' + baht + ' บาท' + (note ? ' (' + note + ')' : '') };
}

/** เพิ่ม 1 รายการลงแท็บ "รายการ" (ใช้ร่วมกันระหว่างสั่งด้วยเสียงและสลิป) */
function addRow_(type, cat, amount, note) {
  const ss = SS_();
  const tz = ss.getSpreadsheetTimeZone();
  const p = Utilities.formatDate(new Date(), tz, 'yyyy-M-d').split('-');
  const id = String(Date.now());
  const row = ['=DATE(' + p[0] + ',' + p[1] + ',' + p[2] + ')', type === 'in' ? 'รายรับ' : 'รายจ่าย', cat, amount, /^[=+\-@]/.test(note) ? "'" + note : note, id];
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = ss.getSheetByName(TAB_TX);
    const r = lastDataRow_(sh) + 1;
    if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 10);
    sh.getRange(r, 1, 1, 5).setValues([row.slice(0, 5)]);
    sh.getRange(r, 9).setValue(id);
    const props = PropertiesService.getScriptProperties();
    const pend = JSON.parse(props.getProperty('pending') || '[]'); pend.push(row);
    props.setProperty('pending', JSON.stringify(pend.slice(-200)));
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
}

/* ---------- บันทึกจากสลิป (ข้อความที่อ่านจากรูปสลิปด้วยคำสั่งลัด) ---------- */

const slipOn_ = () => PropertiesService.getScriptProperties().getProperty('slipAuto') === '1';

/** อ่านข้อความจากสลิปโอนเงิน/จ่ายบิล คืนค่า { amount, ref, payee } หรือ null ถ้าไม่ใช่สลิป */
function parseSlip_(text) {
  const t = String(text || '').replace(/\r/g, '');
  if (!/(โอนเงินสำเร็จ|ชำระเงินสำเร็จ|จ่ายบิลสำเร็จ|ทำรายการสำเร็จ|เติมเงินสำเร็จ|รายการสำเร็จ|Transfer success|Payment success|Successful)/i.test(t)) return null;
  const num = s => parseFloat(s.replace(/,/g, ''));
  let amount = null;
  const m = t.match(/(?:จำนวนเงิน|จำนวน|ยอดเงิน|ยอดชำระ|Amount)\s*[:：]?\s*(?:\n\s*)?(?:฿|THB)?\s*([\d,]+\.\d{2})/i);
  if (m) amount = num(m[1]);
  if (!(amount > 0)) {
    const re = /(ค่าธรรมเนียม|Fee)?[^\n\d]{0,12}([\d,]+\.\d{2})\s*(?:บาท|THB|฿)/gi; let x;
    while ((x = re.exec(t))) if (!x[1] && num(x[2]) > 0) { amount = num(x[2]); break; }
  }
  if (!(amount > 0)) return null;
  const r = t.match(/(?:เลขที่รายการ|รหัสอ้างอิง|หมายเลขอ้างอิง|เลขที่อ้างอิง|Transaction ID|Ref(?:erence)?(?:\s*No\.?)?)\s*[:：]?\s*(?:\n\s*)?([A-Za-z0-9]{6,})/i);
  const p = t.match(/(?:ไปยัง|ผู้รับ|To)\s*[:：]?\s*(?:\n\s*)?([^\n]{2,40})/);
  return { amount: amount, ref: r ? r[1] : '', payee: p ? p[1].trim() : '' };
}

/** ชื่อร้านแบบตัดคำนำหน้าและช่องว่าง ใช้เป็นคีย์จำหมวด (ต้องตรงกับในแอป) */
function payeeKey_(p) { return String(p || '').toLowerCase().replace(/^(นาย|นางสาว|นาง|น\.ส\.|บริษัท|บจก\.?|หจก\.?|ร้าน|mr\.?|mrs\.?|ms\.?)\s*/, '').replace(/[\s.]/g, '').slice(0, 40); }

/** บันทึกรายจ่ายจากสลิป ถ้าเปิดใช้งานไว้ และสลิปนี้ยังไม่เคยบันทึก */
function slipAdd_(text) {
  if (!slipOn_()) return { ok: false, msg: 'ปิดการบันทึกจากสลิปอยู่ (เปิดได้ในแอป)' };
  const s = parseSlip_(text);
  if (!s) return { ok: false, msg: 'รูปล่าสุดไม่ใช่สลิป ไม่ได้บันทึก' };
  const key = s.ref || Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s.amount + '|' + String(text).slice(0, 200)));
  const props = PropertiesService.getScriptProperties();
  const seen = JSON.parse(props.getProperty('slipRefs') || '[]');
  if (seen.indexOf(key) >= 0) return { ok: false, msg: 'สลิปนี้บันทึกไปแล้ว' };
  let cat = 'อื่น ๆ';
  for (const [ty, name, re] of VOICE_CATS) if (ty === 'ex' && re.test(s.payee)) { cat = name; break; }
  // ร้านที่เคยจ่ายแล้วใช้หมวดเดิม (แอปจำไว้)
  const known = JSON.parse(props.getProperty('catmap') || '{}')[payeeKey_(s.payee)];
  if (known) { const nm = Object.keys(CAT_KEYS['รายจ่าย']).find(n => CAT_KEYS['รายจ่าย'][n] === known); if (nm) cat = nm; }
  const note = 'สลิป' + (s.payee ? ' ' + s.payee : '');
  addRow_('ex', cat, s.amount, note);
  seen.push(key); props.setProperty('slipRefs', JSON.stringify(seen.slice(-300)));
  return { ok: true, msg: '✅ บันทึกจากสลิป: ' + cat + ' -' + s.amount.toLocaleString('th-TH') + ' บาท' + (s.payee ? ' (' + s.payee + ')' : '') };
}

/* ---------- รายงานในชีต: หน้า 0 รายการรายวัน / 1 รายวัน / 2 รายเดือน / 3 รายปี ----------
 * ทุกหน้าคำนวณจากแท็บ "รายการ" ชุดเดียว สร้างใหม่อัตโนมัติ (ทุก 1 นาทีถ้ามีการเปลี่ยน และทันทีเมื่อแก้ในชีต)
 * เดือนที่จบแล้วจะ "ปิดเดือน" ลงยอดเป็นตัวเลขจริงเก็บไว้ในแท็บซ่อน _ปิดเดือน */
const R0 = '0 รายการรายวัน', R1 = '1 รายวัน', R2 = '2 รายเดือน', R3 = '3 รายปี', TAB_CLOSE = '_ปิดเดือน', TAB_SYS = '_ระบบ';
const TH_M = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const TH_MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const TH_D = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const TH_DS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const RC = { dark: '#2f4a32', cream: '#f4efd8', day: '#dfe7d0', sum: '#eef2e6', today: '#fff1a8', over: '#f3c2b8', warn: '#fbe3c4', inc: '#2e7d32', exp: '#a33a2a', mute: '#777777' };
const NF0 = '#,##0;-#,##0;"–"', NF2 = '#,##0.00;-#,##0.00;"–"', NFP = '0%;-0%;"–"', NFT = '@';
const sumSheet_ = ss => ss.getSheetByName(TAB_SYS) || ss.getSheetByName(TAB_SUM);
const r2_ = n => Math.round((Number(n) || 0) * 100) / 100;
const fmtB_ = n => { n = r2_(n); const s = Math.abs(n).toFixed(2).replace(/\.00$/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ','); return (n < 0 ? '-' : '') + s; };
const mLabel_ = m => TH_M[+m.slice(5, 7) - 1] + ' ' + (+m.slice(0, 4) + 543);
const mShort_ = m => TH_MS[+m.slice(5, 7) - 1] + ' ' + String(+m.slice(0, 4) + 543).slice(2);
const dayLabel_ = d => { const x = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); return TH_D[x.getDay()] + ' ' + d.slice(8, 10) + ' ' + TH_MS[x.getMonth()] + ' ' + (x.getFullYear() + 543); };
const wday_ = d => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)).getDay();
const bar_ = (v, max, w) => max > 0 && v > 0 ? '█'.repeat(Math.max(1, Math.round(v / max * (w || 12)))) : '';
const safeTxt_ = s => /^[=+\-@]/.test(String(s)) ? "'" + s : String(s);
const addMonth_ = (m, k) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + k, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };

/** อ่านข้อมูลทั้งหมดที่ใช้ทำรายงาน */
function reportData_(ss) {
  const tz = ss.getSpreadsheetTimeZone();
  const sh = ss.getSheetByName(TAB_TX);
  const last = lastDataRow_(sh), rows = [];
  if (last >= 2) sh.getRange(2, 1, last - 1, 9).getValues().forEach(r => {
    if (!(r[0] instanceof Date)) return;
    const d = Utilities.formatDate(r[0], tz, 'yyyy-MM-dd'), id = Number(r[8]) || 0;
    rows.push({ d: d, m: d.slice(0, 7), t: r[1] === 'รายรับ' ? 'in' : 'ex', c: String(r[2] || 'อื่น ๆ'), a: Number(r[3]) || 0, n: String(r[4] || '').trim(), id: id,
      tm: id > 1e12 ? Utilities.formatDate(new Date(id), tz, 'HH:mm') : '' });
  });
  rows.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.id - b.id);
  const order = t => {
    const base = Object.keys(CAT_KEYS[t === 'in' ? 'รายรับ' : 'รายจ่าย']).filter(n => n !== 'อื่น ๆ');
    const cus = customCats_().filter(c => c.t === t).map(c => c.n).filter(n => base.indexOf(n) < 0 && n !== 'อื่น ๆ');
    const known = base.concat(cus);
    const extra = []; rows.forEach(x => { if (x.t === t && x.c !== 'อื่น ๆ' && known.indexOf(x.c) < 0 && extra.indexOf(x.c) < 0) extra.push(x.c); });
    return known.concat(extra, ['อื่น ๆ']);
  };
  const starts = {};
  const sys = sumSheet_(ss);
  if (sys && sys.getLastRow() >= 2) sys.getRange(2, 8, sys.getLastRow() - 1, 2).getValues().forEach(r => {
    if (r[0] !== '') starts[String(r[0]).slice(0, 4) + '-' + String(r[0]).slice(4, 6)] = Number(r[1]) || 0;
  });
  const today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'), cur = today.slice(0, 7);
  const first = rows.length ? rows[0].m : cur;
  const months = []; for (let m = first; m <= cur; m = addMonth_(m, 1)) months.push(m);
  return { rows: rows, ex: order('ex'), inc: order('in'), today: today, cur: cur, months: months, starts: starts, tz: tz };
}

/** ยอดสดของเดือนจากรายการ */
function monthLive_(D, m) {
  const o = { ex: {}, in: {}, E: 0, I: 0, S: D.starts[m] || 0 };
  D.rows.forEach(x => { if (x.m !== m) return; const g = x.t === 'in' ? o.in : o.ex; g[x.c] = r2_((g[x.c] || 0) + x.a); if (x.t === 'in') o.I += x.a; else o.E += x.a; });
  o.E = r2_(o.E); o.I = r2_(o.I); o.B = r2_(o.S + o.I - o.E);
  return o;
}
const sameAgg_ = (a, b) => JSON.stringify([a.E, a.I, a.S, a.ex, a.in]) === JSON.stringify([b.E, b.I, b.S, b.ex, b.in]);
const sortKeys_ = o => { const r = {}; Object.keys(o).sort().forEach(k => { if (o[k]) r[k] = o[k]; }); return r; };
const norm_ = o => ({ ex: sortKeys_(o.ex), in: sortKeys_(o.in), E: o.E, I: o.I, S: o.S, B: o.B });

/** แท็บซ่อนเก็บยอดเดือนที่ปิดแล้ว: เดือน | ยอด (JSON) | ปิดเมื่อ */
function closeSheet_(ss) {
  let sh = ss.getSheetByName(TAB_CLOSE);
  if (!sh) { sh = ss.insertSheet(TAB_CLOSE); sh.getRange('A:A').setNumberFormat('@'); sh.getRange(1, 1, 1, 3).setValues([['เดือน', 'ยอดที่ลงไว้ (ห้ามแก้)', 'ปิดเมื่อ']]); sh.hideSheet(); }
  return sh;
}
function readClosed_(ss) {
  const sh = closeSheet_(ss), out = {};
  if (sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, 3).getDisplayValues().forEach((r, i) => {
    try { if (r[0]) out[r[0]] = { agg: JSON.parse(r[1]), at: r[2], row: i + 2 }; } catch (e) { }
  });
  return out;
}
/** ปิดทุกเดือนที่จบแล้วแต่ยังไม่ได้ปิด และปิดใหม่เดือนที่ขอ (force) */
function closeMonths_(ss, D, force) {
  const sh = closeSheet_(ss), closed = readClosed_(ss);
  const stamp = Utilities.formatDate(new Date(), D.tz, 'dd/MM/yyyy HH:mm');
  D.months.forEach(m => {
    if (m >= D.cur) return;
    const live = norm_(monthLive_(D, m)), c = closed[m];
    if (!c) { sh.appendRow([m, JSON.stringify(live), stamp]); closed[m] = { agg: live, at: stamp, row: sh.getLastRow() }; }
    else if (force && force.indexOf(m) >= 0) { sh.getRange(c.row, 2, 1, 2).setValues([[JSON.stringify(live), stamp]]); c.agg = live; c.at = stamp; }
  });
  return closed;
}
/** ยอดของเดือนที่ใช้แสดง: เดือนที่ปิดแล้วใช้ยอดที่ลงไว้ เดือนนี้ใช้ยอดสด */
function monthVal_(D, C, m) {
  const live = norm_(monthLive_(D, m));
  if (C[m]) return Object.assign({}, C[m].agg, { closed: true, at: C[m].at, diff: !sameAgg_(C[m].agg, live) });
  return Object.assign(live, { closed: false });
}

/* ---- ตัวช่วยเขียนตาราง: เก็บค่าและรูปแบบทั้งหน้า แล้วเขียนทีเดียว ---- */
function Grid_(w) { this.w = w; this.v = []; this.bg = []; this.fw = []; this.fc = []; this.nf = []; this.fs = []; this.al = []; this.checks = []; }
Grid_.prototype.row = function (vals, o) {
  o = o || {}; const w = this.w, arr = (x, d) => Array.isArray(x) ? Array.from({ length: w }, (_, i) => x[i] === undefined ? d : x[i]) : Array(w).fill(x === undefined ? d : x);
  this.v.push(Array.from({ length: w }, (_, i) => vals[i] === undefined || vals[i] === null ? '' : vals[i]));
  this.bg.push(arr(o.bg, null)); this.fw.push(arr(o.fw, 'normal')); this.fc.push(arr(o.fc, '#222222'));
  this.nf.push(arr(o.nf, NF0)); this.fs.push(arr(o.fs, 10)); this.al.push(arr(o.al, null));
  return this.v.length;
};
Grid_.prototype.blank = function () { return this.row([]); };
Grid_.prototype.title = function (t, sub) { this.row([t], { bg: RC.dark, fc: RC.cream, fw: 'bold', fs: 14 }); if (sub) this.row([sub], { fc: RC.mute, fs: 9 }); };
Grid_.prototype.head = function (vals) { return this.row(vals, { bg: RC.dark, fc: RC.cream, fw: 'bold', al: vals.map((_, i) => i ? 'right' : 'left') }); };
Grid_.prototype.write = function (sh) {
  const n = this.v.length, w = this.w;
  sh.getCharts().forEach(c => sh.removeChart(c));
  sh.clear(); sh.clearConditionalFormatRules();
  const all = sh.getRange(1, 1, Math.max(sh.getMaxRows(), 1), Math.max(sh.getMaxColumns(), 1)); all.clearDataValidations();
  if (sh.getMaxRows() < n + 5) sh.insertRowsAfter(sh.getMaxRows(), n + 5 - sh.getMaxRows());
  if (sh.getMaxColumns() < w) sh.insertColumnsAfter(sh.getMaxColumns(), w - sh.getMaxColumns());
  const r = sh.getRange(1, 1, n, w);
  r.setNumberFormats(this.nf).setValues(this.v).setBackgrounds(this.bg).setFontWeights(this.fw).setFontColors(this.fc).setFontSizes(this.fs)
    .setHorizontalAlignments(this.al.map((row, i) => row.map((a, j) => a || (typeof this.v[i][j] === 'number' ? 'right' : 'left')))).setVerticalAlignment('middle');
  sh.setHiddenGridlines(true);
  this.checks.forEach(([rr, cc]) => sh.getRange(rr, cc).insertCheckboxes());
};
/** ช่องเลือก (เดือน/ปี) อ่านค่าเดิมก่อนล้างหน้า */
function readSel_(ss, name, cell, list, def) {
  const sh = ss.getSheetByName(name); if (!sh) return def;
  const v = String(sh.getRange(cell).getDisplayValue() || '').trim();
  return list.indexOf(v) >= 0 ? v : def;
}
function setSel_(sh, cell, list) {
  sh.getRange(cell).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(false).build())
    .setBackground('#ffffff').setFontWeight('bold').setFontColor(RC.dark).setBorder(true, true, true, true, false, false, RC.dark, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
}
function reportSheet_(ss, name, idx) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name, idx);
  return sh;
}

/* ---- หน้า 0: รายการรายวันทุกรายการ ทุกหมวด พร้อมสรุปท้ายวัน ---- */
function buildPage0_(ss, D) {
  const labels = D.months.slice().reverse().map(mLabel_);
  const sel = readSel_(ss, R0, 'B3', labels, mLabel_(D.cur)), m = D.months.find(x => mLabel_(x) === sel) || D.cur;
  const live = monthLive_(D, m), g = new Grid_(5);
  g.title('รายการรายวัน · ทุกรายการ ทุกหมวด', 'เลือกเดือนที่ช่องสีขาว · ข้อมูลมาจากแท็บ "รายการ" · ยอดสรุปท้ายวันส่งต่อให้หน้า 1');
  g.row(['เดือน', sel, '← แตะเพื่อเปลี่ยนเดือน'], { fc: [RC.dark, RC.dark, RC.mute], fw: ['bold'], nf: NFT });
  g.row(['รับทั้งเดือน', live.I, 'จ่ายทั้งเดือน', live.E, 'คงเหลือ ' + fmtB_(live.B)], { fw: 'bold', nf: [NFT, NF2, NFT, NF2, NFT], fc: ['#222222', RC.inc, '#222222', RC.exp, live.B < 0 ? RC.exp : RC.inc] });
  g.blank();
  const hr = g.head(['เวลา', 'ประเภท', 'หมวดหมู่', 'จำนวนเงิน', 'โน้ต']);
  const days = []; D.rows.forEach(x => { if (x.m === m && days.indexOf(x.d) < 0) days.push(x.d); });
  days.sort().reverse();
  if (!days.length) g.row(['ยังไม่มีรายการในเดือนนี้'], { fc: RC.mute });
  days.forEach(d => {
    g.row(['▌ ' + dayLabel_(d) + (d === D.today ? '  ★ วันนี้' : '')], { bg: d === D.today ? RC.today : RC.day, fw: 'bold' });
    const its = D.rows.filter(x => x.d === d), byC = {}; let I = 0, E = 0;
    its.forEach(x => {
      g.row([x.tm, x.t === 'in' ? 'รายรับ' : 'รายจ่าย', x.c, x.t === 'in' ? x.a : -x.a, safeTxt_(x.n)], { nf: [NFT, NFT, NFT, NF2, NFT], fc: ['#555555', x.t === 'in' ? RC.inc : RC.exp, '#222222', x.t === 'in' ? RC.inc : RC.exp, '#444444'] });
      if (x.t === 'in') I += x.a; else { E += x.a; byC[x.c] = (byC[x.c] || 0) + x.a; }
    });
    const cats = D.ex.filter(c => byC[c]).map(c => c + ' ' + fmtB_(byC[c])).join(' · ');
    g.row(['สรุปวัน', 'รับ ' + fmtB_(I), 'จ่าย ' + fmtB_(E), r2_(I - E), cats ? 'จ่าย: ' + cats : ''], { bg: RC.sum, fw: ['bold', 'bold', 'bold', 'bold', 'normal'], nf: [NFT, NFT, NFT, NF2, NFT], fc: ['#222222', RC.inc, RC.exp, I - E < 0 ? RC.exp : RC.inc, '#444444'] });
    g.blank();
  });
  const sh = reportSheet_(ss, R0, 0);
  g.write(sh); setSel_(sh, 'B3', labels);
  sh.setFrozenRows(0); sh.setColumnWidths(1, 1, 80); sh.setColumnWidths(2, 1, 150); sh.setColumnWidth(3, 120); sh.setColumnWidth(4, 110); sh.setColumnWidth(5, 300);
}

/* ---- หน้า 1: รายวันตามหมวด (หนึ่งแถวต่อวัน) + เฉลี่ยตามวันในสัปดาห์ ---- */
function buildPage1_(ss, D) {
  const labels = D.months.slice().reverse().map(mLabel_);
  const sel = readSel_(ss, R1, 'B3', labels, mLabel_(D.cur)), m = D.months.find(x => mLabel_(x) === sel) || D.cur;
  const cats = D.ex, w = cats.length + 4, live = monthLive_(D, m), isCur = m === D.cur;
  const lastDay = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(), upto = isCur ? +D.today.slice(8, 10) : lastDay;
  const tI = r2_(D.rows.filter(x => x.d === D.today && x.t === 'in').reduce((s, x) => s + x.a, 0));
  const tE = r2_(D.rows.filter(x => x.d === D.today && x.t === 'ex').reduce((s, x) => s + x.a, 0));
  const g = new Grid_(Math.max(w, 6));
  g.title('รายวัน · ยอดแต่ละหมวดของแต่ละวัน', 'สรุปมาจากหน้า 0 · เลือกเดือนที่ช่องสีขาว · ★ = วันนี้');
  g.row(['เดือน', sel, '← แตะเพื่อเปลี่ยนเดือน'], { fc: [RC.dark, RC.dark, RC.mute], fw: ['bold'], nf: NFT });
  g.head(['', isCur ? 'วันนี้' : 'เฉลี่ยต่อวัน', 'ทั้งเดือน']);
  const per = x => r2_(x / upto);
  g.row(['รายรับ', isCur ? tI : per(live.I), live.I], { nf: [NFT, NF2, NF2], fc: RC.inc, fw: 'bold' });
  g.row(['รายจ่าย', isCur ? tE : per(live.E), live.E], { nf: [NFT, NF2, NF2], fc: RC.exp, fw: 'bold' });
  g.row(['คงเหลือ', isCur ? r2_(tI - tE) : per(live.I - live.E), live.B], { nf: [NFT, NF2, NF2], fw: 'bold' });
  g.blank();
  const hr = g.head(['วันที่'].concat(cats, ['รวมรับ', 'รวมจ่าย', 'คงเหลือ']));
  const tot = Array(w).fill(0);
  for (let day = 1; day <= upto; day++) {
    const d = m + '-' + String(day).padStart(2, '0'), its = D.rows.filter(x => x.d === d);
    const vals = cats.map(c => r2_(its.filter(x => x.t === 'ex' && x.c === c).reduce((s, x) => s + x.a, 0)));
    const I = r2_(its.filter(x => x.t === 'in').reduce((s, x) => s + x.a, 0)), E = r2_(its.filter(x => x.t === 'ex').reduce((s, x) => s + x.a, 0));
    const row = [TH_DS[wday_(d)] + ' ' + String(day).padStart(2, '0') + (d === D.today ? ' ★' : '')].concat(vals, [I, E, r2_(I - E)]);
    row.forEach((v, i) => { if (i) tot[i] += v; });
    const we = wday_(d) === 0 || wday_(d) === 6;
    g.row(row, { bg: d === D.today ? RC.today : (we ? '#f7f7f2' : null), fw: d === D.today ? 'bold' : 'normal', nf: [NFT].concat(Array(w - 1).fill(NF0)),
      fc: ['#222222'].concat(Array(cats.length).fill('#222222'), [RC.inc, RC.exp, I - E < 0 ? RC.exp : RC.inc]) });
  }
  g.row(['รวมเดือน'].concat(tot.slice(1).map(r2_)), { bg: RC.sum, fw: 'bold', nf: [NFT].concat(Array(w - 1).fill(NF0)) });
  g.blank();
  // จ่ายเฉลี่ยตามวันในสัปดาห์ (จากทุกรายการที่เคยบันทึก)
  g.head(['จ่ายเฉลี่ยตามวัน', 'เฉลี่ย/วัน', 'จำนวนวัน', 'เทียบกัน']);
  const firstD = D.rows.length ? D.rows[0].d : D.today, cnt = Array(7).fill(0), sum = Array(7).fill(0);
  for (let t = new Date(+firstD.slice(0, 4), +firstD.slice(5, 7) - 1, +firstD.slice(8, 10)), end = new Date(+D.today.slice(0, 4), +D.today.slice(5, 7) - 1, +D.today.slice(8, 10)); t <= end; t.setDate(t.getDate() + 1)) cnt[t.getDay()]++;
  D.rows.forEach(x => { if (x.t === 'ex' && x.d <= D.today) sum[wday_(x.d)] += x.a; });
  const avg = [1, 2, 3, 4, 5, 6, 0].map(i => [i, cnt[i] ? r2_(sum[i] / cnt[i]) : 0]), mx = Math.max.apply(null, avg.map(a => a[1]));
  avg.forEach(([i, a]) => g.row([TH_D[i], a, cnt[i], bar_(a, mx, 14)], { nf: [NFT, NF0, '0', NFT], fc: ['#222222', a === mx && a > 0 ? RC.exp : '#222222', RC.mute, RC.dark], fw: a === mx && a > 0 ? 'bold' : 'normal' }));
  g.row(['นับจากรายการตั้งแต่ ' + dayLabel_(firstD) + ' ถึงวันนี้'], { fc: RC.mute, fs: 9 });
  const sh = reportSheet_(ss, R1, 1);
  g.write(sh); setSel_(sh, 'B3', labels);
  sh.setFrozenRows(0); sh.setFrozenColumns(1);
  sh.setColumnWidth(1, 120); sh.setColumnWidths(2, Math.max(w, 6) - 1, 88);
}

/* ---- หน้า 2: รายเดือน + ปิดเดือน + งบเทียบยอดจริง + สัดส่วนหมวด ---- */
function buildPage2_(ss, D, C) {
  const cats = D.ex, w = cats.length + 7;
  const g = new Grid_(Math.max(w, 7));
  g.title('รายเดือน · สรุปรายรับรายจ่าย', 'เดือนที่จบแล้วลงยอดเป็นตัวเลขจริงไว้ (ปิดเดือน) · เดือนนี้คิดสดจากรายการ');
  g.blank();
  const hr = g.head(['เดือน'].concat(cats, ['รวมจ่าย', 'รวมรับ', 'เงินตั้งต้น', 'คงเหลือ', 'สถานะ', 'ปิดใหม่']));
  const T = Array(w).fill(0);
  D.months.forEach(m => {
    const v = monthVal_(D, C, m), vals = cats.map(c => v.ex[c] || 0);
    const st = m === D.cur ? 'เดือนนี้ (คิดสด)' : v.diff ? '⚠ ยอดไม่ตรงกับรายการ ติ๊กช่องขวาเพื่อปิดใหม่' : 'ปิดเดือนแล้ว ' + String(v.at || '').slice(0, 10);
    const row = [mLabel_(m)].concat(vals, [v.E, v.I, v.S, v.B, st, '']);
    row.forEach((x, i) => { if (i && i <= cats.length + 4) T[i] += x; });
    const r = g.row(row, { bg: m === D.cur ? RC.today : v.diff ? RC.warn : null, fw: m === D.cur ? 'bold' : 'normal',
      nf: [NFT].concat(Array(cats.length + 4).fill(NF0), [NFT, NFT]),
      fc: ['#222222'].concat(Array(cats.length).fill('#222222'), [RC.exp, RC.inc, '#555555', v.B < 0 ? RC.exp : RC.inc, v.diff ? RC.exp : RC.mute, '#222222']) });
    if (v.diff) g.checks.push([r, w]);
  });
  g.row(['รวมทุกเดือน'].concat(T.slice(1, cats.length + 5).map(r2_), ['', '']), { bg: RC.sum, fw: 'bold', nf: [NFT].concat(Array(cats.length + 4).fill(NF0), [NFT, NFT]) });
  g.blank();
  // เดือนที่จะดูรายละเอียด
  const labels = D.months.slice().reverse().map(mLabel_);
  const selRow = g.row(['ดูรายละเอียดเดือน', '', '← แตะเพื่อเปลี่ยนเดือน'], { fw: ['bold'], fc: [RC.dark, RC.dark, RC.mute], nf: NFT });
  const sel = readSel_(ss, R2, 'B' + selRow, labels, mLabel_(D.cur)), sm = D.months.find(x => mLabel_(x) === sel) || D.cur;
  g.v[selRow - 1][1] = sel;
  const sv = monthVal_(D, C, sm), live = monthLive_(D, sm);
  g.blank();
  // งบเทียบยอดจริง
  const budgets = JSON.parse(PropertiesService.getScriptProperties().getProperty('budgets') || '{}');
  const nameOf = k => { const b = Object.keys(CAT_KEYS['รายจ่าย']).find(n => CAT_KEYS['รายจ่าย'][n] === k); if (b) return b; const c = customCats_().find(x => x.t === 'ex' && x.k === k); return c ? c.n : null; };
  g.head(['งบเทียบยอดจริง', 'งบ/เดือน', 'ใช้จริง', 'เหลือ', 'ใช้ไป', '']);
  const bk = Object.keys(budgets).filter(k => budgets[k] > 0 && nameOf(k));
  if (!bk.length) g.row(['ยังไม่ได้ตั้งงบ ตั้งได้ในแอป: ☰ อื่น ๆ → งบรายหมวด'], { fc: RC.mute });
  bk.forEach(k => {
    const n = nameOf(k), b = budgets[k], u = live.ex[n] || 0, p = b ? u / b : 0;
    g.row([n, b, u, r2_(b - u), p, bar_(Math.min(p, 1), 1, 12) + (p > 1 ? ' เกินงบ!' : '')], { nf: [NFT, NF0, NF0, NF0, NFP, NFT],
      bg: p >= 1 ? RC.over : p >= .8 ? RC.warn : null, fw: p >= 1 ? 'bold' : 'normal', fc: ['#222222', '#555555', '#222222', b - u < 0 ? RC.exp : RC.inc, p >= 1 ? RC.exp : '#222222', p >= 1 ? RC.exp : RC.dark] });
  });
  g.blank();
  // สัดส่วนรายจ่ายตามหมวด (ใช้ทำกราฟวงกลม)
  const sh0 = g.head(['สัดส่วนรายจ่าย ' + sel, 'ยอด', 'สัดส่วน', '']);
  const share = cats.map(c => [c, sv.ex[c] || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const mx = share.length ? share[0][1] : 0;
  if (!share.length) g.row(['ยังไม่มีรายจ่ายในเดือนนี้'], { fc: RC.mute });
  share.forEach(([c, v]) => g.row([c, v, sv.E ? v / sv.E : 0, bar_(v, mx, 14)], { nf: [NFT, NF0, '0.0%', NFT], fc: ['#222222', '#222222', '#222222', RC.dark] }));
  const sh = reportSheet_(ss, R2, 2);
  g.write(sh); setSel_(sh, 'B' + selRow, labels);
  sh.setFrozenRows(hr); sh.setFrozenColumns(1);
  sh.setColumnWidth(1, 150); sh.setColumnWidths(2, Math.max(w, 7) - 1, 88); sh.setColumnWidth(w - 1, 260); sh.setColumnWidth(w, 70);
  if (share.length > 1) sh.insertChart(sh.newChart().asPieChart().addRange(sh.getRange(sh0 + 1, 1, share.length, 2)).setPosition(sh0, 5, 10, 0)
    .setOption('title', 'สัดส่วนรายจ่าย ' + sel).setOption('pieHole', 0.45).setOption('legend', { position: 'right' })
    .setOption('colors', ['#2f4a32', '#5b7f4f', '#8fae7a', '#c2d3a8', '#a33a2a', '#d98b5f', '#e9c46a', '#777777', '#b5b5b5', '#4a6fa5']).setOption('width', 420).setOption('height', 260).build());
}

/* ---- หน้า 3: รายปี ---- */
function buildPage3_(ss, D, C) {
  const years = []; D.months.forEach(m => { const y = String(+m.slice(0, 4) + 543); if (years.indexOf(y) < 0) years.push(y); });
  years.reverse();
  const sel = readSel_(ss, R3, 'B3', years, years[0]), Y = +sel - 543, PY = Y - 1;
  const ms = Array.from({ length: 12 }, (_, i) => Y + '-' + String(i + 1).padStart(2, '0'));
  const has = m => D.months.indexOf(m) >= 0;
  const V = ms.map(m => has(m) ? monthVal_(D, C, m) : null);
  const PV = ms.map(m => { const pm = PY + m.slice(4); return has(pm) ? monthVal_(D, C, pm) : null; });
  const hasPrev = PV.some(x => x);
  const sumY = (arr, f) => r2_(arr.reduce((s, v) => s + (v ? f(v) : 0), 0));
  const E = sumY(V, v => v.E), I = sumY(V, v => v.I), nm = V.filter(v => v).length || 1;
  const w = 18;
  const g = new Grid_(w);
  g.title('รายปี · ภาพรวมทั้งปี', 'เดือนที่ปิดแล้วใช้ยอดที่ลงไว้ · เลือกปีที่ช่องสีขาว');
  g.row(['ปี (พ.ศ.)', sel, '← แตะเพื่อเปลี่ยนปี'], { fc: [RC.dark, RC.dark, RC.mute], fw: ['bold'], nf: NFT });
  g.head(['รายรับทั้งปี', 'รายจ่ายทั้งปี', 'เก็บได้', 'จ่ายเฉลี่ย/เดือน']);
  g.row([I, E, r2_(I - E), r2_(E / nm)], { nf: NF0, fw: 'bold', fs: 12, fc: [RC.inc, RC.exp, I - E < 0 ? RC.exp : RC.inc, '#222222'], al: 'left' });
  g.blank();
  const hr = g.head(['หมวด'].concat(TH_MS, ['รวม', 'เฉลี่ย/เดือน', '% ของประเภท', hasPrev ? 'ปีก่อน' : 'ปีก่อน (ยังไม่มี)', '+/− จากปีก่อน']).slice(0, w));
  const line = (label, get, tot, opt) => {
    const vals = V.map(v => v ? r2_(get(v)) : 0), t = r2_(vals.reduce((s, x) => s + x, 0)), pv = r2_(PV.reduce((s, v) => s + (v ? get(v) : 0), 0));
    g.row([label].concat(vals, [t, r2_(t / nm), tot ? t / tot : 0, hasPrev ? pv : '', hasPrev && pv ? (t - pv) / pv : '']).slice(0, w),
      Object.assign({ nf: [NFT].concat(Array(14).fill(NF0), [NFP, NF0, '+0%;-0%;"–"']) }, opt || {}));
    return t;
  };
  D.ex.forEach(c => line(c, v => v.ex[c] || 0, E));
  line('รวมรายจ่าย', v => v.E, 0, { bg: RC.sum, fw: 'bold', fc: RC.exp });
  D.inc.forEach(c => line(c, v => v.in[c] || 0, I));
  line('รวมรายรับ', v => v.I, 0, { bg: RC.sum, fw: 'bold', fc: RC.inc });
  line('คงเหลือ (รับ − จ่าย)', v => v.I - v.E, 0, { bg: RC.day, fw: 'bold' });
  g.blank();
  // ไฮไลต์ประจำปี
  g.head(['ไฮไลต์ประจำปี', '', '', '']);
  const mv = ms.map((m, i) => [m, V[i] ? V[i].E : null]).filter(x => x[1] !== null && x[1] > 0);
  const yRows = D.rows.filter(x => x.d.slice(0, 4) === String(Y) && x.t === 'ex');
  if (mv.length) {
    const hi = mv.reduce((a, b) => b[1] > a[1] ? b : a), lo = mv.reduce((a, b) => b[1] < a[1] ? b : a);
    g.row(['เดือนที่จ่ายมากที่สุด', mLabel_(hi[0]), hi[1]], { nf: [NFT, NFT, NF0], fc: ['#222222', '#222222', RC.exp] });
    g.row(['เดือนที่จ่ายน้อยที่สุด', mLabel_(lo[0]), lo[1]], { nf: [NFT, NFT, NF0], fc: ['#222222', '#222222', RC.inc] });
    const ct = D.ex.map(c => [c, sumY(V, v => v.ex[c] || 0)]).sort((a, b) => b[1] - a[1])[0];
    if (ct && ct[1] > 0) g.row(['หมวดที่จ่ายมากที่สุด', ct[0], ct[1]], { nf: [NFT, NFT, NF0] });
    const byD = {}; yRows.forEach(x => byD[x.d] = (byD[x.d] || 0) + x.a);
    const bd = Object.keys(byD).sort((a, b) => byD[b] - byD[a])[0];
    if (bd) g.row(['วันที่จ่ายมากที่สุด', dayLabel_(bd), r2_(byD[bd])], { nf: [NFT, NFT, NF0] });
  } else g.row(['ยังไม่มีข้อมูลในปีนี้'], { fc: RC.mute });
  g.blank();
  // ร้าน/โน้ตที่จ่ายบ่อย
  g.head(['อันดับ', 'ร้าน / โน้ต', 'หมวดที่ใช้บ่อย', 'จ่ายรวม', 'ครั้ง']);
  const top = {};
  yRows.forEach(x => { const n = x.n.replace(/^สลิป\s*/, '').trim(); if (!n) return; const k = n.toLowerCase(); const o = top[k] = top[k] || { n: n, a: 0, c: 0, cat: {} }; o.a += x.a; o.c++; o.cat[x.c] = (o.cat[x.c] || 0) + 1; });
  const tl = Object.keys(top).map(k => top[k]).sort((a, b) => b.a - a.a).slice(0, 10);
  if (!tl.length) g.row(['', 'ยังไม่มีโน้ตในรายการ ใส่โน้ตตอนบันทึกเพื่อให้เห็นอันดับนี้'], { fc: RC.mute });
  tl.forEach((o, i) => g.row([i + 1, safeTxt_(o.n), Object.keys(o.cat).sort((a, b) => o.cat[b] - o.cat[a])[0], r2_(o.a), o.c], { nf: ['0', NFT, NFT, NF0, '0'], fw: i < 3 ? 'bold' : 'normal', al: ['center'] }));
  g.blank();
  // ตารางสำหรับกราฟ รายรับ-รายจ่าย 12 เดือน
  const ch = g.head(['เดือน', 'รายรับ', 'รายจ่าย']);
  ms.forEach((m, i) => g.row([TH_MS[i], V[i] ? V[i].I : 0, V[i] ? V[i].E : 0], { nf: [NFT, NF0, NF0], fc: ['#222222', RC.inc, RC.exp] }));
  const sh = reportSheet_(ss, R3, 3);
  g.write(sh); setSel_(sh, 'B3', years);
  sh.setFrozenRows(0); sh.setFrozenColumns(1);
  sh.setColumnWidth(1, 160); sh.setColumnWidths(2, w - 1, 80); sh.setColumnWidth(2, 120);
  sh.insertChart(sh.newChart().asColumnChart().addRange(sh.getRange(ch, 1, 13, 3)).setNumHeaders(1).setPosition(ch, 5, 10, 0)
    .setOption('title', 'รายรับ-รายจ่าย ปี ' + sel).setOption('colors', [RC.inc, RC.exp]).setOption('legend', { position: 'top' })
    .setOption('width', 560).setOption('height', 300).build());
}

/** สร้างหน้า 0-3 ใหม่ทั้งหมด (force = เดือนที่ขอปิดใหม่) */
function buildReports(force) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return;
  try {
    const ss = SS_();
    const D = reportData_(ss), C = closeMonths_(ss, D, force);
    buildPage0_(ss, D); buildPage1_(ss, D); buildPage2_(ss, D, C); buildPage3_(ss, D, C);
    [R0, R1, R2, R3].forEach((n, i) => { const sh = ss.getSheetByName(n); if (sh && sh.getIndex() !== i + 1) { ss.setActiveSheet(sh); ss.moveActiveSheet(i + 1); } });
    SpreadsheetApp.flush();
    const p = PropertiesService.getScriptProperties();
    p.deleteProperty('repDirty'); p.setProperty('repDay', D.today);
  } finally { lock.releaseLock(); }
}
const markReport_ = () => PropertiesService.getScriptProperties().setProperty('repDirty', '1');

/** ทำงานทุก 1 นาที: สร้างรายงานใหม่เมื่อมีการบันทึกจากแอป หรือขึ้นวันใหม่ (ปิดเดือนอัตโนมัติ) */
function reportTick() {
  const p = PropertiesService.getScriptProperties();
  const today = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
  if (p.getProperty('repDirty') || p.getProperty('repDay') !== today) buildReports();
}

/** แก้ในชีตเอง: เปลี่ยนเดือน/ปี, ติ๊กปิดเดือนใหม่, หรือแก้แท็บรายการ */
function onReportEdit(e) {
  if (!e || !e.range) return;
  const sh = e.range.getSheet(), name = sh.getName();
  if (name === TAB_TX) { markReport_(); return; }
  if ([R0, R1, R2, R3].indexOf(name) < 0) return;
  let force = null;
  if (name === R2 && e.value === 'TRUE') {
    const label = sh.getRange(e.range.getRow(), 1).getDisplayValue();
    const ss = e.source, D = reportData_(ss), m = D.months.find(x => mLabel_(x) === label);
    if (m) force = [m];
  }
  buildReports(force);
}

/** ตั้งค่าครั้งเดียว: จัดแท็บใหม่ ตั้งตัวจับเวลา แล้วสร้างรายงาน */
function setupReport() {
  const ss = SS_();
  ['รายละเอียดรายวัน', 'รายเดือน'].forEach(n => { const s = ss.getSheetByName(n); if (s) ss.deleteSheet(s); });
  const old = ss.getSheetByName(TAB_SUM);
  if (old && !ss.getSheetByName(TAB_SYS)) {
    old.getCharts().forEach(c => old.removeChart(c));
    old.getRange(1, 1, old.getMaxRows(), 7).clear();
    old.getRange(1, 8, 1, 3).setValues([['รหัสเดือน', 'เงินตั้งต้น (จากแอป)', 'ที่มา']]);
    old.getRange(1, 1).setValue('แท็บระบบ: เก็บเงินตั้งต้นจากแอป (ห้ามลบ)');
    old.setName(TAB_SYS); old.hideSheet();
  }
  closeSheet_(ss);
  ScriptApp.getProjectTriggers().filter(t => ['reportTick', 'onReportEdit'].indexOf(t.getHandlerFunction()) >= 0).forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('reportTick').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('onReportEdit').forSpreadsheet(ss).onEdit().create();
  buildReports();
  const rc = ss.getSheetByName(TAB_RCPT); if (rc) { ss.setActiveSheet(rc); ss.moveActiveSheet(5); }
  ss.setActiveSheet(ss.getSheetByName(R0));
}


/* ---------- ตั้งค่าสำหรับลูกค้า ---------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('สายมู01')
    .addItem('1) ตั้งค่าครั้งแรก', 'setupCustomer')
    .addItem('2) ลิงก์เชื่อมแอป', 'showLink')
    .addSeparator().addItem('เปลี่ยนรหัสเชื่อมต่อ (ถ้าลิงก์หลุดไปถึงคนอื่น)', 'resetKey')
    .addToUi();
}

/** สร้างแท็บที่แอปต้องใช้ ตั้งรหัสลับ ตั้งเวลาทำรายงาน */
function setupCustomer() {
  const ss = SpreadsheetApp.getActive(), p = PROPS_();
  // ชีตที่ทำสำเนามา: ใช้รหัสลับใหม่เสมอ ไม่ใช้ของต้นฉบับ
  if (p.getProperty('sheetId') !== ss.getId() || !p.getProperty('apiKey')) p.setProperty('apiKey', newKey_());
  p.setProperty('sheetId', ss.getId());
  ss.setSpreadsheetTimeZone('Asia/Bangkok');
  let tx = ss.getSheetByName(TAB_TX);
  if (!tx) { tx = ss.getSheets()[0].getLastRow() === 0 ? ss.getSheets()[0].setName(TAB_TX) : ss.insertSheet(TAB_TX); }
  if (tx.getRange(1, 1).getValue() !== 'วันที่') {
    tx.getRange(1, 1, 1, 9).setValues([['วันที่', 'ประเภท', 'หมวดหมู่', 'จำนวนเงิน (บาท)', 'โน้ต',
      '={"เดือน";ARRAYFORMULA(IF(LEN(A2:A),YEAR(A2:A)*100+MONTH(A2:A),))}',
      '={"คีย์หมวด";ARRAYFORMULA(IF(LEN(A2:A),B2:B&"|"&C2:C&"|"&F2:F,))}',
      '={"คีย์ประเภท";ARRAYFORMULA(IF(LEN(A2:A),B2:B&"|"&F2:F,))}', 'รหัสรายการ']]);
    tx.getRange(1, 1, 1, 9).setFontWeight('bold').setBackground('#f1d9c4');
    tx.getRange('A2:A').setNumberFormat('dd/mm/yyyy'); tx.getRange('D2:D').setNumberFormat('#,##0.00');
    tx.setFrozenRows(1);
  }
  if (!ss.getSheetByName(TAB_SYS) && !ss.getSheetByName(TAB_SUM)) {
    const sys = ss.insertSheet(TAB_SYS);
    sys.getRange(1, 1).setValue('แท็บระบบ: เก็บเงินตั้งต้นจากแอป (ห้ามลบ)');
    sys.getRange(1, 8, 1, 3).setValues([['รหัสเดือน', 'เงินตั้งต้น (จากแอป)', 'ที่มา']]);
    sys.hideSheet();
  }
  setupDailyReceipt();
  setupReport();
  SpreadsheetApp.getUi().alert('ตั้งค่าเสร็จแล้ว ✓',
    'ขั้นต่อไป: เมนู ส่วนขยาย > Apps Script > ปุ่ม "การทำให้ใช้งานได้" > "การทำให้ใช้งานได้รายการใหม่" > ประเภท "เว็บแอป"\n' +
    'ตั้ง "ดำเนินการในฐานะ: ฉัน" และ "ผู้ที่มีสิทธิ์เข้าถึง: ทุกคน" แล้วกด "การทำให้ใช้งานได้"\n\n' +
    'จากนั้นกลับมาที่ชีต แล้วกดเมนู สายมู01 > 2) ลิงก์เชื่อมแอป', SpreadsheetApp.getUi().ButtonSet.OK);
}

/** แสดงลิงก์ที่ใช้เปิดแอปและเชื่อมกับชีตนี้ */
function showLink() {
  const url = ScriptApp.getService().getUrl(), key = API_KEY_(), ui = SpreadsheetApp.getUi();
  if (!key) { ui.alert('ยังไม่ได้ตั้งค่า', 'กดเมนู สายมู01 > 1) ตั้งค่าครั้งแรก ก่อนนะคะ', ui.ButtonSet.OK); return; }
  if (!url || !/\/exec$/.test(url)) { ui.alert('ยังไม่ได้ทำให้ใช้งานได้เป็นเว็บแอป', 'ทำตามขั้นตอนในหน้าคู่มือข้อ 4 ก่อน แล้วกดเมนูนี้อีกครั้ง', ui.ButtonSet.OK); return; }
  const link = APP_URL + '?api=' + encodeURIComponent(url) + '&k=' + encodeURIComponent(key);
  const html = HtmlService.createHtmlOutput(
    '<div style="font-family:sans-serif;font-size:14px;line-height:1.6">' +
    '<p><b>เปิดลิงก์นี้ในมือถือเครื่องที่ใช้แอปสายมู01</b> (ห้ามส่งให้คนอื่น ใครมีลิงก์นี้จะเห็นข้อมูลในชีตคุณ)</p>' +
    '<textarea id="l" style="width:100%;height:90px" readonly>' + link + '</textarea>' +
    '<p><button onclick="var t=document.getElementById(\'l\');t.select();document.execCommand(\'copy\');this.textContent=\'คัดลอกแล้ว\'">คัดลอกลิงก์</button></p>' +
    '<p>หรือสแกน QR นี้ด้วยกล้องมือถือ (สร้างในเครื่องนี้ ไม่ส่งลิงก์ไปที่ไหน)</p><div id="q"></div></div>' +
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>' +
    '<script>new QRCode(document.getElementById("q"),{text:document.getElementById("l").value,width:220,height:220});</script>'
  ).setWidth(420).setHeight(480);
  ui.showModalDialog(html, 'ลิงก์เชื่อมแอป สายมู01');
}

/** เปลี่ยนรหัสลับ: ลิงก์เดิมจะใช้ไม่ได้ทันที ต้องเปิดลิงก์ใหม่ในมือถือ */
function resetKey() { PROPS_().setProperty('apiKey', newKey_()); showLink(); }
function newKey_() { return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8); }
const APP_URL = 'https://kuyraikubphom.github.io/pixel-wallet/';
