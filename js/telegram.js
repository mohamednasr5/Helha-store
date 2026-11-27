/**
 * Telegram Notification Client for Helha (حِلها) Store
 * -----------------------------------------------------
 * SECURITY: No bot token or chat ID exists in this file. Notifications are
 * sent to the store's Cloudflare Worker proxy (/notify), which validates the
 * payload, rate-limits requests, and holds the bot token server-side only.
 */

const TelegramService = {
  // Public endpoint of the notification proxy worker (no secrets here)
  proxyUrl: "https://spyone.nonm1724.workers.dev/notify",

  // Shared abuse key. Public by design: it only stops casual spam; the bot
  // token itself never leaves the worker. Rotated with the worker secret.
  notifyKey: "HLH-NOTIFY-2026",

  /**
   * Low-level send: POST an event to the notification proxy.
   * @param {"order"|"preorder"|"message"|"login"|"test"} type
   * @param {object} payload
   */
  async sendEvent(type, payload) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(this.proxyUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Notify-Key": this.notifyKey,
        },
        body: JSON.stringify({ type, payload }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.success === false) {
        throw new Error(data.error || `Notify proxy error (HTTP ${response.status})`);
      }
      return { success: true, skipped: data.skipped || null };
    } catch (err) {
      // Notifications must never break the customer flow
      console.warn("ℹ️ Telegram notification skipped:", err.message);
      return { success: false, error: err.message };
    }
  },

  /** Test notification (used by the admin panel) */
  async testConnection() {
    return await this.sendEvent("test", {});
  },

  /** New customer order */
  async notifyNewOrder(order) {
    return await this.sendEvent("order", order);
  },

  /** New pre-order (حجز مسبق) */
  async notifyPreorder(preorder) {
    return await this.sendEvent("preorder", preorder);
  },

  /** Admin login security alert */
  async notifyAdminLogin(email) {
    return await this.sendEvent("login", { email: email || "" });
  },

  /** Contact inquiry or support ticket */
  async notifyContactMessage(msg) {
    return await this.sendEvent("message", msg);
  },
};

if (typeof window !== "undefined") {
  window.TelegramService = TelegramService;
}
if (typeof globalThis !== "undefined") {
  globalThis.TelegramService = TelegramService;
}
