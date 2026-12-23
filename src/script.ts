import { supabase } from "./lib/supabase";

// === KONFIGURASI ===
const WA_NUMBER = "6285258736839";
const CART_KEY = "mst_cart_v1";
const NEGO_KEY = "mst_nego_v1";

type ProductStatus = "Tersedia" | "Preorder";
type SortOption = "terbaru" | "harga-asc" | "harga-desc" | "nama-asc";
type VisualKey =
  | "desk"
  | "uniform"
  | "atk"
  | "printer"
  | "executive"
  | "chair"
  | "projector"
  | "plaque";

interface Product {
  id: string;
  nama: string;
  kategori: string;
  harga: number;
  harga_diskon: number | null;
  stok: number;
  min_order: number;
  satuan: string;
  status: ProductStatus;
  umkm: boolean;
  kondisi: string;
  pajak: string;
  visual: string;
  foto_url: string;
  deskripsi: string;
}

interface CartItem {
  id: string;
  nama: string;
  harga: number;
  satuan: string;
  min_order: number;
  kategori: string;
  qty: number;
  [key: string]: unknown;
}

interface NegoDraft {
  product_id: string;
  nama: string;
  harga_katalog: number;
  harga_nego: number;
  qty: number;
  satuan: string;
  catatan: string;
  created_at: string;
}

// Data contoh awal (dipakai otomatis bila tabel `katalog` di Supabase belum dibuat)
const SAMPLE_PRODUCTS: Product[] = [
  {
    id: "prod-1",
    nama: "Set Meja & Kursi Siswa Besi Hollow",
    kategori: "Meja & Kursi",
    harga: 485000,
    harga_diskon: 550000,
    stok: 120,
    min_order: 10,
    satuan: "set",
    status: "Tersedia",
    umkm: true,
    kondisi: "Baru",
    pajak: "PPN Opsional",
    visual: "desk",
    foto_url: "",
    deskripsi:
      "Set meja dan kursi siswa dengan rangka besi hollow powder coating anti karat, permukaan kayu tahan gores, cocok untuk pengadaan ruang kelas SD/SMP/SMA.",
  },
  {
    id: "prod-2",
    nama: "Seragam Sekolah & Instansi Custom",
    kategori: "Seragam",
    harga: 129000,
    harga_diskon: 145000,
    stok: 500,
    min_order: 24,
    satuan: "pcs",
    status: "Preorder",
    umkm: true,
    kondisi: "Baru",
    pajak: "PPN Opsional",
    visual: "uniform",
    foto_url: "",
    deskripsi:
      "Seragam sekolah, kerja, maupun batik instansi dengan pilihan bahan nyaman, jahitan rapi, dan dukungan bordir logo custom sesuai kebutuhan.",
  },
  {
    id: "prod-3",
    nama: "Paket ATK Operasional Kantor",
    kategori: "Alat Tulis Kantor",
    harga: 399000,
    harga_diskon: 450000,
    stok: 80,
    min_order: 2,
    satuan: "box",
    status: "Tersedia",
    umkm: true,
    kondisi: "Baru",
    pajak: "PPN Opsional",
    visual: "atk",
    foto_url: "",
    deskripsi:
      "Paket kebutuhan alat tulis harian untuk kantor dan sekolah berisi kertas HVS, map arsip, pulpen, stapler, dan perlengkapan administrasi lengkap.",
  },
  {
    id: "prod-4",
    nama: "Printer Inkjet Kantor",
    kategori: "Elektronik",
    harga: 2750000,
    harga_diskon: 2950000,
    stok: 22,
    min_order: 1,
    satuan: "unit",
    status: "Tersedia",
    umkm: false,
    kondisi: "Baru",
    pajak: "PPN Opsional",
    visual: "printer",
    foto_url: "",
    deskripsi:
      "Printer inkjet multifungsi (cetak, pindai, salin) hemat tinta untuk operasional administrasi kantor, sekolah, maupun instansi.",
  },
  {
    id: "prod-5",
    nama: "Meja Kerja Pimpinan L-Shape",
    kategori: "Meja & Kursi",
    harga: 2890000,
    harga_diskon: 3250000,
    stok: 25,
    min_order: 1,
    satuan: "unit",
    status: "Tersedia",
    umkm: false,
    kondisi: "Baru",
    pajak: "PPN Opsional",
    visual: "executive",
    foto_url: "",
    deskripsi:
      "Meja kerja pimpinan model sudut L-Shape dengan kaki rangka besi kokoh, finishing kayu natural rapi, dan area kerja luas.",
  },
  {
    id: "prod-6",
    nama: "Kursi Rapat Susun Rangka Chrome",
    kategori: "Meja & Kursi",
    harga: 395000,
    harga_diskon: null,
    stok: 200,
    min_order: 5,
    satuan: "unit",
    status: "Tersedia",
    umkm: true,
    kondisi: "Baru",
    pajak: "PPN Opsional",
    visual: "chair",
    foto_url: "",
    deskripsi:
      "Kursi rapat dan aula model susun praktis dengan busa dudukan nyaman serta rangka besi berlapis chrome yang kuat.",
  },
  {
    id: "prod-7",
    nama: "Proyektor Presentasi & Layar Tripod",
    kategori: "Elektronik",
    harga: 5950000,
    harga_diskon: 6450000,
    stok: 15,
    min_order: 1,
    satuan: "set",
    status: "Tersedia",
    umkm: false,
    kondisi: "Baru",
    pajak: "PPN Opsional",
    visual: "projector",
    foto_url: "",
    deskripsi:
      "Paket lengkap proyektor presentasi dan layar tripod lipat siap pakai untuk ruang kelas, ruang rapat, dan aula instansi.",
  },
  {
    id: "prod-8",
    nama: "Plakat Akrilik & Souvenir Custom",
    kategori: "Kebutuhan Custom",
    harga: 160000,
    harga_diskon: 185000,
    stok: 100,
    min_order: 10,
    satuan: "pcs",
    status: "Preorder",
    umkm: true,
    kondisi: "Baru",
    pajak: "PPN Opsional",
    visual: "plaque",
    foto_url: "",
    deskripsi:
      "Plakat akrilik custom dengan kotak beludru eksklusif untuk penghargaan, kunjungan instansi, seminar, dan acara resmi.",
  },
];

