/**
 * Helha (حِلها) Store - Telegram Notification Proxy (Cloudflare Worker)
 * ----------------------------------------------------------------------
 * This worker is the ONLY place the Telegram bot token lives. The public
 * front-end sends order/preorder/contact events here; the worker validates
 * the payload, applies rate limiting, and forwards a formatted message to
 * Telegram. No secret ever reaches the browser.
 *
 * Deploy:
 *   1. Create a new worker (or reuse this one) in the Cloudflare dashboard.
 *   2. Add secrets:  wrangler secret put TELEGRAM_BOT_TOKEN
 *                    wrangler secret put NOTIFY_KEY
 *      (NOTIFY_KEY is a random shared string the front-end sends in the
 *      X-Notify-Key header; it is public-by-design but stops casual abuse.
 *      The bot token itself stays server-side only.)
 *   3. Set vars:     TELEGRAM_CHAT_IDS = "7523249075,1719802831"
 *                    FIREBASE_DB_URL   = "https://hani-b15d1-default-rtdb.firebaseio.com"
 *                    ALLOWED_ORIGIN    = "https://helha-eg.com"
 *
 * Rate limiting: per-IP sliding window in memory (best-effort per isolate)
 * plus optional Cloudflare Rate Limiting rule on /notify* in the dashboard.
 */

const corsHeaders = (origin) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Notify-Key",
  "Access-Control-Max-Age": "86400",
});

// In-memory per-IP sliding window (per isolate, best effort)
const ipHits = new Map();
const WINDOW_MS = 60_000;
const MAX_HITS_PER_WINDOW = 10;

function isRateLimited(ip) {
  const now = Date.now();
  const hits = (ipHits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= MAX_HITS_PER_WINDOW) {
    ipHits.set(ip, hits);
    return true;
  }
  hits.push(now);
  ipHits.set(ip, hits);
  // Occasional cleanup so the map does not grow unbounded
  if (ipHits.size > 5000) ipHits.clear();
  return false;
}

// ---- Input validation ----------------------------------------------------

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : 0;
};
const validPhone = (p) => /^01[0-9]{9}$/.test(str(p, 20)) || /^\+?[0-9]{8,15}$/.test(str(p, 20));

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function validateOrder(o) {
  if (!o || typeof o !== "object") return "missing payload";
  if (!str(o.customerName, 100)) return "customerName required";
  if (!validPhone(o.customerPhone)) return "valid customerPhone required";
  if (!str(o.city, 60)) return "city required";
  if (!str(o.address, 300)) return "address required";
  if (!Array.isArray(o.items) || o.items.length === 0 || o.items.length > 50) return "items required";
  if (num(o.totalAmount, 1, 1000000) <= 0) return "totalAmount invalid";
  return null;
}

function validatePreorder(p) {
  if (!p || typeof p !== "object") return "missing payload";
  if (!str(p.customerName, 100)) return "customerName required";
  if (!validPhone(p.customerPhone)) return "valid customerPhone required";
  return null;
}

function validateMessage(m) {
  if (!m || typeof m !== "object") return "missing payload";
  if (!str(m.name, 100)) return "name required";
  if (!str(m.message || m.details, 2000)) return "message required";
  return null;
}

// ---- Message templates (moved out of the public front-end) ---------------

function orderMessage(o) {
  const itemsText = (o.items || [])
    .slice(0, 50)
    .map((it, i) => `  ${i + 1}. <b>${esc(str(it.name, 120))}</b> (الكمية: ${num(it.quantity, 1, 99)}) - ${num(it.price, 0, 1000000) * num(it.quantity, 1, 99)} ج.م`)
    .join("\n");

  const cleanPhone = str(o.customerPhone, 20).replace(/\D/g, "");
  const waPhone = cleanPhone.startsWith("0") ? `2${cleanPhone}` : cleanPhone;
  const waLink = waPhone ? `https://wa.me/${waPhone}` : "";

  return `
🛒 <b>طلب شراء جديد في متجر حِلها!</b>
━━━━━━━━━━━━━━━━━━
🆔 <b>رقم الطلب:</b> <code>#${esc(str(o.orderId || o.id, 20))}</code>
📅 <b>التاريخ:</b> ${esc(str(o.createdAt, 40) || new Date().toLocaleString("ar-EG"))}

👤 <b>بيانات العميل:</b>
• <b>الاسم:</b> ${esc(str(o.customerName, 100))}
• <b>رقم الهاتف:</b> <code>${esc(str(o.customerPhone, 20))}</code>
• <b>المحافظة / المدينة:</b> ${esc(str(o.city, 60))}
• <b>العنوان التفصيلي:</b> ${esc(str(o.address, 300))}
${o.notes ? `• <b>ملاحظات:</b> ${esc(str(o.notes, 500))}\n` : ""}
📦 <b>المنتجات المطلوبة:</b>
${itemsText}

💰 <b>الحساب الإجمالي:</b>
• المجموع الفرعي: ${num(o.subtotal, 0, 1000000)} ج.م
${o.couponCode ? `• كود الخصم: <code>${esc(str(o.couponCode, 30))}</code> (خصم ${num(o.discountAmount, 0, 1000000)} ج.م)\n` : ""}• الشحن: ${num(o.shippingFee, 0, 100000) ? num(o.shippingFee, 0, 100000) + " ج.م" : "مجاني"}
• <b>الإجمالي النهائي: ${num(o.totalAmount, 0, 1000000)} ج.م</b>
• طريقة الدفع: <b>${esc(str(o.paymentMethod, 60) || "الدفع عند الاستلام (COD)")}</b>

${waLink ? `💬 <a href="${waLink}">اضغط هنا لمراسلة العميل عبر واتساب</a>` : ""}
━━━━━━━━━━━━━━━━━━
<i>حِلها - كل مشكلة ليها حلّها ✨</i>`.trim();
}

