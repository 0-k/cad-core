import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "../components/ui/tooltip";
import { cn } from "../lib/utils";

type MenuCtx = {
  openId: string | null;
  setOpenId: (id: string | null) => void;
};

const ChromeMenuContext = createContext<MenuCtx>({
  openId: null,
  setOpenId: () => {},
});

const ChromeHostContext = createContext<HTMLElement | null>(null);
const SetChromeHostContext = createContext<(el: HTMLElement | null) => void>(
  () => {},
);

export function ChromeShellProvider({ children }: { children: ReactNode }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const menus = useMemo(() => ({ openId, setOpenId }), [openId]);
  return (
    <ChromeMenuContext.Provider value={menus}>
      <SetChromeHostContext.Provider value={setHost}>
        <ChromeHostContext.Provider value={host}>
          {children}
        </ChromeHostContext.Provider>
      </SetChromeHostContext.Provider>
    </ChromeMenuContext.Provider>
  );
}

export function useChromeMenus() {
  return useContext(ChromeMenuContext);
}

export function useViewportChromeHost() {
  return useContext(ChromeHostContext);
}

/** Empty host in the status bar; 3D chrome portals into it. */
export function ViewportChromeHost({ className }: { className?: string }) {
  const setHost = useContext(SetChromeHostContext);
  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      setHost(el);
    },
    [setHost],
  );
  return <div className={className} ref={ref} />;
}

export function ChromeMenu({
  id,
  label,
  icon,
  active,
  children,
  placement = "up",
  tone = "chrome",
  triggerClassName,
  hideTitle,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  active?: boolean;
  children: ReactNode;
  placement?: "up" | "down";
  tone?: "chrome" | "panel";
  triggerClassName?: string;
  hideTitle?: boolean;
}) {
  const { openId, setOpenId } = useChromeMenus();
  const open = openId === id;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties>({ bottom: 0, left: 0 });

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const menuW = 260;
    let left = r.left;
    if (left + menuW > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - menuW - 8);
    }
    if (placement === "down") {
      setPos({ top: r.bottom + 6, left });
      return;
    }
    setPos({
      bottom: window.innerHeight - r.top + 6,
      left,
    });
  }, [placement]);

  useEffect(() => {
    if (!open) return;
    place();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenId(null);
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || menuRef.current?.contains(t)) {
        return;
      }
      setOpenId(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", place);
    };
  }, [open, place, setOpenId]);

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            ref={triggerRef}
            type="button"
            className={cn(
              tone === "panel" ? "layer-vis-trigger" : "chrome-menu-trigger",
              (open || active) && "active",
              triggerClassName,
            )}
            aria-label={label}
            aria-haspopup="menu"
            aria-expanded={open}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (open) {
                setOpenId(null);
                return;
              }
              place();
              setOpenId(id);
            }}
          >
            {icon}
          </button>
        </TooltipTrigger>
        <TooltipContent side={placement === "down" ? "bottom" : "top"}>
          {label}
        </TooltipContent>
      </Tooltip>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            className={cn("chrome-menu", tone === "panel" && "chrome-menu--panel")}
            role="menu"
            aria-label={label}
            style={pos}
          >
            {!hideTitle && <div className="chrome-menu-title">{label}</div>}
            {children}
          </div>,
          document.body,
        )}
    </>
  );
}

export function ChromeMenuItem({
  icon,
  label,
  active,
  disabled,
  title,
  keepOpen,
  onSelect,
}: {
  icon?: ReactNode;
  label: string;
  active?: boolean;
  disabled?: boolean;
  title?: string;
  keepOpen?: boolean;
  onSelect: () => void;
}) {
  const { setOpenId } = useChromeMenus();
  return (
    <button
      type="button"
      role="menuitem"
      className={cn("chrome-menu-item", active && "active")}
      disabled={disabled}
      title={title}
      aria-checked={active}
      onClick={() => {
        onSelect();
        if (!keepOpen) setOpenId(null);
      }}
    >
      <span className="chrome-menu-item-icon" aria-hidden>
        {icon}
      </span>
      <span className="chrome-menu-item-label">{label}</span>
      {active ? (
        <Check size={12} className="chrome-menu-item-check" aria-hidden />
      ) : (
        <span className="chrome-menu-item-check" />
      )}
    </button>
  );
}

export function ChromeMenuSep() {
  return <div className="chrome-menu-sep" role="separator" />;
}

export function ChromeMenuLabel({ children }: { children: ReactNode }) {
  return <div className="chrome-menu-label">{children}</div>;
}

export function ChromeMenuField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="chrome-menu-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
