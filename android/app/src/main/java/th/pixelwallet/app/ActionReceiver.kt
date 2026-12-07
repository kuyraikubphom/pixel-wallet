package th.pixelwallet.app

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** ปุ่ม "ไม่บันทึก": ปิดแจ้งเตือน รายการยังอยู่ในกล่อง "รอบันทึก" ให้บันทึกทีหลังได้ */
class ActionReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        c.getSystemService(NotificationManager::class.java).cancel(i.getIntExtra("nid", 0))
    }
}
