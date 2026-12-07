package th.pixelwallet.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** เก็บค่าตั้งค่าและรายการ "รอบันทึก" ไว้ในเครื่อง */
object Store {
    private fun prefs(c: Context) = c.getSharedPreferences("pw", Context.MODE_PRIVATE)

    fun isAuto(c: Context) = prefs(c).getBoolean("auto", false)
    fun setAuto(c: Context, on: Boolean) = prefs(c).edit().putBoolean("auto", on).apply()

    @Synchronized fun list(c: Context): JSONArray = JSONArray(prefs(c).getString("pending", "[]"))

    @Synchronized fun add(c: Context, item: JSONObject) {
        val a = list(c)
        a.put(item)
        val keep = JSONArray()
        val from = maxOf(0, a.length() - 100) // เก็บล่าสุด 100 รายการ
        for (i in from until a.length()) keep.put(a.getJSONObject(i))
        prefs(c).edit().putString("pending", keep.toString()).apply()
    }

    @Synchronized fun get(c: Context, id: String): JSONObject? {
        val a = list(c)
        for (i in 0 until a.length()) if (a.getJSONObject(i).optString("id") == id) return a.getJSONObject(i)
        return null
    }

    @Synchronized fun remove(c: Context, id: String) {
        val a = list(c); val keep = JSONArray()
        for (i in 0 until a.length()) if (a.getJSONObject(i).optString("id") != id) keep.put(a.getJSONObject(i))
        prefs(c).edit().putString("pending", keep.toString()).apply()
    }

    /** กันแจ้งเตือนเดิมซ้ำภายใน 10 นาที */
    @Synchronized fun seenRecently(c: Context, key: String): Boolean {
        val p = prefs(c); val now = System.currentTimeMillis()
        val o = JSONObject(p.getString("seen", "{}"))
        val keep = JSONObject()
        o.keys().forEach { k -> if (now - o.getLong(k) < 600_000) keep.put(k, o.getLong(k)) }
        val hit = keep.has(key)
        keep.put(key, now)
        p.edit().putString("seen", keep.toString()).apply()
        return hit
    }
}