// === STATE ===
let allProducts: Product[] = [...SAMPLE_PRODUCTS];
let activeCategory = "Semua";
let searchQuery = "";
let sortBy: SortOption = "terbaru";
let selectedProduct: Product | null = null;
let toastTimer: number | undefined;

// === HELPER ===
function getInput(id: string): HTMLInputElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el : null;
}

function getValueElement(
  id: string
): HTMLInputElement | HTMLTextAreaElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
    ? el
    : null;
}

function getAnchor(id: string): HTMLAnchorElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLAnchorElement ? el : null;
}

function isSortOption(value: string): value is SortOption {
  return (
    value === "terbaru" ||
    value === "harga-asc" ||
    value === "harga-desc" ||
    value === "nama-asc"
  );
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRupiah(amount: number | string | null | undefined): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

function showToast(message: string): void {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  if (toastTimer !== undefined) {
    window.clearTimeout(toastTimer);
  }
  toastTimer = window.setTimeout(() => el.classList.remove("show"), 2600);
}

function isLoggedIn(): boolean {
  return document.body.classList.contains("is-logged-in");
}

function parseStoredArray(key: string): Record<string, unknown>[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Record<string, unknown> =>
        typeof item === "object" && item !== null && !Array.isArray(item)
    );
  } catch {
    return [];
  }
}

function readCart(): CartItem[] {
  return parseStoredArray(CART_KEY)
    .filter((item) => item.id !== undefined && item.id !== null)
    .map((item) => ({
      ...item,
      id: String(item.id),
      nama: String(item.nama ?? ""),
      harga: Number(item.harga) || 0,
      satuan: String(item.satuan ?? "unit"),
      min_order: Math.max(1, Number(item.min_order) || 1),
      kategori: String(item.kategori ?? ""),
      qty: Number(item.qty) || 0,
    }));
}

