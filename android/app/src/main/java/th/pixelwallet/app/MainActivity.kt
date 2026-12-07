package th.pixelwallet.app

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject

/** ตัวแอป: เปิดหน้ากระเป๋าพิกเซลเดิม แล้วเพิ่มความสามารถที่ทำได้เฉพาะบน Android */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private var fileCb: ValueCallback<Array<Uri>>? = null

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        web = WebView(this)
        setContentView(web)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.addJavascriptInterface(Bridge(), "AndroidPW")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                if (r.url.host == HOST) return false
                startActivity(Intent(Intent.ACTION_VIEW, r.url)); return true // ลิงก์อื่น เช่น Google Sheets เปิดนอกแอป
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                fileCb?.onReceiveValue(null); fileCb = cb
                return try { startActivityForResult(p.createIntent(), PICK); true } catch (e: Exception) { fileCb = null; false }
            }
        }
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        web.loadUrl(BASE + addQuery(intent))
    }

    override fun onNewIntent(i: Intent) {
        super.onNewIntent(i); setIntent(i)
        val p = pendingJs(i) ?: return
        web.evaluateJavascript("window.pwAdd&&window.pwAdd($p)", null)
    }

    /** แตะแจ้งเตือน -> เปิดหน้ายืนยันพร้อมยอดเงิน ให้ผู้ใช้เลือกหมวด */
    private fun addQuery(i: Intent): String {
        val id = i.getStringExtra("pid") ?: return ""
        val p = Store.get(this, id) ?: return ""
        return "?add=1&t=" + p.optString("t") + "&a=" + p.optDouble("a") + "&ts=" + p.optLong("ts") + "&pid=" + Uri.encode(id)
    }

    private fun pendingJs(i: Intent): String? {
        val id = i.getStringExtra("pid") ?: return null
        val p = Store.get(this, id) ?: return null
        return JSONObject().put("t", p.optString("t")).put("amount", p.optDouble("a")).put("ts", p.optLong("ts"))
            .put("src", p.optString("src")).put("pid", id).toString()
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(req: Int, res: Int, data: Intent?) {
        if (req == PICK) { fileCb?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data)); fileCb = null }
        else super.onActivityResult(req, res, data)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() { if (web.canGoBack()) web.goBack() else super.onBackPressed() }

    /** ฟังก์ชันที่หน้าเว็บเรียกใช้ได้ผ่าน window.AndroidPW */
    inner class Bridge {
        @JavascriptInterface fun pending(): String = Store.list(this@MainActivity).toString()
        @JavascriptInterface fun remove(id: String) = Store.remove(this@MainActivity, id)
        @JavascriptInterface fun isAuto(): Boolean = Store.isAuto(this@MainActivity)
        @JavascriptInterface fun setAuto(on: Boolean) = Store.setAuto(this@MainActivity, on)
        @JavascriptInterface fun hasAccess(): Boolean =
            (Settings.Secure.getString(contentResolver, "enabled_notification_listeners") ?: "").contains(packageName)
        @JavascriptInterface fun openAccess() {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }

    companion object {
        const val HOST = "kuyraikubphom.github.io"
        const val BASE = "https://$HOST/pixel-wallet/"
        const val PICK = 7
    }
}
