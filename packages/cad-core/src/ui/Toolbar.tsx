import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Command,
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
  isToolButtonDisplay,
  useToolButtonDisplay,
  type ToolButtonDisplay,
} from "./toolButtonDisplay";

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
  const [toolDisplay, setToolDisplay] = useToolButtonDisplay();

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

  /** Click-opened group. Never set from hover. */
  const [openGroup, setOpenGroup] = useState<ToolGroupId | null>(null);
  /** Click-opened subtool flyout. Never set from hover. */
  const [flyoutTool, setFlyoutTool] = useState<ToolId | null>(null);

  const closeMenus = () => {
    setOpenGroup(null);
    setFlyoutTool(null);
  };

  const toggleGroup = (id: ToolGroupId) => {
    setFlyoutTool(null);
    setOpenGroup((cur) => (cur === id ? null : id));
  };

  const toggleFlyout = (id: ToolId) => {
    setFlyoutTool((cur) => (cur === id ? null : id));
  };

  useEffect(() => {
    const menuOpen = openGroup != null || flyoutTool != null;
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (flyoutTool != null) {
        setFlyoutTool(null);
        return;
      }
      setOpenGroup(null);
    };
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target;
      if (t instanceof Node && toolbarRef.current?.contains(t)) return;
      if (t instanceof Element && t.closest(".tool-flyout")) return;
      setOpenGroup(null);
      setFlyoutTool(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [openGroup, flyoutTool]);

  return (
    <div
      className="toolbar"
      ref={toolbarRef}
      data-tool-display={toolDisplay}
    >
      <div className="tool-group" role="group" aria-label={msg.ui.file}>
        <IconOnly label={msg.ui.save} onClick={onSave} icon={<Save size={16} />} />
        <IconOnly
          label={msg.ui.share}
          onClick={() => void onShare()}
          icon={<Share2 size={16} />}
        />
        <IconOnly
          label={msg.ui.print}
          onClick={onPrint}
          icon={<Printer size={16} />}
        />
      </div>
      <Separator className="mx-1" />
      {TOOL_GROUPS.map((g, gi) => (
        <div key={g.id} className="tool-group-wrap">
          {gi > 0 && <Separator className="mx-1" />}
          <CollapsibleToolGroup
            group={g}
            groupLabel={msg.groups[g.id] ?? g.label}
            activeTool={activeTool}
            activeSubTool={activeSubTool}
            flyoutTool={flyoutTool}
            display={toolDisplay}
            open={openGroup === g.id}
            inactive={
              (g.id === "solid" && mode === "2d") ||
              (g.id === "draw" && mode === "3d")
            }
            onWake={() => {
              if (g.id === "solid") setMode("3d");
              if (g.id === "draw") beginSketch();
              setFlyoutTool(null);
              setOpenGroup(g.id);
            }}
            onToggle={() => toggleGroup(g.id)}
            onToggleFlyout={toggleFlyout}
            onCloseFlyout={() => setFlyoutTool(null)}
            onActivate={(id) => {
              setTool(id);
            }}
            onPickSubtool={(toolId, subId) => {
              setTool(toolId);
              setSubTool(subId);
              closeMenus();
            }}
          />
        </div>
      ))}

      <Separator className="mx-1" />
      <ToolbarSlot placement="afterTools" />
      <Separator className="mx-1" />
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
        <select
          className="toolbar-display"
          aria-label={msg.ui.toolButtonDisplay}
          value={toolDisplay}
          onChange={(event) => {
            const next = event.target.value;
            if (isToolButtonDisplay(next)) setToolDisplay(next);
          }}
        >
          <option value="icons">{msg.ui.toolButtonDisplayIcons}</option>
          <option value="icons-and-text">
            {msg.ui.toolButtonDisplayIconsAndText}
          </option>
          <option value="text">{msg.ui.toolButtonDisplayText}</option>
        </select>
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
  open,
  inactive,
  onWake,
  onToggle,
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
  open: boolean;
  /** Dimmed — e.g. 3D tools while viewport is 2D. */
  inactive: boolean;
  /** Click while inactive (switch viewport mode + open group). */
  onWake: () => void;
  onToggle: () => void;
  onToggleFlyout: (id: ToolId) => void;
  onCloseFlyout: () => void;
  onActivate: (id: ToolId) => void;
  onPickSubtool: (toolId: ToolId, subId: SubToolId) => void;
}) {
  const tools = toolsInGroup(group.id);
  const hasActive = !inactive && tools.some((t) => t.id === activeTool);
  const expanded = !inactive && open;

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
        hasActive && "tool-group--has-active",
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
        aria-haspopup="true"
        title={
          inactive
            ? group.id === "solid"
              ? "Switch to 3D to use solid tools"
              : "Switch to 2D to sketch"
            : groupLabel
        }
        onClick={() => {
          if (inactive) onWake();
          else onToggle();
        }}
      >
        {display !== "text" ? (
          <span className="tool-btn-glyph">
            {expanded ? (
              <ChevronUp size={14} aria-hidden />
            ) : (
              <ChevronDown size={14} aria-hidden />
            )}
          </span>
        ) : null}
        {display !== "icons" ? (
          <span className="tool-btn-label">{groupLabel}</span>
        ) : null}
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