function saveCart(items: CartItem[]): void {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  updateCartBadge();
}

function updateCartBadge(): void {
  const badge = document.getElementById("cartBadge");
  if (!badge) return;
  const totalQty = readCart().reduce(
    (sum, item) => sum + (Number(item.qty) || 0),
    0
  );
  badge.textContent = totalQty > 99 ? "99+" : String(totalQty);
}

function buildWaLink(text: string): string {
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
}

// === ILUSTRASI DEFAULT (dipakai jika foto_url kosong atau gagal dimuat) ===
const VISUAL_SVG_MAP: Record<VisualKey, string> = {
  desk: `<svg viewBox="0 0 120 80" width="120" height="80" fill="none"><rect x="18" y="34" width="54" height="8" rx="3" fill="#D4A373"/><path d="M24 42v26M66 42v26M24 56h42" stroke="#334155" stroke-width="4" stroke-linecap="round"/><rect x="78" y="42" width="24" height="6" rx="2" fill="#D4A373"/><path d="M80 48v20M100 48v20M100 42V26" stroke="#334155" stroke-width="4" stroke-linecap="round"/><rect x="92" y="20" width="10" height="12" rx="2" fill="#0F5C7E"/></svg>`,
  uniform: `<svg viewBox="0 0 120 80" width="120" height="80" fill="none"><path d="M36 16l24 10 24-10 18 14-10 10-8-6v34H36V34l-8 6-10-10 18-14z" fill="#FFFFFF" stroke="#0F5C7E" stroke-width="3" stroke-linejoin="round"/><path d="M48 18l12 12 12-12" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/><rect x="46" y="42" width="12" height="12" rx="2" fill="#DBEAFE"/></svg>`,
  atk: `<svg viewBox="0 0 120 80" width="120" height="80" fill="none"><rect x="24" y="16" width="38" height="48" rx="4" fill="#FFFFFF" stroke="#0F5C7E" stroke-width="3"/><path d="M32 28h22M32 38h22M32 48h14" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/><rect x="72" y="20" width="24" height="44" rx="4" fill="#FEF3C7" stroke="#F59E0B" stroke-width="3"/><path d="M78 20v-8M84 20v-10M90 20v-8" stroke="#0F5C7E" stroke-width="4" stroke-linecap="round"/></svg>`,
  printer: `<svg viewBox="0 0 120 80" width="120" height="80" fill="none"><rect x="34" y="12" width="52" height="18" rx="3" fill="#CBD5E1"/><rect x="20" y="26" width="80" height="32" rx="6" fill="#334155"/><rect x="32" y="48" width="56" height="22" rx="3" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2"/><path d="M42 56h36M42 62h24" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round"/><circle cx="88" cy="37" r="3.5" fill="#22C55E"/></svg>`,
  executive: `<svg viewBox="0 0 120 80" width="120" height="80" fill="none"><path d="M16 34h88v10H72v24H58V44H16V34z" fill="#C69C6D" stroke="#8D6E48" stroke-width="2"/><path d="M22 44v24M98 44v24" stroke="#1E293B" stroke-width="5" stroke-linecap="round"/><rect x="36" y="18" width="32" height="16" rx="2" fill="#1E293B"/><rect x="40" y="21" width="24" height="10" rx="1" fill="#38BDF8"/></svg>`,
  chair: `<svg viewBox="0 0 120 80" width="120" height="80" fill="none"><rect x="40" y="12" width="40" height="28" rx="6" fill="#1E3A5F"/><rect x="36" y="42" width="48" height="12" rx="5" fill="#0F5C7E"/><path d="M44 54l-6 18M76 54l6 18M44 40v4M76 40v4" stroke="#64748B" stroke-width="4" stroke-linecap="round"/></svg>`,
  projector: `<svg viewBox="0 0 120 80" width="120" height="80" fill="none"><rect x="52" y="12" width="54" height="36" rx="3" fill="#FFFFFF" stroke="#0F5C7E" stroke-width="3"/><path d="M79 48v22M66 70l13-14 13 14" stroke="#334155" stroke-width="3" stroke-linecap="round"/><rect x="14" y="44" width="36" height="18" rx="4" fill="#334155"/><circle cx="40" cy="53" r="6" fill="#38BDF8" stroke="#FFFFFF" stroke-width="2"/></svg>`,
  plaque: `<svg viewBox="0 0 120 80" width="120" height="80" fill="none"><path d="M42 14h24l10 18-10 26H32L42 14z" fill="#BAE6FD" stroke="#0F5C7E" stroke-width="2.5"/><rect x="28" y="56" width="42" height="10" rx="3" fill="#7C2D12"/><rect x="76" y="34" width="28" height="32" rx="4" fill="#1E3A8A" stroke="#0F172A" stroke-width="2"/><path d="M82 44h16" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round"/></svg>`,
};

