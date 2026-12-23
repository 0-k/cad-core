import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  CircleHelp,
  Command,
  Pin,
  Printer,
  Redo2,
  Save,
  Share2,
  Undo2,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Separator } from "../components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "../components/ui/tooltip";
import { useMessages } from "../i18n";
import { cn } from "../lib/utils";
import { downloadJson } from "../io/json";
import { downloadPdf, printDocumentPdf } from "../io/pdf";
import { shareOrDownloadSvg } from "../io/shareDrawing";
import { useCadStore } from "../store/cadStore";
import {
  TOOL_CATALOG,
  TOOL_GROUPS,
  type SubToolId,
  type ToolDef,
  type ToolGroupId,
} from "../tools/catalog";
import type { ToolId } from "../domain/types";
import { ToolbarSlot, runEnter3d } from "../core";
import {
  useToolButtonDisplay,
  type ToolButtonDisplay,
} from "./toolButtonDisplay";

const PINNED_GROUPS_KEY = "cad.pinnedToolGroups";

function loadPinnedGroups(): Set<ToolGroupId> {
  try {
    const raw = localStorage.getItem(PINNED_GROUPS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return new Set();
    const known = new Set(TOOL_GROUPS.map((g) => g.id));
    return new Set(
      arr.filter(
        (id): id is ToolGroupId =>
          typeof id === "string" && known.has(id as ToolGroupId),
      ),
    );
  } catch {
    return new Set();
  }
}

function savePinnedGroups(ids: Set<ToolGroupId>) {
  try {
    localStorage.setItem(PINNED_GROUPS_KEY, JSON.stringify([...ids]));
  } catch {
    /* ignore quota / private mode */
  }
}

export function Toolbar() {
  const activeTool = useCadStore((s) => s.activeTool);
  const activeSubTool = useCadStore((s) => s.activeSubTool);
  const setTool = useCadStore((s) => s.setTool);
  const setSubTool = useCadStore((s) => s.setSubTool);
  const undo = useCadStore((s) => s.undo);
  const redo = useCadStore((s) => s.redo);
  const setPaletteOpen = useCadStore((s) => s.setPaletteOpen);
  const doc = useCadStore((s) => s.doc);
  const mode = useCadStore((s) => s.mode);
  const setMode = useCadStore((s) => s.setMode);
  const beginSketch = useCadStore((s) => s.beginSketch);
  const simulation = useCadStore((s) => s.simulation);
  const msg = useMessages();
  const setHelpOpen = useCadStore((s) => s.setHelpOpen);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [toolDisplay] = useToolButtonDisplay();

  const onSave = () => downloadJson(doc);
  const onShare = async () => {
    await shareOrDownloadSvg(doc);
  };
  const onPrint = () => {
    void printDocumentPdf(doc).catch(() => {
      void downloadPdf(doc).catch(() => {
        /* ignore */
      });
    });
  };

  /** Click-pinned groups stay expanded (persisted). Never set from hover. */
  const [pinnedGroups, setPinnedGroups] = useState<Set<ToolGroupId>>(
    loadPinnedGroups,
  );
  /** Click-opened subtool flyout. Never set from hover. */
  const [flyoutTool, setFlyoutTool] = useState<ToolId | null>(null);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);

  const closeFlyout = () => setFlyoutTool(null);
  const closeFileMenu = () => setFileMenuOpen(false);

  const togglePinGroup = (id: ToolGroupId) => {
    setFlyoutTool(null);
    setFileMenuOpen(false);
    setPinnedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      savePinnedGroups(next);
      return next;
    });
  };

  const toggleFlyout = (id: ToolId) => {
    setFileMenuOpen(false);
    setFlyoutTool((cur) => (cur === id ? null : id));
  };

  useEffect(() => {
    const menuOpen = flyoutTool != null || fileMenuOpen;
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setFlyoutTool(null);
      setFileMenuOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target;
      if (t instanceof Node && toolbarRef.current?.contains(t)) return;
      if (t instanceof Element && t.closest(".tool-flyout")) return;
      setFlyoutTool(null);
      setFileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [flyoutTool, fileMenuOpen]);

  return (
    <div
      className="toolbar"
      ref={toolbarRef}
      data-tool-display={toolDisplay}
    >
      <div className="tool-group tool-group--file" role="group" aria-label={msg.ui.file}>
        <FileMenu
          open={fileMenuOpen}
          labels={{
            file: msg.ui.file,
            save: msg.ui.save,
            share: msg.ui.share,
            print: msg.ui.print,
          }}
          onToggle={() => {
            setFlyoutTool(null);
            setFileMenuOpen((cur) => !cur);
          }}
          onSave={() => {
            onSave();
            closeFileMenu();
          }}
          onShare={() => {
            void onShare();
            closeFileMenu();
          }}
          onPrint={() => {
            onPrint();
            closeFileMenu();
          }}
        />
      </div>
      <Separator className="toolbar-sep" />
      {TOOL_GROUPS.map((g, gi) => (
        <div key={g.id} className="tool-group-wrap">
          {gi > 0 && <Separator className="toolbar-sep" />}
          <CollapsibleToolGroup
            group={g}
            groupLabel={msg.groups[g.id] ?? g.label}
            activeTool={activeTool}
            activeSubTool={activeSubTool}
            flyoutTool={flyoutTool}
            display={toolDisplay}
            pinned={pinnedGroups.has(g.id)}
            inactive={
              (g.id === "solid" && mode === "2d") ||
              (g.id === "draw" && mode === "3d")
            }
            onWake={() => {
              if (g.id === "solid") setMode("3d");
              if (g.id === "draw") beginSketch();
              if (!pinnedGroups.has(g.id)) togglePinGroup(g.id);
            }}
            onTogglePin={() => togglePinGroup(g.id)}
            onToggleFlyout={toggleFlyout}
            onCloseFlyout={closeFlyout}
            onActivate={(id) => {
              setTool(id);
            }}
            onPickSubtool={(toolId, subId) => {
              setTool(toolId);
              setSubTool(subId);
              closeFlyout();
            }}
          />
        </div>
      ))}

      <Separator className="toolbar-sep" />
      <ToolbarSlot placement="afterTools" />
      <Separator className="toolbar-sep" />
      <div className="tool-group">
        <IconOnly label={msg.ui.undo} onClick={undo} icon={<Undo2 size={16} />} />
        <IconOnly label={msg.ui.redo} onClick={redo} icon={<Redo2 size={16} />} />
        <IconOnly
          label={msg.ui.commandPalette}
          onClick={() => setPaletteOpen(true)}
          icon={<Command size={16} />}
        />
        <IconOnly
          label={msg.ui.help}
          onClick={() => setHelpOpen(true)}
          icon={<CircleHelp size={16} />}
        />
        <ToolbarSlot placement="actions" />
      </div>

      <div className="toolbar-end">
        <div className="mode-switch" role="group" aria-label={msg.ui.viewportMode}>
        <button
          type="button"
          className={mode === "2d" ? "active" : ""}
          aria-pressed={mode === "2d"}
          onClick={() => beginSketch()}
        >
          2D
        </button>
        <button
          type="button"
          className={mode === "3d" && !simulation.open ? "active" : ""}
          aria-pressed={mode === "3d" && !simulation.open}
          onClick={() => {
            runEnter3d();
            setMode("3d");
          }}
          title={msg.ui.viewport3d}
        >
          3D
        </button>
          <ToolbarSlot placement="modeSwitch" />
        </div>
      </div>
    </div>
  );
}

