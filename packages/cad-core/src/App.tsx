import { useEffect, useRef } from "react";
import { PanelLeft, PanelRight } from "lucide-react";
import { TooltipProvider } from "./components/ui/tooltip";
import {
  HeaderSlot,
  RightRailSlot,
  ShellEffectsSlot,
  ShellExtrasSlot,
} from "./core";
import { CadCanvas } from "./viewport/CadCanvas";
import { CommandLine } from "./ui/CommandLine";
import { CommandPalette } from "./ui/CommandPalette";
import { FeaturePanel } from "./ui/FeaturePanel";
import { Inspector } from "./ui/Inspector";
import { LayerPanel } from "./ui/LayerPanel";
import { StatusBar } from "./ui/StatusBar";
import { Toolbar } from "./ui/Toolbar";
import { Viewport3D } from "./viewports/Viewport3D";
import { useMessages } from "./i18n";
import { useCadStore } from "./store/cadStore";
import { cn } from "./lib/utils";

export default function App() {
  const mode = useCadStore((s) => s.mode);
  const ui = useCadStore((s) => s.ui);
  const toggleLeftRail = useCadStore((s) => s.toggleLeftRail);
  const toggleInspector = useCadStore((s) => s.toggleInspector);
  const simulation = useCadStore((s) => s.simulation);
  const msg = useMessages();

  const shellRef = useRef<HTMLDivElement>(null);
  const toolbarHostRef = useRef<HTMLDivElement>(null);

  // Side cards: below live pill; above command line + 3D actions chrome.
  useEffect(() => {
    const host = toolbarHostRef.current;
    const shell = shellRef.current;
    if (!host || !shell) return;
    const TOP_GAP = 8;
    const BOTTOM_GAP = 12;
    const observed = new Set<Element>();
    const ro = new ResizeObserver(() => apply());
    const observe = (el: Element | null) => {
      if (!el || observed.has(el)) return;
      observed.add(el);
      ro.observe(el);
    };
    const apply = () => {
      const h = Math.ceil(host.getBoundingClientRect().height);
      shell.style.setProperty(
        "--chrome-toolbar-inset",
        `${Math.max(46, h + TOP_GAP)}px`,
      );
      let bottom = BOTTOM_GAP;
      if (mode === "3d") {
        const chrome = shell.querySelector(".viewport-3d-chrome");
        observe(chrome);
        const ch = chrome
          ? Math.ceil(chrome.getBoundingClientRect().height)
          : 44;
        bottom = ch + BOTTOM_GAP;
      }
      shell.style.setProperty("--chrome-bottom-inset", `${bottom}px`);
    };
    observe(host);
    apply();
    const viewport = shell.querySelector(".viewport");
    const mo = new MutationObserver(() => apply());
    if (viewport) {
      mo.observe(viewport, { childList: true, subtree: true });
    }
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [mode]);

  return (
    <TooltipProvider>
      <div className="app-shell" ref={shellRef}>
        <ShellEffectsSlot />
        <HeaderSlot />
        <div
          className={cn(
            "workspace",
            !ui.leftRailOpen && "workspace-no-left",
            !ui.inspectorOpen && !simulation.open && "workspace-no-right",
          )}
        >
          {/* Full-bleed canvas behind floating side cards + pill toolbar. */}
          <main className="viewport">
            <div className="viewport-toolbar" ref={toolbarHostRef}>
              <Toolbar />
            </div>
            {!ui.leftRailOpen && (
              <button
                type="button"
                className="rail-edge-tab rail-edge-tab-left"
                onClick={toggleLeftRail}
                title={msg.ui.showLayers}
                aria-label={msg.ui.showLayers}
              >
                <PanelLeft size={14} />
              </button>
            )}
            {mode === "2d" ? <CadCanvas /> : <Viewport3D />}
            {!ui.inspectorOpen && !simulation.open && (
              <button
                type="button"
                className="rail-edge-tab rail-edge-tab-right"
                onClick={toggleInspector}
                title={msg.ui.showInspector}
                aria-label={msg.ui.showInspector}
              >
                <PanelRight size={14} />
              </button>
            )}
          </main>
          {ui.leftRailOpen && (
            <div className="left-rail">
              <LayerPanel />
              <FeaturePanel />
            </div>
          )}
          <RightRailSlot>
            {ui.inspectorOpen ? <Inspector /> : null}
          </RightRailSlot>
        </div>
        <CommandLine />
        <StatusBar />
        <CommandPalette />
        <ShellExtrasSlot />
      </div>
    </TooltipProvider>
  );
}
