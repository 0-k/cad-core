import { useEffect, useRef, useState } from "react";
import {
  formatFieldValue,
  parseFieldInput,
  type EntityFieldKind,
} from "../domain/entityEdit";
import type { Unit } from "../domain/types";
import { cn } from "../lib/utils";

export type CalloutScreen = { x: number; y: number };
export type CalloutWorld = { x: number; y: number; z: number };

export type CalloutItem = {
  id: string;
  text: string;
  kind: EntityFieldKind;
  value: number;
  editable: boolean;
  appearance: "hover" | "selected";
  screen: CalloutScreen;
  world?: CalloutWorld;
};

/**
 * Spread overlapping pills so stacked dimensions stay readable.
 */
export function nudgeCalloutScreens<T extends { id: string; screen: CalloutScreen }>(
  items: readonly T[],
  minDist = 28,
): T[] {
  const sorted = [...items].sort((a, b) =>
    a.screen.y === b.screen.y ? a.screen.x - b.screen.x : a.screen.y - b.screen.y,
  );
  const placed: T[] = [];
  for (const item of sorted) {
    let { x, y } = item.screen;
    for (let guard = 0; guard < 8; guard++) {
      const hit = placed.some(
        (p) => Math.hypot(p.screen.x - x, p.screen.y - y) < minDist,
      );
      if (!hit) break;
      y += minDist;
    }
    placed.push({ ...item, screen: { x, y } });
  }
  return placed;
}

export function MeasurementCallouts({
  items,
  unit,
  onCommit,
  projectWorld,
}: {
  items: CalloutItem[];
  unit: Unit;
  onCommit: (id: string, parsed: number) => boolean;
  projectWorld?: (p: CalloutWorld) => CalloutScreen | null;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const ignoreBlurRef = useRef(false);
  const itemRefs = useRef(new Map<string, HTMLElement>());

  const editing = editingId
    ? items.find((i) => i.id === editingId)
    : undefined;

  const editingIdLive = editing?.id;
  useEffect(() => {
    if (!editingIdLive) return;
    const root = itemRefs.current.get(editingIdLive);
    const input = root?.querySelector("input");
    input?.focus();
    input?.select();
    const clear = () => {
      ignoreBlurRef.current = false;
    };
    window.addEventListener("pointerup", clear, { once: true });
    window.addEventListener("mouseup", clear, { once: true });
    const fallback = window.setTimeout(clear, 250);
    return () => {
      window.removeEventListener("pointerup", clear);
      window.removeEventListener("mouseup", clear);
      window.clearTimeout(fallback);
    };
  }, [editingIdLive]);

  useEffect(() => {
    if (!projectWorld) return;
    let raf = 0;
    const tick = () => {
      for (const item of items) {
        if (!item.world) continue;
        const el = itemRefs.current.get(item.id);
        if (!el) continue;
        const s = projectWorld(item.world);
        if (!s) {
          el.style.visibility = "hidden";
          continue;
        }
        el.style.visibility = "visible";
        el.style.left = `${s.x}px`;
        el.style.top = `${s.y}px`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [items, projectWorld]);

  const startEdit = (item: CalloutItem) => {
    if (!item.editable || item.appearance !== "selected") return;
    ignoreBlurRef.current = true;
    setEditingId(item.id);
    setDraft(formatFieldValue(item.value, item.kind, unit));
  };

  const commit = (item: CalloutItem, closeOnInvalid = true) => {
    ignoreBlurRef.current = true;
    const parsed = parseFieldInput(draft, item.kind, unit);
    if (parsed == null) {
      if (closeOnInvalid) setEditingId(null);
      else ignoreBlurRef.current = false;
      return;
    }
    const same =
      item.kind === "angle" || item.kind === "raw"
        ? parsed === item.value
        : Math.abs(parsed - item.value) < 1e-9;
    if (same) {
      setEditingId(null);
      return;
    }
    if (!onCommit(item.id, parsed)) {
      setDraft(formatFieldValue(item.value, item.kind, unit));
      ignoreBlurRef.current = false;
      return;
    }
    setEditingId(null);
  };

  if (items.length === 0) return null;

  return (
    <div className="dim-callouts" aria-hidden={false}>
      {items.map((item) => {
        const isEditing = editing?.id === item.id;
        return (
          <div
            key={item.id}
            ref={(el) => {
              if (el) itemRefs.current.set(item.id, el);
              else itemRefs.current.delete(item.id);
            }}
            className={cn(
              "dim-callout",
              item.appearance === "selected"
                ? "dim-callout--selected"
                : "dim-callout--hover",
              isEditing && "dim-callout--editing",
            )}
            style={{ left: item.screen.x, top: item.screen.y }}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (!isEditing && item.editable && item.appearance === "selected") {
                e.preventDefault();
                startEdit(item);
              }
            }}
            onMouseDown={(e) => {
              if (!isEditing && item.editable && item.appearance === "selected") {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
          >
            {isEditing ? (
              <input
                className="dim-callout-input"
                autoFocus
                inputMode="decimal"
                aria-label={item.text}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onPointerDown={(e) => e.stopPropagation()}
                onBlur={() => {
                  if (ignoreBlurRef.current) return;
                  commit(item);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commit(item, false);
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    ignoreBlurRef.current = true;
                    setEditingId(null);
                  }
                }}
              />
            ) : (
              <span>{item.text}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
