import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "../../lib/utils";
import { ScrollArea } from "./scroll-area";
import { Separator } from "./separator";

export function Panel({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <aside
      className={cn(
        "panel flex min-h-0 flex-col overflow-hidden bg-[var(--panel)] text-[var(--ink)] text-[13px]",
        className,
      )}
    >
      {children}
    </aside>
  );
}

export function PanelHeader({
  title,
  actions,
  tabs,
  className,
  /** When set, title becomes a collapse toggle for the panel body. */
  collapsed,
  onToggleCollapsed,
}: {
  title: string;
  actions?: ReactNode;
  /** Optional second header row (e.g. Layers / Parameters / Actions). */
  tabs?: ReactNode;
  className?: string;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}) {
  const collapsible = typeof onToggleCollapsed === "function";
  return (
    <div
      className={cn(
        "panel-header flex shrink-0 flex-col border-b border-[var(--line)] px-3 py-2.5 font-semibold",
        className,
      )}
    >
      <div className="panel-header-row flex items-center justify-between gap-1">
        {collapsible ? (
          <button
            type="button"
            className="panel-header-collapse inline-flex min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent p-0 font-semibold text-inherit"
            aria-expanded={!collapsed}
            title={collapsed ? `Expand ${title}` : `Collapse ${title}`}
            onClick={onToggleCollapsed}
          >
            {collapsed ? (
              <ChevronRight size={14} aria-hidden className="shrink-0 opacity-70" />
            ) : (
              <ChevronDown size={14} aria-hidden className="shrink-0 opacity-70" />
            )}
            <span className="truncate">{title}</span>
          </button>
        ) : (
          <span>{title}</span>
        )}
        {actions ? (
          <div className="panel-header-actions flex items-center gap-0.5">
            {actions}
          </div>
        ) : null}
      </div>
      {tabs}
    </div>
  );
}

export function PanelBody({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <ScrollArea className={cn("min-h-0 flex-1", className)}>
      <div className="pb-3">{children}</div>
    </ScrollArea>
  );
}

export function PanelField({
  label,
  htmlFor,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("inspector-field px-2", className)}>
      <label
        htmlFor={htmlFor}
        className="inspector-field-label"
        title={label}
      >
        {label}
      </label>
      <div className="inspector-field-control">{children}</div>
    </div>
  );
}

/** Collapsible inspector section (closed by default). */
export function PanelCollapse({
  title,
  defaultOpen = false,
  children,
  className,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={cn("panel-collapse", className)}>
      <button
        type="button"
        className="panel-collapse-toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? (
          <ChevronDown size={12} aria-hidden />
        ) : (
          <ChevronRight size={12} aria-hidden />
        )}
        <span className="panel-collapse-label">{title}</span>
      </button>
      {open ? <div className="panel-collapse-body">{children}</div> : null}
    </div>
  );
}

export function PanelDivider({ className }: { className?: string }) {
  return (
    <Separator
      orientation="horizontal"
      className={cn("my-1 bg-[var(--line)]", className)}
    />
  );
}
