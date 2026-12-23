import type { User } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";

type FormControl =
  | HTMLInputElement
  | HTMLSelectElement
  | HTMLTextAreaElement
  | HTMLButtonElement;

let currentUser: User | null = null;

function applyAuthUI(user: User | null): void {
  currentUser = user;
  const isLoggedIn = Boolean(currentUser);

  document.body.classList.toggle("is-logged-in", isLoggedIn);

  // Kunci atau buka semua kolom & tombol di dalam form bertanda data-auth-form
  document.querySelectorAll("[data-auth-form]").forEach((form) => {
    form
      .querySelectorAll<FormControl>("input, select, textarea, button")
      .forEach((el) => {
        el.disabled = !isLoggedIn;
      });
  });

  // Isi nama/email pengguna kalau elemennya ada
  const userNameEl = document.getElementById("navUserName");
  if (userNameEl && currentUser) {
    const meta = currentUser.user_metadata ?? {};
    userNameEl.textContent =
      meta.full_name ||
      meta.name ||
      meta.user_name ||
      currentUser.email ||
      "Pengguna";
  }
}

// Blokir klik tombol bertanda data-require-auth jika belum login
document.addEventListener(
  "click",
  (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    const target = event.target.closest("[data-require-auth]");
    if (!target) return;
    if (!currentUser) {
      event.preventDefault();
      event.stopPropagation();
      window.location.href = "login.html?next=ajukan";
    }
  },
  true
);

// Blokir kirim form bertanda data-auth-form jika belum login
document.addEventListener(
  "submit",
  (event: SubmitEvent) => {
    if (!(event.target instanceof Element)) return;
    const form = event.target.closest("[data-auth-form]");
    if (!form) return;
    if (!currentUser) {
      event.preventDefault();
      event.stopPropagation();
      window.location.href = "login.html?next=ajukan";
    }
  },
  true
);

// Tombol Keluar (hanya keluar di browser/perangkat ini saja)
document.addEventListener("click", async (event: MouseEvent) => {
  if (!(event.target instanceof Element)) return;
  const logoutBtn = event.target.closest("#btnLogout");
  if (!logoutBtn) return;

  await supabase.auth.signOut({ scope: "local" });
  window.location.replace("index.html");
});

async function initAuthGuard(): Promise<void> {
  applyAuthUI(null);

  // Pantau kalau status login/logout berubah
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") {
      applyAuthUI(null);
    } else if (session?.user) {
      applyAuthUI(session.user);
    }
  });

  // Pastikan sesi masih valid ke server Auth Supabase
  const { data, error } = await supabase.auth.getUser();
  applyAuthUI(!error && data.user ? data.user : null);
}

initAuthGuard();