function preorderMessage(p) {
  let cleanPhone = str(p.customerPhone, 20).replace(/\D/g, "");
  if (cleanPhone.startsWith("0")) cleanPhone = "2" + cleanPhone;
  else if (!cleanPhone.startsWith("2") && cleanPhone.length === 10) cleanPhone = "20" + cleanPhone;
  const waLink = cleanPhone ? `https://wa.me/${cleanPhone}` : "";

  return `
⏳ <b>حجز طلب مسبق جديد في متجر حِلها!</b>
━━━━━━━━━━━━━━━━━━
📦 <b>المنتج المطلوب:</b> <b>${esc(str(p.productName, 120) || "غير محدد")}</b>
${p.productId ? `🆔 <b>كود المنتج:</b> <code>${esc(str(p.productId, 40))}</code>\n` : ""}📅 <b>تاريخ الحجز:</b> ${esc(str(p.createdAt, 40) || new Date().toLocaleString("ar-EG"))}

👤 <b>بيانات العميل:</b>
• <b>الاسم:</b> ${esc(str(p.customerName, 100))}
• <b>رقم الواتساب:</b> <code>${esc(str(p.customerPhone, 20))}</code>
• <b>المحافظة:</b> ${esc(str(p.governorate, 60) || "غير محدد")}
• <b>العنوان / الملاحظات:</b> ${esc(str(p.address, 300) || "لا يوجد")}

📌 <b>حالة الحجز:</b> قيد الانتظار لحين توفر المنتج بالمخزن ⏳

${waLink ? `💬 <a href="${waLink}">اضغط هنا لمراسلة العميل مباشرة عبر واتساب</a>` : ""}
━━━━━━━━━━━━━━━━━━
<i>حِلها - كل مشكلة ليها حلّها ✨</i>`.trim();
}