function CollapsibleToolGroup({
  group,
  groupLabel,
  activeTool,
  activeSubTool,
  flyoutTool,
  display,
  pinned,
  inactive,
  onWake,
  onTogglePin,
  onToggleFlyout,
  onCloseFlyout,
  onActivate,
  onPickSubtool,
}: {
  group: { id: ToolGroupId; label: string };
  groupLabel: string;
  activeTool: ToolId;
  activeSubTool: string | null;
  flyoutTool: ToolId | null;
  display: ToolButtonDisplay;
  pinned: boolean;
  /** Dimmed — e.g. 3D tools while viewport is 2D. */
  inactive: boolean;
  /** Click while inactive (switch viewport mode + pin group). */
  onWake: () => void;
  onTogglePin: () => void;
  onToggleFlyout: (id: ToolId) => void;
  onCloseFlyout: () => void;
  onActivate: (id: ToolId) => void;
  onPickSubtool: (toolId: ToolId, subId: SubToolId) => void;
}) {
  const tools = toolsInGroup(group.id);
  const expanded = !inactive && pinned;

  const toolButtons = tools.map((t) => (
    <ToolButton
      key={t.id}
      def={t}
      active={activeTool === t.id}
      activeSubTool={activeSubTool}
      flyoutOpen={flyoutTool === t.id}
      display={display}
      onToggleFlyout={() => onToggleFlyout(t.id)}
      onCloseFlyout={onCloseFlyout}
      onActivate={() => onActivate(t.id)}
      onPickSubtool={(subId) => onPickSubtool(t.id, subId)}
    />
  ));

  return (
    <div
      className={cn(
        "tool-group",
        !expanded && "tool-group--collapsed",
        inactive && "tool-group--inactive",
        pinned && "tool-group--pinned",
      )}
      role="group"
      aria-label={groupLabel}
      aria-disabled={inactive || undefined}
    >
      <button
        type="button"
        className="tool-group-collapse-trigger"
        aria-label={groupLabel}
        aria-expanded={expanded}
        aria-pressed={pinned}
        aria-haspopup="true"
        title={
          inactive
            ? group.id === "solid"
              ? "Switch to 3D to use solid tools"
              : "Switch to 2D to sketch"
            : pinned
              ? "Unpin — allow group to collapse"
              : "Pin — keep group expanded"
        }
        onClick={() => {
          if (inactive) onWake();
          else onTogglePin();
        }}
      >
        <span className="tool-group-label">{groupLabel}</span>
        {pinned ? (
          <Pin size={11} aria-hidden className="tool-group-pin-icon" />
        ) : (
          <ChevronDown size={12} aria-hidden />
        )}
      </button>
      {expanded ? toolButtons : null}
    </div>
  );
}

