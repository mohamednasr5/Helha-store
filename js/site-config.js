/** Public configuration — no credentials or payment integrations are stored here. */
const SITE_CONFIG = {
  storeName: "حِلّها - Helha",
  storeUrl: "https://helha-eg.com",
  email: "Hellha.eg@gmail.com",
  phoneDisplay: "01279934735",
  phoneInternational: "201279934735",
  facebookPage: "https://www.facebook.com/helha.eg",
  supportHours: "يومياً من 10 صباحاً حتى 11 مساءً",
  shippingFee: 35,
  currency: "EGP",
  payments: { codEnabled: true },
  renderContactWidgets() {
    document.querySelectorAll("[data-store-phone]").forEach(el => {
      el.href = "tel:+201279934735";
      el.textContent = this.phoneDisplay;
    });
    document.querySelectorAll("[data-store-email]").forEach(el => {
      el.href = "mailto:" + this.email;
      if (!el.textContent.trim() || el.textContent.includes("@")) el.textContent = this.email;
    });
    document.querySelectorAll("[data-store-facebook]").forEach(el => {
      el.href = this.facebookPage;
      el.target = "_blank";
      el.rel = "noopener";
    });
  }
};
if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => SITE_CONFIG.renderContactWidgets());
  else SITE_CONFIG.renderContactWidgets();
}
if (typeof window !== "undefined") window.SITE_CONFIG = SITE_CONFIG;
if (typeof globalThis !== "undefined") globalThis.SITE_CONFIG = SITE_CONFIG;
