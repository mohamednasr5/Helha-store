/* Helha accepts cash on delivery only. Deliberately no alternative payment links. */
const PaymentMethods = {
  METHODS: { cod: { label: "الدفع عند الاستلام", hint: "ادفع نقداً لمندوب التوصيل عند استلام طلبك." } },
  config() { return { cod: true }; },
  renderInto(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = `
      <fieldset class="form-group" style="border:1px solid var(--border,#e2e8f0);border-radius:12px;padding:14px">
        <legend class="form-label">طريقة الدفع</legend>
        <label style="display:flex;align-items:center;gap:10px;font-weight:800">
          <input type="checkbox" name="payment-method" value="cod" checked style="width:22px;height:22px">
          الدفع عند الاستلام
        </label>
        <p style="margin:8px 0 0;color:#64748b">ادفع نقداً للمندوب بعد وصول طلبك.</p>
      </fieldset>`;
  },
  getSelected() { return { id: "cod", label: "الدفع عند الاستلام" }; },
  successInstructionsHTML() { return ""; }
};
if (typeof window !== "undefined") window.PaymentMethods = PaymentMethods;