function isVisualKey(key: string): key is VisualKey {
  return Object.hasOwn(VISUAL_SVG_MAP, key);
}

function getVisualSvg(
  product: Pick<Partial<Product>, "visual" | "kategori">
): string {
  const key = product.visual || product.kategori || "";
  if (isVisualKey(key)) return VISUAL_SVG_MAP[key];
  if (key.includes("Meja")) return VISUAL_SVG_MAP.desk;
  if (key.includes("Seragam")) return VISUAL_SVG_MAP.uniform;
  if (key.includes("ATK") || key.includes("Alat Tulis")) return VISUAL_SVG_MAP.atk;
  if (key.includes("Elektronik")) return VISUAL_SVG_MAP.printer;
  return VISUAL_SVG_MAP.plaque;
}

function renderMediaContent(product: Product): string {
  const safeName = escapeHtml(product.nama);
  if (product.foto_url) {
    return `<img src="${escapeHtml(product.foto_url)}" alt="${safeName}" class="product-img" loading="lazy">`;
  }
  return `<div class="product-svg-wrap" aria-hidden="true">${getVisualSvg(product)}</div>`;
}

// === NORMALISASI DATA DARI SUPABASE ===
function pickString(values: unknown[], fallback: string): string {
  for (const value of values) {
    if (typeof value === "string" && value.length > 0) return value;
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return fallback;
}

function pickNumber(values: unknown[], fallback: number): number {
  for (const value of values) {
    if (value !== null && value !== undefined && value !== "") {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

function normalizeProduct(row: Record<string, unknown>): Product {
  const statusRaw = pickString([row.status, row.status_stok], "Tersedia");
  const hargaDiskonRaw = pickNumber([row.harga_diskon], 0);
  const umkmRaw = row.umkm ?? row.is_umkm ?? row.produk_umkm ?? false;

  return {
    id: String(row.id),
    nama: pickString([row.nama, row.nama_produk], "Produk Pengadaan"),
    kategori: pickString([row.kategori], "Kebutuhan Custom"),
    harga: Number(row.harga) || 0,
    harga_diskon: hargaDiskonRaw > 0 ? hargaDiskonRaw : null,
    stok: pickNumber([row.stok], 0),
    min_order: Math.max(1, pickNumber([row.min_order], 1)),
    satuan: pickString([row.satuan], "unit"),
    status: statusRaw.toLowerCase().includes("pre") ? "Preorder" : "Tersedia",
    umkm: Boolean(umkmRaw),
    kondisi: pickString([row.kondisi], "Baru"),
    pajak: pickString([row.pajak, row.kategori_pajak], "PPN Opsional"),
    visual: pickString([row.visual], ""),
    foto_url: pickString([row.foto_url, row.gambar_url], ""),
    deskripsi: pickString(
      [row.deskripsi, row.spesifikasi],
      "Spesifikasi lengkap dapat disesuaikan dengan kebutuhan pengadaan instansi Anda."
    ),
  };
}

async function loadProducts(): Promise<void> {
  try {
    const { data, error } = await supabase
      .from("katalog")
      .select("*")
      .order("created_at", { ascending: false });

    if (error || !Array.isArray(data) || data.length === 0) {
      allProducts = [...SAMPLE_PRODUCTS];
    } else {
      allProducts = data.map((row) => normalizeProduct(row));
    }
  } catch {
    allProducts = [...SAMPLE_PRODUCTS];
  }

  renderProducts();
}

// === FILTER & RENDER KATALOG ===
function getFilteredProducts(): Product[] {
  const q = searchQuery.trim().toLowerCase();

  const filtered = allProducts.filter((item) => {
    const matchCategory = activeCategory === "Semua" || item.kategori === activeCategory;
    const matchQuery =
      !q ||
      item.nama.toLowerCase().includes(q) ||
      item.kategori.toLowerCase().includes(q) ||
      item.deskripsi.toLowerCase().includes(q);
    return matchCategory && matchQuery;
  });

  if (sortBy === "harga-asc") {
    filtered.sort((a, b) => a.harga - b.harga);
  } else if (sortBy === "harga-desc") {
    filtered.sort((a, b) => b.harga - a.harga);
  } else if (sortBy === "nama-asc") {
    filtered.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  }

  return filtered;
}

function attachImgFallbacks(container: ParentNode): void {
  container
    .querySelectorAll<HTMLImageElement>("img.product-img")
    .forEach((img) => {
      img.addEventListener(
        "error",
        () => {
          const card = img.closest<HTMLElement>("[data-product-id]");
          const pid = card?.dataset.productId ?? "";
          const product = allProducts.find((p) => p.id === pid);
          const wrap = document.createElement("div");
          wrap.className = "product-svg-wrap";
          wrap.setAttribute("aria-hidden", "true");
          wrap.innerHTML = getVisualSvg(product ?? {});
          img.replaceWith(wrap);
        },
        { once: true }
      );
    });
}

function renderProducts(): void {
  const grid = document.getElementById("productGrid");
  const meta = document.getElementById("catalogResultMeta");
  const empty = document.getElementById("emptyState");
  if (!grid || !meta || !empty) return;

  const list = getFilteredProducts();
  const categoryLabel =
    activeCategory === "Semua" ? "semua kategori" : `kategori ${activeCategory}`;
  meta.textContent = `Menampilkan ${list.length} produk (${categoryLabel})`;

  if (list.length === 0) {
    grid.innerHTML = "";
    empty.hidden = false;
    return;
  }

  empty.hidden = true;
  grid.innerHTML = list
    .map((p) => {
      const statusBadgeClass =
        p.status === "Preorder" ? "badge-preorder" : "badge-ready";
      const oldPriceHtml =
        p.harga_diskon && p.harga_diskon > p.harga
          ? `<del class="price-old">${escapeHtml(formatRupiah(p.harga_diskon))}</del>`
          : "";
      const umkmBadge = p.umkm ? `<span class="badge badge-umkm">UMKM</span>` : "";

      return `
        <article class="product-card" data-product-id="${escapeHtml(p.id)}">
          <div class="product-card-click" role="button" tabindex="0" data-action="detail" aria-label="Lihat detail ${escapeHtml(p.nama)}">
            <div class="product-thumb">${renderMediaContent(p)}</div>
            <div class="product-body">
              <div class="badge-row">
                <span class="badge ${statusBadgeClass}">${escapeHtml(p.status)}</span>
                ${umkmBadge}
              </div>
              <h3 class="product-title">${escapeHtml(p.nama)}</h3>
              <div class="price-row">
                <span class="price-now">${escapeHtml(formatRupiah(p.harga))}</span>
                ${oldPriceHtml}
              </div>
              <p class="product-meta">Stok: ${escapeHtml(p.stok)} | Min. order: ${escapeHtml(p.min_order)} ${escapeHtml(p.satuan)}</p>
            </div>
          </div>

          <div class="card-footer-slot">
            <button type="button" class="btn-detail-guest" data-guest-only data-action="detail">
              Lihat Detail
            </button>

            <div class="card-actions" data-auth-only>
              <button type="button" class="btn-cart" data-action="cart">+ Troli</button>
              <button type="button" class="btn-nego" data-action="nego">Nego</button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  attachImgFallbacks(grid);
}

// === AKSI TROLI & MODAL ===
function addToCart(product: Product, qty: number): void {
  if (!isLoggedIn()) {
    window.location.href = "login.html";
    return;
  }

  const validQty = Math.max(1, Number(qty) || product.min_order || 1);
  const cart = readCart();
  const existing = cart.find((item) => item.id === product.id);

  if (existing) {
    existing.qty = Number(existing.qty) + validQty;
  } else {
    cart.push({
      id: product.id,
      nama: product.nama,
      harga: product.harga,
      satuan: product.satuan,
      min_order: product.min_order,
      kategori: product.kategori,
      qty: validQty,
    });
  }

  saveCart(cart);
  showToast(
    `"${product.nama}" (${validQty} ${product.satuan}) ditambahkan ke troli`
  );
}

function openModal(id: string): void {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeModal(id: string): void {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = true;
  if (!document.querySelector(".modal-backdrop:not([hidden])")) {
    document.body.style.overflow = "";
  }
}

function openDetailModal(product: Product): void {
  selectedProduct = product;
  const media = document.getElementById("detailMedia");
  const badges = document.getElementById("detailBadges");
  const oldPrice = document.getElementById("detailOldPrice");
  const qtyInput = getInput("detailQtyInput");

  if (media) {
    media.dataset.productId = product.id;
    media.innerHTML = renderMediaContent(product);
    attachImgFallbacks(media);
  }

  if (badges) {
    const statusBadgeClass =
      product.status === "Preorder" ? "badge-preorder" : "badge-ready";
    badges.innerHTML = `
      <span class="badge ${statusBadgeClass}">${escapeHtml(product.status)}</span>
      ${product.umkm ? `<span class="badge badge-umkm">UMKM</span>` : ""}
    `;
  }

  const detailTitle = document.getElementById("detailTitle");
  const detailPrice = document.getElementById("detailPrice");
  if (detailTitle) detailTitle.textContent = product.nama;
  if (detailPrice) detailPrice.textContent = formatRupiah(product.harga);

  if (oldPrice) {
    if (product.harga_diskon && product.harga_diskon > product.harga) {
      oldPrice.textContent = formatRupiah(product.harga_diskon);
      oldPrice.hidden = false;
    } else {
      oldPrice.textContent = "";
      oldPrice.hidden = true;
    }
  }

  const detailCategory = document.getElementById("detailCategory");
  const detailStock = document.getElementById("detailStock");
  const detailMinOrder = document.getElementById("detailMinOrder");
  const detailTax = document.getElementById("detailTax");
  const detailDesc = document.getElementById("detailDesc");

  if (detailCategory) detailCategory.textContent = product.kategori;
  if (detailStock) detailStock.textContent = `${product.stok} ${product.satuan}`;
  if (detailMinOrder) {
    detailMinOrder.textContent = `${product.min_order} ${product.satuan}`;
  }
  if (detailTax) detailTax.textContent = `${product.kondisi} • ${product.pajak}`;
  if (detailDesc) detailDesc.textContent = product.deskripsi;

  if (qtyInput) {
    qtyInput.min = String(product.min_order);
    qtyInput.value = String(product.min_order);
  }

  const waLink = getAnchor("detailWaLink");
  if (waLink) {
    waLink.href = buildWaLink(
      `Halo Admin CV. Mentari Sinar Terang, saya ingin menanyakan detail produk: ${product.nama} (${formatRupiah(product.harga)}/${product.satuan}).`
    );
  }

  openModal("detailModal");
}

function updateNegoWaLink(): void {
  if (!selectedProduct) return;
  const price = Number(getInput("negoPriceInput")?.value) || 0;
  const qty = Number(getInput("negoQtyInput")?.value) || selectedProduct.min_order;
  const note = getValueElement("negoNoteInput")?.value.trim() || "-";
  const waBtn = getAnchor("negoWaSend");
  if (!waBtn) return;

  const text = [
    `Halo Admin CV. Mentari Sinar Terang, saya ingin mengajukan negosiasi:`,
    `Produk: ${selectedProduct.nama}`,
    `Harga Katalog: ${formatRupiah(selectedProduct.harga)}/${selectedProduct.satuan}`,
    `Tawaran Nego: ${price > 0 ? formatRupiah(price) : "-"}/${selectedProduct.satuan}`,
    `Jumlah: ${qty} ${selectedProduct.satuan}`,
    `Catatan: ${note}`,
  ].join("\n");

  waBtn.href = buildWaLink(text);
}

function openNegoModal(product: Product): void {
  if (!isLoggedIn()) {
    window.location.href = "login.html";
    return;
  }

  selectedProduct = product;
  const info = document.getElementById("negoProductInfo");
  if (info) {
    info.textContent = `${product.nama} — Harga katalog ${formatRupiah(product.harga)}/${product.satuan} (Min. ${product.min_order} ${product.satuan})`;
  }

  const priceInput = getInput("negoPriceInput");
  const qtyInput = getInput("negoQtyInput");
  const noteInput = getValueElement("negoNoteInput");

  if (priceInput) {
    priceInput.value = String(Math.max(1000, Math.round(product.harga * 0.95)));
  }
  if (qtyInput) {
    qtyInput.min = String(product.min_order);
    qtyInput.value = String(product.min_order);
  }
  if (noteInput) {
    noteInput.value = "";
  }
  updateNegoWaLink();

  closeModal("detailModal");
  openModal("negoModal");
}

function setActiveCategory(categoryName: string): void {
  activeCategory = categoryName;
  document.querySelectorAll<HTMLElement>(".category-tile").forEach((tile) => {
    const active = tile.dataset.category === categoryName;
    tile.classList.toggle("is-active", active);
    tile.setAttribute("aria-selected", active ? "true" : "false");
  });
  renderProducts();
}

// === EVENT LISTENERS ===
function bindEvents(): void {
  // Pencarian
  const searchForm = document.getElementById("searchForm");
  const searchInput = getInput("searchInput");

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value;
      renderProducts();
    });
  }

  if (searchForm) {
    searchForm.addEventListener("submit", (e: SubmitEvent) => {
      e.preventDefault();
      searchQuery = searchInput ? searchInput.value : "";
      renderProducts();
      document.getElementById("katalog")?.scrollIntoView({ behavior: "smooth" });
    });
  }

  // Filter kategori
  document
    .getElementById("categoryGrid")
    ?.addEventListener("click", (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      const tile = e.target.closest<HTMLElement>(".category-tile");
      if (!tile) return;
      setActiveCategory(tile.dataset.category || "Semua");
    });

  // Tombol hero "Ajukan Custom"
  document.getElementById("btnAjukanCustom")?.addEventListener("click", () => {
    setActiveCategory("Kebutuhan Custom");
    document.getElementById("katalog")?.scrollIntoView({ behavior: "smooth" });
  });

  // Sorting
  document.getElementById("sortSelect")?.addEventListener("change", (e: Event) => {
    if (!(e.target instanceof HTMLSelectElement)) return;
    if (isSortOption(e.target.value)) {
      sortBy = e.target.value;
    }
    renderProducts();
  });

  // Reset filter
  document.getElementById("btnResetFilter")?.addEventListener("click", () => {
    searchQuery = "";
    if (searchInput) searchInput.value = "";
    setActiveCategory("Semua");
  });

  // Delegasi klik & keyboard di grid produk
  const productGrid = document.getElementById("productGrid");
  productGrid?.addEventListener("click", (e: MouseEvent) => {
    if (!(e.target instanceof Element)) return;
    const actionEl = e.target.closest<HTMLElement>("[data-action]");
    if (!actionEl) return;
    const card = actionEl.closest<HTMLElement>("[data-product-id]");
    if (!card) return;
    const product = allProducts.find((p) => p.id === card.dataset.productId);
    if (!product) return;

    const action = actionEl.dataset.action;
    if (action === "detail") {
      openDetailModal(product);
    } else if (action === "cart") {
      addToCart(product, product.min_order);
    } else if (action === "nego") {
      openNegoModal(product);
    }
  });

  productGrid?.addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    if (!(e.target instanceof Element)) return;
    const trigger = e.target.closest(".product-card-click");
    if (!trigger) return;
    e.preventDefault();
    const card = trigger.closest<HTMLElement>("[data-product-id]");
    const product = card
      ? allProducts.find((p) => p.id === card.dataset.productId)
      : undefined;
    if (product) openDetailModal(product);
  });

  // Aksi di modal detail
  document.getElementById("detailQtyMinus")?.addEventListener("click", () => {
    const input = getInput("detailQtyInput");
    if (!input || !selectedProduct) return;
    const next = Math.max(
      selectedProduct.min_order,
      (Number(input.value) || selectedProduct.min_order) - 1
    );
    input.value = String(next);
  });

  document.getElementById("detailQtyPlus")?.addEventListener("click", () => {
    const input = getInput("detailQtyInput");
    if (!input || !selectedProduct) return;
    const maxVal = selectedProduct.stok > 0 ? selectedProduct.stok : 9999;
    const next = Math.min(
      maxVal,
      (Number(input.value) || selectedProduct.min_order) + 1
    );
    input.value = String(next);
  });

  document.getElementById("detailAddCart")?.addEventListener("click", () => {
    if (!selectedProduct) return;
    const qty =
      Number(getInput("detailQtyInput")?.value) || selectedProduct.min_order;
    addToCart(selectedProduct, qty);
    closeModal("detailModal");
  });

  document.getElementById("detailOpenNego")?.addEventListener("click", () => {
    if (selectedProduct) openNegoModal(selectedProduct);
  });

  // Modal negosiasi
  ["negoPriceInput", "negoQtyInput", "negoNoteInput"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updateNegoWaLink);
  });

  document
    .getElementById("negoForm")
    ?.addEventListener("submit", (e: SubmitEvent) => {
      e.preventDefault();
      if (!selectedProduct) return;

      const hargaNego = Number(getInput("negoPriceInput")?.value) || 0;
      const qty =
        Number(getInput("negoQtyInput")?.value) || selectedProduct.min_order;
      const catatan = getValueElement("negoNoteInput")?.value.trim() || "";

      if (hargaNego <= 0) {
        showToast("Masukkan nominal harga negosiasi yang valid.");
        return;
      }

      let drafts: unknown[] = [];
      try {
        const parsed: unknown = JSON.parse(
          localStorage.getItem(NEGO_KEY) || "[]"
        );
        if (Array.isArray(parsed)) drafts = parsed;
      } catch {
        drafts = [];
      }

      const newDraft: NegoDraft = {
        product_id: selectedProduct.id,
        nama: selectedProduct.nama,
        harga_katalog: selectedProduct.harga,
        harga_nego: hargaNego,
        qty,
        satuan: selectedProduct.satuan,
        catatan,
        created_at: new Date().toISOString(),
      };

      drafts.unshift(newDraft);
      localStorage.setItem(NEGO_KEY, JSON.stringify(drafts));

      showToast(`Draft negosiasi "${selectedProduct.nama}" tersimpan.`);
      closeModal("negoModal");
    });

  // Tutup modal (tombol silang, klik area luar, dan tombol Escape)
  document
    .querySelectorAll<HTMLElement>("[data-close-modal]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.dataset.closeModal;
        if (targetId) closeModal(targetId);
      });
    });

  document.querySelectorAll<HTMLElement>(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (e: MouseEvent) => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });

  document.addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    document
      .querySelectorAll<HTMLElement>(".modal-backdrop:not([hidden])")
      .forEach((m) => closeModal(m.id));
  });
}

// === INISIALISASI ===
document.addEventListener("DOMContentLoaded", () => {
  bindEvents();
  updateCartBadge();
  loadProducts();
});