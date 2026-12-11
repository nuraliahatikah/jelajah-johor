/** Theme (day/night) and language (BM/EN) state management. */

export type Theme = 'day' | 'night';
export type Lang = 'en' | 'bm';

const THEME_KEY = 'jb-theme';
const LANG_KEY = 'jb-lang';

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribe(fn: Listener): void { listeners.add(fn); }
function emit(): void { listeners.forEach(fn => fn()); }

/* ---------- theme ---------- */

export function currentTheme(): Theme {
  return document.body.classList.contains('night') ? 'night' : 'day';
}

export function applyTheme(theme: Theme): void {
  document.body.classList.toggle('night', theme === 'night');
  document.body.classList.toggle('light', theme !== 'night');
  const btn = document.getElementById('themeBtn');
  if (btn) btn.textContent = theme === 'night' ? '☀️' : '🌙';
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* private mode */ }
}

export function initTheme(): Theme {
  let theme: Theme = 'day';
  try { theme = localStorage.getItem(THEME_KEY) === 'night' ? 'night' : 'day'; } catch { /* fresh */ }
  applyTheme(theme);
  return theme;
}

export function toggleTheme(): Theme {
  const next: Theme = currentTheme() === 'night' ? 'day' : 'night';
  applyTheme(next);
  emit();
  return next;
}

/* ---------- language ---------- */

const BM: Record<string, string> = {
  rolePublic: 'Awam', roleGov: 'Kerajaan', roleBiz: 'Perniagaan',
  navLogin: 'Log Masuk', navLogout: 'Log Keluar',
  loginTitle: 'Log Masuk',
  loginSub: 'Akses Kerajaan &amp; Pemilik Perniagaan. Pengguna awam tidak perlu akaun.',
  fEmail: 'Emel', fPass: 'Kata Laluan', btnLogin: 'Log Masuk',
  noAcc: 'Pemilik perniagaan baharu?', regHere: 'Daftarkan perniagaan anda',
  regTitle: 'Daftarkan Perniagaan Anda',
  regSub: 'Percuma. Kami menjana senarai anda secara automatik — majlis daerah meluluskan sebelum anda aktif.',
  fBName: 'Nama perniagaan', fCat: 'Kategori', fLoc: 'Lokasi (Laluan ETS)',
  fDesc: 'Huraikan aktiviti anda', fPrice: 'Harga (RM)', fOwner: 'Nama pemilik',
  fWa: 'No. WhatsApp', btnRegister: 'Hantar untuk Kelulusan',
  haveAcc: 'Sudah berdaftar?', loginHere: 'Log Masuk',
  phBName: 'cth. Warung Kak Pah', phDesc: 'cth. Lakam signature Kluang sejak 1998',
  errFill: 'Sila isi semua ruangan.',
  errCred: 'Emel atau kata laluan salah.',
  okReg: '✅ Pendaftaran dihantar! Senarai anda kini dalam barisan pengesahan majlis daerah dan akan aktif selepas diluluskan.',
  heroTitle: 'Johor tidak berakhir<br>di hadapan bandar <span class="grad">ini.</span>',
  heroSub: 'Dari Johor Bahru hingga Gemas — <b style="color:var(--gold)">Jelajah Seluruh Johor</b>. Pereka perjalanan AI pertama dibina berdasarkan <b style="color:var(--gold)">masa lapang</b> — menukar jam kosong antara rides ETS, lawatan hospital dan mesyuarat kepada perbelanjaan sebenar di pengendali kecil yang disahkan di sepanjang laluan.',
};

let lang: Lang = 'en';

export function currentLang(): Lang { return lang; }

export function applyLang(next: Lang): void {
  lang = next;
  const btn = document.getElementById('langBtn');
  if (btn) btn.textContent = lang === 'bm' ? '🇲🇾 BM' : '🌐 EN';
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (lang === 'bm' && key && BM[key]) el.innerHTML = BM[key]!;
  });
  if (lang === 'bm') {
    const h1 = document.querySelector('h1');
    const sub = document.querySelector('.sub');
    if (h1) h1.innerHTML = BM.heroTitle!;
    if (sub) sub.innerHTML = BM.heroSub!;
  }
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* fresh */ }
}

export function initLang(): Lang {
  let saved: Lang = 'en';
  try { saved = localStorage.getItem(LANG_KEY) === 'bm' ? 'bm' : 'en'; } catch { /* fresh */ }
  if (saved === 'bm') applyLang('bm');
  return saved;
}

export function toggleLang(): Lang {
  const next: Lang = lang === 'en' ? 'bm' : 'en';
  if (next === 'en') {
    // English strings are the in-document originals — simplest correct path is reload
    location.reload();
    return next;
  }
  applyLang(next);
  emit();
  return next;
}

/** Translate a key at runtime (falls back to English text). */
export function t(key: string, fallback: string): string {
  return lang === 'bm' && BM[key] ? BM[key]! : fallback;
}
