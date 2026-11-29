#!/usr/bin/env python3
"""Build Helha's crawlable static storefront from JSON data.

Usage: python build.py
No third-party packages are required.
"""
from __future__ import annotations
import json, html, re, shutil
from pathlib import Path
from urllib.parse import quote

ROOT=Path(__file__).resolve().parent
SITE=json.loads((ROOT/"data/site.json").read_text(encoding="utf-8"))
PRODUCTS=json.loads((ROOT/"data/products.json").read_text(encoding="utf-8"))
DOMAIN=SITE["domain"].rstrip("/")
NAME=SITE.get("store_name","حِلّها")
TAG=SITE.get("tagline","كل مشكلة ليها حلّها")
EMAIL=SITE.get("support_email","")
SHIP=int(SITE.get("shipping_fee",35))
ENDPOINT=SITE.get("order_endpoint_url","")
GOVS=["القاهرة","الجيزة","الإسكندرية","الدقهلية","الشرقية","القليوبية","المنوفية","الغربية","كفر الشيخ","البحيرة","دمياط","بورسعيد","الإسماعيلية","السويس","الفيوم","بني سويف","المنيا","أسيوط","سوهاج","قنا","الأقصر","أسوان","البحر الأحمر","شمال سيناء","جنوب سيناء","الوادي الجديد","مطروح"]
CATS={"kitchen":"حلول المطبخ","cleaning":"أدوات التنظيف","home":"حلول منزلية"}
def esc(v): return html.escape(str(v or ""),quote=True)
def slug(v): return re.sub(r"[^a-z0-9_-]","-",str(v).lower()).strip("-")
def discount(p):
    old=float(p.get("old_price") or 0); price=float(p.get("price") or 0)
    return max(0,round((old-price)/old*100)) if old>price else 0
