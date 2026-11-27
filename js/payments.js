/**
 * Helha (حِلها) Store - Payment Methods UI
 * -----------------------------------------
 * Renders the checkout payment-method selector used by all checkout forms
 * (index, deals, product pages). Methods come from SITE_CONFIG:
 *   - Cash on delivery (COD) - default
 *   - Vodafone Cash manual transfer
 *   - InstaPay manual transfer
 *   - Card gateway (shown when a merchant gateway is connected)
 *
 * Manual methods show the customer transfer instructions and, after the
 * order is placed, a WhatsApp button to send the payment receipt.
 */

const PaymentMethods = {
  METHODS: {
    cod: { label: "الدفع عند الاستلام 💵", hint: "ادفع نقداً بعد فحص ومعاينة المنتج عند الاستلام." },
    vodafone_cash: { label: "فودافون كاش 📱", hint: "حوّل المبلغ على محفظة فودافون كاش الخاصة بالمتجر." },
    instapay: { label: "انستاباي InstaPay 🏦", hint: "حوّل المبلغ عبر تطبيق انستاباي على عنوان المتجر." },
    card: { label: "بطاقة بنكية 💳", hint: "ادفع أونلاين بأمان عبر بوابة الدفع." }
  },

  config() {
    const cfg = (typeof SITE_CONFIG !== "undefined" && SITE_CONFIG.payments) || {};
    return {
      cod: cfg.codEnabled !== false,
      vodafone_cash: cfg.vodafoneCash && cfg.vodafoneCash.enabled,
      instapay: cfg.instapay && cfg.instapay.enabled,
      card: cfg.cardGateway && cfg.cardGateway.enabled
    };
  },

  /** Render the selector into a container element by id. */
  renderInto(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const enabled = this.config();
    const options = Object.keys(this.METHODS).filter((k) => enabled[k]);
    if (!options.length) options.push("cod");

    container.innerHTML = `
      <div class="form-group" style="background:#f8fafc; border:1px solid var(--border, #e2e8f0); padding:0.85rem; border-radius:8px;">
        <label class="form-label" style="margin-bottom:0.5rem; display:block;">طريقة الدفع <span class="req">*</span></label>
        <div style="display:flex; flex-direction:column; gap:0.5rem;">
          ${options.map((key, idx) => `
            <label style="display:flex; align-items:center; gap:0.55rem; background:#fff; border:1px solid var(--border, #e2e8f0); border-radius:8px; padding:0.6rem 0.75rem; cursor:pointer; font-weight:700;">
              <input type="radio" name="payment-method" value="${key}" ${idx === 0 ? "checked" : ""} onchange="PaymentMethods.updateInstructions('${containerId}')" style="width:17px; height:17px;">
              <span>${this.METHODS[key].label}</span>
            </label>
          `).join("")}
        </div>
        <div id="${containerId}-instructions" style="font-size:0.84rem; margin-top:0.6rem; line-height:1.7;"></div>
      </div>
    `;
    this.updateInstructions(containerId);
  },

  updateInstructions(containerId) {
    const el = document.getElementById(`${containerId}-instructions`);
    if (!el) return;
    const cfg = (typeof SITE_CONFIG !== "undefined") ? SITE_CONFIG.payments : {};
    const selected = this.getSelected().id;

    if (selected === "vodafone_cash") {
      el.innerHTML = `
        <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:8px; padding:0.65rem 0.8rem; color:#991b1b;">
          📱 حوّل الإجمالي على محفظة فودافون كاش: <strong dir="ltr">${cfg.vodafoneCash.walletNumber}</strong><br>
          بعد التحويل أرسل صورة الإيصال على واتساب المتجر لتأكيد طلبك.
        </div>`;
    } else if (selected === "instapay") {
      el.innerHTML = `
        <div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px; padding:0.65rem 0.8rem; color:#1e40af;">
          🏦 حوّل الإجمالي عبر InstaPay على: <strong dir="ltr">${cfg.instapay.handle}</strong><br>
          بعد التحويل أرسل صورة الإيصال على واتساب المتجر لتأكيد طلبك.
        </div>`;
    } else if (selected === "card") {
      el.innerHTML = `
        <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:8px; padding:0.65rem 0.8rem; color:#166534;">
          💳 بعد تأكيد الطلب ستصلك صفحة دفع آمنة لإتمام الدفع بالبطاقة.
        </div>`;
    } else {
      el.innerHTML = `<div style="color:#475569;">💵 ${this.METHODS.cod.hint}</div>`;
    }
  },

  /** The customer's selected method. */
  getSelected() {
    const checked = document.querySelector('input[name="payment-method"]:checked');
    const id = checked ? checked.value : "cod";
    return { id, label: this.METHODS[id] ? this.METHODS[id].label : this.METHODS.cod.label };
  },

  /**
   * WhatsApp link for the customer to send the payment receipt after a
   * manual-transfer order. Prefilled with the order code and total.
   */
  buildReceiptLink(orderId, totalAmount) {
    const text = `مرحباً، أنا عميل متجر حِلها 🌟%0Aأرسل إيصال تحويل الطلب رقم #${orderId} بإجمالي ${totalAmount} ج.م لتأكيد الطلب.`;
    const num = (typeof SITE_CONFIG !== "undefined") ? SITE_CONFIG.whatsappNumber : "";
    return `https://wa.me/${num}?text=${text}`;
  },

  /**
   * HTML injected into the success screen when the customer chose a manual
   * payment method: transfer details + receipt button.
   */
  successInstructionsHTML(orderId, methodId, totalAmount) {
    if (methodId === "vodafone_cash" || methodId === "instapay" || methodId === "card") {
      const cfg = SITE_CONFIG.payments;
      const target = methodId === "vodafone_cash"
        ? `محفظة فودافون كاش: <strong dir="ltr">${cfg.vodafoneCash.walletNumber}</strong>`
        : (methodId === "instapay"
          ? `عنوان InstaPay: <strong dir="ltr">${cfg.instapay.handle}</strong>`
          : "بوابة الدفع الإلكتروني");
      return `
        <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:10px; padding:0.9rem; margin-top:0.9rem; text-align:right;">
          <strong>💳 خطوة أخيرة لتأكيد طلبك:</strong>
          <div style="font-size:0.88rem; margin-top:0.35rem; line-height:1.8;">
            حوّل <strong>${totalAmount} ج.م</strong> على ${target} ثم أرسل صورة الإيصال:
          </div>
          <a href="${this.buildReceiptLink(orderId, totalAmount)}" target="_blank" rel="noopener"
             style="display:inline-block; margin-top:0.6rem; background:#25d366; color:#fff; font-weight:800; padding:0.6rem 1.2rem; border-radius:8px; text-decoration:none;">
            إرسال الإيصال عبر واتساب 📤
          </a>
        </div>`;
    }
    return "";
  }
};

if (typeof window !== "undefined") {
  window.PaymentMethods = PaymentMethods;
}
