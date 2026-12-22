import { getCoreConfig } from "../core/config";

/** Host-configurable cookie / localStorage / event name (default `cad-locale`). */
export function localeStorageKey(): string {
  return getCoreConfig().localeStorageKey;
}

/** CustomEvent name; same string as the storage key so hosts stay in sync. */
export function localeEventName(): string {
  return localeStorageKey();
}

/** Display codes in the header dropdown (Swedish shows `se`, value stays `sv`). */
export const LOCALES = [
  { code: "en", short: "en", label: "English" },
  { code: "sv", short: "se", label: "Svenska" },
  { code: "de", short: "de", label: "Deutsch" },
  { code: "fr", short: "fr", label: "Français" },
  { code: "fi", short: "fi", label: "Suomi" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];

export function isLocale(value: string | null | undefined): value is Locale {
  return LOCALES.some((item) => item.code === value);
}

function sharedCookieDomain(): string {
  if (typeof window === "undefined") return "";
  const domain = getCoreConfig().localeCookieDomain(window.location.hostname);
  return domain ? `; Domain=${domain}` : "";
}

export function readCookieLocale(): Locale | null {
  if (typeof document === "undefined") return null;
  const key = localeStorageKey();
  const prefix = `${key}=`;
  for (const part of document.cookie.split(";")) {
    const item = part.trim();
    if (!item.startsWith(prefix)) continue;
    const value = decodeURIComponent(item.slice(prefix.length));
    return isLocale(value) ? value : null;
  }
  return null;
}

export function writeSharedLocale(next: Locale) {
  if (typeof window === "undefined") return;
  const key = localeStorageKey();
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${key}=${encodeURIComponent(next)}; Path=/; Max-Age=31536000; SameSite=Lax${sharedCookieDomain()}${secure}`;
  try {
    localStorage.setItem(key, next);
  } catch {
    /* storage can be blocked */
  }
  document.documentElement.lang = next;
  window.dispatchEvent(
    new CustomEvent(localeEventName(), { detail: { locale: next } }),
  );
}

export function readLocale(): Locale {
  if (typeof window === "undefined") return "en";
  try {
    const shared = readCookieLocale();
    if (shared) return shared;
    const saved = localStorage.getItem(localeStorageKey());
    if (isLocale(saved)) return saved;
    const browser = navigator.language.slice(0, 2).toLowerCase();
    if (isLocale(browser)) return browser;
  } catch {
    /* storage can be blocked */
  }
  return "en";
}
