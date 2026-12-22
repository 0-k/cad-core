import {
  LOCALES,
  isLocale,
  useLocale,
  useMessages,
  writeSharedLocale,
} from "../../i18n";

export function LanguageSwitcher({ className }: { className?: string }) {
  const locale = useLocale();
  const msg = useMessages();
  return (
    <select
      className={className ?? "core-header__locale"}
      aria-label={msg.ui.language}
      value={locale}
      onChange={(event) => {
        const next = event.target.value;
        if (isLocale(next)) writeSharedLocale(next);
      }}
    >
      {LOCALES.map((item) => (
        <option key={item.code} value={item.code}>
          {item.label}
        </option>
      ))}
    </select>
  );
}
