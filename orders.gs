/**
 * حِلّها — استقبال الطلبات عبر Google Apps Script
 *
 * الإعداد:
 * 1) أنشئ Google Sheet جديداً وافتح Extensions > Apps Script.
 * 2) الصق هذا الملف كاملاً في Code.gs.
 * 3) من Project Settings > Script Properties أضف:
 *    OWNER_EMAIL = البريد الذي يستقبل الطلبات
 *    TELEGRAM_TOKEN = توكن البوت (سري، لا تضعه في الموقع)
 *    TELEGRAM_CHAT_ID = معرف المحادثة (سري، لا تضعه في الموقع)
 * 4) Deploy > New deployment > Web app، Execute as: Me، Who has access: Anyone.
 * 5) انسخ رابط /exec وضعه في data/site.json داخل order_endpoint_url ثم شغّل build.py.
 *
 * ملاحظة: الموقع الساكن يرسل طلباً إلى هذا المسار دون حفظ أي أسرار داخله.
 */
const SHIPPING_FEE = 35;
const SHEET_NAME = "Orders";
const GOVERNORATES = ["القاهرة","الجيزة","الإسكندرية","الدقهلية","الشرقية","القليوبية","المنوفية","الغربية","كفر الشيخ","البحيرة","دمياط","بورسعيد","الإسماعيلية","السويس","الفيوم","بني سويف","المنيا","أسيوط","سوهاج","قنا","الأقصر","أسوان","البحر الأحمر","شمال سيناء","جنوب سيناء","الوادي الجديد","مطروح"];
function doGet(){return ContentService.createTextOutput("OK").setMimeType(ContentService.MimeType.TEXT);}
function doPost(e){
  try {
    const data=JSON.parse((e.postData&&e.postData.contents)||"{}");
    const now=Date.now(), ts=Number(data.ts);
    if(data.company) throw new Error("تم رفض الطلب.");
    if(!Number.isFinite(ts)||now-ts<3000||now-ts>86400000) throw new Error("تعذر التحقق من الطلب. أعد المحاولة.");
    const name=String(data.name||"").trim(), phone=String(data.phone||"").trim(), gov=String(data.governorate||"").trim(), address=String(data.address||"").trim();
    if(name.length<3||!/^01[0125][0-9]{8}$/.test(phone)||!GOVERNORATES.includes(gov)||address.length<10) throw new Error("يرجى مراجعة الاسم ورقم الهاتف والمحافظة والعنوان.");
    if(data.payment_method!=="cod") throw new Error("طريقة الدفع المتاحة هي الدفع عند الاستلام فقط.");
    if(!Array.isArray(data.items)||data.items.length<1||data.items.length>30) throw new Error("قائمة المنتجات غير صحيحة.");
    const items=data.items.map(x=>{const qty=Number(x.qty),price=Number(x.price);if(!x.name||!Number.isInteger(qty)||qty<1||qty>20||!Number.isFinite(price)||price<=0)throw new Error("بيانات أحد المنتجات غير صحيحة.");return {name:String(x.name).slice(0,200),qty,price};});
    const props=PropertiesService.getScriptProperties(), cache=CacheService.getScriptCache();
    const lock=LockService.getScriptLock(); lock.waitLock(10000);
    try {
      if(cache.get("phone:"+phone)) throw new Error("تم استلام طلب من هذا الرقم مؤخراً. حاول بعد دقيقتين.");
      const sheet=SpreadsheetApp.getActive().getSheetByName(SHEET_NAME)||SpreadsheetApp.getActive().insertSheet(SHEET_NAME);
      if(sheet.getLastRow()===0)sheet.appendRow(["رقم الطلب","التاريخ","الاسم","الهاتف","المحافظة","العنوان","ملاحظات","المنتجات","الشحن","الإجمالي","الدفع"]);
      const today=Utilities.formatDate(new Date(),Session.getScriptTimeZone(),"yyyy-MM-dd");
      const all=sheet.getDataRange().getValues();
      const todayCount=all.slice(1).filter(row=>row[1]&&Utilities.formatDate(new Date(row[1]),Session.getScriptTimeZone(),"yyyy-MM-dd")===today).length;
      if(todayCount>=100) throw new Error("وصلنا للحد اليومي لاستقبال الطلبات. حاول غداً.");
      const fingerprint=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify({phone,items,address,gov})));
      if(cache.get("duplicate:"+fingerprint)) throw new Error("تم استلام نفس الطلب بالفعل.");
      const subtotal=items.reduce((s,x)=>s+x.qty*x.price,0), shipping=SHIPPING_FEE, total=subtotal+shipping;
      const orderId="HLH-"+Utilities.getUuid().replace(/-/g,"").slice(0,8).toUpperCase(), stamp=new Date();
      const order={orderId,name,phone,governorate:gov,address,notes:String(data.notes||"").slice(0,1000),items,shipping,total,payment_method:"cod"};
      sheet.appendRow([orderId,stamp,name,phone,gov,address,order.notes,JSON.stringify(items),shipping,total,"الدفع عند الاستلام"]);
      cache.put("phone:"+phone,"1",120);cache.put("duplicate:"+fingerprint,"1",600);
      notifyOwner_(order,props);notifyTelegram_(order,props);
      return json_({ok:true,order_id:orderId});
    } finally {lock.releaseLock();}
  } catch(err){return json_({ok:false,error:err.message||"تعذر تسجيل الطلب."});}
}
function notifyOwner_(o,p){
  const email=p.getProperty("OWNER_EMAIL");if(!email)return;
  const lines=o.items.map(x=>x.name+" × "+x.qty+" — "+x.price+" ج.م").join("\n");
  MailApp.sendEmail(email,"طلب جديد من حِلّها "+o.orderId,["الاسم: "+o.name,"الهاتف: "+o.phone,"المحافظة: "+o.governorate,"العنوان: "+o.address,"المنتجات:",lines,"الشحن: "+o.shipping+" ج.م","الإجمالي: "+o.total+" ج.م","طريقة الدفع: الدفع عند الاستلام"].join("\n"));
}
function notifyTelegram_(o,p){
  const token=p.getProperty("TELEGRAM_TOKEN"),chat=p.getProperty("TELEGRAM_CHAT_ID");if(!token||!chat)return;
  const lines=o.items.map(x=>x.name+" × "+x.qty).join("\n");
  const text="طلب جديد "+o.orderId+"\n"+o.name+" — "+o.phone+"\n"+o.governorate+"\n"+o.address+"\n"+lines+"\nالإجمالي: "+o.total+" ج.م — الدفع عند الاستلام";
  UrlFetchApp.fetch("https://api.telegram.org/bot"+token+"/sendMessage",{method:"post",contentType:"application/json",payload:JSON.stringify({chat_id:chat,text}),muteHttpExceptions:true});
}
function json_(obj){return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);}
