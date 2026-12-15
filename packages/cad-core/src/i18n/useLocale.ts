import { useCallback, useEffect, useState } from "react";
import {
  localeEventName,
  readLocale,
  type Locale,
} from "./locale";
import { getMessages, type CadMessages } from "./messages";

export function useLocale(): Locale {
  const [locale, setLocale] = useState<Locale>(() => readLocale());

  useEffect(() => {
    const sync = () => setLocale(readLocale());
    sync();
    const eventName = localeEventName();
    window.addEventListener(eventName, sync);
    window.addEventListener("focus", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(eventName, sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return locale;
}

export function useMessages(): CadMessages {
  return getMessages(useLocale());
}

export function useUiT() {
  const messages = useMessages();
  return useCallback(
    (key: string, fallback?: string) => messages.ui[key] ?? fallback ?? key,
    [messages],
  );
}
