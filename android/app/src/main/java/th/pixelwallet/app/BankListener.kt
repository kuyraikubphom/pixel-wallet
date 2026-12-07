package th.pixelwallet.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject
import java.util.UUID

/** ฟังแจ้งเตือนของแอปธนาคาร แล้วถามว่าจะบันทึกเข้ากระเป๋าพิกเซลไหม */
class BankListener : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (!Store.isAuto(this)) return
        val bank = BankParser.BANKS[sbn.packageName] ?: return
        val ex = sbn.notification.extras
        val text = listOf(Notification.EXTRA_TITLE, Notification.EXTRA_TEXT, Notification.EXTRA_BIG_TEXT)
            .mapNotNull { ex.getCharSequence(it)?.toString() }.joinToString(" ")
        val (type, amount) = BankParser.parse(text) ?: return
        if (Store.seenRecently(this, sbn.packageName + "|" + text.hashCode())) return
        val id = UUID.randomUUID().toString().take(8)
        Store.add(this, JSONObject().put("id", id).put("t", type).put("a", amount)
            .put("ts", sbn.postTime).put("src", bank).put("n", ""))
        ask(this, id, type, amount, bank)
    }

    companion object {
        const val CH = "slip"

        fun ask(c: Context, id: String, type: String, amount: Double, bank: String) {
            val nm = c.getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(NotificationChannel(CH, "รายการจากธนาคาร", NotificationManager.IMPORTANCE_HIGH))
            val nid = id.hashCode()
            val open = PendingIntent.getActivity(c, nid,
                Intent(c, MainActivity::class.java).putExtra("pid", id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val skip = PendingIntent.getBroadcast(c, nid,
                Intent(c, ActionReceiver::class.java).putExtra("nid", nid),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val baht = String.format("%,.2f", amount)
            val n = Notification.Builder(c, CH)
                .setSmallIcon(R.drawable.ic_stat)
                .setColor(0xFF24442C.toInt())
                .setContentTitle("พบรายการจาก $bank")
                .setContentText((if (type == "in") "รับ +" else "จ่าย -") + baht + " บาท · บันทึกเข้ากระเป๋าพิกเซลไหม?")
                .setContentIntent(open)
                .setAutoCancel(true)
                .addAction(Notification.Action.Builder(null, "บันทึก", open).build())
                .addAction(Notification.Action.Builder(null, "ไม่บันทึก", skip).build())
                .build()
            try { nm.notify(nid, n) } catch (e: SecurityException) { }
        }
    }
}
