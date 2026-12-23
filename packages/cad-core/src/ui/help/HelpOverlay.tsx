import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CircleHelp, X } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { SelectNative } from "../../components/ui/select-native";
import {
  isLocale,
  LOCALES,
  useLocale,
  useMessages,
  writeSharedLocale,
} from "../../i18n";
import { cn } from "../../lib/utils";
import { useCadStore } from "../../store/cadStore";
import {
  filterHelpEntries,
  groupHelpEntries,
  HELP_REF_ENTRIES,
  HELP_REF_GROUP_ORDER,
  HELP_TREE_ACTIONS,
  HELP_TREE_SECTIONS,
  helpEntryDescription,
  helpEntryGroupLabel,
  helpEntryLabel,
  type HelpRefEntry,
  type HelpRefGroupId,
} from "./helpCatalog";

export function HelpOverlay({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const titleId = useId();
  const locale = useLocale();
  const msg = useMessages();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [group, setGroup] = useState<HelpRefGroupId | "all">("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();
  }, [open]);

  const entries = useMemo(
    () => filterHelpEntries(HELP_REF_ENTRIES, { group, query, msg }),
    [group, query, msg],
  );

  if (!open) return null;

  return createPortal(
    <div
      className="help-overlay"
      data-testid="help-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="help-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }}
      >
        <header className="help-dialog-header">
          <div className="help-dialog-title-row">
            <CircleHelp size={18} aria-hidden className="help-dialog-title-icon" />
            <h2 id={titleId} className="help-dialog-title">
              {msg.ui.helpTitle}
            </h2>
          </div>
          <div className="help-dialog-header-actions">
            <label className="help-language">
              <span className="sr-only">{msg.ui.helpLanguage}</span>
              <SelectNative
                aria-label={msg.ui.helpLanguage}
                value={locale}
                onChange={(e) => {
                  if (isLocale(e.target.value)) writeSharedLocale(e.target.value);
                }}
              >
                {LOCALES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.short}
                  </option>
                ))}
              </SelectNative>
            </label>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={msg.ui.helpClose}
              onClick={onClose}
            >
              <X size={16} />
            </Button>
          </div>
        </header>

        <div className="help-dialog-body">
          <section className="help-tree" aria-labelledby={`${titleId}-tree`}>
            <h3 id={`${titleId}-tree`} className="help-section-title">
              {msg.ui.helpTreeHeading}
            </h3>
            <ol className="help-tree-list">
              {HELP_TREE_SECTIONS.map((section, index) => (
                <li key={section.id} className="help-tree-item">
                  <span className="help-tree-index">{index + 1}</span>
                  <div>
                    <strong>{msg.ui[section.titleKey]}</strong>
                    <p>{msg.ui[section.bodyKey]}</p>
                  </div>
                </li>
              ))}
            </ol>
            <h4 className="help-subsection-title">{msg.ui.helpTreeActionsHeading}</h4>
            <ul className="help-tree-actions">
              {HELP_TREE_ACTIONS.map((action) => {
                const Icon = action.icon;
                const Extra = action.extraIcon;
                return (
                  <li key={action.id} className="help-tree-action">
                    <span className="help-icon-well" aria-hidden>
                      <Icon size={16} />
                      {Extra ? <Extra size={16} /> : null}
                    </span>
                    <div>
                      <strong>{msg.ui[action.titleKey]}</strong>
                      <p>{msg.ui[action.bodyKey]}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="help-ref" aria-labelledby={`${titleId}-ref`}>
            <h3 id={`${titleId}-ref`} className="help-section-title">
              {msg.ui.helpRefHeading}
            </h3>
            <div
              className="help-group-filters"
              role="tablist"
              aria-label={msg.ui.helpRefHeading}
            >
              {HELP_REF_GROUP_ORDER.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={group === id}
                  className={cn("help-group-chip", group === id && "is-active")}
                  onClick={() => setGroup(id)}
                >
                  {helpEntryGroupLabel(id, msg)}
                </button>
              ))}
            </div>
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={msg.ui.helpFilterPlaceholder}
              aria-label={msg.ui.helpFilterPlaceholder}
              className="help-filter-input"
            />
            {entries.length === 0 ? (
              <p className="help-empty">{msg.ui.helpNoResults}</p>
            ) : group === "all" ? (
              <ul className="help-ref-list">
                {groupHelpEntries(entries).map((chapter) => (
                  <li
                    key={chapter.group}
                    className="help-ref-chapter-block"
                    data-help-chapter={chapter.group}
                  >
                    <h4 className="help-ref-chapter">
                      {helpEntryGroupLabel(chapter.group, msg)}
                    </h4>
                    <ul className="help-ref-chapter-list">
                      {chapter.entries.map((entry) => (
                        <HelpRefRow
                          key={entry.id}
                          entry={entry}
                          shortcutLabel={msg.ui.helpShortcut}
                          name={helpEntryLabel(entry, msg)}
                          description={helpEntryDescription(entry, msg)}
                        />
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="help-ref-list">
                {entries.map((entry) => (
                  <HelpRefRow
                    key={entry.id}
                    entry={entry}
                    shortcutLabel={msg.ui.helpShortcut}
                    name={helpEntryLabel(entry, msg)}
                    description={helpEntryDescription(entry, msg)}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function HelpRefRow({
  entry,
  shortcutLabel,
  name,
  description,
}: {
  entry: HelpRefEntry;
  shortcutLabel: string;
  name: string;
  description: string;
}) {
  const Icon = entry.icon;
  return (
    <li
      className="help-ref-item"
      data-help-id={entry.id}
      data-help-group={entry.group}
    >
      <span className="help-icon-well" aria-hidden>
        <Icon size={14} />
      </span>
      <div className="help-ref-copy">
        <div className="help-ref-name-row">
          <strong>{name}</strong>
          {entry.shortcut ? (
            <kbd className="help-shortcut">
              <span className="sr-only">{shortcutLabel}: </span>
              {entry.shortcut}
            </kbd>
          ) : null}
        </div>
        <p>{description}</p>
      </div>
    </li>
  );
}

/** Single Help overlay bound to the cad store (header and toolbar share it). */
export function HelpOverlayHost() {
  const open = useCadStore((s) => s.helpOpen);
  const setHelpOpen = useCadStore((s) => s.setHelpOpen);
  return <HelpOverlay open={open} onClose={() => setHelpOpen(false)} />;
}
