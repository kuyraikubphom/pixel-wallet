package th.pixelwallet.app

/** อ่านข้อความแจ้งเตือนธนาคาร: คืนค่า ("in"/"ex", จำนวนเงิน) หรือ null ถ้าไม่ใช่รายการเงินเข้า/ออก */
object BankParser {
    // แอปธนาคารที่ฟังแจ้งเตือน (ชื่อแพ็กเกจ -> ชื่อที่แสดง) ควรเช็กกับเครื่องจริงอีกครั้ง
    val BANKS = mapOf(
        "com.kasikorn.retail.mbanking.wap" to "K PLUS",
        "com.scb.phone" to "SCB EASY",
        "ktbcs.netbank" to "Krungthai NEXT",
        "com.bbl.mobilebanking" to "Bangkok Bank",
        "com.krungsri.kma" to "KMA",
        "com.TMBTOUCH.PRODUCTION" to "ttb touch",
        "th.co.truemoney.wallet" to "TrueMoney",
        "com.android.shell" to "ทดสอบ" // ใช้ทดสอบผ่าน adb เท่านั้น
    )

    private val SKIP = Regex("OTP|รหัสยืนยัน|รหัสผ่าน|โปรโมชั่น|ส่วนลด|สิทธิพิเศษ|แจกฟรี|ลุ้นรับ", RegexOption.IGNORE_CASE)
    private val IN = Regex("เงินเข้า|รับโอน|รับเงิน|โอนเข้า|ได้รับเงิน|เข้าบัญชี|ฝากเงิน|deposit|received|incoming|credited", RegexOption.IGNORE_CASE)
    private val EX = Regex("โอนเงิน|โอนออก|เงินออก|จ่าย|ชำระ|ถอน|หักบัญชี|ตัดบัญชี|ใช้จ่าย|ซื้อ|payment|paid|transfer|withdraw|debited|spent|purchase", RegexOption.IGNORE_CASE)
    private val MONEY = Regex("([0-9][0-9,]*\\.[0-9]{2})")
    private val NOT_AMOUNT = Regex("(คงเหลือ|ยอดเงินคงเหลือ|balance|avail|ค่าธรรมเนียม|fee)[^0-9]{0,15}$", RegexOption.IGNORE_CASE)

    fun parse(text: String): Pair<String, Double>? {
        if (SKIP.containsMatchIn(text)) return null
        val type = when {
            IN.containsMatchIn(text) -> "in"
            EX.containsMatchIn(text) -> "ex"
            else -> return null
        }
        for (m in MONEY.findAll(text)) {
            val before = text.substring(0, m.range.first)
            if (NOT_AMOUNT.containsMatchIn(before)) continue
            val v = m.groupValues[1].replace(",", "").toDoubleOrNull() ?: continue
            if (v > 0) return type to v
        }
        return null
    }
}
