/**
 * Helha Store - Real Customer Reviews Engine (تقييمات حقيقية فقط)
 * ----------------------------------------------------------------
 * - Reviews are written by real customers and stored in Firebase.
 * - New submissions go to `reviews_pending` and appear publicly only after
 *   admin approval (they are copied to `reviews/<productId>`).
 * - No generated, random, or fallback reviews. When a product has no
 *   approved reviews, the UI simply shows no star rating.
 * - Review requests are sent to customers over WhatsApp after delivery
 *   (link built by buildReviewRequestLink for the admin panel).
 */

(function (window) {
  "use strict";

  const ReviewsModule = {
    reviewsByProduct: {},
    loaded: false,
    currentDisplayCount: 5,

    /**
     * Start listening to approved reviews. Called automatically on load.
     */
    init() {
      if (typeof db === "undefined" || !db) return;
      db.ref("reviews").on("value", (snap) => {
        const data = snap.val() || {};
        const map = {};
        Object.keys(data).forEach((productId) => {
          const items = data[productId] || {};
          map[productId] = Object.keys(items)
            .map((key) => ({ id: key, ...items[key] }))
            .filter((r) => r && r.name && r.comment && Number(r.rating) >= 1)
            .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        });
        this.reviewsByProduct = map;
        const firstLoad = !this.loaded;
        this.loaded = true;
        // Refresh UI once data is available
        if (firstLoad && typeof renderProducts === "function") {
          renderProducts();
        }
        if (window.ProductPage && typeof ProductPage.refreshReviews === "function") {
          ProductPage.refreshReviews();
        }
      }, (err) => {
        console.warn("Reviews load error:", err);
      });
    },

    /**
     * Approved reviews for one product (real data only).
     */
    getApprovedReviews(productId) {
      return this.reviewsByProduct[String(productId)] || [];
    },

    /**
     * Real stats for a product, or null when it has no approved reviews.
     * Returning null lets callers hide the rating UI instead of faking it.
     */
    getProductReviewStats(product) {
      if (!product) return null;
      const list = this.getApprovedReviews(product.id);
      if (!list.length) return null;
      const avg = list.reduce((sum, r) => sum + Number(r.rating || 0), 0) / list.length;
      return { count: list.length, rating: Math.round(avg * 10) / 10 };
    },

    /**
     * Render the reviews section of a product page: real reviews + form.
     */
    renderReviewsSection(containerId, product) {
      const container = document.getElementById(containerId);
      if (!container || !product) return;

      const reviews = this.getApprovedReviews(product.id);
      const stats = this.getProductReviewStats(product);

      const summaryHTML = stats
        ? `<div class="reviews-summary">
             <span class="reviews-summary-stars">★ ${stats.rating.toFixed(1)}</span>
             <span class="reviews-summary-count">بناءً على ${stats.count} تقييم حقيقي من عملائنا</span>
           </div>`
        : `<div class="reviews-summary">
             <span class="reviews-summary-count">لا توجد تقييمات بعد - كن أول من يقيّم هذا المنتج ⭐</span>
           </div>`;

      const listHTML = reviews.length
        ? `<div id="reviews-list" class="reviews-list">${this.renderReviewCardsHTML(reviews.slice(0, this.currentDisplayCount))}</div>
           ${reviews.length > this.currentDisplayCount
             ? `<button type="button" id="btn-load-more-reviews" class="btn-load-more-reviews" onclick="ReviewsModule.loadMoreReviews('${product.id}')">عرض المزيد من التقييمات</button>`
             : ""}`
        : "";

      container.innerHTML = `
        <div class="reviews-wrap" id="reviews">
          <h2 class="reviews-title">تقييمات وآراء العملاء</h2>
          ${summaryHTML}
          ${listHTML}
          <div class="review-form-card">
            <h3>شاركنا رأيك في المنتج</h3>
            <p class="review-form-hint">تقييمك يظهر بعد مراجعة الإدارة لضمان جودة المحتوى.</p>
            <form id="review-form" onsubmit="ReviewsModule.submitReview(event, '${product.id}')">
              <div class="review-form-row">
                <input type="text" id="review-name" maxlength="60" placeholder="اسمك *" required>
                <select id="review-rating" required>
                  <option value="">تقييمك *</option>
                  <option value="5">⭐⭐⭐⭐⭐ ممتاز</option>
                  <option value="4">⭐⭐⭐⭐ جيد جداً</option>
                  <option value="3">⭐⭐⭐ جيد</option>
                  <option value="2">⭐⭐ مقبول</option>
                  <option value="1">⭐ ضعيف</option>
                </select>
              </div>
              <textarea id="review-comment" rows="3" minlength="5" maxlength="1000" placeholder="اكتب تجربتك مع المنتج (5 أحرف على الأقل) *" required></textarea>
              <button type="submit" id="btn-submit-review">إرسال التقييم ✅</button>
              <div id="review-form-result" style="display:none;"></div>
            </form>
          </div>
        </div>
      `;
    },

    renderReviewCardsHTML(items) {
      return items.map((r) => {
        const initial = (r.name || "ع").trim().charAt(0);
        const stars = "★★★★★".slice(0, Math.round(Number(r.rating) || 0));
        const date = r.createdAt || "";
        return `
          <div class="review-card">
            <div class="review-card-header">
              <div class="review-avatar">${initial}</div>
              <div class="review-meta">
                <strong>${this.escape(r.name)}</strong>
                <span class="review-stars">${stars}</span>
                ${date ? `<span class="review-date">${this.escape(String(date))}</span>` : ""}
              </div>
            </div>
            <p class="review-text">${this.escape(r.comment)}</p>
          </div>
        `;
      }).join("");
    },

    loadMoreReviews(productId) {
      this.currentDisplayCount += 5;
      const list = this.getApprovedReviews(productId);
      const container = document.getElementById("reviews-list");
      if (container) {
        container.innerHTML = this.renderReviewCardsHTML(list.slice(0, this.currentDisplayCount));
      }
      const btn = document.getElementById("btn-load-more-reviews");
      if (btn && this.currentDisplayCount >= list.length) btn.remove();
    },

    /**
     * Submit a real customer review to the moderation queue.
     */
    async submitReview(e, productId) {
      e.preventDefault();
      const name = document.getElementById("review-name").value.trim();
      const rating = Number(document.getElementById("review-rating").value);
      const comment = document.getElementById("review-comment").value.trim();
      const resultEl = document.getElementById("review-form-result");
      const btn = document.getElementById("btn-submit-review");

      if (!name || !rating || comment.length < 5) return;
      if (typeof db === "undefined" || !db) {
        if (resultEl) {
          resultEl.style.display = "block";
          resultEl.textContent = "تعذر الاتصال الآن، حاول لاحقاً.";
        }
        return;
      }

      btn.disabled = true;
      try {
        await db.ref("reviews_pending").push({
          productId: String(productId),
          name,
          rating,
          comment,
          createdAt: new Date().toLocaleString("ar-EG"),
          timestamp: Date.now()
        });
        document.getElementById("review-form").reset();
        if (resultEl) {
          resultEl.style.display = "block";
          resultEl.textContent = "✅ شكراً لك! تم استلام تقييمك وسيظهر بعد المراجعة.";
        }
      } catch (err) {
        if (resultEl) {
          resultEl.style.display = "block";
          resultEl.textContent = "حدث خطأ أثناء الإرسال، حاول مرة أخرى.";
        }
      } finally {
        btn.disabled = false;
      }
    },

    /**
     * Build a WhatsApp link the admin uses to ask a customer for a review
     * after delivery. Opens the customer's chat with a prefilled request
     * linking to the product page review form.
     */
    buildReviewRequestLink(customerPhone, productId, productName) {
      let clean = String(customerPhone || "").replace(/\D/g, "");
      if (clean.startsWith("0")) clean = "2" + clean;
      const pageUrl = `https://helha-eg.com/product.html?id=${encodeURIComponent(productId)}#product-reviews-section`;
      const text = `أهلاً بك 🌟 نتمنى أن يكون منتج (${productName}) قد نال إعجابك. يسعدنا تقييمك الصادق للمنتج من هنا: ${pageUrl} — رأيك يهمنا ويساعد عملاء آخرين. شكراً لثقتك في متجر حِلها 💚`;
      return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
    },

    scrollToReviews() {
      const el = document.getElementById("product-reviews-section") || document.getElementById("reviews");
      if (!el) return;
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 20, behavior: "smooth" });
    },

    checkUrlHashAndScroll() {
      if (window.location.hash === "#product-reviews-section" || window.location.hash === "#reviews") {
        setTimeout(() => this.scrollToReviews(), 600);
      }
    },

    escape(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }
  };

  window.ReviewsModule = ReviewsModule;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      ReviewsModule.init();
      ReviewsModule.checkUrlHashAndScroll();
    });
  } else {
    ReviewsModule.init();
    ReviewsModule.checkUrlHashAndScroll();
  }
})(window);
