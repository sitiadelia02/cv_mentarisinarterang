import type { User } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";

type OAuthProvider = "google" | "github";
type AlertType = "error" | "info";

// === HELPER AMBIL ELEMEN ===
function getButton(id: string): HTMLButtonElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLButtonElement ? el : null;
}

function getInput(id: string): HTMLInputElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el : null;
}

function getForm(id: string): HTMLFormElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLFormElement ? el : null;
}

// === ELEMEN ===
const btnGoogle = getButton("googleSignInBtn");
const btnGithub = getButton("githubSignInBtn");
const emailForm = getForm("emailLoginForm");
const emailInput = getInput("loginEmail");
const passwordInput = getInput("loginPassword");
const togglePasswordBtn = document.getElementById("togglePasswordBtn");
const emailSubmitBtn = getButton("emailSubmitBtn");
const alertBox = document.getElementById("loginAlert");

let hasRedirected = false;

// Pemetaan tujuan aman agar parameter ?next= tidak bisa diarahkan ke situs luar
const SAFE_NEXT_MAP = {
  index: "index.html",
  katalog: "index.html#katalog",
  ajukan: "index.html#katalog",
  troli: "troli.html",
  riwayat: "riwayat.html",
  admin: "admin.html",
} as const;

type SafeNextKey = keyof typeof SAFE_NEXT_MAP;

function isSafeNextKey(key: string): key is SafeNextKey {
  return Object.hasOwn(SAFE_NEXT_MAP, key);
}

// === HELPER ===
function showAlert(message: string, type: AlertType = "error"): void {
  if (!alertBox) return;
  alertBox.textContent = message;
  alertBox.className = `login-alert is-${type}`;
  alertBox.hidden = false;
}

function clearAlert(): void {
  if (!alertBox) return;
  alertBox.textContent = "";
  alertBox.hidden = true;
}

function setLoading(
  isLoading: boolean,
  activeButton: HTMLButtonElement | null = null,
  loadingText = "Memproses..."
): void {
  [btnGoogle, btnGithub, emailSubmitBtn].forEach((btn) => {
    if (!btn) return;
    if (isLoading) {
      btn.dataset.originalHtml = btn.innerHTML;
      btn.disabled = true;
    } else {
      btn.disabled = false;
      if (btn.dataset.originalHtml) {
        btn.innerHTML = btn.dataset.originalHtml;
        delete btn.dataset.originalHtml;
      }
    }
  });

  if (isLoading && activeButton) {
    activeButton.textContent = loadingText;
  }
}

function getNextParam(): string {
  return new URLSearchParams(window.location.search).get("next") || "";
}

function getOAuthCallbackUrl(): string {
  const url = new URL("login.html", window.location.href);
  const next = getNextParam();
  if (isSafeNextKey(next)) {
    url.searchParams.set("next", next);
  }
  return url.href;
}

function redirectByUser(user: User): void {
  if (hasRedirected) return;
  hasRedirected = true;

  const role = user.app_metadata?.role;
  const next = getNextParam();

  // Admin diarahkan ke admin.html, kecuali sengaja ingin membuka katalog/troli/riwayat
  if (role === "admin") {
    const adminTarget =
      next === "troli" || next === "riwayat" || next === "katalog"
        ? SAFE_NEXT_MAP[next]
        : "admin.html";
    window.location.replace(adminTarget);
    return;
  }

  // Pelanggan biasa tidak boleh diarahkan ke admin.html
  const customerTarget =
    isSafeNextKey(next) && next !== "admin"
      ? SAFE_NEXT_MAP[next]
      : "index.html";

  window.location.replace(customerTarget);
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Email atau kata sandi tidak sesuai.";
  }
  if (lower.includes("email not confirmed")) {
    return "Email belum dikonfirmasi. Silakan cek kotak masuk email Anda.";
  }
  return `Gagal masuk: ${message}`;
}

function checkUrlAuthError(): boolean {
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const errDesc =
    searchParams.get("error_description") || hashParams.get("error_description");
  const errCode = searchParams.get("error") || hashParams.get("error");
  const errMessage = errDesc || errCode;

  if (errMessage) {
    showAlert(`Login dibatalkan atau gagal: ${errMessage}`, "error");
    return true;
  }
  return false;
}

// === LOGIN OAUTH (GOOGLE & GITHUB) ===
async function handleOAuthLogin(
  provider: OAuthProvider,
  triggerBtn: HTMLButtonElement,
  label: string
): Promise<void> {
  clearAlert();
  setLoading(true, triggerBtn, `Menghubungkan ke ${label}...`);

  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: getOAuthCallbackUrl(),
    },
  });

  if (error) {
    setLoading(false);
    showAlert(`Gagal memulai login ${label}: ${error.message}`);
  }
}

// === LOGIN EMAIL & KATA SANDI ===
async function handleEmailLogin(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  if (!emailInput || !passwordInput) return;

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showAlert("Harap isi alamat email dan kata sandi terlebih dahulu.", "info");
    return;
  }

  clearAlert();
  setLoading(true, emailSubmitBtn, "Memeriksa akun...");

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    setLoading(false);
    showAlert(translateAuthError(error.message));
    return;
  }

  if (data.user) {
    redirectByUser(data.user);
  } else {
    setLoading(false);
    showAlert("Sesi login belum terbentuk. Silakan coba lagi.");
  }
}

// === CEK SESI & CALLBACK OAUTH ===
async function initAuthWatcher(): Promise<void> {
  const hasUrlError = checkUrlAuthError();

  // Dengarkan saat callback OAuth selesai menukar token
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" && session) {
      window.setTimeout(async () => {
        const { data: userData, error } = await supabase.auth.getUser();
        if (!error && userData.user) {
          redirectByUser(userData.user);
        }
      }, 0);
    }
  });

  if (hasUrlError) return;

  // Validasi ke server Auth Supabase jika sesi sebelumnya sudah tersimpan
  const { data: userData, error } = await supabase.auth.getUser();
  if (!error && userData.user) {
    redirectByUser(userData.user);
  }
}

// === EVENT LISTENERS ===
if (btnGoogle) {
  btnGoogle.addEventListener("click", () => {
    handleOAuthLogin("google", btnGoogle, "Google");
  });
}

if (btnGithub) {
  btnGithub.addEventListener("click", () => {
    handleOAuthLogin("github", btnGithub, "GitHub");
  });
}

if (emailForm) {
  emailForm.addEventListener("submit", handleEmailLogin);
}

if (togglePasswordBtn && passwordInput) {
  togglePasswordBtn.addEventListener("click", () => {
    const show = passwordInput.type === "password";
    passwordInput.type = show ? "text" : "password";
    togglePasswordBtn.setAttribute("aria-pressed", show ? "true" : "false");
    togglePasswordBtn.setAttribute(
      "aria-label",
      show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
    );
  });
}

initAuthWatcher();