CSS="""
:root{--green:#175349;--darkgreen:#0f3d35;--mint:#e8f4f2;--yellow:#f3a824;--coral:#e85d5d;--bg:#f4f4f2;--ink:#1e293b;--muted:#64748b;--line:#e2e8f0}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:'Cairo',system-ui,sans-serif;font-size:17px;line-height:1.7}a{color:inherit;text-decoration:none}.wrap{max-width:1180px;margin:auto;padding:0 16px}.header{background:var(--green);color:white;position:sticky;top:0;z-index:20;box-shadow:0 4px 16px #0f3d3520}.headrow{display:flex;align-items:center;gap:14px;padding:10px 0}.brand{display:flex;align-items:center;gap:10px;min-width:170px}.brand img{width:52px;height:52px;border-radius:12px;object-fit:cover;background:#f7f0df}.brand b{display:block;font-size:1.35rem;line-height:1.2}.brand small{display:block;font-size:.75rem;color:#d8eee8}.cartlink,.btn{border:0;border-radius:12px;padding:12px 18px;font:800 1rem inherit;cursor:pointer;display:inline-flex;justify-content:center;align-items:center;gap:8px}.cartlink{background:var(--yellow);color:#222;white-space:nowrap}.search{display:flex;flex:1;min-width:120px}.search input{width:100%;border:0;border-radius:12px;padding:13px 16px;font:inherit;font-size:1rem;outline:3px solid transparent}.search input:focus{outline-color:#f3a82480}.cats{display:flex;gap:10px;overflow:auto;padding:0 0 12px;scrollbar-width:none}.cats a{white-space:nowrap;background:#ffffff20;padding:6px 14px;border-radius:999px;font-weight:700}.promo{background:var(--yellow);text-align:center;padding:9px 12px;font-weight:900}.trust{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px auto}.trust div{background:white;border:1px solid var(--line);border-radius:13px;padding:12px;text-align:center;font-weight:700;font-size:.92rem}.hero{background:var(--mint);padding:22px;border-radius:18px;margin:22px 0}.hero h1{margin:0;color:var(--green);font-size:clamp(1.4rem,3vw,2.1rem)}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px}.card{background:white;border:1px solid var(--line);border-radius:16px;overflow:hidden;display:flex;flex-direction:column;min-width:0}.photo{position:relative;aspect-ratio:1;background:#f8fafc}.photo img{width:100%;height:100%;object-fit:cover}.discount{position:absolute;top:10px;right:10px;background:var(--coral);color:white;padding:3px 9px;border-radius:8px;font-weight:900;font-size:.85rem}.cardbody{padding:12px;display:flex;flex-direction:column;gap:4px;flex:1}.card h3{font-size:1rem;line-height:1.55;margin:0;min-height:3.1em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.price{font-size:1.22rem;color:var(--green);font-weight:900}.old{color:#94a3b8;text-decoration:line-through;font-size:.9rem;margin-inline-start:8px}.save{color:#13804a;font-weight:800;font-size:.85rem}.btn-yellow{background:var(--yellow);color:#1e293b;width:100%;margin-top:auto}.btn-green{background:var(--green);color:white}.btn:disabled{opacity:.5;cursor:not-allowed}.stickycart{position:fixed;bottom:0;inset-inline:0;background:white;border-top:1px solid var(--line);box-shadow:0 -4px 16px #0001;padding:12px 16px;display:none;z-index:30}.stickycart .inner{max-width:1180px;margin:auto;display:flex;align-items:center;justify-content:space-between;gap:12px}.foot{background:var(--darkgreen);color:white;margin-top:34px;padding:28px 0 90px}.footlinks{display:flex;gap:16px;flex-wrap:wrap;margin:12px 0}.muted{color:var(--muted)}.page{background:white;border:1px solid var(--line);border-radius:16px;padding:22px;margin:24px auto;max-width:900px}.productlayout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px}.productlayout img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:16px;background:#f8fafc}.field{display:block;margin:10px 0;font-weight:700}.field input,.field select,.field textarea{display:block;width:100%;border:1px solid #cbd5e1;border-radius:10px;padding:12px;font:inherit;margin-top:5px}.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}.line{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--line)}.steps{display:flex;justify-content:space-between;gap:8px;color:var(--green);font-weight:800}.success{background:var(--mint);padding:20px;border-radius:14px}.hidden{display:none!important}.countnote{margin:12px 0;color:var(--muted)}@media(max-width:800px){.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.trust{grid-template-columns:repeat(2,1fr)}.headrow{flex-wrap:wrap}.brand{min-width:0;flex:1}.search{order:3;flex-basis:100%}.productlayout{grid-template-columns:1fr}.page{padding:16px;margin:14px auto}.two{grid-template-columns:1fr}}@media(max-width:380px){.grid{gap:7px}.cardbody{padding:9px}.card h3{font-size:.92rem}.btn{padding:11px 12px}}
"""
def header():
    return f"""<header class="header"><div class="wrap"><div class="headrow"><a class="brand" href="/"><img src="/assets/logo.jpg" alt="شعار حِلّها"><span><b>{esc(NAME)}</b><small>{esc(TAG)}</small></span></a><form class="search" id="search-form"><input id="search" type="search" placeholder="بتدور على إيه؟ اكتب اسم المنتج..." aria-label="ابحث عن منتج"></form><a class="cartlink" href="/checkout.html">🛒 السلة <span id="cart-count" data-helha-cart-count>0</span></a></div><nav class="cats"><a href="/">كل المنتجات</a>{''.join(f'<a href="/category-{k}.html">{esc(v)}</a>' for k,v in CATS.items())}</nav></div></header>"""
def footer():
    return f"""<footer class="foot"><div class="wrap"><h2>{esc(NAME)} — {esc(TAG)}</h2><p>الدفع عند الاستلام · توصيل لكل محافظات مصر · الشحن {SHIP} ج.م · استرجاع خلال 14 يوم</p><nav class="footlinks"><a href="/faq.html">الأسئلة الشائعة</a><a href="/shipping-returns.html">الشحن والاسترجاع</a><a href="/contact.html">تواصل معنا</a></nav><a href="mailto:{esc(EMAIL)}">{esc(EMAIL)}</a></div></footer>"""
