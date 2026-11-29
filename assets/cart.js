/* Helha front-end cart; no accounts, no server storage. */
(function(){
  "use strict";
  const KEY="helha_cart_v1";
  const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"[]").filter(x=>x&&x.id&&Number(x.price)>0&&Number(x.qty)>0)}catch{return[]}};
  const write=items=>{localStorage.setItem(KEY,JSON.stringify(items));window.dispatchEvent(new CustomEvent("helha:cartchange",{detail:items}));return items};
  const api={
    get(){return read()},
    add(product,qty=1){if(!product||!product.id||!Number.isFinite(+product.price))throw new TypeError("بيانات المنتج غير مكتملة");const items=read();const old=items.find(x=>String(x.id)===String(product.id));if(old)old.qty=Math.min(20,old.qty+Math.max(1,qty|0));else items.push({id:String(product.id),name:String(product.name||"منتج"),price:+product.price,image:String(product.image||""),qty:Math.min(20,Math.max(1,qty|0))});write(items);return api.count()},
    setQty(id,qty){const items=read();const item=items.find(x=>x.id===String(id));if(!item)return items;if(!Number.isFinite(+qty)||qty<=0)return write(items.filter(x=>x.id!==String(id)));item.qty=Math.min(20,Math.max(1,qty|0));return write(items)},
    clear(){write([])},
    count(){return read().reduce((n,x)=>n+x.qty,0)},
    total(){return read().reduce((n,x)=>n+x.qty*x.price,0)},
    updateBadges(){document.querySelectorAll("[data-helha-cart-count]").forEach(el=>el.textContent=api.count())}
  };
  window.HelhaCart=api;
  document.addEventListener("DOMContentLoaded",api.updateBadges);
  window.addEventListener("helha:cartchange",api.updateBadges);
})();