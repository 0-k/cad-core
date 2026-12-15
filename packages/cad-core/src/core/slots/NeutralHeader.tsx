import { getCoreConfig } from "../config";
import "./shell.css";

/** Generic app chrome when no product Header is registered. No logo. */
export function NeutralHeader() {
  const title = getCoreConfig().appTitle;
  return (
    <header className="core-header" role="banner">
      <span className="core-header__title">{title}</span>
    </header>
  );
}