function contactMessage(m) {
  const isTicket = m.subject === "تذكرة دعم فني" || Boolean(m.orderId);
  const icon = isTicket ? "🛠️" : "✉️";
  const title = isTicket ? "تذكرة دعم فني جديدة" : "رسالة استفسار جديدة";

  return `
${icon} <b>${title} - متجر حِلها</b>
━━━━━━━━━━━━━━━━━━
👤 <b>العميل:</b> ${esc(str(m.name, 100) || "مجهول")}
📞 <b>رقم الهاتف:</b> <code>${esc(str(m.phone, 20) || "—")}</code>
📍 <b>المحافظة / العنوان:</b> ${esc(str(m.address, 200) || "—")}
${m.orderId ? `🆔 <b>رقم الطلب المرتبط:</b> <code>#${esc(str(m.orderId, 20))}</code>\n` : ""}📌 <b>الموضوع:</b> ${esc(str(m.subject, 80) || "استفسار عام")}

💬 <b>نص الرسالة:</b>
${esc(str(m.message || m.details, 2000) || "—")}

📅 <b>التوقيت:</b> ${new Date().toLocaleString("ar-EG")}
━━━━━━━━━━━━━━━━━━
<i>تصل أيضاً إلى: Hellha.eg@gmail.com</i>`.trim();
}

function loginMessage(email) {
  return `
🔐 <b>تنبيه أمان - متجر حِلها</b>
━━━━━━━━━━━━━━━━━━
تم تسجيل الدخول إلى <b>لوحة تحكم الإدارة</b> الآن!
${email ? `👤 <b>الحساب:</b> <code>${esc(str(email, 80))}</code>\n` : ""}📅 <b>التوقيت:</b> ${new Date().toLocaleString("ar-EG")}`.trim();
}

function testMessage() {
  return `
🌟 <b>متجر حِلها - Helha</b> 🌟
━━━━━━━━━━━━━━━━━━
✅ <b>نجاح الاتصال ببوت التليجرام!</b>
تم ربط بوت الإشعارات بمتجر حِلها بنجاح عبر الخادم الآمن.
ستصلك الآن إشعارات الطلبات الجديدة وتحديثات المتجر لحظة بلحظة! 🚀
<i>الوقت: ${new Date().toLocaleString("ar-EG")}</i>`.trim();
}

// ---- Telegram send --------------------------------------------------------

async function sendTelegram(env, text) {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatIds = (env.TELEGRAM_CHAT_IDS || "")
    .split(/[,\s\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (!token || chatIds.length === 0) {
    return { success: false, error: "Worker secrets missing: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_IDS" };
  }

  const results = await Promise.all(
    chatIds.map(async (chatId) => {
      try {
        const resp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            parse_mode: "HTML",
            disable_web_page_preview: true,
          }),
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok) throw new Error(data.description || `HTTP ${resp.status}`);
        return { chatId, success: true };
      } catch (err) {
        return { chatId, success: false, error: err.message };
      }
    })
  );

  const sent = results.filter((r) => r.success).length;
  return {
    success: sent > 0,
    sent,
    total: results.length,
    error: sent === 0 ? results.map((r) => r.error).join(" | ") : null,
  };
}

// Read public notify toggles from RTDB (settings/notify is public-read, no secrets)
const toggleCache = { at: 0, val: null };
async function getNotifyToggles(env) {
  if (toggleCache.val && Date.now() - toggleCache.at < 60_000) return toggleCache.val;
  const fallback = { orders: true, preorders: true, messages: true, logins: true };
  try {
    const resp = await fetch(`${env.FIREBASE_DB_URL}/settings/notify.json`);
    if (resp.ok) {
      const val = await resp.json();
      toggleCache.at = Date.now();
      toggleCache.val = { ...fallback, ...(val || {}) };
      return toggleCache.val;
    }
  } catch (_) {}
  return fallback;
}

// ---- Entry point ----------------------------------------------------------

export default {
  async fetch(request, env) {
    const allowedOrigin = env.ALLOWED_ORIGIN || "https://helha-eg.com";
    const headers = { ...corsHeaders(allowedOrigin), "Content-Type": "application/json" };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders(allowedOrigin) });
    }

    const url = new URL(request.url);
    if (request.method !== "POST" || url.pathname !== "/notify") {
      return new Response(JSON.stringify({ success: false, error: "Not found" }), { status: 404, headers });
    }

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (isRateLimited(ip)) {
      return new Response(JSON.stringify({ success: false, error: "Too many requests, slow down." }), { status: 429, headers });
    }

    // Shared-key check (stops casual abuse; the real secret never leaves the worker)
    if (env.NOTIFY_KEY && request.headers.get("X-Notify-Key") !== env.NOTIFY_KEY) {
      return new Response(JSON.stringify({ success: false, error: "Unauthorized" }), { status: 401, headers });
    }

    let body;
    try {
      body = await request.json();
    } catch (_) {
      return new Response(JSON.stringify({ success: false, error: "Invalid JSON body" }), { status: 400, headers });
    }

    const type = str(body.type, 20);
    const toggles = await getNotifyToggles(env);
    let text = null;

    if (type === "order") {
      const err = validateOrder(body.payload);
      if (err) return new Response(JSON.stringify({ success: false, error: err }), { status: 400, headers });
      if (!toggles.orders) return new Response(JSON.stringify({ success: true, skipped: "orders off" }), { headers });
      text = orderMessage(body.payload);
    } else if (type === "preorder") {
      const err = validatePreorder(body.payload);
      if (err) return new Response(JSON.stringify({ success: false, error: err }), { status: 400, headers });
      if (!toggles.preorders) return new Response(JSON.stringify({ success: true, skipped: "preorders off" }), { headers });
      text = preorderMessage(body.payload);
    } else if (type === "message") {
      const err = validateMessage(body.payload);
      if (err) return new Response(JSON.stringify({ success: false, error: err }), { status: 400, headers });
      if (!toggles.messages) return new Response(JSON.stringify({ success: true, skipped: "messages off" }), { headers });
      text = contactMessage(body.payload);
    } else if (type === "login") {
      if (!toggles.logins) return new Response(JSON.stringify({ success: true, skipped: "logins off" }), { headers });
      text = loginMessage(body.payload && body.payload.email);
    } else if (type === "test") {
      text = testMessage();
    } else {
      return new Response(JSON.stringify({ success: false, error: "Unknown type" }), { status: 400, headers });
    }

    const result = await sendTelegram(env, text);
    return new Response(JSON.stringify(result), { status: result.success ? 200 : 502, headers });
  },
};
