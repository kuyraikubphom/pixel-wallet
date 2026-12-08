// สายมู01: ตัวช่วยแจ้งเตือน (service worker)
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// วันของใบเสร็จ = เวลาตอนนี้ลบ 1 ชั่วโมง (เวลาไทย) ให้ตรงกับฝั่งชีต
const receiptDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date(Date.now() - 3600 * 1000));

// ดวงวันนี้ (ตารางเดียวกับในแอป: สีเสื้อมงคลปี 2569 อ้างอิงมหาทักษา จาก OFM)
const LUCK_T = [['ขาว, ครีม, เบจ', 'น้ำเงิน, ฟ้า'], ['เขียวใบไม้, เขียวขี้ม้า', 'แดงเพลิง'], ['ส้มปะการัง, ทอง', 'ขาว, ครีม'],
  ['เทาควันบุหรี่, ดำ', 'ชมพูทุกเฉด'], ['แดงเลือดหมู, ชมพู', 'ม่วง, ดำ'], ['ชมพูพาสเทล', 'เทา, น้ำตาล'], ['น้ำเงิน, ฟ้าคราม', 'เขียวสด']];
const LUCK_D = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
function bkk() { const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Bangkok', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', weekday: 'short', hourCycle: 'h23' })
  .formatToParts(new Date()).forEach(x => p[x.type] = x.value); return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, w: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) }; }
function luckyDigits(t) { // สูตรเดียวกับในแอป จะได้เลขตรงกัน
  let x = (t.y * 10000 + t.m * 100 + t.d) * 2654435761 % 4294967296; const r = () => { x = (x * 1664525 + 1013904223) % 4294967296; return x / 4294967296; };
  return [0, 0, 0].map(() => Math.floor(r() * 10)).join(' '); }

self.addEventListener('push', e => {
  const t = bkk();
  if (t.h >= 4 && t.h < 12) { // รอบเช้า: ดวงวันนี้
    const c = LUCK_T[t.w];
    e.waitUntil(self.registration.showNotification('สายมู01 · ดวงวัน' + LUCK_D[t.w], {
      body: '👕 เสื้อเสริมเงินทอง: ' + c[0] + '\n🚫 ห้ามใส่: ' + c[1] + '\n🔢 เลขนำโชค ' + luckyDigits(t) + ' · เลขกำลังวัน ' + (t.w + 1),
      icon: 'mascot/day-' + t.w + '.png', badge: 'icon-192.png', tag: 'pw-luck-' + t.y + t.m + t.d, data: { luck: 1 }
    }));
    return;
  }
  const d = receiptDay(), [y, m, dd] = d.split('-');
  e.waitUntil(self.registration.showNotification('สายมู01', {
    body: '🧾 ใบเสร็จรายวันของวันที่ ' + dd + '/' + m + '/' + y + ' พร้อมแล้ว แตะเพื่อดูและบันทึกลงอัลบั้ม',
    icon: 'icon-192.png', badge: 'icon-192.png', tag: 'pw-rcpt-' + d, data: { receipt: d }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const luck = e.notification.data && e.notification.data.luck;
  if (luck) { e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    if (cs.length) { cs[0].postMessage({ luck: 1 }); return cs[0].focus(); } return self.clients.openWindow('./?luck=1'); })); return; }
  const d = e.notification.data && e.notification.data.receipt;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    if (cs.length) { if (d) cs[0].postMessage({ receipt: d }); return cs[0].focus(); }
    return self.clients.openWindow(d ? './?receipt=' + d : './');
  }));
});