def shell(title,desc,body,noindex=False):
    return f'''<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{esc(title)}</title><meta name="description" content="{esc(desc)}"><meta name="robots" content="{'noindex,nofollow' if noindex else 'index,follow'}"><link rel="canonical" href="{DOMAIN}{'' if title.startswith(NAME) else '/'}"><meta name="theme-color" content="#175349"><meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}"><meta property="og:image" content="{DOMAIN}/assets/share-preview.jpg"><meta name="twitter:card" content="summary_large_image"><link rel="manifest" href="/manifest.json"><link rel="icon" href="/favicon.ico"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;800;900&display=swap" rel="stylesheet"><style>{CSS}</style></head><body>{header()}{body}{footer()}<script src="/assets/cart.js"></script></body></html>'''
def product_card(p):
    d=discount(p); image=esc(p.get("image") or "/assets/logo.jpg")
    return f'''<article class="card product-card" data-name="{esc(p.get('name'))}"><a class="photo" href="/products/{quote(str(p['id']))}.html"><img src="/{image.lstrip('/')}" alt="{esc(p.get('alt') or p.get('name'))}" loading="lazy" width="400" height="400">{f'<span class="discount">خصم {d}%</span>' if d else ''}</a><div class="cardbody"><h3><a href="/products/{quote(str(p['id']))}.html">{esc(p.get('name'))}</a></h3><div><span class="price">{esc(p.get('price'))} ج.م</span>{f'<span class="old">{esc(p.get("old_price"))} ج.م</span>' if p.get('old_price') else ''}</div>{f'<div class="save">وفّر {d}%</div>' if d else ''}<button class="btn btn-yellow add-cart" data-id="{esc(p['id'])}">أضف للسلة</button></div></article>'''
def product_json(p):
    return json.dumps({"@context":"https://schema.org","@type":"Product","name":p.get("name"),"image":[DOMAIN+"/"+str(p.get("image","assets/logo.jpg")).lstrip("/")],"description":p.get("description") or p.get("short"),"brand":{"@type":"Brand","name":NAME},"offers":{"@type":"Offer","priceCurrency":"EGP","price":str(p.get("price",0)),"availability":"https://schema.org/InStock","itemCondition":"https://schema.org/NewCondition"}},ensure_ascii=False)