function ToolFace({
  icon,
  label,
  caret,
  display,
}: {
  icon: ReactNode;
  label: string;
  caret?: boolean;
  display: ToolButtonDisplay;
}) {
  const showIcon = display !== "text";
  const showLabel = display !== "icons";
  return (
    <>
      {showIcon ? (
        <span className="tool-btn-glyph">
          {icon}
          {caret ? <span className="tool-sub-caret" aria-hidden /> : null}
        </span>
      ) : null}
      {showLabel ? (
        <span className="tool-btn-label">
          {label}
          {!showIcon && caret ? (
            <span className="tool-sub-caret tool-sub-caret--inline" aria-hidden />
          ) : null}
        </span>
      ) : null}
    </>
  );
}

function ToolButton({
  def,
  active,
  activeSubTool,
  flyoutOpen,
  display,
  onToggleFlyout,
  onCloseFlyout,
  onActivate,
  onPickSubtool,
}: {
  def: ToolDef;
  active: boolean;
  activeSubTool: string | null;
  flyoutOpen: boolean;
  display: ToolButtonDisplay;
  onToggleFlyout: () => void;
  onCloseFlyout: () => void;
  onActivate: () => void;
  onPickSubtool: (id: SubToolId) => void;
}) {
  const msg = useMessages();
  const toolMsg = msg.tools[def.id];
  const label = toolMsg?.label ?? def.label;
  const tooltip = toolMsg?.tooltip ?? def.tooltip;
  const hasSub = !!def.subtools && def.subtools.length > 0;
  const activeSub = hasSub
    ? def.subtools!.find((s) => s.id === activeSubTool) ??
      def.subtools!.find((s) => s.id === def.defaultSubtool) ??
      def.subtools![0]
    : null;
  const activeSubLabel = activeSub
    ? (msg.subtools[activeSub.id]?.label ?? activeSub.label)
    : null;
  const Icon = active && activeSub ? activeSub.icon : def.icon;
  const anchorRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  const placeFlyout = () => {
    const el = anchorRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ top: r.bottom + 4, left: r.left + r.width / 2 });
  };

  useLayoutEffect(() => {
    if (!flyoutOpen) return;
    placeFlyout();
    const onWin = () => placeFlyout();
    window.addEventListener("resize", onWin);
    window.addEventListener("scroll", onWin, true);
    return () => {
      window.removeEventListener("resize", onWin);
      window.removeEventListener("scroll", onWin, true);
    };
  }, [flyoutOpen]);

  const button = (
    <Button
      type="button"
      variant="toolbar"
      size="toolbar"
      className="tool-btn"
      data-active={active}
      data-has-sub={hasSub || undefined}
      aria-label={
        active && activeSubLabel ? `${label}: ${activeSubLabel}` : label
      }
      aria-haspopup={hasSub ? "menu" : undefined}
      aria-expanded={hasSub ? flyoutOpen : undefined}
      onClick={() => {
        onActivate();
        if (hasSub) onToggleFlyout();
        else onCloseFlyout();
      }}
    >
      <ToolFace
        icon={<Icon size={16} />}
        label={label}
        caret={hasSub}
        display={display}
      />
    </Button>
  );

  return (
    <div ref={anchorRef} className="tool-flyout-anchor">
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent>
          <strong>{label}</strong>
          <div className="opacity-80">{tooltip}</div>
        </TooltipContent>
      </Tooltip>

      {hasSub &&
        flyoutOpen &&
        def.subtools &&
        createPortal(
          <div
            className="tool-flyout"
            data-tool-display={display}
            role="menu"
            aria-label={`${label} subtools`}
            style={{ top: pos.top, left: pos.left }}
          >
            <div className="tool-flyout-title">{label}</div>
            <div className="tool-flyout-row">
              {def.subtools.map((s) => {
                const SubIcon = s.icon;
                const subLabel = msg.subtools[s.id]?.label ?? s.label;
                const subTip = msg.subtools[s.id]?.tooltip ?? s.tooltip;
                return (
                  <Tooltip key={s.id}>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="toolbar"
                        size="toolbar"
                        className="tool-btn"
                        role="menuitem"
                        data-active={active && activeSubTool === s.id}
                        aria-label={subLabel}
                        onClick={() => onPickSubtool(s.id)}
                      >
                        <ToolFace
                          icon={<SubIcon size={14} />}
                          label={subLabel}
                          display={display}
                        />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">
                      <strong>{subLabel}</strong>
                      <div className="opacity-80">{subTip}</div>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

/** Keep a fixed menu fully inside the viewport, aligned to its trigger. */
export function clampMenuPosition(
  anchor: { top: number; left: number; bottom: number },
  menu: { width: number; height: number },
  viewport: { width: number; height: number },
  gap = 4,
  pad = 8,
): { top: number; left: number } {
  const left = Math.max(
    pad,
    Math.min(anchor.left, viewport.width - menu.width - pad),
  );
  const below = anchor.bottom + gap;
  const top =
    below + menu.height + pad <= viewport.height
      ? below
      : Math.max(pad, anchor.top - menu.height - gap);
  return { top, left };
}

function FileMenu({
  open,
  labels,
  onToggle,
  onSave,
  onShare,
  onPrint,
}: {
  open: boolean;
  labels: { file: string; save: string; share: string; print: string };
  onToggle: () => void;
  onSave: () => void;
  onShare: () => void;
  onPrint: () => void;
}) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 8 });

  useLayoutEffect(() => {
    if (!open) return;
    const placeMenu = () => {
      const anchor = anchorRef.current?.getBoundingClientRect();
      const menu = menuRef.current?.getBoundingClientRect();
      if (!anchor || !menu) return;
      setPos(
        clampMenuPosition(anchor, menu, {
          width: window.innerWidth,
          height: window.innerHeight,
        }),
      );
    };
    placeMenu();
    const onWin = () => placeMenu();
    window.addEventListener("resize", onWin);
    window.addEventListener("scroll", onWin, true);
    return () => {
      window.removeEventListener("resize", onWin);
      window.removeEventListener("scroll", onWin, true);
    };
  }, [open]);

  const items = [
    { id: "save", label: labels.save, icon: <Save size={14} />, onClick: onSave },
    { id: "share", label: labels.share, icon: <Share2 size={14} />, onClick: onShare },
    { id: "print", label: labels.print, icon: <Printer size={14} />, onClick: onPrint },
  ] as const;

  return (
    <div ref={anchorRef} className="tool-flyout-anchor">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="toolbar"
            size="toolbar"
            className="tool-btn tool-btn--icon tool-btn--file"
            data-has-sub="true"
            aria-label={labels.file}
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={onToggle}
          >
            <Save size={16} />
            <span className="tool-sub-caret" aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{labels.file}</TooltipContent>
      </Tooltip>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="tool-flyout tool-file-menu"
            role="menu"
            aria-label={labels.file}
            style={{ top: pos.top, left: pos.left }}
          >
            <div className="tool-flyout-title">{labels.file}</div>
            <div className="tool-file-list">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  className="tool-file-item"
                  onClick={item.onClick}
                >
                  <span className="tool-file-item-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

function IconOnly({
  label,
  onClick,
  icon,
}: {
  label: string;
  onClick: () => void;
  icon: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="toolbar"
          size="toolbar"
          className="tool-btn tool-btn--icon"
          onClick={onClick}
          aria-label={label}
        >
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function toolsInGroup(group: ToolGroupId) {
  return TOOL_CATALOG.filter((t) => t.group === group);
}
