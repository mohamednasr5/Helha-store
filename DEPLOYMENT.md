# 🚀 دليل نشر إصلاحات متجر حِلها (Deployment Checklist)

هذه الخطوات **إجبارية بالترتيب** حتى تعمل الإصلاحات. الكود المحدّث كامل في الريبو، وهذه الخطوات تتم على لوحات التحكم الخارجية (Firebase / Cloudflare / تليجرام) لأنها لا تُنشر عبر GitHub Pages.

---

## 1) Firebase Realtime Database — نشر قواعد الأمان

1. افتح [Firebase Console](https://console.firebase.google.com) واختر مشروع `hani-b15d1`.
2. من القائمة: **Build ← Realtime Database ← Rules**.
3. امسح المحتوى الحالي والصق محتوى ملف `database.rules.json` من الريبو بالكامل.
4. اضغط **Publish**.

> النتيجة: المنتجات تُقرأ للجميع، والكتابة للأدمن فقط. الطلبات والرسائل والتقييمات تُنشأ من أي زائر ولا تُقرأ ولا تُعدَّل إلا من الأدمن.

5. **تنظيف الأسرار القديمة:** من تبويب **Data** احذف العقدتين:
   - `settings/adminPassword` (كلمة السر القديمة — لم تعد مستخدمة)
   - `settings/telegram` (كان يحتوي توكن البوت المكشوف)

## 2) Firebase Authentication — حساب الأدمن

1. **Build ← Authentication ← Get started** وفعّل طريقة **Email/Password**.
2. من تبويب **Users** اضغط **Add user** ببريدك الإلكتروني وكلمة مرور قوية.
3. انسخ **UID** الخاص بالمستخدم الجديد.
4. من **Realtime Database ← Data** أنشئ العقدة `admins` وأضف بداخلها مفتاحاً باسم الـ UID وقيمته `true`:
   ```
   admins: { "<UID>": true }
   ```
5. جرّب الدخول من `https://helha-eg.com/admin.html` بالبريد وكلمة المرور.

> أي مدير إضافي لاحقاً: أنشئ حسابه في Authentication ثم أضف UID الخاص به تحت `admins`.

## 3) تليجرام — إلغاء التوكن المكشوف وربط الخادم الآمن ⚠️ (أهم خطوة)

التوكن القديم (`8825653491:AAE...`) كان مكشوفاً في كود الموقع العام ويجب إلغاؤه فوراً:

1. افتح تليجرام وابحث عن **@BotFather**.
2. أرسل `/revoke` واختر بوت المتجر ليتم إلغاء التوكن القديم وإصدار **توكن جديد**.
3. افتح [Cloudflare Dashboard](https://dash.cloudflare.com) ← **Workers & Pages** ← عامل المتجر (`spyone`) ← **Settings ← Variables and Secrets** وأضف:
   - `TELEGRAM_BOT_TOKEN` = التوكن الجديد (نوع Secret)
   - `TELEGRAM_CHAT_IDS` = `7523249075,1719802831` (عدّلها لمعرفاتك)
   - `NOTIFY_KEY` = كلمة عشوائية طويلة من اختيارك (نوع Secret)
   - `FIREBASE_DB_URL` = `https://hani-b15d1-default-rtdb.firebaseio.com` (نوع Text)
   - `ALLOWED_ORIGIN` = `https://helha-eg.com` (نوع Text)
4. **نشر كود الـ Worker الجديد:** انسخ محتوى `worker/notify-worker.js` والصقه في محرر الـ Worker (Edit Code) واضغط **Deploy**. (كود رفع الصور القديم في `worker/worker.js` يبقى كما هو إذا كان الـ Worker واحداً — ادمج المسارين أو أنشئ Worker ثاني مخصص للإشعارات وحدّث `proxyUrl` في `js/telegram.js`.)
5. حدّث قيمة `notifyKey` في `js/telegram.js` لتطابق `NOTIFY_KEY` الذي اخترته، ثم ارفع التعديل على GitHub.
6. جرّب زر **"إرسال إشعار تجريبي 🔔"** من لوحة الأدمن — يجب أن تصلك رسالة النجاح على تليجرام.

> حماية إضافية (اختياري لكن مفضل): من Cloudflare ← Security ← Rate Limiting أنشئ قاعدة على المسار `/notify*` بحد أقصى 10 طلبات/دقيقة لكل IP.

## 4) بيانات التواصل والدفع — `js/site-config.js`

افتح الملف وعدّل القيم الفعلية:
- `phoneDisplay` / `phoneInternational` / `whatsappNumber`: رقم المتجر الرسمي.
- `facebookPage`: رابط **صفحة** المتجر على فيسبوك (وليس بروفايل شخصي).
- `payments.vodafoneCash.walletNumber`: رقم محفظة فودافون كاش المستلِمة.
- `payments.instapay.handle`: عنوان InstaPay المستلِم.
- `payments.cardGateway.enabled`: فعّلها فقط بعد ربط بوابة دفع (Paymob/Fawry).

> ملاحظة: القيم الحالية في الملف مبدئية وتحتاج مراجعتك قبل الاعتماد النهائي.

## 5) صفحات المنتجات الثابتة للسيو (SEO)

1. من GitHub افتح الريبو ← تبويب **Actions** وفعّل الـ workflows إن طُلب.
2. شغّل workflow باسم **"Generate static product pages"** يدوياً أول مرة (Run workflow).
3. سيبني صفحة ثابتة لكل منتج في مجلد `p/<id>/` ويحدّث `sitemap.xml` ويرفعها تلقائياً. بعدها يعمل كل 6 ساعات تلقائياً.

> يتطلب إتمام الخطوة (1) أولاً حتى يستطيع قراءة المنتجات من قاعدة البيانات.

## 6) Google Search Console

- الموقع موثّق فعلاً (ملف `google02e591fdb93d3460.html` موجود في الريبو).
- افتح [Search Console](https://search.google.com/search-console) ← **Sitemaps** وأرسل: `https://helha-eg.com/sitemap.xml`
- بعد تشغيل الخطوة (5) بيوم، استخدم **URL Inspection** على إحدى صفحات `/p/...` واضغط **Request Indexing**.

## 7) بوابة الدفع بالبطاقات (اختياري — مرحلة لاحقة)

الدفع اليدوي (فودافون كاش / InstaPay + إيصال واتساب) يعمل الآن. لتفعيل الدفع بالبطاقة أونلاين:
1. أنشئ حساب تاجر في **Paymob** (يدعم بطاقات + محافظ + فوري) وأكمل التفعيل البنكي.
2. أضف مفاتيح Paymob كـ Secrets في الـ Worker، وأنشئ مسار `/pay` يولّد رابط دفع (intention API).
3. فعّل `payments.cardGateway.enabled` في `js/site-config.js`.

---

### ملخص ما يحتاج تدخلاً يدوياً منك
| الخطوة | أين | لماذا يدوياً |
|---|---|---|
| نشر قواعد قاعدة البيانات | Firebase Console | صلاحيات المشروع |
| إنشاء حساب الأدمن + عقدة admins | Firebase Console | صلاحيات المشروع |
| إلغاء/إصدار توكن تليجرام | @BotFather | حساب تليجرام الشخصي |
| إدخال الـ Secrets ونشر الـ Worker | Cloudflare Dashboard | حساب Cloudflare |
| مراجعة أرقام التواصل والدفع | `js/site-config.js` | بيانات تخصك |
