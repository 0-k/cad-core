import { CircleHelp } from "lucide-react";
import { Button } from "../../components/ui/button";
import { useMessages } from "../../i18n";
import { useCadStore } from "../../store/cadStore";
import { getCoreConfig } from "../config";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ToolDisplaySwitcher } from "./ToolDisplaySwitcher";
import "./shell.css";

/** Generic app chrome when no product Header is registered. No logo. */
export function NeutralHeader() {
  const title = getCoreConfig().appTitle;
  const msg = useMessages();
  const setHelpOpen = useCadStore((s) => s.setHelpOpen);
  return (
    <header className="core-header" role="banner">
      <span className="core-header__title">{title}</span>
      <div className="core-header__actions">
        <LanguageSwitcher />
        <ToolDisplaySwitcher />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="core-header__help"
          aria-label={msg.ui.help}
          title={msg.ui.help}
          onClick={() => setHelpOpen(true)}
        >
          <CircleHelp size={16} />
        </Button>
      </div>
    </header>
  );
}
