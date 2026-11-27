/**
 * Helha (حِلها) Store - Static Product Page Generator
 * ----------------------------------------------------
 * Fetches real products (and approved reviews) from the Firebase Realtime
 * Database REST API and generates one crawlable static page per product at
 * /p/<id>/index.html, plus a fresh sitemap.xml. Runs in GitHub Actions
 * (see .github/workflows/product-pages.yml) and can be run locally:
 *
 *   node tools/generate-product-pages.mjs
 *
 * Each generated page has: clean URL, unique <title>, meta description,
 * canonical, Open Graph, H1, Product JSON-LD (price + availability, and
 * aggregateRating only when real approved reviews exist), and alt text on
 * every image. Checkout buttons lead to the dynamic product page which
 * handles the order flow.
 */

import { writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";

const DB_URL = "https://hani-b15d1-default-rtdb.firebaseio.com";
const SITE = "https://helha-eg.com";
const WHATSAPP = "201279934735"; // store WhatsApp (matches js/site-config.js)
const ROOT = new URL("..", import.meta.url).pathname;

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

async function fetchJson(path) {
  const res = await fetch(`${DB_URL}${path}`);
  if (!res.ok) throw new Error(`Firebase ${path} -> HTTP ${res.status}`);
  return res.json();
}

const AVAILABILITY = {
  in_stock: "https://schema.org/InStock",
  out_of_stock: "https://schema.org/OutOfStock",
  preorder: "https://schema.org/PreOrder",
};

function productPageHTML(p, reviews) {
  const images = (Array.isArray(p.images) && p.images.length ? p.images : [p.image])
    .filter(Boolean)
    .slice(0, 10);
  const primaryImg = images[0] || `${SITE}/assets/logo.jpg`;
  const pageUrl = `${SITE}/p/${p.id}/`;
  const buyUrl = `${SITE}/product.html?id=${encodeURIComponent(p.id)}`;
  const desc = p.description || p.subtitle || `تسوق ${p.name} أونلاين في مصر بأفضل سعر مع الدفع عند الاستلام بعد المعاينة من متجر حِلها.`;
  const metaDesc = `سعر ومواصفات ${p.name} في مصر. ${p.subtitle || "شراء أونلاين مع التوصيل لكافة المحافظات والدفع عند الاستلام بعد المعاينة من متجر حِلها."}`.slice(0, 160);
  const availabilityUrl = AVAILABILITY[p.availability] || AVAILABILITY.in_stock;
  const features = Array.isArray(p.features) ? p.features.filter(Boolean) : [];

  const stats = reviews.length
    ? {
        count: reviews.length,
        rating: Math.round((reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length) * 10) / 10,
      }
    : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    image: images.length ? images : [`${SITE}/assets/logo.jpg`],
    description: desc,
    sku: String(p.id),
    mpn: String(p.id),
    brand: { "@type": "Brand", name: "حِلها - Helha" },
    offers: {
      "@type": "Offer",
      url: pageUrl,
      priceCurrency: "EGP",
      price: String(p.price || 0),
      itemCondition: "https://schema.org/NewCondition",
      availability: availabilityUrl,
      seller: { "@type": "Organization", name: "متجر حِلها", url: SITE },
    },
    ...(stats
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: stats.rating.toFixed(1),
            reviewCount: String(stats.count),
            bestRating: "5",
            worstRating: "1",
          },
        }
      : {}),
  };

  const waText = encodeURIComponent(`مرحباً، أريد طلب ${p.name} (كود ${p.id}) من متجر حِلها`);

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>سعر ${esc(p.name)} في مصر | شراء أونلاين مع التوصيل - متجر حِلها</title>
  <meta name="description" content="${esc(metaDesc)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${pageUrl}">
  <link rel="icon" type="image/jpeg" href="/assets/logo.jpg">
  <meta property="og:type" content="product">
  <meta property="og:site_name" content="متجر حِلها - Helha">
  <meta property="og:title" content="شراء ${esc(p.name)} أونلاين في مصر | متجر حِلها">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:image" content="${esc(primaryImg)}">
  <meta property="product:price:amount" content="${esc(String(p.price || 0))}">
  <meta property="product:price:currency" content="EGP">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="شراء ${esc(p.name)} أونلاين في مصر | متجر حِلها">
  <meta name="twitter:description" content="${esc(metaDesc)}">
  <meta name="twitter:image" content="${esc(primaryImg)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">
  <script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2)}
  </script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: "Cairo", system-ui, sans-serif; background: #f8fafc; color: #0f172a; line-height: 1.8; }
    .wrap { max-width: 860px; margin: 0 auto; padding: 1.25rem; }
    header { background: #113832; color: #fff; padding: 0.9rem 0; }
    header .wrap { display: flex; justify-content: space-between; align-items: center; }
    header a { color: #7dd3c8; text-decoration: none; font-weight: 700; }
    .card { background: #fff; border-radius: 14px; padding: 1.5rem; margin-top: 1.25rem; box-shadow: 0 2px 10px rgba(15,23,42,0.06); }
    h1 { font-size: 1.45rem; font-weight: 900; color: #113832; }
    .subtitle { color: #475569; margin-top: 0.3rem; }
    .gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 0.75rem; margin-top: 1rem; }
    .gallery img { width: 100%; border-radius: 10px; aspect-ratio: 1/1; object-fit: cover; background: #e2e8f0; }
    .price-row { display: flex; align-items: baseline; gap: 0.75rem; margin-top: 1rem; flex-wrap: wrap; }
    .price { font-size: 1.7rem; font-weight: 900; color: #175349; }
    .old-price { color: #94a3b8; text-decoration: line-through; }
    .badge { background: #dcfce7; color: #166534; font-weight: 800; font-size: 0.8rem; padding: 0.2rem 0.6rem; border-radius: 999px; }
    .features { margin-top: 1rem; padding-inline-start: 1.2rem; }
    .features li { margin-bottom: 0.35rem; }
    .cta-row { display: flex; gap: 0.75rem; margin-top: 1.5rem; flex-wrap: wrap; }
    .btn { flex: 1; min-width: 200px; text-align: center; padding: 0.9rem; border-radius: 10px; font-weight: 800; text-decoration: none; font-size: 1.05rem; }
    .btn-buy { background: #175349; color: #fff; }
    .btn-wa { background: #25d366; color: #fff; }
    .desc { margin-top: 1.25rem; white-space: pre-line; }
    footer { text-align: center; color: #64748b; font-size: 0.85rem; padding: 2rem 1rem; }
    nav.crumbs { font-size: 0.85rem; color: #64748b; margin-top: 1rem; }
    nav.crumbs a { color: #175349; text-decoration: none; font-weight: 700; }
  </style>
</head>
<body>
  <header>
    <div class="wrap">
      <strong>حِلّها - Helha</strong>
      <a href="/">تسوق كل المنتجات ←</a>
    </div>
  </header>

  <main class="wrap">
    <nav class="crumbs" aria-label="مسار التصفح">
      <a href="/">الرئيسية</a> ‹ <a href="/?cat=${esc(p.category || "home")}">${esc(p.categoryName || "منتجات المتجر")}</a> ‹ <span>${esc(p.name)}</span>
    </nav>

    <article class="card">
      <h1>${esc(p.name)}</h1>
      ${p.subtitle ? `<p class="subtitle">${esc(p.subtitle)}</p>` : ""}

      <div class="gallery">
        ${images.map((img, i) => `<img src="${esc(img)}" alt="${i === 0 ? `شراء ${esc(p.name)} أونلاين في مصر - متجر حِلها` : `${esc(p.name)} - صورة ${i + 1}`}" width="320" height="320" loading="${i === 0 ? "eager" : "lazy"}" decoding="async" onerror="this.src='/assets/logo.jpg'">`).join("\n        ")}
      </div>

      <div class="price-row">
        <span class="price">${esc(String(p.price || 0))} ج.م</span>
        ${p.originalPrice && p.originalPrice > p.price ? `<span class="old-price">${esc(String(p.originalPrice))} ج.م</span>` : ""}
        ${p.availability === "out_of_stock" ? `<span class="badge" style="background:#fee2e2; color:#991b1b;">غير متوفر حالياً</span>` : (p.availability === "preorder" ? `<span class="badge" style="background:#fef3c7; color:#92400e;">متاح للطلب المسبق</span>` : `<span class="badge">متوفر - دفع عند الاستلام</span>`)}
      </div>

      ${features.length ? `<ul class="features">${features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}

      <p class="desc">${esc(desc)}</p>

      <div class="cta-row">
        <a class="btn btn-buy" href="${buyUrl}">اطلب الآن - الدفع عند الاستلام 🚚</a>
        <a class="btn btn-wa" href="https://wa.me/${WHATSAPP}?text=${waText}" rel="noopener">اطلب عبر واتساب 💬</a>
      </div>
    </article>

    ${stats ? `<div class="card"><h2 style="font-size:1.1rem; color:#113832;">تقييمات العملاء ★ ${stats.rating.toFixed(1)} (${stats.count} تقييم)</h2>${reviews.slice(0, 5).map((r) => `<p style="margin-top:0.75rem;"><strong>${esc(r.name)}</strong> <span style="color:#f59e0b;">${"★★★★★".slice(0, Math.round(Number(r.rating) || 0))}</span><br>${esc(r.comment)}</p>`).join("")}</div>` : ""}
  </main>

  <footer>
    متجر حِلها - كل مشكلة ليها حلّها ✨ · <a href="/" style="color:#175349;">helha-eg.com</a>
  </footer>
</body>
</html>
`;
}

function sitemapXML(productIds) {
  const today = new Date().toISOString().slice(0, 10);
  const staticPages = [
    { loc: `${SITE}/`, priority: "1.0", changefreq: "daily" },
    { loc: `${SITE}/deals.html`, priority: "0.9", changefreq: "daily" },
    { loc: `${SITE}/track.html`, priority: "0.8", changefreq: "weekly" },
    { loc: `${SITE}/support.html`, priority: "0.8", changefreq: "weekly" },
    { loc: `${SITE}/contact.html`, priority: "0.8", changefreq: "monthly" },
    { loc: `${SITE}/shipping.html`, priority: "0.7", changefreq: "monthly" },
    { loc: `${SITE}/return-policy.html`, priority: "0.6", changefreq: "monthly" },
  ];
  const productPages = productIds.map((id) => ({
    loc: `${SITE}/p/${id}/`,
    priority: "0.9",
    changefreq: "daily",
  }));

  const urls = [...staticPages, ...productPages]
    .map(
      (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

async function main() {
  console.log("Fetching products from Firebase...");
  const [products, reviewsData] = await Promise.all([
    fetchJson("/products.json"),
    fetchJson("/reviews.json").catch(() => null),
  ]);

  if (!products || typeof products !== "object") {
    console.log("No products found in the database. Writing sitemap with static pages only.");
    rmSync(join(ROOT, "p"), { recursive: true, force: true });
    writeFileSync(join(ROOT, "sitemap.xml"), sitemapXML([]), "utf8");
    return;
  }

  const list = Object.keys(products).map((key) => ({ ...products[key], id: products[key].id || key }));
  console.log(`Found ${list.length} products.`);

  // Fresh output directory
  rmSync(join(ROOT, "p"), { recursive: true, force: true });

  const ids = [];
  for (const p of list) {
    if (!p || !p.name || !p.id) continue;
    const reviewsObj = (reviewsData && reviewsData[p.id]) || {};
    const reviews = Object.keys(reviewsObj)
      .map((k) => reviewsObj[k])
      .filter((r) => r && r.name && r.comment && Number(r.rating) >= 1);
    const dir = join(ROOT, "p", String(p.id));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), productPageHTML(p, reviews), "utf8");
    ids.push(p.id);
  }

  writeFileSync(join(ROOT, "sitemap.xml"), sitemapXML(ids), "utf8");
  console.log(`Generated ${ids.length} product pages and sitemap.xml.`);
}

main().catch((err) => {
  console.error("Generator failed:", err);
  process.exit(1);
});