def build():
    (ROOT/"products").mkdir(exist_ok=True)
    products=[p for p in PRODUCTS if isinstance(p,dict) and p.get("id") and p.get("name")]
    cards=''.join(product_card(p) for p in products)
    trust='<section class="trust wrap"><div>🚚 توصيل لكل المحافظات</div><div>💵 الدفع عند الاستلام</div><div>↩️ استرجاع خلال 14 يوم</div><div>✉️ دعم سريع عبر البريد</div></section>'
    promo='<div class="promo">حلول عملية لبيتك… اطلب بسهولة وادفع عند الاستلام</div>'
    grid=f'<main class="wrap"><section class="hero"><h1>كل مشكلة ليها حلّها</h1><p>أدوات منزلية ذكية وعملية تخلي يومك أسهل.</p></section><p class="countnote" id="result-count">{len(products)} منتجات متاحة</p><section class="grid" id="products">{cards or "<p>نضيف منتجاتنا قريباً.</p>"}</section></main>'
    home=shell(f"{NAME} | أدوات منزلية لكل مشكلة",f"{TAG} — أدوات منزلية عملية مع الدفع عند الاستلام والتوصيل لكل محافظات مصر.",promo+trust+grid)
    (ROOT/"index.html").write_text(home,encoding="utf-8")
    for key,label in CATS.items():
        subset=[p for p in products if p.get("category")==key]
        body=f'<main class="wrap"><section class="hero"><h1>{esc(label)}</h1></section><p class="countnote">{len(subset)} منتجات</p><section class="grid">{''.join(product_card(p) for p in subset)}</section></main>'
        (ROOT/f"category-{key}.html").write_text(shell(f"{label} | {NAME}",f"تسوق {label} من متجر {NAME}.",body),encoding="utf-8")
    for p in products:
        d=discount(p); old=f'<del class="old">{esc(p.get("old_price"))} ج.م</del>' if p.get("old_price") else ''
        desc=esc(p.get("description") or p.get("short") or "")
        features=''.join(f'<li>{esc(x)}</li>' for x in p.get("features",[]))
        body=f'''<main class="wrap page"><p class="muted"><a href="/">الرئيسية</a> ← {esc(CATS.get(p.get("category"),"المنتجات"))} ← {esc(p['name'])}</p><div class="productlayout"><img src="/{esc(p.get('image') or 'assets/logo.jpg').lstrip('/')}" alt="{esc(p.get('alt') or p['name'])}" width="600" height="600"><section><p class="muted">{esc(CATS.get(p.get('category'),"منتجات حِلّها"))}</p><h1>{esc(p['name'])}</h1><p>{esc(p.get('short') or '')}</p><p class="price">{esc(p.get('price'))} ج.م {old}</p>{f'<p class="save">وفّر {d}%</p>' if d else ''}<p class="muted">الدفع عند الاستلام · الشحن {SHIP} ج.م · القاهرة والجيزة والإسكندرية 24–48 ساعة، وباقي المحافظات 2–4 أيام</p><button class="btn btn-yellow add-cart" data-id="{esc(p['id'])}">أضف للسلة وأكمل الطلب</button><p class="muted">سنتصل بك لتأكيد الطلب قبل الشحن.</p></section></div><section><h2>تفاصيل المنتج</h2><p>{desc}</p><ul>{features}</ul></section></main><script type="application/ld+json">{product_json(p)}</script>'''
        (ROOT/"products"/f"{slug(p['id'])}.html").write_text(shell(f"{p.get('seo_title') or p['name']} | {NAME}",p.get("seo_description") or str(p.get("short") or p['name']),body),encoding="utf-8")
    # Checkout page
    opts=''.join(f'<option>{esc(g)}</option>' for g in GOVS)
    checkout=f'''<main class="wrap page"><div class="steps"><span>١. السلة</span><span>٢. بيانات التوصيل</span><span>٣. التأكيد</span></div><h1>إتمام الطلب</h1><div id="checkout-lines"></div><p class="line"><b>الشحن</b><b>{SHIP} ج.م</b></p><p class="line"><b>الإجمالي</b><b id="grand-total">—</b></p><form id="order-form"><label class="field">الاسم بالكامل<input name="name" required minlength="3"></label><div class="two"><label class="field">رقم الموبايل<input name="phone" required inputmode="numeric" pattern="01[0125][0-9]{8}" maxlength="11" placeholder="01XXXXXXXXX"></label><label class="field">المحافظة<select name="governorate" required><option value="">اختر المحافظة</option>{opts}</select></label></div><label class="field">العنوان بالتفصيل<textarea name="address" required minlength="10"></textarea></label><label class="field">ملاحظات (اختياري)<textarea name="notes"></textarea></label><input type="text" name="company" class="hidden" tabindex="-1" autocomplete="off"><input type="hidden" name="ts" id="order-ts"><label class="field"><input type="checkbox" name="payment" id="cod" required> الدفع عند الاستلام</label><button id="submit-order" class="btn btn-green" disabled>تأكيد الطلب</button><p id="form-error" role="alert"></p></form><section id="success" class="success hidden"></section></main><script>window.HELHA_ORDER_ENDPOINT={json.dumps(ENDPOINT)};window.HELHA_SHIPPING={SHIP};window.HELHA_CHECKOUT_TS=Date.now();</script><script src="/assets/checkout.js"></script>'''
    (ROOT/"checkout.html").write_text(shell(f"إتمام الطلب | {NAME}","أكمل بيانات التوصيل وادفع نقداً عند الاستلام.",checkout,True),encoding="utf-8")
    faq=[("إزاي أطلب؟","اختار المنتج واضغط أضف للسلة، وبعدها اكتب بيانات التوصيل وأكد الطلب."),
      ("في دفع أونلاين؟","لا، الدفع عند الاستلام فقط."),
      ("الشحن بكام؟","رسوم الشحن 35 جنيه لكل المحافظات."),
      ("التوصيل بياخد وقت قد إيه؟","24–48 ساعة للقاهرة والجيزة والإسكندرية، ومن يومين إلى 4 أيام لباقي المحافظات."),
      ("ينفع أرجع المنتج؟","نعم خلال 14 يوماً من التسليم إذا كان غير مستخدم وفي عبوته الأصلية."),
      ("أتابع طلبي إزاي؟","فريقنا هيتصل بيك لتأكيد الطلب ومتابعة التوصيل."),
      ("أتواصل معاكم إزاي؟",f"راسلنا على {EMAIL}.")]
    faqbody='<main class="wrap page"><h1>الأسئلة الشائعة</h1>'+''.join(f'<details><summary><b>{esc(q)}</b></summary><p>{esc(a)}</p></details>' for q,a in faq)+'</main>'
    (ROOT/"faq.html").write_text(shell("الأسئلة الشائعة | حِلّها","إجابات عن الطلب والدفع والشحن والاسترجاع.",faqbody),encoding="utf-8")
    policybody=f'<main class="wrap page"><h1>الشحن والاسترجاع</h1><h2>الشحن</h2><p>رسوم شحن ثابتة {SHIP} ج.م لجميع محافظات مصر.</p><ul><li>القاهرة والجيزة والإسكندرية: 24–48 ساعة.</li><li>باقي المحافظات: 2–4 أيام.</li></ul><p>نتصل بك لتأكيد بياناتك قبل الشحن، وتدفع للمندوب نقداً عند الاستلام.</p><h2>الاسترجاع</h2><p>يمكن طلب الاسترجاع خلال 14 يوماً من التسليم. يجب أن يكون المنتج غير مستخدم وفي عبوته الأصلية. أرسل رقم الطلب إلى بريد الدعم {esc(EMAIL)}.</p></main>'
    (ROOT/"shipping-returns.html").write_text(shell("الشحن والاسترجاع | حِلّها","رسوم التوصيل وسياسة الاسترجاع لمتجر حِلّها.",policybody),encoding="utf-8")
    contactbody=f'<main class="wrap page"><h1>تواصل معنا</h1><p>يسعدنا استقبال استفساراتك عبر البريد الإلكتروني.</p><p><a href="mailto:{esc(EMAIL)}">{esc(EMAIL)}</a></p><p>اكتب رقم الطلب في عنوان الرسالة إن كان استفسارك عن طلب سابق.</p></main>'
    (ROOT/"contact.html").write_text(shell("تواصل معنا | حِلّها","بيانات التواصل مع خدمة عملاء متجر حِلّها.",contactbody),encoding="utf-8")
    notfound='<main class="wrap page"><h1>الصفحة مش موجودة</h1><p>يبدو إن الرابط غير صحيح أو الصفحة اتنقلت.</p><a class="btn btn-green" href="/">الرجوع للرئيسية</a></main>'
    (ROOT/"404.html").write_text(shell("الصفحة غير موجودة | حِلّها","الصفحة المطلوبة غير موجودة.",notfound,True),encoding="utf-8")
    urls=["","category-kitchen.html","category-cleaning.html","category-home.html","faq.html","shipping-returns.html","contact.html"]+[f"products/{slug(p['id'])}.html" for p in products]
    xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(f'<url><loc>{DOMAIN}/{u}</loc></url>\n' for u in urls)+'</urlset>'
    (ROOT/"sitemap.xml").write_text(xml,encoding="utf-8")
    (ROOT/"robots.txt").write_text(f"User-agent: *\nAllow: /\nDisallow: /checkout.html\nSitemap: {DOMAIN}/sitemap.xml\n",encoding="utf-8")
    manifest={"name":NAME+" — "+TAG,"short_name":NAME,"start_url":"/","scope":"/","display":"standalone","theme_color":"#175349","background_color":"#175349","lang":"ar","dir":"rtl","icons":[{"src":"/assets/icon-192.png","sizes":"192x192","type":"image/png"},{"src":"/assets/icon-512.png","sizes":"512x512","type":"image/png","purpose":"any maskable"}]}
    (ROOT/"manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding="utf-8")
    print(f"Built storefront pages for {len(products)} products. Order endpoint configured: {bool(ENDPOINT)}")
if __name__=="__main__": build()
