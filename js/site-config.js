/**
 * Helha (حِلها) Store - Central Site Configuration
 * -------------------------------------------------
 * Single source of truth for public contact details and manual payment
 * accounts. Every page reads from here, so updating a value in this one
 * file updates the whole store.
 *
 * NOTE: Never put secrets in this file (no bot tokens, no passwords, no
 * private API keys). Anything here is public front-end code.
 */

const SITE_CONFIG = {
  storeName: "حِلها - Helha",
  storeUrl: "https://helha-eg.com",

  // Public contact details
  email: "Hellha.eg@gmail.com",

  // Store phone (Egyptian local format for display, international for links)
  phoneDisplay: "01279934735",
  phoneInternational: "201279934735",

  // WhatsApp click-to-chat number (international format, no + or spaces)
  whatsappNumber: "201279934735",

  // Official Facebook PAGE of the store (not a personal profile)
  facebookPage: "https://www.facebook.com/helha.eg",

  // Customer service hours note (display only)
  supportHours: "يومياً من 10 صباحاً حتى 11 مساءً",

  // Manual payment accounts (shown to the customer at checkout)
  payments: {
    codEnabled: true,
    vodafoneCash: {
      enabled: true,
      walletNumber: "01279934735" // Vodafone Cash wallet that receives transfers
    },
    instapay: {
      enabled: true,
      handle: "helha@instapay" // InstaPay address / phone that receives transfers
    },
    cardGateway: {
      enabled: false // Enable after connecting a merchant gateway (Paymob/Fawry)
    }
  },

  /**
   * Build a WhatsApp click-to-chat link with an optional prefilled message.
   * @param {string} [text] optional prefilled message
   * @returns {string} wa.me URL
   */
  whatsappLink(text) {
    const base = `https://wa.me/${this.whatsappNumber}`;
    return text ? `${base}?text=${encodeURIComponent(text)}` : base;
  },

  /**
   * Fill contact elements marked with data attributes and inject the
   * floating WhatsApp button. Runs automatically on every page.
   */
  renderContactWidgets() {
    // data-store-phone / data-store-whatsapp / data-store-email / data-store-facebook
    document.querySelectorAll("[data-store-phone]").forEach((el) => {
      el.href = `tel:+${this.phoneInternational}`;
      el.textContent = this.phoneDisplay;
    });
    document.querySelectorAll("[data-store-whatsapp]").forEach((el) => {
      el.href = this.whatsappLink("مرحباً، عندي استفسار عن متجر حِلها 🌟");
      el.target = "_blank";
      el.rel = "noopener";
    });
    document.querySelectorAll("[data-store-email]").forEach((el) => {
      el.href = `mailto:${this.email}`;
      if (el.textContent.includes("@") || !el.textContent.trim()) el.textContent = this.email;
    });
    document.querySelectorAll("[data-store-facebook]").forEach((el) => {
      el.href = this.facebookPage;
      el.target = "_blank";
      el.rel = "noopener";
    });

    // Floating WhatsApp button (not on the admin panel)
    if (!document.body || document.body.classList.contains("admin-body") || document.getElementById("login-screen")) return;
    if (document.getElementById("helha-wa-float")) return;
    const btn = document.createElement("a");
    btn.id = "helha-wa-float";
    btn.href = this.whatsappLink("مرحباً، عندي استفسار عن متجر حِلها 🌟");
    btn.target = "_blank";
    btn.rel = "noopener";
    btn.setAttribute("aria-label", "تواصل معنا عبر واتساب");
    btn.innerHTML = "💬";
    btn.style.cssText = "position:fixed;bottom:86px;inset-inline-start:16px;z-index:9998;width:52px;height:52px;border-radius:50%;background:#25d366;color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.6rem;text-decoration:none;box-shadow:0 6px 18px rgba(37,211,102,0.45);";
    document.body.appendChild(btn);
  }
};

// Auto-fill contact widgets on page load
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => SITE_CONFIG.renderContactWidgets());
  } else {
    SITE_CONFIG.renderContactWidgets();
  }
}

if (typeof window !== "undefined") {
  window.SITE_CONFIG = SITE_CONFIG;
}
if (typeof globalThis !== "undefined") {
  globalThis.SITE_CONFIG = SITE_CONFIG;
}
