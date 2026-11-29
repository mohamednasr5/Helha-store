(function(){
"use strict";
const $=s=>document.querySelector(s), form=$("#order-form"),cart=window.HelhaCart;
function draw(){const items=cart.get(),box=$("#checkout-lines");if(!items.length){box.innerHTML="<p>السلة فارغة. <a href='/'>تصفح المنتجات</a></p>";$("#submit-order").disabled=true;}else{box.innerHTML=items.map(x=>'<div class="line"><span>'+escapeHtml(x.name)+' × '+x.qty+'</span><b>'+x.price*x.qty+' ج.م</b></div>').join("");$("#submit-order").disabled=!$("#cod").checked;}$("#grand-total").textContent=(cart.total()+HELHA_SHIPPING)+" ج.م";}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("#cod").addEventListener("change",draw);window.addEventListener("helha:cartchange",draw);draw();
form.addEventListener("submit",async e=>{
 e.preventDefault();const f=new FormData(form),items=cart.get();
 const payload={name:String(f.get("name")||"").trim(),phone:String(f.get("phone")||"").trim(),governorate:String(f.get("governorate")||""),address:String(f.get("address")||"").trim(),notes:String(f.get("notes")||""),payment_method:"cod",items:items.map(x=>({name:x.name,qty:x.qty,price:x.price})),shipping:HELHA_SHIPPING,ts:HELHA_CHECKOUT_TS,company:String(f.get("company")||"")};
 if(payload.name.length<3||!/^01[0125][0-9]{8}$/.test(payload.phone)||!payload.governorate||payload.address.length<10){$("#form-error").textContent="راجع الاسم ورقم الموبايل والمحافظة والعنوان من فضلك.";return;}
 if(!$("#cod").checked){$("#form-error").textContent="اختر الدفع عند الاستلام لإكمال الطلب.";return;}
 if(!HELHA_ORDER_ENDPOINT){$("#form-error").textContent="استقبال الطلبات لم يُفعّل بعد. تواصل معنا عبر البريد الإلكتروني.";return;}
 const btn=$("#submit-order");btn.disabled=true;btn.textContent="جاري إرسال الطلب...";
 try{const res=await fetch(HELHA_ORDER_ENDPOINT,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(payload)});const out=await res.json();if(!out.ok)throw new Error(out.error||"تعذر إرسال الطلب.");
 cart.clear();form.classList.add("hidden");$("#checkout-lines").classList.add("hidden");$("#success").classList.remove("hidden");$("#success").innerHTML="<h2>تم استلام طلبك بنجاح 🎉</h2><p>رقم الطلب: <b>"+escapeHtml(out.order_id)+"</b></p><ol><li>سنتصل بك لتأكيد بيانات الطلب.</li><li>نجهز الطلب ونرسله لعنوانك.</li><li>تدفع للمندوب نقداً عند الاستلام.</li></ol>";
 }catch(err){$("#form-error").textContent=err.message||"حدث خطأ. حاول مرة أخرى.";btn.disabled=false;btn.textContent="تأكيد الطلب";}
});
})();