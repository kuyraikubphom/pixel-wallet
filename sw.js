// กระเป๋าพิกเซล: ตัวช่วยแจ้งเตือน (service worker)
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// วันของใบเสร็จ = เวลาตอนนี้ลบ 1 ชั่วโมง (เวลาไทย) ให้ตรงกับฝั่งชีต
const receiptDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date(Date.now() - 3600 * 1000));

self.addEventListener('push', e => {
  const d = receiptDay(), [y, m, dd] = d.split('-');
  e.waitUntil(self.registration.showNotification('กระเป๋าพิกเซล', {
    body: '🧾 ใบเสร็จรายวันของวันที่ ' + dd + '/' + m + '/' + y + ' พร้อมแล้ว แตะเพื่อดูและบันทึกลงอัลบั้ม',
    icon: 'icon-192.png', badge: 'icon-192.png', tag: 'pw-rcpt-' + d, data: { receipt: d }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data && e.notification.data.receipt;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    if (cs.length) { if (d) cs[0].postMessage({ receipt: d }); return cs[0].focus(); }
    return self.clients.openWindow(d ? './?receipt=' + d : './');
  }));
});
